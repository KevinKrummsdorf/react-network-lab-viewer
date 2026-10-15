import { SimulationStep, NetworkDevice, NetworkLink, PduDetails } from '../types';

/**
 * Deterministically generates a plausible MAC address if none is present in device configs.
 */
function generateFallbackMac(deviceId: string, isRouterOrSwitch = false): string {
  let hash = 0;
  for (let i = 0; i < deviceId.length; i++) {
    hash = (hash << 5) - hash + deviceId.charCodeAt(i);
    hash |= 0;
  }
  const b1 = Math.abs(hash & 0xff).toString(16).padStart(2, '0');
  const b2 = Math.abs((hash >> 8) & 0xff).toString(16).padStart(2, '0');
  const b3 = Math.abs((hash >> 16) & 0xff).toString(16).padStart(2, '0');

  if (isRouterOrSwitch) {
    return `00:0C:CF:${b1.toUpperCase()}:${b2.toUpperCase()}:${b3.toUpperCase()}`;
  }
  return `00:50:79:${b1.toUpperCase()}:${b2.toUpperCase()}:${b3.toUpperCase()}`;
}

/**
 * Extracts a MAC address from device configs if available.
 */
function extractDeviceMac(device?: NetworkDevice): string {
  if (!device) return '00:50:79:00:00:01';

  if (device.configs) {
    for (const cfg of device.configs) {
      // Look for physical address in ipconfig / ifconfig / cisco show mac
      const macMatch = cfg.content.match(/(?:Physical Address|ether|Last Source Address.*?)\s*[:.]\s*([0-9a-fA-F.:]{12,17})/i);
      if (macMatch && macMatch[1]) {
        const raw = macMatch[1].trim();
        // Convert Cisco 0050.7966.6801 format to standard 00:50:79:66:68:01
        if (raw.includes('.') && raw.length === 14) {
          const clean = raw.replace(/\./g, '');
          return `${clean.slice(0, 2)}:${clean.slice(2, 4)}:${clean.slice(4, 6)}:${clean.slice(6, 8)}:${clean.slice(8, 10)}:${clean.slice(10, 12)}`.toUpperCase();
        }
        return raw.toUpperCase();
      }
    }
  }

  const isInfra = device.type === 'router' || device.type === 'switch' || device.type === 'multilayer-switch';
  return generateFallbackMac(device.id, isInfra);
}

/**
 * Extracts an IPv4 address from device configs if available.
 */
function extractDeviceIp(device?: NetworkDevice, fallbackIp = '192.168.10.1'): string {
  if (!device) return fallbackIp;

  if (device.configs) {
    for (const cfg of device.configs) {
      // Look for IPv4 in ipconfig / ifconfig / show ip int br
      const ipMatch = cfg.content.match(/(?:IPv4 Address|inet|IP-Address|\bip address)\s*(?:\. )*[:\s]\s*([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})/i);
      if (ipMatch && ipMatch[1]) {
        return ipMatch[1].trim();
      }
    }
  }

  return fallbackIp;
}

/**
 * Synthesizes realistic protocol headers (Layer 2, 3, 4) derived from simulation step endpoints.
 * Covers ARP, ICMP, DHCP, 802.1X EAPoL, 802.1Q trunk, and TCP/UDP transport.
 */
export function synthesizePdu(
  step: SimulationStep,
  devices: NetworkDevice[] = [],
  links: NetworkLink[] = []
): PduDetails {
  const srcDev = devices.find((d) => d.id === step.source);
  const tgtDev = devices.find((d) => d.id === step.target);

  const srcMac = extractDeviceMac(srcDev);
  const tgtMac = extractDeviceMac(tgtDev);

  const srcIp = extractDeviceIp(srcDev, '192.168.10.15');
  const dstIp = extractDeviceIp(tgtDev, '192.168.10.1');
  const tgtIp = dstIp;

  const activeLink = links.find((l) =>
    l.id === step.affectedLinkId ||
    (l.source === step.source && l.target === step.target) ||
    (l.source === step.target && l.target === step.source)
  );

  const isTrunk = activeLink?.vlanConfig?.mode === 'trunk';
  const resolvedVlanId =
    step.vlanId ??
    (isTrunk
      ? (activeLink?.vlanConfig?.allowedVlans?.[0] ?? activeLink?.vlanConfig?.nativeVlan ?? 10)
      : activeLink?.vlanConfig?.accessVlan);

  const label = (step.packetLabel || '').toLowerCase();
  const title = (step.title || '').toLowerCase();
  const explanation = (step.explanation || '').toLowerCase();

  const defaultLayer1 = {
    interfacePath: `${activeLink?.sourcePort || step.source} ➔ ${activeLink?.targetPort || step.target}`,
    physicalStandard: activeLink?.standard || (activeLink?.cableType ? activeLink.cableType.toUpperCase() : '100BASE-TX (FastEthernet)'),
    frameLengthBytes: 64,
    encapsulationType: isTrunk ? 'Ethernet II (IEEE 802.1Q tagged)' : 'Ethernet II'
  };

  // 1. ARP Protocol (Broadcast probe / announcement)
  if (label.includes('arp') || title.includes('arp')) {
    return {
      layer1: defaultLayer1,
      layer2: {
        srcMac,
        dstMac: 'FF:FF:FF:FF:FF:FF',
        etherType: isTrunk ? '802.1Q' : 'ARP',
        ...(resolvedVlanId !== undefined ? { vlanId: resolvedVlanId } : {})
      },
      layer3: {
        srcIp,
        dstIp,
        protocol: 'ARP'
      },
      notes: `ARP Request: Who has ${tgtIp}? Tell ${srcIp}`
    };
  }

  // 2. DHCP / BOOTP Protocol
  if (label.includes('dhcp') || title.includes('dhcp') || label.includes('bootp')) {
    return {
      layer1: {
        ...defaultLayer1,
        frameLengthBytes: 342
      },
      layer2: {
        srcMac,
        dstMac: 'FF:FF:FF:FF:FF:FF',
        etherType: isTrunk ? '802.1Q' : 'IPv4',
        ...(resolvedVlanId !== undefined ? { vlanId: resolvedVlanId } : {})
      },
      layer3: {
        srcIp: '0.0.0.0',
        dstIp: '255.255.255.255',
        protocol: 'UDP',
        ttl: 128
      },
      layer4: {
        srcPort: 68,
        dstPort: 67,
        payloadSummary: 'DHCP Discover (Option 53 = Discover)'
      },
      layer7: {
        protocol: 'DHCP',
        summary: 'DHCP Discover (Option 53 = Discover)',
        fields: {
          'Message Type': 'Boot Request (1)',
          'Hardware Type': 'Ethernet (0x01)',
          'Client IP': '0.0.0.0',
          'Transaction ID': '0x3903f326'
        }
      },
      notes: 'Bootstrap Protocol (BOOTP) / Dynamic Host Configuration Protocol'
    };
  }

  // 3. 802.1X / EAPoL (Extensible Authentication Protocol over LAN)
  if (label.includes('802.1x') || label.includes('eap') || title.includes('802.1x') || title.includes('eapol')) {
    return {
      layer1: defaultLayer1,
      layer2: {
        srcMac,
        dstMac: '01:80:C2:00:00:03', // PAE Group Address
        etherType: isTrunk ? '802.1Q' : 'EAPOL',
        ...(resolvedVlanId !== undefined ? { vlanId: resolvedVlanId } : {})
      },
      layer7: {
        protocol: 'EAPOL',
        summary: 'IEEE 802.1X EAPOL-Start / Identity'
      },
      notes: 'IEEE 802.1X EAPOL-Start / EAP-Response Identity Frame'
    };
  }

  // 4. 802.1Q Tagged VLAN Trunk Frame
  if (isTrunk || label.includes('802.1q') || label.includes('trunk') || title.includes('trunk') || title.includes('802.1q')) {
    const vlanNum = resolvedVlanId ?? 10;
    return {
      layer1: {
        ...defaultLayer1,
        frameLengthBytes: 1518,
        encapsulationType: 'Ethernet II (IEEE 802.1Q tagged)'
      },
      layer2: {
        srcMac,
        dstMac: tgtMac,
        etherType: '802.1Q',
        vlanId: vlanNum
      },
      layer3: {
        srcIp,
        dstIp,
        protocol: 'IPv4',
        ttl: 64
      },
      notes: `802.1Q Virtual LAN Tagged Frame (VLAN ID: ${vlanNum}, Priority: Best Effort)`
    };
  }

  // 5. TCP / HTTP Traffic
  if (label.includes('tcp') || label.includes('http') || label.includes('syn') || title.includes('tcp') || title.includes('http')) {
    return {
      layer1: defaultLayer1,
      layer2: {
        srcMac,
        dstMac: tgtMac,
        etherType: isTrunk ? '802.1Q' : 'IPv4',
        ...(resolvedVlanId !== undefined ? { vlanId: resolvedVlanId } : {})
      },
      layer3: {
        srcIp,
        dstIp,
        protocol: 'TCP',
        ttl: 64
      },
      layer4: {
        srcPort: 49152,
        dstPort: 80,
        flags: ['SYN'],
        payloadSummary: 'HTTP Connection Request (Flags: [SYN], Window Size: 65535)'
      },
      layer7: {
        protocol: 'HTTP',
        summary: 'HTTP Connection Request (SYN segment)',
        fields: {
          'Method': 'GET',
          'Host': tgtIp,
          'User-Agent': 'Mozilla/5.0'
        }
      },
      notes: 'Transmission Control Protocol (TCP 3-Way Handshake SYN segment)'
    };
  }

  // 6. Security Violation or Dropped Frame
  if (step.result === 'dropped' || title.includes('violation') || explanation.includes('violation')) {
    return {
      layer1: defaultLayer1,
      layer2: {
        srcMac,
        dstMac: tgtMac,
        etherType: isTrunk ? '802.1Q' : 'IPv4',
        ...(resolvedVlanId !== undefined ? { vlanId: resolvedVlanId } : {})
      },
      layer3: {
        srcIp,
        dstIp,
        protocol: 'ICMP',
        ttl: 64
      },
      layer4: {
        typeOrCode: 'Echo Request (Type 8)',
        payloadSummary: 'Unauthorized frame drop'
      },
      notes: step.explanation || 'Frame dropped due to security policy enforcement'
    };
  }

  // 7. Generic IPv4 / ICMP Echo Default
  return {
    layer1: defaultLayer1,
    layer2: {
      srcMac,
      dstMac: tgtMac,
      etherType: isTrunk ? '802.1Q' : 'IPv4',
      ...(resolvedVlanId !== undefined ? { vlanId: resolvedVlanId } : {})
    },
    layer3: {
      srcIp,
      dstIp,
      protocol: 'ICMP',
      ttl: 64
    },
    layer4: {
      typeOrCode: 'Echo Request (Type 8, Code 0)',
      payloadSummary: '32 bytes of echo probe payload data'
    },
    notes: 'Internet Control Message Protocol (Ping Probe)'
  };
}

/**
 * Resolves the active PDU details for a step, using explicit step.pdu if specified,
 * or synthesizing realistic defaults derived from step endpoints.
 */
export function resolveStepPdu(
  step?: SimulationStep,
  devices: NetworkDevice[] = [],
  links: NetworkLink[] = []
): PduDetails | undefined {
  if (!step) return undefined;
  if (step.pdu) return step.pdu;
  return synthesizePdu(step, devices, links);
}

/**
 * Checks whether a MAC address or associated step is flagged as a security violation (e.g. rogue/spoofed).
 */
export function isSecurityViolated(mac?: string, notes?: string, stepResult?: string): boolean {
  if (!mac && !notes && stepResult !== 'dropped') return false;
  const lowerMac = (mac || '').toLowerCase();
  const lowerNotes = (notes || '').toLowerCase();

  return (
    lowerMac.includes('rogue') ||
    lowerMac.includes('spoof') ||
    lowerMac.includes('aa:bb:cc') ||
    lowerNotes.includes('rogue') ||
    lowerNotes.includes('spoof') ||
    lowerNotes.includes('violation') ||
    lowerNotes.includes('err-disable')
  );
}
