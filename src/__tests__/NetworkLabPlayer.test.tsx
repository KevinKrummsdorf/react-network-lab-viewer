import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { LabScenarioData } from '../types';

describe('NetworkLabPlayer Component Integration', () => {
  const scenarioObj: LabScenarioData = {
    id: 'integration-lab',
    title: 'Integrated Enterprise Core',
    devices: [
      {
        id: 'r1',
        name: 'Edge-Router',
        type: 'router',
        x: 30,
        y: 40,
        configs: [{ title: 'running-config', content: 'interface GigabitEthernet0/0/0\n ip address 10.0.0.1 255.255.255.0' }]
      },
      { id: 'mls1', name: 'Core-Switch', type: 'multilayer-switch', x: 70, y: 40 }
    ],
    links: [
      {
        id: 'link-core',
        source: 'r1',
        target: 'mls1',
        cableType: 'copper-straight',
        sourcePort: 'Gi0/0/0',
        targetPort: 'Gi1/0/1'
      }
    ]
  };

  it('renders correctly when passed a typed JS object', () => {
    render(<NetworkLabPlayer scenario={scenarioObj} />);
    expect(screen.getByText('Integrated Enterprise Core')).toBeInTheDocument();
    expect(screen.getByText('Edge-Router')).toBeInTheDocument();
    expect(screen.getByText('Core-Switch')).toBeInTheDocument();
  });

  it('renders correctly when passed a raw JSON string', () => {
    const rawJson = JSON.stringify(scenarioObj);
    render(<NetworkLabPlayer scenario={rawJson} />);
    expect(screen.getByText('Integrated Enterprise Core')).toBeInTheDocument();
  });

  it('renders error display when passed invalid schema or malformed JSON', () => {
    render(<NetworkLabPlayer scenario="{ invalid_json: true " />);
    expect(screen.getByTestId('rnlv-error-display')).toBeInTheDocument();
    expect(screen.getByText(/Invalid JSON syntax/)).toBeInTheDocument();
  });

  it('updates Device Inspector CLI when node is selected', () => {
    const onDeviceSelect = vi.fn();
    render(<NetworkLabPlayer scenario={scenarioObj} onDeviceSelect={onDeviceSelect} />);

    const r1Node = screen.getByTestId('device-node-r1');
    fireEvent.click(r1Node);

    expect(onDeviceSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }));
    expect(screen.getByTestId('device-inspector-name')).toHaveTextContent('Edge-Router');
    expect(screen.getByText(/interface GigabitEthernet0\/0\/0/)).toBeInTheDocument();
  });

  it('supports node dragging and updates position', () => {
    const onDeviceMove = vi.fn();
    render(<NetworkLabPlayer scenario={scenarioObj} onDeviceMove={onDeviceMove} />);

    const canvas = screen.getByTestId('topology-canvas');
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({
      width: 1000,
      height: 800,
      top: 0,
      left: 0,
      bottom: 800,
      right: 1000,
      x: 0,
      y: 0,
      toJSON: () => {}
    });

    const r1Node = screen.getByTestId('device-node-r1');

    // Start drag
    fireEvent(r1Node, new MouseEvent('pointerdown', { button: 0, clientX: 300, clientY: 320, bubbles: true }));

    // Move pointer on canvas or node
    fireEvent(r1Node, new MouseEvent('pointermove', { clientX: 400, clientY: 400, bubbles: true }));

    expect(onDeviceMove).toHaveBeenCalledWith('r1', expect.any(Number), expect.any(Number));

    // End drag
    fireEvent(r1Node, new MouseEvent('pointerup', { bubbles: true }));
  });
});

