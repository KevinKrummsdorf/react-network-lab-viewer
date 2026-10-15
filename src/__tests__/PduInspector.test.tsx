import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { PduInspector } from '../components/PduInspector';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { PduDetails, LabScenarioData, SimulationStep } from '../types';
import { campusScenario } from '../../dev/mockData';

describe('PduInspector Component Unit Tests', () => {
  const fullPdu: PduDetails = {
    layer2: {
      srcMac: '00:50:79:66:68:01',
      dstMac: '00:0C:CF:88:11:01',
      etherType: 'IPv4',
      vlanId: 20
    },
    layer3: {
      srcIp: '192.168.10.15',
      dstIp: '10.0.0.1',
      protocol: 'TCP',
      ttl: 64
    },
    layer4: {
      srcPort: 49152,
      dstPort: 80,
      flags: ['SYN', 'ECE'],
      typeOrCode: 'TCP Handshake',
      payloadSummary: 'HTTP GET /index.html'
    },
    notes: 'Standard legitimate traffic initiation.'
  };

  it('asserts PDU inspector renders L2, L3, and L4 fields correctly', () => {
    render(<PduInspector pdu={fullPdu} />);

    // Layer 2
    expect(screen.getByTestId('pdu-tier-layer2')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-mac')).toHaveTextContent('00:50:79:66:68:01');
    expect(screen.getByTestId('pdu-dst-mac')).toHaveTextContent('00:0C:CF:88:11:01');
    expect(screen.getByTestId('pdu-ethertype')).toHaveTextContent(/IPv4/);
    expect(screen.getByTestId('pdu-vlan-id')).toHaveTextContent('VLAN ID: 20');

    // Highlighting checks
    expect(screen.getByTestId('pdu-src-mac')).toHaveClass('rnlv-pdu-mac-highlight');
    expect(screen.getByTestId('pdu-dst-mac')).toHaveClass('rnlv-pdu-mac-highlight');

    // Layer 3
    expect(screen.getByTestId('pdu-tier-layer3')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-ip')).toHaveTextContent('192.168.10.15');
    expect(screen.getByTestId('pdu-dst-ip')).toHaveTextContent('10.0.0.1');
    expect(screen.getByTestId('pdu-protocol')).toHaveTextContent('TCP');
    expect(screen.getByTestId('pdu-ttl')).toHaveTextContent('64');

    expect(screen.getByTestId('pdu-src-ip')).toHaveClass('rnlv-pdu-ip-highlight');
    expect(screen.getByTestId('pdu-dst-ip')).toHaveClass('rnlv-pdu-ip-highlight');

    // Layer 4
    expect(screen.getByTestId('pdu-tier-layer4')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-port')).toHaveTextContent('49152');
    expect(screen.getByTestId('pdu-dst-port')).toHaveTextContent('80');
    expect(screen.getByTestId('pdu-flags')).toHaveTextContent('[SYN]');
    expect(screen.getByTestId('pdu-flags')).toHaveTextContent('[ECE]');
    expect(screen.getByTestId('pdu-payload-summary')).toHaveTextContent('HTTP GET /index.html');

    // Notes
    expect(screen.getByTestId('pdu-tier-notes')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-notes')).toHaveTextContent('Standard legitimate traffic initiation.');
  });

  it('asserts populated layers display their headers, while empty layers render with proper fallback placeholders', () => {
    // 1. Only Layer 2 present
    const onlyL2: PduDetails = {
      layer2: {
        srcMac: '00:50:79:11:22:33',
        dstMac: '01:80:C2:00:00:03',
        etherType: 'EAPOL'
      }
    };

    const { unmount: unmountL2 } = render(<PduInspector pdu={onlyL2} />);
    // Populated Layer 2
    expect(screen.getByTestId('pdu-tier-layer2')).toHaveAttribute('data-layer-state', 'populated');
    expect(screen.getByTestId('pdu-src-mac')).toHaveTextContent('00:50:79:11:22:33');
    // Empty layers render with proper fallback placeholders
    expect(screen.getByTestId('pdu-tier-layer3')).toHaveAttribute('data-layer-state', 'empty');
    expect(screen.getByTestId('pdu-tier-layer3')).toHaveTextContent(/Not Present|Transparent/i);
    expect(screen.getByTestId('pdu-tier-layer4')).toHaveAttribute('data-layer-state', 'empty');
    expect(screen.getByTestId('pdu-tier-layer4')).toHaveTextContent(/Not Present|Transparent/i);
    expect(screen.getByTestId('pdu-tier-layer7')).toHaveAttribute('data-layer-state', 'empty');
    expect(screen.getByTestId('pdu-tier-layer7')).toHaveTextContent(/No payload dissection/i);
    expect(screen.queryByTestId('pdu-tier-notes')).not.toBeInTheDocument();
    unmountL2();

    // 2. Only Layer 3 present
    const onlyL3: PduDetails = {
      layer3: {
        srcIp: '10.1.1.1',
        dstIp: '10.1.1.254',
        protocol: 'OSPF'
      }
    };

    const { unmount: unmountL3 } = render(<PduInspector pdu={onlyL3} />);
    expect(screen.getByTestId('pdu-tier-layer3')).toHaveAttribute('data-layer-state', 'populated');
    expect(screen.getByTestId('pdu-src-ip')).toHaveTextContent('10.1.1.1');
    expect(screen.getByTestId('pdu-tier-layer2')).toHaveAttribute('data-layer-state', 'empty');
    expect(screen.getByTestId('pdu-tier-layer4')).toHaveAttribute('data-layer-state', 'empty');
    unmountL3();

    // 3. Only Layer 4 present
    const onlyL4: PduDetails = {
      layer4: {
        srcPort: 53,
        dstPort: 5353,
        payloadSummary: 'DNS query response'
      }
    };

    const { unmount: unmountL4 } = render(<PduInspector pdu={onlyL4} />);
    expect(screen.getByTestId('pdu-tier-layer4')).toHaveAttribute('data-layer-state', 'populated');
    expect(screen.getByTestId('pdu-src-port')).toHaveTextContent('53');
    expect(screen.getByTestId('pdu-tier-layer2')).toHaveAttribute('data-layer-state', 'empty');
    expect(screen.getByTestId('pdu-tier-layer3')).toHaveAttribute('data-layer-state', 'empty');
    unmountL4();

    // 4. Empty PDU without step or frame
    render(<PduInspector />);
    expect(screen.getByTestId('pdu-empty-state')).toBeInTheDocument();
    expect(screen.queryByTestId('pdu-tier-layer2')).not.toBeInTheDocument();
  });

  it('asserts switching between OSI and TCP/IP modes updates the number and titles of rendered layer cards', () => {
    render(<PduInspector pdu={fullPdu} />);

    // Default: OSI 7-Layer Model
    expect(screen.getByTestId('pdu-model-osi')).toHaveClass('active');
    expect(screen.getByTestId('pdu-tier-layer7')).toHaveTextContent(/Layer 7: Application/);
    expect(screen.getByTestId('pdu-tier-layer6')).toHaveTextContent(/Layer 6: Presentation/);
    expect(screen.getByTestId('pdu-tier-layer5')).toHaveTextContent(/Layer 5: Session/);
    expect(screen.getByTestId('pdu-tier-layer4')).toHaveTextContent(/Layer 4: Transport/);
    expect(screen.getByTestId('pdu-tier-layer3')).toHaveTextContent(/Layer 3: Network/);
    expect(screen.getByTestId('pdu-tier-layer2')).toHaveTextContent(/Layer 2: Data Link|Ethernet II/);
    expect(screen.getByTestId('pdu-tier-layer1')).toHaveTextContent(/Layer 1: Physical|Frame/);

    // Switch to TCP/IP 4-Layer Model
    const tcpipBtn = screen.getByTestId('pdu-model-tcpip');
    fireEvent.click(tcpipBtn);
    expect(tcpipBtn).toHaveClass('active');
    expect(screen.getByTestId('pdu-model-osi')).not.toHaveClass('active');

    // 4 TCP/IP Layers rendered
    expect(screen.getByTestId('pdu-tier-tcpip-application')).toHaveTextContent(/Application Layer/);
    expect(screen.getByTestId('pdu-tier-tcpip-transport')).toHaveTextContent(/Transport Layer/);
    expect(screen.getByTestId('pdu-tier-tcpip-internet')).toHaveTextContent(/Internet Layer/);
    expect(screen.getByTestId('pdu-tier-tcpip-network-access')).toHaveTextContent(/Network Access Layer/);

    // OSI-specific tiers no longer rendered
    expect(screen.queryByTestId('pdu-tier-layer7')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pdu-tier-layer6')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pdu-tier-layer5')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pdu-tier-layer1')).not.toBeInTheDocument();

    // Switch back to OSI Model
    fireEvent.click(screen.getByTestId('pdu-model-osi'));
    expect(screen.getByTestId('pdu-tier-layer7')).toBeInTheDocument();
    expect(screen.queryByTestId('pdu-tier-tcpip-application')).not.toBeInTheDocument();
  });

  it('asserts TCP/IP view consolidates L5-L7 and L1-L2 without crashing or dropping fields', () => {
    const fullStackPdu: PduDetails = {
      layer1: {
        interfacePath: 'Gi0/0/1 -> Eth0',
        physicalStandard: '1000BASE-T',
        frameLengthBytes: 516,
        encapsulationType: 'Ethernet II'
      },
      layer2: {
        srcMac: '00:0C:CF:10:00:01',
        dstMac: '00:50:79:FE:DC:BA',
        etherType: 'IPv4',
        vlanId: 10
      },
      layer3: {
        srcIp: '192.168.10.1',
        dstIp: '192.168.10.2',
        protocol: 'UDP',
        ttl: 64
      },
      layer4: {
        srcPort: 54112,
        dstPort: 1812,
        payloadSummary: 'RADIUS Access-Request'
      },
      layer7: {
        protocol: 'RADIUS',
        summary: 'Access-Request (Attribute 1 = "Alice-Workstation")',
        fields: {
          'User-Name': 'Alice-Workstation',
          'NAS-IP-Address': '192.168.10.1'
        }
      },
      notes: 'RFC 2865 RADIUS packet.'
    };

    render(<PduInspector pdu={fullStackPdu} initialModel="tcpip" />);

    // TCP/IP Application consolidates L7 application and presentation/session data
    expect(screen.getByTestId('pdu-tier-tcpip-application')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-l7-protocol')).toHaveTextContent('RADIUS');
    expect(screen.getByTestId('pdu-l7-summary')).toHaveTextContent('Alice-Workstation');
    expect(screen.getByText('Alice-Workstation')).toBeInTheDocument();
    expect(screen.getByText('NAS-IP-Address:')).toBeInTheDocument();

    // TCP/IP Transport has ports
    expect(screen.getByTestId('pdu-tier-tcpip-transport')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-port')).toHaveTextContent('54112');
    expect(screen.getByTestId('pdu-dst-port')).toHaveTextContent('1812');

    // TCP/IP Internet has IPs
    expect(screen.getByTestId('pdu-tier-tcpip-internet')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-ip')).toHaveTextContent('192.168.10.1');
    expect(screen.getByTestId('pdu-dst-ip')).toHaveTextContent('192.168.10.2');
    expect(screen.getByTestId('pdu-protocol')).toHaveTextContent('UDP');

    // TCP/IP Network Access consolidates L2 MACs and L1 Physical specs
    expect(screen.getByTestId('pdu-tier-tcpip-network-access')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-mac')).toHaveTextContent('00:0C:CF:10:00:01');
    expect(screen.getByTestId('pdu-dst-mac')).toHaveTextContent('00:50:79:FE:DC:BA');
    expect(screen.getByTestId('pdu-vlan-id')).toHaveTextContent('VLAN ID: 10');
    expect(screen.getByText('1000BASE-T')).toBeInTheDocument();
    expect(screen.getByText('Gi0/0/1 -> Eth0')).toBeInTheDocument();

    // Notes preserved
    expect(screen.getByTestId('pdu-notes')).toHaveTextContent('RFC 2865 RADIUS packet.');
  });

  it('flags security-violated fields (e.g. Rogue MAC or spoofed frame) with distinct badge', () => {
    const roguePdu: PduDetails = {
      layer2: {
        srcMac: '00:50:79:AA:BB:CC (Rogue MAC!)',
        dstMac: '00:0C:CF:88:11:01',
        etherType: 'IPv4'
      },
      layer3: {
        srcIp: '192.168.10.99',
        dstIp: '10.0.0.1',
        protocol: 'TCP'
      },
      notes: 'Source MAC does not match secure sticky table on Fa0/1 -> err-disable triggered.'
    };

    render(<PduInspector pdu={roguePdu} />);

    // Distinct violation badges rendered on header and field
    const badges = screen.getAllByTestId(/security-violation-badge/);
    expect(badges.length).toBeGreaterThan(0);
    expect(screen.getByTestId('security-violation-badge')).toHaveTextContent('ROGUE MAC');
    expect(screen.getByTestId('pdu-notes')).toHaveClass('violation');
  });

  it('supports interactive accordion collapse and expand of tiers', () => {
    render(<PduInspector pdu={fullPdu} />);

    const l2HeaderBtn = screen.getByRole('button', { name: /Ethernet II/ });
    expect(screen.getByTestId('pdu-layer2-body')).toBeInTheDocument();

    // Click to collapse
    fireEvent.click(l2HeaderBtn);
    expect(screen.queryByTestId('pdu-layer2-body')).not.toBeInTheDocument();

    // Click to expand again
    fireEvent.click(l2HeaderBtn);
    expect(screen.getByTestId('pdu-layer2-body')).toBeInTheDocument();
  });

  it('asserts all layer boxes contain a collapse/expand chevron in both OSI and TCP/IP views', () => {
    const { container } = render(<PduInspector pdu={fullPdu} />);

    // In OSI mode (L7, L6, L5, L4, L3, L2, L1 + Notes = 8 sections)
    const osiSections = container.querySelectorAll('.rnlv-pdu-tier');
    expect(osiSections.length).toBe(8);

    osiSections.forEach((section) => {
      const btn = section.querySelector('.rnlv-pdu-tier-header');
      expect(btn).toBeInTheDocument();
      const chevron = section.querySelector('.rnlv-pdu-chevron');
      expect(chevron).toBeInTheDocument();
    });

    // Test collapsing an empty/abstract tier (L6)
    const l6HeaderBtn = screen.getByRole('button', { name: /Layer 6: Presentation/ });
    expect(screen.getByTestId('pdu-layer6-empty-body')).toBeInTheDocument();
    fireEvent.click(l6HeaderBtn);
    expect(screen.queryByTestId('pdu-layer6-empty-body')).not.toBeInTheDocument();
    fireEvent.click(l6HeaderBtn);
    expect(screen.getByTestId('pdu-layer6-empty-body')).toBeInTheDocument();

    // Switch to TCP/IP mode (App, Transport, Internet, Link + Notes = 5 sections)
    const tcpipBtn = screen.getByTestId('pdu-model-tcpip');
    fireEvent.click(tcpipBtn);

    const tcpipSections = container.querySelectorAll('.rnlv-pdu-tier');
    expect(tcpipSections.length).toBe(5);

    tcpipSections.forEach((section) => {
      const btn = section.querySelector('.rnlv-pdu-tier-header');
      expect(btn).toBeInTheDocument();
      const chevron = section.querySelector('.rnlv-pdu-chevron');
      expect(chevron).toBeInTheDocument();
    });
  });

  it('synthesizes realistic protocol defaults when a simulation step omits explicit PDU', () => {
    const stepWithoutPdu: SimulationStep = {
      step: 1,
      title: 'DHCP Client Broadcast',
      source: 'pc1',
      target: 'sw1',
      packetLabel: 'DHCP Discover',
      result: 'delivered',
      explanation: 'PC broadcasts DHCP Discover message'
    };

    render(
      <PduInspector
        activeStep={stepWithoutPdu}
        devices={[
          { id: 'pc1', name: 'PC1', type: 'pc', x: 20, y: 20 },
          { id: 'sw1', name: 'SW1', type: 'switch', x: 60, y: 20 }
        ]}
      />
    );

    // Synthesized Layer 2
    expect(screen.getByTestId('pdu-tier-layer2')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-dst-mac')).toHaveTextContent('FF:FF:FF:FF:FF:FF');

    // Synthesized Layer 3 DHCP (0.0.0.0 -> 255.255.255.255, UDP)
    expect(screen.getByTestId('pdu-tier-layer3')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-ip')).toHaveTextContent('0.0.0.0');
    expect(screen.getByTestId('pdu-dst-ip')).toHaveTextContent('255.255.255.255');
    expect(screen.getByTestId('pdu-protocol')).toHaveTextContent('UDP');

    // Synthesized Layer 4 DHCP (Ports 68 -> 67)
    expect(screen.getByTestId('pdu-tier-layer4')).toBeInTheDocument();
    expect(screen.getByTestId('pdu-src-port')).toHaveTextContent('68');
    expect(screen.getByTestId('pdu-dst-port')).toHaveTextContent('67');
  });
});

describe('PDU Inspector Interactive Canvas Triggering & Integration', () => {
  it('displays micro-tooltip on packet hover and switches view to PDU Inspector on packet click', () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={campusScenario} />);

    // Advance to Step 1 (pc1 -> sw1)
    const playBtn = screen.getByTestId('play-step-btn');
    fireEvent.click(playBtn);

    const packetEnvelope = screen.getByTestId('packet-envelope');
    expect(packetEnvelope).toBeInTheDocument();

    // Verify hover tooltip
    fireEvent.mouseEnter(packetEnvelope);
    const microTooltip = screen.getByTestId('pdu-micro-tooltip');
    expect(microTooltip).toBeInTheDocument();
    expect(microTooltip).toHaveTextContent('[PDU: 192.168.10.15 -> 192.168.10.1]');

    // Title tooltip is also present
    expect(screen.getByTestId('packet-title-tooltip')).toHaveTextContent('[PDU: 192.168.10.15 -> 192.168.10.1]');

    // Initially active tab is Running-Config
    const tabConfig = screen.getByTestId('tab-config');
    const tabPdu = screen.getByTestId('tab-pdu');
    expect(tabConfig).toHaveClass('active');
    expect(tabPdu).not.toHaveClass('active');

    // Clicking the packet envelope switches directly to PDU Header Inspector tab
    fireEvent.click(packetEnvelope);

    expect(tabPdu).toHaveClass('active');
    expect(tabConfig).not.toHaveClass('active');
    expect(screen.getByTestId('pdu-inspector')).toBeInTheDocument();

    // Verify PDU data from Step 1 (ARP)
    expect(screen.getByTestId('pdu-src-mac')).toHaveTextContent('00:50:79:66:68:01');
    expect(screen.getByTestId('pdu-dst-mac')).toHaveTextContent('FF:FF:FF:FF:FF:FF');
    expect(screen.getByTestId('pdu-ethertype')).toHaveTextContent(/ARP/);

    // Advance to Step 2 (Port-Security Spoofed Frame)
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    fireEvent.click(playBtn);

    // Step 2 is now active in transit
    expect(screen.getByTestId('pdu-src-mac')).toHaveTextContent('00:50:79:AA:BB:CC (Rogue MAC!)');
    expect(screen.getByTestId('pdu-dst-mac')).toHaveTextContent('00:0C:CF:88:11:01');
    expect(screen.getByTestId('pdu-src-ip')).toHaveTextContent('192.168.10.99');
    expect(screen.getByTestId('pdu-dst-ip')).toHaveTextContent('10.0.0.1');
    expect(screen.getByTestId('pdu-src-port')).toHaveTextContent('49152');
    expect(screen.getByTestId('pdu-dst-port')).toHaveTextContent('80');
    expect(screen.getByTestId('security-violation-badge')).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('allows manual tab switching between Running-Config and PDU Header Inspector', () => {
    render(<NetworkLabPlayer scenario={campusScenario} />);

    const tabConfig = screen.getByTestId('tab-config');
    const tabPdu = screen.getByTestId('tab-pdu');

    expect(tabConfig).toHaveClass('active');

    // Click PDU Tab
    fireEvent.click(tabPdu);
    expect(tabPdu).toHaveClass('active');
    expect(tabConfig).not.toHaveClass('active');

    // Click Running-Config Tab back
    fireEvent.click(tabConfig);
    expect(tabConfig).toHaveClass('active');
    expect(tabPdu).not.toHaveClass('active');
  });
});
