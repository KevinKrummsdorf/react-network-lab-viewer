import { SimulationStep, NetworkDevice, NetworkLink, PduDetails } from '../types';
import { resolveStepPdu } from './pduSynthesizer';

/**
 * Parses MAC address strings in formats:
 * - "00:50:79:66:68:01"
 * - "0050.7966.6801"
 * - "00-50-79-66-68-01"
 * - strings with trailing annotations e.g. "00:50:79:AA:BB:CC (Rogue MAC!)"
 */
export function parseMacToBytes(macStr?: string): Uint8Array {
  const bytes = new Uint8Array(6);
  if (!macStr) return bytes;

  // Extract first 12 valid hexadecimal characters
  const hexOnly = macStr.replace(/[^0-9a-fA-F]/g, '');
  if (hexOnly.length >= 12) {
    for (let i = 0; i < 6; i++) {
      bytes[i] = parseInt(hexOnly.slice(i * 2, i * 2 + 2), 16);
    }
  } else if (/^broadcast$/i.test(macStr.trim()) || /^ff[:.-]?ff/i.test(macStr.trim())) {
    bytes.fill(0xff);
  }
  return bytes;
}

/**
 * Parses standard dotted-decimal IPv4 address strings into 4 bytes.
 */
export function parseIpv4ToBytes(ipStr?: string): Uint8Array {
  const bytes = new Uint8Array([10, 0, 0, 1]);
  if (!ipStr) return bytes;

  const match = ipStr.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})/);
  if (match) {
    bytes[0] = Math.min(255, parseInt(match[1], 10));
    bytes[1] = Math.min(255, parseInt(match[2], 10));
    bytes[2] = Math.min(255, parseInt(match[3], 10));
    bytes[3] = Math.min(255, parseInt(match[4], 10));
  }
  return bytes;
}

/**
 * Computes standard 16-bit Internet checksum (RFC 791/1071).
 */
export function computeInternetChecksum(data: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i += 2) {
    const word = (data[i] << 8) + (i + 1 < data.length ? data[i + 1] : 0);
    sum += word;
  }
  while ((sum >> 16) > 0) {
    sum = (sum & 0xffff) + (sum >> 16);
  }
  return (~sum) & 0xffff;
}

/**
 * Serializes a single step's PDU into a valid Ethernet II frame byte buffer.
 */
export function serializePduToFrame(
  pdu: PduDetails,
  stepIndex: number,
  explicitVlanId?: number
): Uint8Array {
  const srcMac = parseMacToBytes(pdu.layer2?.srcMac || '00:50:79:00:00:01');
  const dstMac = parseMacToBytes(pdu.layer2?.dstMac || '00:50:79:00:00:02');

  const is8021Q =
    explicitVlanId !== undefined ||
    pdu.layer2?.vlanId !== undefined ||
    pdu.layer2?.etherType === '802.1Q';
  const vlanId = explicitVlanId ?? pdu.layer2?.vlanId ?? 10;

  const isArp =
    pdu.layer2?.etherType === 'ARP' ||
    pdu.layer3?.protocol === 'ARP' ||
    pdu.layer3?.protocol?.toLowerCase() === 'arp';

  let l3Payload: Uint8Array;
  let ethertypeBytes: [number, number];

  if (isArp) {
    ethertypeBytes = [0x08, 0x06]; // ARP
    const isReply = /reply/i.test(pdu.notes || '') || /reply/i.test(pdu.layer2?.etherType || '');
    const senderIp = parseIpv4ToBytes(pdu.layer3?.srcIp || '192.168.10.15');
    const targetIp = parseIpv4ToBytes(pdu.layer3?.dstIp || '192.168.10.1');

    const arp = new Uint8Array(28);
    const view = new DataView(arp.buffer);
    view.setUint16(0, 1); // Hardware type: Ethernet (1)
    view.setUint16(2, 0x0800); // Protocol: IPv4 (0x0800)
    view.setUint8(4, 6); // Hardware size (6)
    view.setUint8(5, 4); // Protocol size (4)
    view.setUint16(6, isReply ? 2 : 1); // Opcode: Request (1) or Reply (2)

    arp.set(srcMac, 8); // Sender MAC
    arp.set(senderIp, 14); // Sender IP
    arp.set(dstMac, 18); // Target MAC
    arp.set(targetIp, 24); // Target IP

    l3Payload = arp;
  } else {
    ethertypeBytes = [0x08, 0x00]; // IPv4
    const srcIp = parseIpv4ToBytes(pdu.layer3?.srcIp || '192.168.10.15');
    const dstIp = parseIpv4ToBytes(pdu.layer3?.dstIp || '10.0.0.1');

    // Build L4 transport payload
    const protoUpper = (pdu.layer3?.protocol || 'TCP').toUpperCase();
    const payloadText =
      pdu.layer7?.summary ||
      pdu.layer4?.payloadSummary ||
      (pdu.layer7?.fields ? JSON.stringify(pdu.layer7.fields) : '') ||
      'SYN packet';
    const encoder = new TextEncoder();
    const appPayload = encoder.encode(payloadText);

    let l4Bytes: Uint8Array;
    let ipProtocolNumber = 6; // default TCP

    if (protoUpper === 'UDP' || pdu.layer7?.protocol === 'RADIUS' || pdu.layer7?.protocol === 'DNS' || pdu.layer7?.protocol === 'DHCP') {
      ipProtocolNumber = 17;
      const udpLen = 8 + appPayload.length;
      l4Bytes = new Uint8Array(udpLen);
      const udpView = new DataView(l4Bytes.buffer);
      udpView.setUint16(0, pdu.layer4?.srcPort || (50000 + stepIndex));
      udpView.setUint16(2, pdu.layer4?.dstPort || (pdu.layer7?.protocol === 'RADIUS' ? 1812 : 53));
      udpView.setUint16(4, udpLen);
      udpView.setUint16(6, 0x0000); // UDP checksum optional in IPv4
      l4Bytes.set(appPayload, 8);
    } else if (protoUpper === 'ICMP') {
      ipProtocolNumber = 1;
      const icmpLen = 8 + appPayload.length;
      l4Bytes = new Uint8Array(icmpLen);
      const icmpView = new DataView(l4Bytes.buffer);
      icmpView.setUint8(0, 8); // Echo Request
      icmpView.setUint8(1, 0); // Code 0
      icmpView.setUint16(2, 0); // Checksum initial
      icmpView.setUint16(4, 0x0001); // Identifier
      icmpView.setUint16(6, stepIndex + 1); // Sequence number
      l4Bytes.set(appPayload, 8);
      const checksum = computeInternetChecksum(l4Bytes);
      icmpView.setUint16(2, checksum);
    } else {
      // Default to TCP (6)
      ipProtocolNumber = 6;
      const tcpLen = 20 + appPayload.length;
      l4Bytes = new Uint8Array(tcpLen);
      const tcpView = new DataView(l4Bytes.buffer);
      tcpView.setUint16(0, pdu.layer4?.srcPort || (49152 + stepIndex));
      tcpView.setUint16(2, pdu.layer4?.dstPort || 80);
      tcpView.setUint32(4, 1000000 + stepIndex * 1460); // Sequence number
      tcpView.setUint32(8, pdu.layer4?.flags?.includes('ACK') ? 500000 : 0); // Ack number
      tcpView.setUint8(12, 0x50); // Data offset (5 words = 20 bytes)

      // TCP Flags byte
      let flags = 0;
      const stepFlags = pdu.layer4?.flags || [];
      if (stepFlags.includes('FIN')) flags |= 0x01;
      if (stepFlags.includes('SYN') || stepFlags.length === 0) flags |= 0x02;
      if (stepFlags.includes('RST')) flags |= 0x04;
      if (stepFlags.includes('PSH')) flags |= 0x08;
      if (stepFlags.includes('ACK')) flags |= 0x10;
      tcpView.setUint8(13, flags);

      tcpView.setUint16(14, 64240); // Window size
      tcpView.setUint16(16, 0x0000); // Checksum
      tcpView.setUint16(18, 0x0000); // Urgent pointer
      l4Bytes.set(appPayload, 20);
    }

    // Build 20-byte IPv4 Header
    const ipHeader = new Uint8Array(20);
    const ipView = new DataView(ipHeader.buffer);
    ipView.setUint8(0, 0x45); // IPv4, Header Length = 5 words (20 bytes)
    ipView.setUint8(1, 0x00); // DSCP / ECN
    ipView.setUint16(2, 20 + l4Bytes.length); // Total Length
    ipView.setUint16(4, 0x1000 + stepIndex); // Identification
    ipView.setUint16(6, 0x4000); // Don't Fragment flag (0x4000)
    ipView.setUint8(8, pdu.layer3?.ttl || 64); // TTL
    ipView.setUint8(9, ipProtocolNumber); // Protocol (TCP/UDP/ICMP)
    ipView.setUint16(10, 0x0000); // Checksum initialized to 0
    ipHeader.set(srcIp, 12);
    ipHeader.set(dstIp, 16);

    const ipChecksum = computeInternetChecksum(ipHeader);
    ipView.setUint16(10, ipChecksum);

    // Combine IPv4 Header + L4 payload
    l3Payload = new Uint8Array(20 + l4Bytes.length);
    l3Payload.set(ipHeader, 0);
    l3Payload.set(l4Bytes, 20);
  }

  // Construct complete Ethernet II frame
  const l2HeaderLen = is8021Q ? 18 : 14;
  const rawFrameLen = l2HeaderLen + l3Payload.length;
  // Ethernet minimum payload is 46 bytes, resulting in minimum frame length of 60 bytes (excluding FCS)
  const finalFrameLen = Math.max(60, rawFrameLen);

  const frame = new Uint8Array(finalFrameLen);
  frame.set(dstMac, 0);
  frame.set(srcMac, 6);

  let offset = 12;
  if (is8021Q) {
    frame[offset] = 0x81;
    frame[offset + 1] = 0x00;
    frame[offset + 2] = (vlanId >> 8) & 0x0f;
    frame[offset + 3] = vlanId & 0xff;
    offset += 4;
  }

  frame[offset] = ethertypeBytes[0];
  frame[offset + 1] = ethertypeBytes[1];
  offset += 2;

  frame.set(l3Payload, offset);
  // Any remainder up to finalFrameLen is zero-padded automatically
  return frame;
}

/**
 * Synthesizes a valid Libpcap 2.4 binary buffer from scenario simulation steps.
 *
 * Libpcap 2.4 Specification:
 * - Global Header: 24 bytes
 *   Magic: 0xa1b2c3d4, Major: 2, Minor: 4, Snaplen: 65535, Network: 1 (LINKTYPE_ETHERNET)
 * - Record Header: 16 bytes per packet
 *   ts_sec, ts_usec, incl_len, orig_len
 * - Packet payload: incl_len bytes
 */
export function generatePcapBinary(
  steps: SimulationStep[],
  devices: NetworkDevice[] = [],
  links: NetworkLink[] = []
): Uint8Array {
  // Synthesize frames for all steps
  const frames: Uint8Array[] = [];

  const effectiveSteps = steps.length > 0 ? steps : [
    {
      step: 1,
      title: 'Initial Handshake Frame',
      source: 'pc1',
      target: 'sw1',
      packetLabel: 'SYN',
      result: 'delivered' as const,
      explanation: 'Default synthesized capture frame'
    }
  ];

  for (let idx = 0; idx < effectiveSteps.length; idx++) {
    const step = effectiveSteps[idx];
    const pdu = step.pdu || resolveStepPdu(step, devices, links) || {};
    const frame = serializePduToFrame(pdu, idx, step.vlanId);
    frames.push(frame);
  }

  // Calculate total byte size: 24 bytes global header + sum(16 + frame.length)
  let totalBytes = 24;
  for (const f of frames) {
    totalBytes += 16 + f.length;
  }

  const pcapBuffer = new Uint8Array(totalBytes);
  const view = new DataView(pcapBuffer.buffer);

  // 1. Libpcap Global Header (24 bytes, Little-Endian)
  view.setUint32(0, 0xa1b2c3d4, true); // Magic Number (0xa1b2c3d4)
  view.setUint16(4, 2, true);          // Major version: 2
  view.setUint16(6, 4, true);          // Minor version: 4
  view.setInt32(8, 0, true);           // Thiszone: GMT (0)
  view.setUint32(12, 0, true);         // Sigfigs: 0
  view.setUint32(16, 65535, true);     // Snaplen: 65535
  view.setUint32(20, 1, true);         // Network: 1 (LINKTYPE_ETHERNET)

  // 2. Packet Records
  let writeOffset = 24;
  const baseTimestampSec = 1714800000; // Fixed reproducible epoch base

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const frameLen = frame.length;
    const tsSec = baseTimestampSec + i;
    const tsUsec = (i * 125000) % 1000000;

    // Record Header (16 bytes)
    view.setUint32(writeOffset + 0, tsSec, true);    // Timestamp Seconds
    view.setUint32(writeOffset + 4, tsUsec, true);   // Timestamp Microseconds
    view.setUint32(writeOffset + 8, frameLen, true); // Captured length
    view.setUint32(writeOffset + 12, frameLen, true);// Wire length

    writeOffset += 16;
    pcapBuffer.set(frame, writeOffset);
    writeOffset += frameLen;
  }

  return pcapBuffer;
}

/**
 * Wraps PCAP binary bytes into an in-memory application/vnd.tcpdump.pcap Blob.
 */
export function createPcapBlob(bytes: Uint8Array): Blob {
  return new Blob([bytes as unknown as BlobPart], { type: 'application/vnd.tcpdump.pcap' });
}

/**
 * Triggers a client-side browser download for the synthesized PCAP Blob.
 */
export function downloadPcapBlob(blob: Blob, filename = 'capture.pcap'): void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    if (a.parentNode) {
      a.parentNode.removeChild(a);
    }
    URL.revokeObjectURL(url);
  }, 100);
}

/**
 * High-level helper to generate, wrap, and download a scenario's packet stream.
 */
export function exportScenarioPcap(
  scenarioId: string,
  steps: SimulationStep[] = [],
  devices: NetworkDevice[] = [],
  links: NetworkLink[] = []
): Blob {
  const binary = generatePcapBinary(steps, devices, links);
  const blob = createPcapBlob(binary);
  const cleanId = scenarioId ? scenarioId.replace(/[^a-zA-Z0-9_-]/g, '_') : 'lab';
  const filename = `scenario-${cleanId}-capture.pcap`;
  downloadPcapBlob(blob, filename);
  return blob;
}
