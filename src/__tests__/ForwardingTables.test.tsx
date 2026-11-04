import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { ForwardingTablesView, ipMatchesPrefix, evaluateLpmRoute } from '../components/ForwardingTablesView';
import { DeviceInspector } from '../components/DeviceInspector';
import { PduInspector } from '../components/PduInspector';
import {
  generatePcapBinary,
  createPcapBlob,
  exportScenarioPcap,
  parseMacToBytes,
  parseIpv4ToBytes,
  computeInternetChecksum
} from '../utils/pcapExporter';
import { NetworkDevice, SimulationStep } from '../types';
import { campusScenario } from '../../dev/mockData';

describe('Deep Protocol Inspection: Forwarding Tables & LPM Visualizer', () => {
  const routerDevice: NetworkDevice = {
    id: 'r1',
    name: 'HQ-Core-Router',
    type: 'router',
    x: 20,
    y: 30,
    tables: {
      routingTable: [
        {
          protocol: 'C',
          prefix: '192.168.10.0/24',
          nextHop: 'Directly Connected',
          metric: '[0/0]',
          interface: 'Gi0/0.10'
        },
        {
          protocol: 'C',
          prefix: '192.168.20.0/24',
          nextHop: 'Directly Connected',
          metric: '[0/0]',
          interface: 'Gi0/0.20'
        },
        {
          protocol: 'O',
          prefix: '172.16.0.0/16',
          nextHop: '10.0.0.2',
          metric: '[110/2]',
          interface: 'Gi0/0/1'
        },
        {
          protocol: 'B',
          prefix: '8.8.8.0/24',
          nextHop: '10.0.0.2',
          metric: '[20/0]',
          interface: 'Gi0/0/1'
        },
        {
          protocol: 'S',
          prefix: '0.0.0.0/0',
          nextHop: '10.0.0.2',
          metric: '[1/0]',
          interface: 'Serial1/0',
          isDefaultGateway: true
        }
      ],
      arpTable: [
        {
          ipAddress: '192.168.10.15',
          macAddress: '00:0C:CF:88:11:01',
          interface: 'Gi0/0.10',
          state: 'REACHABLE'
        },
        {
          ipAddress: '192.168.20.10',
          macAddress: '00:50:79:FE:DC:BA',
          interface: 'Gi0/0.20',
          state: 'STALE'
        }
      ]
    }
  };

  const switchDevice: NetworkDevice = {
    id: 'sw1',
    name: 'Floor1-Access-SW',
    type: 'switch',
    x: 50,
    y: 50,
    tables: {
      macTable: [
        {
          vlan: 10,
          macAddress: '00:50:79:66:68:01',
          type: 'STICKY',
          port: 'Fa0/1',
          ageSeconds: 0
        },
        {
          vlan: 10,
          macAddress: '00:50:79:AA:BB:CC',
          type: 'DYNAMIC',
          port: 'Fa0/2',
          ageSeconds: 42
        },
        {
          vlan: 1,
          macAddress: '00:0C:CF:10:00:01',
          type: 'STATIC',
          port: 'Gi0/1'
        }
      ]
    }
  };

  const deviceWithoutTables: NetworkDevice = {
    id: 'pc1',
    name: 'Generic-PC',
    type: 'pc',
    x: 80,
    y: 80
  };

  describe('1. Visual Forwarding Tables Rendering & Badges', () => {
    it('asserts MAC table renders all columns, correct entries, and type badges', () => {
      render(<ForwardingTablesView device={switchDevice} />);

      expect(screen.getByTestId('mac-table')).toBeInTheDocument();
      expect(screen.getByText('00:50:79:66:68:01')).toBeInTheDocument();
      expect(screen.getByText('00:50:79:AA:BB:CC')).toBeInTheDocument();
      expect(screen.getByText('Fa0/1')).toBeInTheDocument();
      expect(screen.getByText('Fa0/2')).toBeInTheDocument();

      // Check badges for STICKY, DYNAMIC, and STATIC
      expect(screen.getByTestId('mac-type-sticky')).toHaveTextContent('STICKY');
      expect(screen.getByTestId('mac-type-dynamic')).toHaveTextContent('DYNAMIC');
      expect(screen.getByTestId('mac-type-static')).toHaveTextContent('STATIC');
    });

    it('asserts Routing Table (FIB) renders protocol badges [C], [S*], [O], [B]', () => {
      render(<ForwardingTablesView device={routerDevice} />);

      expect(screen.getByTestId('routing-table')).toBeInTheDocument();
      const connectedBadges = screen.getAllByTestId('protocol-badge-c');
      expect(connectedBadges.length).toBeGreaterThanOrEqual(1);
      expect(connectedBadges[0]).toHaveTextContent('[C]');
      expect(screen.getByTestId('protocol-badge-s')).toHaveTextContent('[S*]');
      expect(screen.getByTestId('protocol-badge-o')).toHaveTextContent('[O]');
      expect(screen.getByTestId('protocol-badge-b')).toHaveTextContent('[B]');

      expect(screen.getByText('192.168.10.0/24')).toBeInTheDocument();
      expect(screen.getByText('0.0.0.0/0')).toBeInTheDocument();
      expect(screen.getByText('Gi0/0.10')).toBeInTheDocument();
    });

    it('asserts ARP Cache renders IP, MAC, interface, and state badges', () => {
      render(<ForwardingTablesView device={routerDevice} />);

      // Switch to ARP subtab
      const arpSubtab = screen.getByTestId('subtab-arp');
      fireEvent.click(arpSubtab);

      expect(screen.getByTestId('arp-table')).toBeInTheDocument();
      expect(screen.getByText('192.168.10.15')).toBeInTheDocument();
      expect(screen.getByText('00:0C:CF:88:11:01')).toBeInTheDocument();
      expect(screen.getByTestId('arp-badge-reachable')).toHaveTextContent('REACHABLE');
      expect(screen.getByTestId('arp-badge-stale')).toHaveTextContent('STALE');
    });

    it('asserts graceful fallback when no forwarding tables are available', () => {
      render(<ForwardingTablesView device={deviceWithoutTables} />);

      expect(screen.getByTestId('no-tables-fallback')).toBeInTheDocument();
      expect(
        screen.getByText('No active hardware forwarding tables available')
      ).toBeInTheDocument();
    });
  });

  describe('2. Visual Longest Prefix Match (LPM) Evaluation & Highlighting', () => {
    it('asserts active matchedRoutePrefix correctly sets highlight attributes on target route row', () => {
      const activeStep: SimulationStep = {
        step: 3,
        title: 'Uplink Forwarding to Core Gateway',
        source: 'sw1',
        target: 'r1',
        packetLabel: '802.1Q Trunk Frame',
        result: 'delivered',
        matchedRoutePrefix: '0.0.0.0/0',
        explanation: 'Core Gateway evaluates routing table via LPM'
      };

      render(<ForwardingTablesView device={routerDevice} activeStep={activeStep} />);

      // Verify the glowing LPM matched row
      const matchedRow = screen.getByTestId('lpm-matched-row');
      expect(matchedRow).toBeInTheDocument();
      expect(matchedRow).toHaveAttribute('data-lpm-matched', 'true');
      expect(matchedRow).toHaveClass('rnlv-lpm-matched');
      expect(matchedRow).toHaveClass('border-l-4');
      expect(matchedRow).toHaveClass('border-cyan-400');
      expect(matchedRow).toHaveClass('bg-cyan-950/40');
      expect(matchedRow).toHaveClass('text-cyan-200');

      // Verify LPM tooltip and badge
      expect(matchedRow).toHaveAttribute(
        'title',
        'Active Routing Decision: Longest Prefix Match'
      );
      expect(screen.getByTestId('lpm-badge')).toBeInTheDocument();
      expect(screen.getByTestId('active-lpm-chip')).toHaveTextContent('0.0.0.0/0');
    });

    it('asserts automatic LPM destination IP evaluation when matchedRoutePrefix is not explicitly declared', () => {
      // Packet destined for 192.168.10.55 matches 192.168.10.0/24 (mask 24) over 0.0.0.0/0 (mask 0)
      const activeStep: SimulationStep = {
        step: 1,
        title: 'Forwarding to LAN host',
        source: 'pc2',
        target: 'r1',
        packetLabel: 'HTTP',
        result: 'delivered',
        explanation: 'Router checks routing table',
        pdu: {
          layer3: {
            srcIp: '10.0.0.1',
            dstIp: '192.168.10.55',
            protocol: 'TCP'
          }
        }
      };

      render(<ForwardingTablesView device={routerDevice} activeStep={activeStep} />);

      const matchedRow = screen.getByTestId('lpm-matched-row');
      expect(matchedRow).toBeInTheDocument();
      expect(matchedRow).toHaveTextContent('192.168.10.0/24');
    });

    it('asserts helper functions ipMatchesPrefix and evaluateLpmRoute operate correctly', () => {
      expect(ipMatchesPrefix('192.168.10.15', '192.168.10.0/24')).toBe(true);
      expect(ipMatchesPrefix('192.168.20.15', '192.168.10.0/24')).toBe(false);
      expect(ipMatchesPrefix('10.0.0.1', '0.0.0.0/0')).toBe(true);

      const routes = routerDevice.tables!.routingTable!;
      const bestMatchForHost = evaluateLpmRoute('192.168.20.99', routes);
      expect(bestMatchForHost?.prefix).toBe('192.168.20.0/24');

      const bestMatchForInternet = evaluateLpmRoute('1.1.1.1', routes);
      expect(bestMatchForInternet?.prefix).toBe('0.0.0.0/0');
    });
  });

  describe('3. Dynamic Filtering in Forwarding Tables', () => {
    it('asserts filtering MAC table by search input reduces displayed rows', () => {
      render(<ForwardingTablesView device={switchDevice} />);

      const filterInput = screen.getByTestId('mac-filter-input');
      expect(screen.getAllByTestId(/^mac-row-/)).toHaveLength(3);

      // Filter by "Fa0/1"
      fireEvent.change(filterInput, { target: { value: 'Fa0/1' } });
      expect(screen.getAllByTestId(/^mac-row-/)).toHaveLength(1);
      expect(screen.getByText('00:50:79:66:68:01')).toBeInTheDocument();
      expect(screen.queryByText('00:50:79:AA:BB:CC')).not.toBeInTheDocument();

      // Clear filter
      fireEvent.change(filterInput, { target: { value: '' } });
      expect(screen.getAllByTestId(/^mac-row-/)).toHaveLength(3);
    });

    it('asserts filtering ARP table by IP search input', () => {
      render(<ForwardingTablesView device={routerDevice} />);
      fireEvent.click(screen.getByTestId('subtab-arp'));

      const filterInput = screen.getByTestId('arp-filter-input');
      expect(screen.getAllByTestId(/^arp-row-/)).toHaveLength(2);

      fireEvent.change(filterInput, { target: { value: '192.168.20' } });
      expect(screen.getAllByTestId(/^arp-row-/)).toHaveLength(1);
      expect(screen.getByText('192.168.20.10')).toBeInTheDocument();
    });
  });

  describe('4. DeviceInspector Tab Integration', () => {
    it('asserts new tab "Tables" displays in DeviceInspector and shows active table count', () => {
      render(<DeviceInspector device={routerDevice} />);

      const tabTables = screen.getByTestId('tab-tables');
      expect(tabTables).toBeInTheDocument();
      // Router has 5 routing entries + 2 ARP entries = 7 total
      expect(screen.getByTestId('tables-count-badge')).toHaveTextContent('7');

      // Click "Tables" tab
      fireEvent.click(tabTables);
      expect(tabTables).toHaveClass('active');
      expect(screen.getByTestId('forwarding-tables-view')).toBeInTheDocument();
      expect(screen.getByTestId('routing-table')).toBeInTheDocument();
    });
  });

  describe('5. Libpcap 2.4 Binary Exporter Utility', () => {
    const mockSteps: SimulationStep[] = [
      {
        step: 1,
        title: 'ARP Request',
        source: 'pc1',
        target: 'sw1',
        packetLabel: 'ARP',
        result: 'delivered',
        explanation: 'Broadcast ARP request',
        pdu: {
          layer2: {
            srcMac: '00:50:79:66:68:01',
            dstMac: 'FF:FF:FF:FF:FF:FF',
            etherType: 'ARP'
          },
          layer3: {
            srcIp: '192.168.10.15',
            dstIp: '192.168.10.1',
            protocol: 'ARP'
          }
        }
      },
      {
        step: 2,
        title: 'HTTP Traffic',
        source: 'pc1',
        target: 'r1',
        packetLabel: 'HTTP SYN',
        result: 'delivered',
        vlanId: 10,
        explanation: 'Trunk traffic with 802.1Q header',
        pdu: {
          layer2: {
            srcMac: '00:50:79:66:68:01',
            dstMac: '00:0C:CF:88:11:01',
            etherType: '802.1Q',
            vlanId: 10
          },
          layer3: {
            srcIp: '192.168.10.15',
            dstIp: '10.0.0.1',
            protocol: 'TCP'
          },
          layer4: {
            srcPort: 49152,
            dstPort: 80,
            flags: ['SYN'],
            payloadSummary: 'HTTP Connection'
          }
        }
      }
    ];

    it('asserts PCAP exporter generates a valid binary header and non-empty Blob', () => {
      const binary = generatePcapBinary(mockSteps);
      expect(binary).toBeInstanceOf(Uint8Array);
      expect(binary.byteLength).toBeGreaterThan(100);

      // Verify Libpcap 2.4 Global Header
      const view = new DataView(binary.buffer);
      const magic = view.getUint32(0, true);
      const major = view.getUint16(4, true);
      const minor = view.getUint16(6, true);
      const snaplen = view.getUint32(16, true);
      const network = view.getUint32(20, true);

      expect(magic).toBe(0xa1b2c3d4);
      expect(major).toBe(2);
      expect(minor).toBe(4);
      expect(snaplen).toBe(65535);
      expect(network).toBe(1); // LINKTYPE_ETHERNET

      // Verify Blob creation
      const blob = createPcapBlob(binary);
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.size).toBe(binary.byteLength);
      expect(blob.type).toBe('application/vnd.tcpdump.pcap');
    });

    it('asserts exportScenarioPcap triggers download in browser DOM environment', () => {
      const clickSpy = vi.fn();
      const createObjectURLMock = vi.fn().mockReturnValue('blob:test-url');
      const revokeObjectURLMock = vi.fn();

      window.URL.createObjectURL = createObjectURLMock;
      window.URL.revokeObjectURL = revokeObjectURLMock;

      // Mock createElement for anchor
      const origCreateElement = document.createElement.bind(document);
      const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
        const el = origCreateElement(tagName);
        if (tagName.toLowerCase() === 'a') {
          el.click = clickSpy;
        }
        return el;
      });

      const blob = exportScenarioPcap('campus-01', mockSteps);
      expect(blob).toBeDefined();
      expect(blob.size).toBeGreaterThan(0);
      expect(clickSpy).toHaveBeenCalled();
      expect(createObjectURLMock).toHaveBeenCalled();

      createElementSpy.mockRestore();
    });

    it('asserts MAC and IPv4 parsing and checksum utilities calculate reliably', () => {
      const macBytes = parseMacToBytes('00:50:79:66:68:01');
      expect(macBytes).toEqual(new Uint8Array([0x00, 0x50, 0x79, 0x66, 0x68, 0x01]));

      const ciscoMac = parseMacToBytes('0050.7966.6801');
      expect(ciscoMac).toEqual(new Uint8Array([0x00, 0x50, 0x79, 0x66, 0x68, 0x01]));

      const ipBytes = parseIpv4ToBytes('192.168.10.15');
      expect(ipBytes).toEqual(new Uint8Array([192, 168, 10, 15]));

      const testData = new Uint8Array([0x45, 0x00, 0x00, 0x3c, 0x1c, 0x4d, 0x40, 0x00, 0x40, 0x06, 0x00, 0x00, 192, 168, 10, 15, 10, 0, 0, 1]);
      const checksum = computeInternetChecksum(testData);
      expect(checksum).toBeGreaterThan(0);
      expect(checksum).toBeLessThanOrEqual(0xffff);
    });
  });

  describe('6. PduInspector "Download Capture (.pcap)" Integration', () => {
    it('asserts Download Capture button is present in PduInspector and invokes download callback', () => {
      const onDownloadPcap = vi.fn();
      render(
        <PduInspector
          activeStep={mockStepsRef[0]}
          steps={mockStepsRef}
          onDownloadPcap={onDownloadPcap}
        />
      );

      const downloadBtn = screen.getByTestId('download-pcap-btn');
      expect(downloadBtn).toBeInTheDocument();
      expect(downloadBtn).toHaveTextContent('Download Capture (.pcap)');

      fireEvent.click(downloadBtn);
      expect(onDownloadPcap).toHaveBeenCalledTimes(1);
    });
  });

  describe('7. Campus LAN Sandbox Scenario Verification', () => {
    it('asserts Floor1-Access-SW and HQ-Core-Router in campusScenario have realistic tables', () => {
      const sw = campusScenario.devices.find((d) => d.id === 'sw1');
      const router = campusScenario.devices.find((d) => d.id === 'r1');

      expect(sw?.tables?.macTable).toBeDefined();
      expect(sw?.tables?.macTable!.length).toBeGreaterThanOrEqual(3);
      expect(sw?.tables?.macTable!.some((m) => m.type === 'STICKY')).toBe(true);

      expect(router?.tables?.routingTable).toBeDefined();
      expect(router?.tables?.arpTable).toBeDefined();
      expect(router?.tables?.routingTable!.some((r) => r.prefix === '0.0.0.0/0')).toBe(true);

      // Check step 3 has matchedRoutePrefix for default gateway
      const step3 = campusScenario.variants?.[0].steps.find((s) => s.step === 3);
      expect(step3?.matchedRoutePrefix).toBe('0.0.0.0/0');
    });
  });
});

const mockStepsRef: SimulationStep[] = [
  {
    step: 1,
    title: 'ARP Request',
    source: 'pc1',
    target: 'sw1',
    packetLabel: 'ARP',
    result: 'delivered',
    explanation: 'Broadcast ARP request',
    pdu: {
      layer2: {
        srcMac: '00:50:79:66:68:01',
        dstMac: 'FF:FF:FF:FF:FF:FF',
        etherType: 'ARP'
      },
      layer3: {
        srcIp: '192.168.10.15',
        dstIp: '192.168.10.1',
        protocol: 'ARP'
      }
    }
  }
];
