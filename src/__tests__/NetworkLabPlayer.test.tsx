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

  it('allows switching playback speed including 0.5x slow-motion', () => {
    render(<NetworkLabPlayer scenario={scenarioObj} />);

    const speed05Btn = screen.getByTestId('speed-0-5x-btn');
    const speed1Btn = screen.getByTestId('speed-1x-btn');
    const speed2Btn = screen.getByTestId('speed-2x-btn');

    expect(speed1Btn).toHaveClass('active');
    expect(speed05Btn).not.toHaveClass('active');

    // Switch to 0.5x slow-motion
    fireEvent.click(speed05Btn);
    expect(speed05Btn).toHaveClass('active');
    expect(speed1Btn).not.toHaveClass('active');

    // Switch to 2x fast
    fireEvent.click(speed2Btn);
    expect(speed2Btn).toHaveClass('active');
    expect(speed05Btn).not.toHaveClass('active');
  });

  it('toggles clean full-screen mode on click and exits on Escape key', () => {
    render(<NetworkLabPlayer scenario={scenarioObj} />);

    const root = screen.getByTestId('rnlv-root');
    const fullscreenBtn = screen.getByTestId('fullscreen-btn');

    expect(root).not.toHaveClass('rnlv-fullscreen');
    expect(fullscreenBtn).toHaveTextContent('Fullscreen');

    // Enter full-screen
    fireEvent.click(fullscreenBtn);
    expect(root).toHaveClass('rnlv-fullscreen');
    expect(fullscreenBtn).toHaveTextContent('Exit Fullscreen');

    // Press Escape key to exit full-screen
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(root).not.toHaveClass('rnlv-fullscreen');
    expect(fullscreenBtn).toHaveTextContent('Fullscreen');
  });

  it('switches between English and German via flag dropdown', () => {
    const onLanguageChange = vi.fn();
    render(<NetworkLabPlayer scenario={scenarioObj} onLanguageChange={onLanguageChange} />);

    // Default English
    expect(screen.getByTestId('play-step-btn')).toHaveTextContent('Start Simulation');
    expect(screen.getByTestId('fullscreen-btn')).toHaveTextContent('Fullscreen');
    expect(screen.getByTestId('reset-btn')).toHaveTextContent('Reset');
    expect(screen.getByTestId('language-dropdown-btn')).toHaveTextContent('EN');

    // Open language dropdown
    const langBtn = screen.getByTestId('language-dropdown-btn');
    fireEvent.click(langBtn);

    expect(screen.getByTestId('language-menu')).toBeInTheDocument();
    expect(screen.getByTestId('lang-option-de')).toHaveTextContent('Deutsch');

    // Select German
    fireEvent.click(screen.getByTestId('lang-option-de'));

    expect(onLanguageChange).toHaveBeenCalledWith('de');
    expect(screen.getByTestId('language-dropdown-btn')).toHaveTextContent('DE');
    expect(screen.getByTestId('play-step-btn')).toHaveTextContent('Simulation starten');
    expect(screen.getByTestId('fullscreen-btn')).toHaveTextContent('Vollbild');
    expect(screen.getByTestId('reset-btn')).toHaveTextContent('Zurücksetzen');
    expect(screen.getByTestId('device-inspector')).toHaveTextContent('Geräte-CLI-Inspektor');

    // Switch back to English
    fireEvent.click(langBtn);
    fireEvent.click(screen.getByTestId('lang-option-en'));
    expect(screen.getByTestId('language-dropdown-btn')).toHaveTextContent('EN');
    expect(screen.getByTestId('play-step-btn')).toHaveTextContent('Start Simulation');
  });

  it('allows the user to interactively drag the resizer to adjust inspector width', () => {
    render(<NetworkLabPlayer scenario={scenarioObj} />);

    const resizer = screen.getByTestId('inspector-resizer');
    const inspector = screen.getByTestId('device-inspector');

    expect(inspector).toHaveStyle({ width: '480px' });

    // Drag handle leftwards by 80px (increasing width)
    fireEvent(resizer, new MouseEvent('pointerdown', { button: 0, clientX: 600, bubbles: true }));
    fireEvent(window, new MouseEvent('pointermove', { clientX: 520, bubbles: true }));
    fireEvent(window, new MouseEvent('pointerup', { bubbles: true }));

    // New width = 480 + (600 - 520) = 560px
    expect(inspector).toHaveStyle({ width: '560px' });
  });
});

