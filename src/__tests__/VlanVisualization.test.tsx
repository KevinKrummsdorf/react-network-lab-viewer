import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { TopologyCanvas } from '../components/TopologyCanvas';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { NetworkDevice, NetworkLink, SimulationStep, VlanDefinition, LabScenarioData } from '../types';

describe('Multi-VLAN Color-Coding & Visual 802.1Q Tagging', () => {
  const vlans: VlanDefinition[] = [
    { id: 10, name: 'Clients', color: '#38bdf8', subnet: '192.168.10.0/24' },
    { id: 20, name: 'Servers', color: '#34d399', subnet: '192.168.20.0/24' }
  ];

  const devices: NetworkDevice[] = [
    { id: 'r1', name: 'Core-Router', type: 'router', x: 20, y: 30 },
    { id: 'sw1', name: 'Dist-Switch', type: 'switch', x: 50, y: 30 },
    { id: 'pc1', name: 'Client-Alice', type: 'pc', x: 80, y: 20 },
    { id: 'pc2', name: 'Server-Web', type: 'server', x: 80, y: 50 }
  ];

  const links: NetworkLink[] = [
    {
      id: 'link-trunk',
      source: 'r1',
      target: 'sw1',
      cableType: 'fiber',
      standard: '1000BASE-SX',
      sourcePort: 'Gi0/0/0',
      targetPort: 'Gi0/1',
      status: 'up',
      vlanConfig: {
        mode: 'trunk',
        allowedVlans: [10, 20],
        nativeVlan: 1
      }
    },
    {
      id: 'link-vlan10',
      source: 'sw1',
      target: 'pc1',
      cableType: 'copper-straight',
      standard: '100BASE-TX',
      sourcePort: 'Fa0/1',
      targetPort: 'Eth0',
      status: 'up',
      vlanConfig: {
        mode: 'access',
        accessVlan: 10
      }
    },
    {
      id: 'link-vlan20',
      source: 'sw1',
      target: 'pc2',
      cableType: 'copper-straight',
      standard: '100BASE-TX',
      sourcePort: 'Fa0/2',
      targetPort: 'Eth0',
      status: 'up',
      vlanConfig: {
        mode: 'access',
        accessVlan: 20
      }
    }
  ];

  it('renders access port links with assigned VLAN accent strokes and LED rings', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        vlans={vlans}
        selectedDevice={null}
        onSelectDevice={() => {}}
      />
    );

    // Link 10 access accent stroke in VLAN 10 color (#38bdf8)
    const vlan10Accent = screen.getByTestId('vlan-accent-link-vlan10');
    expect(vlan10Accent).toBeInTheDocument();
    expect(vlan10Accent).toHaveAttribute('stroke', '#38bdf8');

    // Link 20 access accent stroke in VLAN 20 color (#34d399)
    const vlan20Accent = screen.getByTestId('vlan-accent-link-vlan20');
    expect(vlan20Accent).toBeInTheDocument();
    expect(vlan20Accent).toHaveAttribute('stroke', '#34d399');

    // LED VLAN accent rings
    const ledVlan10Src = screen.getByTestId('led-vlan-ring-src-link-vlan10');
    expect(ledVlan10Src).toHaveAttribute('stroke', '#38bdf8');
    const ledVlan20Src = screen.getByTestId('led-vlan-ring-src-link-vlan20');
    expect(ledVlan20Src).toHaveAttribute('stroke', '#34d399');

    // Port badge dots
    const portDot10 = screen.getByTestId('vlan-port-dot-src-link-vlan10');
    expect(portDot10).toHaveAttribute('fill', '#38bdf8');
  });

  it('renders 802.1Q trunk links with multi-strand dash segments and trunk midpoint badge', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        vlans={vlans}
        selectedDevice={null}
        onSelectDevice={() => {}}
      />
    );

    // Trunk multi-strand container & individual VLAN segments
    expect(screen.getByTestId('trunk-cables-link-trunk')).toBeInTheDocument();
    const trunkVlan10Strand = screen.getByTestId('trunk-segment-link-trunk-10');
    expect(trunkVlan10Strand).toHaveAttribute('stroke', '#38bdf8');
    const trunkVlan20Strand = screen.getByTestId('trunk-segment-link-trunk-20');
    expect(trunkVlan20Strand).toHaveAttribute('stroke', '#34d399');

    // Midpoint trunk badge
    const trunkBadge = screen.getByTestId('trunk-badge-link-trunk');
    expect(trunkBadge).toBeInTheDocument();
    expect(trunkBadge).toHaveTextContent('802.1Q: [10, 20]');
  });

  it('renders explicit visual 802.1Q VLAN tag badge on packet glyph when traveling over trunk', () => {
    const trunkStep: SimulationStep = {
      step: 1,
      title: 'Inter-VLAN Trunk Routing',
      source: 'r1',
      target: 'sw1',
      packetLabel: 'IP Frame',
      result: 'delivered',
      explanation: 'Traversing 802.1Q trunk link with VLAN 10 tag',
      vlanId: 10
    };

    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        vlans={vlans}
        selectedDevice={null}
        onSelectDevice={() => {}}
        activeStep={trunkStep}
        animationProgress={0.5}
        isPacketAnimating={true}
      />
    );

    // Explicit 802.1Q tag badge should be visible on trunk
    const tagBadge = screen.getByTestId('packet-8021q-tag-badge');
    expect(tagBadge).toBeInTheDocument();
    expect(tagBadge).toHaveTextContent('[VLAN 10]');

    // Untagged badge should NOT be present on trunk
    expect(screen.queryByTestId('packet-untagged-badge')).toBeNull();
  });

  it('renders untagged state indicator when frame exits an access port link', () => {
    const accessStep: SimulationStep = {
      step: 2,
      title: 'Edge Access Delivery',
      source: 'sw1',
      target: 'pc1',
      packetLabel: 'HTTP Echo',
      result: 'delivered',
      explanation: 'Forwarding untagged frame through access port Fa0/1'
    };

    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        vlans={vlans}
        selectedDevice={null}
        onSelectDevice={() => {}}
        activeStep={accessStep}
        animationProgress={0.5}
        isPacketAnimating={true}
      />
    );

    // Untagged indicator should be present on access link
    const untaggedBadge = screen.getByTestId('packet-untagged-badge');
    expect(untaggedBadge).toBeInTheDocument();
    expect(untaggedBadge).toHaveTextContent('[Untagged]');

    // 802.1Q tag badge should NOT be present on access port
    expect(screen.queryByTestId('packet-8021q-tag-badge')).toBeNull();
  });

  it('allows toggling VLAN legend overlay and isolating VLAN broadcast domains', () => {
    const onFilterChange = vi.fn();

    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        vlans={vlans}
        selectedDevice={null}
        onSelectDevice={() => {}}
        onVlanFilterChange={onFilterChange}
      />
    );

    // Legend toggle button should be present
    const toggleBtn = screen.getByTestId('vlan-legend-toggle');
    expect(toggleBtn).toBeInTheDocument();
    expect(toggleBtn).toHaveTextContent('VLANs');

    // Panel is initially closed
    expect(screen.queryByTestId('vlan-legend-panel')).toBeNull();

    // Click toggle to open panel
    fireEvent.click(toggleBtn);
    expect(screen.getByTestId('vlan-legend-panel')).toBeInTheDocument();

    // Verify VLAN items in legend
    expect(screen.getByTestId('vlan-filter-10')).toHaveTextContent('VLAN 10');
    expect(screen.getByTestId('vlan-filter-10')).toHaveTextContent('Clients');
    expect(screen.getByTestId('vlan-filter-20')).toHaveTextContent('VLAN 20');
    expect(screen.getByTestId('vlan-filter-20')).toHaveTextContent('Servers');

    // Filter by VLAN 10
    fireEvent.click(screen.getByTestId('vlan-filter-10'));
    expect(onFilterChange).toHaveBeenCalledWith(10);
  });

  it('highlights matching broadcast domain and dims non-member links and devices when filtered', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        vlans={vlans}
        selectedDevice={null}
        onSelectDevice={() => {}}
        activeVlanFilter={10}
      />
    );

    // Link in VLAN 10 (access port Fa0/1 and trunk) should be highlighted
    const linkGroupVlan10 = screen.getByTestId('link-group-link-vlan10');
    expect(linkGroupVlan10).toHaveClass('is-vlan-highlighted');
    expect(linkGroupVlan10).toHaveStyle({ opacity: '1' });

    // Link in VLAN 20 should be dimmed
    const linkGroupVlan20 = screen.getByTestId('link-group-link-vlan20');
    expect(linkGroupVlan20).toHaveClass('is-vlan-dimmed');
    expect(linkGroupVlan20).toHaveStyle({ opacity: '0.15' });

    // Device in VLAN 10 (pc1) has full opacity; Device only in VLAN 20 (pc2) is dimmed
    const devNodePc1 = screen.getByTestId('device-node-pc1');
    expect(devNodePc1).toHaveStyle({ opacity: '1' });

    const devNodePc2 = screen.getByTestId('device-node-pc2');
    expect(devNodePc2).toHaveClass('is-vlan-dimmed');
    expect(devNodePc2).toHaveStyle({ opacity: '0.25' });
  });

  it('preserves backward compatibility when scenario defines no VLAN attributes', () => {
    const legacyLinks: NetworkLink[] = [
      {
        id: 'legacy-link-1',
        source: 'r1',
        target: 'sw1',
        cableType: 'copper-straight',
        status: 'up'
      }
    ];

    const legacyStep: SimulationStep = {
      step: 1,
      title: 'Standard Traffic',
      source: 'r1',
      target: 'sw1',
      packetLabel: 'Generic Frame',
      result: 'delivered',
      explanation: 'No VLAN config'
    };

    render(
      <TopologyCanvas
        devices={devices.slice(0, 2)}
        links={legacyLinks}
        selectedDevice={null}
        onSelectDevice={() => {}}
        activeStep={legacyStep}
        animationProgress={0.5}
        isPacketAnimating={true}
      />
    );

    // No VLAN legend overlay button when no vlans defined
    expect(screen.queryByTestId('vlan-overlay-root')).toBeNull();

    // No trunk strands or access VLAN accent strokes
    expect(screen.queryByTestId('trunk-cables-legacy-link-1')).toBeNull();
    expect(screen.queryByTestId('vlan-accent-legacy-link-1')).toBeNull();

    // Standard cable path remains intact
    const standardCable = screen.getByTestId('link-legacy-link-1');
    expect(standardCable).toHaveClass('rnlv-cable-copper-straight');

    // No 802.1Q badge and no untagged badge clutter
    expect(screen.queryByTestId('packet-8021q-tag-badge')).toBeNull();
    expect(screen.queryByTestId('packet-untagged-badge')).toBeNull();
  });

  it('integrates seamlessly with NetworkLabPlayer end-to-end', () => {
    const vlanScenarioData: LabScenarioData = {
      id: 'vlan-test-lab',
      title: 'Multi-VLAN Enterprise Lab',
      description: 'Testing VLAN tagging and trunking',
      devices: devices,
      links: links,
      vlans: vlans,
      steps: [
        {
          step: 1,
          title: 'VLAN 10 Packet Transit',
          source: 'r1',
          target: 'sw1',
          packetLabel: 'HTTP-V10',
          result: 'delivered',
          explanation: 'Traversing 802.1Q Trunk',
          vlanId: 10
        }
      ]
    };

    render(<NetworkLabPlayer scenario={vlanScenarioData} />);

    // Renders title
    expect(screen.getByText('Multi-VLAN Enterprise Lab')).toBeInTheDocument();

    // VLAN Legend toggle is visible in the player
    expect(screen.getByTestId('vlan-legend-toggle')).toBeInTheDocument();

    // Both access accents and trunk are rendered
    expect(screen.getByTestId('vlan-accent-link-vlan10')).toBeInTheDocument();
    expect(screen.getByTestId('trunk-cables-link-trunk')).toBeInTheDocument();
  });
});
