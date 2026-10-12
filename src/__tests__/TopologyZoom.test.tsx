import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { TopologyCanvas } from '../components/TopologyCanvas';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { NetworkDevice, NetworkLink } from '../types';

describe('TopologyCanvas Zoom & Pan Feature', () => {
  const mockDevices: NetworkDevice[] = [
    { id: 'sw1', name: 'Switch-1', type: 'switch', x: 20, y: 30 },
    { id: 'r1', name: 'Router-1', type: 'router', x: 60, y: 30 }
  ];

  const mockLinks: NetworkLink[] = [
    { id: 'link1', source: 'sw1', target: 'r1', cableType: 'copper-straight' }
  ];

  it('renders zoom controls toolbar with 100% initial zoom level', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    expect(screen.getByTestId('zoom-toolbar')).toBeInTheDocument();
    expect(screen.getByTestId('zoom-in-btn')).toBeInTheDocument();
    expect(screen.getByTestId('zoom-out-btn')).toBeInTheDocument();
    expect(screen.getByTestId('zoom-reset-btn')).toBeInTheDocument();
    expect(screen.getByTestId('zoom-level-indicator')).toHaveTextContent('100%');
  });

  it('increases zoom level when clicking zoom-in button', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const zoomInBtn = screen.getByTestId('zoom-in-btn');
    const indicator = screen.getByTestId('zoom-level-indicator');

    fireEvent.click(zoomInBtn);
    expect(indicator).toHaveTextContent('125%');

    fireEvent.click(zoomInBtn);
    expect(indicator).toHaveTextContent('150%');

    const viewport = screen.getByTestId('canvas-viewport');
    expect(viewport.style.transform).toContain('scale(1.5)');
  });

  it('decreases zoom level when clicking zoom-out button', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const zoomOutBtn = screen.getByTestId('zoom-out-btn');
    const indicator = screen.getByTestId('zoom-level-indicator');

    fireEvent.click(zoomOutBtn);
    expect(indicator).toHaveTextContent('75%');

    const viewport = screen.getByTestId('canvas-viewport');
    expect(viewport.style.transform).toContain('scale(0.75)');
  });

  it('resets zoom level to 100% when clicking reset button or zoom-level indicator', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const zoomInBtn = screen.getByTestId('zoom-in-btn');
    const resetBtn = screen.getByTestId('zoom-reset-btn');
    const indicator = screen.getByTestId('zoom-level-indicator');

    fireEvent.click(zoomInBtn);
    fireEvent.click(zoomInBtn);
    expect(indicator).toHaveTextContent('150%');

    fireEvent.click(resetBtn);
    expect(indicator).toHaveTextContent('100%');

    const viewport = screen.getByTestId('canvas-viewport');
    expect(viewport.style.transform).toContain('scale(1)');

    // Clicking indicator itself also resets
    fireEvent.click(zoomInBtn);
    expect(indicator).toHaveTextContent('125%');
    fireEvent.click(indicator);
    expect(indicator).toHaveTextContent('100%');
  });

  it('supports wheel zoom event on canvas container', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const canvas = screen.getByTestId('topology-canvas');
    const indicator = screen.getByTestId('zoom-level-indicator');

    // Wheel zoom in (negative deltaY)
    fireEvent.wheel(canvas, { deltaY: -100, clientX: 200, clientY: 200 });
    expect(indicator).not.toHaveTextContent('100%');

    // Reset via double click
    fireEvent.doubleClick(canvas);
    expect(indicator).toHaveTextContent('100%');
  });

  it('handles background canvas panning without dragging devices', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const canvas = screen.getByTestId('topology-canvas');

    // Pointer down on canvas background
    fireEvent(canvas, new MouseEvent('pointerdown', { button: 0, clientX: 100, clientY: 100, bubbles: true }));
    expect(canvas).toHaveClass('is-panning');

    // Pointer move pans the viewport
    fireEvent(window, new MouseEvent('pointermove', { clientX: 150, clientY: 130, bubbles: true }));

    const viewport = screen.getByTestId('canvas-viewport');
    expect(viewport.style.transform).toContain('translate(50px, 30px)');

    // Pointer up ends panning
    fireEvent(window, new MouseEvent('pointerup', { bubbles: true }));
    expect(canvas).not.toHaveClass('is-panning');
  });

  it('translates device drag accurately with zoom factor', () => {
    const handleMove = vi.fn();
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
        onDeviceMove={handleMove}
      />
    );

    const node = screen.getByTestId('device-node-sw1');

    // Pointer down on device node
    fireEvent.pointerDown(node, { button: 0, clientX: 100, clientY: 100 });

    // Drag 100px on X
    fireEvent.pointerMove(window, { clientX: 200, clientY: 100 });
    expect(handleMove).toHaveBeenCalled();

    fireEvent.pointerUp(node);
  });

  it('renders localized button tooltips for German language', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
        language="de"
      />
    );

    expect(screen.getByTestId('zoom-in-btn')).toHaveAttribute('title', 'Vergrößern');
    expect(screen.getByTestId('zoom-out-btn')).toHaveAttribute('title', 'Verkleinern');
    expect(screen.getByTestId('zoom-reset-btn')).toHaveAttribute('title', 'Zoom zurücksetzen (100%)');
  });

  it('enforces vectorEffect non-scaling-stroke and butt linecap on SVG cables and badge pills', () => {
    const customLinks: NetworkLink[] = [
      { id: 'link-serial', source: 'sw1', target: 'r1', cableType: 'serial', standard: 'Serial-V35', sourcePort: 'Se0/1', targetPort: 'Se0/0' }
    ];

    render(
      <TopologyCanvas
        devices={mockDevices}
        links={customLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
        zoom={2.0}
      />
    );

    // Cable line assertions
    const cableLine = screen.getByTestId('link-link-serial');
    expect(cableLine).toHaveAttribute('vector-effect', 'non-scaling-stroke');
    expect(cableLine).toHaveAttribute('stroke-linecap', 'butt');

    // LED dots assertions
    const ledSrc = screen.getByTestId('led-src-link-serial');
    expect(ledSrc).toHaveAttribute('vector-effect', 'non-scaling-stroke');

    // Badge pill rect assertion
    const portGroup = screen.getByTestId('port-src-group-link-serial');
    const portRect = portGroup.querySelector('rect');
    expect(portRect).toHaveAttribute('vector-effect', 'non-scaling-stroke');

    // Standard badge inverted scale assertion: scale(1 / 2) = scale(0.5)
    const stdGroup = screen.getByTestId('standard-badge-link-serial');
    expect(stdGroup.getAttribute('transform')).toContain('scale(0.5)');
    expect(portGroup.getAttribute('transform')).toContain('scale(0.5)');
  });

  it('clamps zoom strictly between min 0.5x and max 3.0x', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const zoomOutBtn = screen.getByTestId('zoom-out-btn');
    const zoomInBtn = screen.getByTestId('zoom-in-btn');
    const indicator = screen.getByTestId('zoom-level-indicator');

    // Zoom out past min
    fireEvent.click(zoomOutBtn); // 75%
    fireEvent.click(zoomOutBtn); // 50%
    fireEvent.click(zoomOutBtn); // clamped to 50%
    expect(indicator).toHaveTextContent('50%');
    expect(zoomOutBtn).toBeDisabled();

    // Zoom in past max
    for (let i = 0; i < 15; i++) {
      fireEvent.click(zoomInBtn);
    }
    expect(indicator).toHaveTextContent('300%');
    expect(zoomInBtn).toBeDisabled();
  });

  it('supports keyboard zoom hotkeys (Ctrl + +, Ctrl + -, Ctrl + 0)', () => {
    render(
      <TopologyCanvas
        devices={mockDevices}
        links={mockLinks}
        selectedDevice={null}
        onSelectDevice={vi.fn()}
      />
    );

    const indicator = screen.getByTestId('zoom-level-indicator');

    // Ctrl + '+' zoom in
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    expect(indicator).toHaveTextContent('125%');

    // Ctrl + '-' zoom out
    fireEvent.keyDown(window, { key: '-', ctrlKey: true });
    expect(indicator).toHaveTextContent('100%');

    // Zoom in then Ctrl + '0' to reset
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    expect(indicator).toHaveTextContent('150%');

    fireEvent.keyDown(window, { key: '0', ctrlKey: true });
    expect(indicator).toHaveTextContent('100%');
  });

  it('renders integrated zoom controls on SimulationBar and syncs with NetworkLabPlayer', () => {
    const scenario = {
      id: 'zoom-lab',
      title: 'Zoom Architecture Test',
      devices: mockDevices,
      links: mockLinks
    };

    render(<NetworkLabPlayer scenario={scenario} />);

    // Top simulation bar zoom controls
    expect(screen.getByTestId('sim-zoom-controls')).toBeInTheDocument();
    expect(screen.getByTestId('sim-zoom-level')).toHaveTextContent('100%');

    // Click zoom in on top bar
    fireEvent.click(screen.getByTestId('sim-zoom-in-btn'));
    expect(screen.getByTestId('sim-zoom-level')).toHaveTextContent('125%');
    expect(screen.getByTestId('zoom-level-indicator')).toHaveTextContent('125%');

    // Click reset 1:1 on top bar
    fireEvent.click(screen.getByTestId('sim-zoom-reset-btn'));
    expect(screen.getByTestId('sim-zoom-level')).toHaveTextContent('100%');
    expect(screen.getByTestId('zoom-level-indicator')).toHaveTextContent('100%');
  });
});
