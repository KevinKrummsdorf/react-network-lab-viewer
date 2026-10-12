import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { TopologyCanvas } from '../components/TopologyCanvas';
import { NetworkDevice, NetworkLink } from '../types';

describe('TopologyCanvas Cable & Badge Rendering', () => {
  const devices: NetworkDevice[] = [
    { id: 'r1', name: 'R1', type: 'router', x: 20, y: 30 },
    { id: 'sw1', name: 'SW1', type: 'switch', x: 50, y: 30 },
    { id: 'pc1', name: 'PC1', type: 'pc', x: 80, y: 30 }
  ];

  const links: NetworkLink[] = [
    {
      id: 'link-fiber',
      source: 'r1',
      target: 'sw1',
      cableType: 'fiber',
      standard: '1000BASE-SX',
      sourcePort: 'Gi0/0/0',
      targetPort: 'Gi0/1',
      status: 'up'
    },
    {
      id: 'link-copper',
      source: 'sw1',
      target: 'pc1',
      cableType: 'copper-straight',
      standard: '100BASE-TX',
      sourcePort: 'Fa0/1',
      targetPort: 'Eth0',
      status: 'err-disabled'
    }
  ];

  it('renders all cable lines with appropriate CSS classes', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        selectedDevice={null}
        onSelectDevice={() => {}}
      />
    );

    const fiberLink = screen.getByTestId('link-link-fiber');
    expect(fiberLink).toHaveClass('rnlv-cable-fiber');

    const copperLink = screen.getByTestId('link-link-copper');
    expect(copperLink).toHaveClass('rnlv-cable-copper-straight');
    expect(copperLink).toHaveClass('rnlv-cable-err-disabled');
  });

  it('renders port badges and standard badges correctly', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        selectedDevice={null}
        onSelectDevice={() => {}}
      />
    );

    // Port labels
    expect(screen.getByTestId('port-src-link-fiber')).toHaveTextContent('Gi0/0/0');
    expect(screen.getByTestId('port-tgt-link-fiber')).toHaveTextContent('Gi0/1');
    expect(screen.getByTestId('port-src-link-copper')).toHaveTextContent('Fa0/1');
    expect(screen.getByTestId('port-tgt-link-copper')).toHaveTextContent('Eth0');

    // Link standard badges
    expect(screen.getByTestId('standard-badge-link-fiber')).toHaveTextContent('1000BASE-SX');
    expect(screen.getByTestId('standard-badge-link-copper')).toHaveTextContent('100BASE-TX');
  });

  it('renders link LEDs with status classes', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        selectedDevice={null}
        onSelectDevice={() => {}}
      />
    );

    const upLed = screen.getByTestId('led-src-link-fiber');
    expect(upLed).toHaveClass('rnlv-led-up');

    const errDisabledLed = screen.getByTestId('led-src-link-copper');
    expect(errDisabledLed).toHaveClass('rnlv-led-err-disabled');
  });

  it('renders standard and port badges with compact font sizes and background pills', () => {
    render(
      <TopologyCanvas
        devices={devices}
        links={links}
        selectedDevice={null}
        onSelectDevice={() => {}}
      />
    );

    const portBadge = screen.getByTestId('port-src-link-fiber');
    expect(portBadge).toHaveStyle({ fontSize: '8.5px', fontWeight: '500' });

    const standardBadge = screen.getByTestId('standard-badge-link-fiber');
    const pill = standardBadge.querySelector('rect');
    expect(pill).toHaveClass('rnlv-badge-pill');
    expect(pill).toHaveAttribute('rx', '3');
    expect(pill).toHaveAttribute('ry', '3');
  });
});

