import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { LabScenarioData } from '../types';

describe('Simulation Logic & State Progression', () => {
  const scenarioWithSteps: LabScenarioData = {
    id: 'port-security-test',
    title: 'Port-Security Violation Lab',
    devices: [
      { id: 'sw1', name: 'Switch-1', type: 'switch', x: 40, y: 50 },
      { id: 'pc1', name: 'Rogue-PC', type: 'pc', x: 80, y: 50 }
    ],
    links: [
      {
        id: 'link-sec',
        source: 'sw1',
        target: 'pc1',
        cableType: 'copper-straight',
        sourcePort: 'Fa0/2',
        targetPort: 'Eth0',
        status: 'up'
      }
    ],
    steps: [
      {
        step: 1,
        title: 'ARP Request from Rogue PC',
        source: 'pc1',
        target: 'sw1',
        packetLabel: 'ARP Req',
        result: 'delivered',
        explanation: 'Packet received on access port Fa0/2 with unauthorized MAC.'
      },
      {
        step: 2,
        title: 'Port Security Violation Triggered',
        source: 'sw1',
        target: 'pc1',
        packetLabel: 'Security Drop',
        result: 'dropped',
        explanation: 'Port-Security violation occurred on Fa0/2. Transitioning to err-disabled.',
        affectedLinkId: 'link-sec',
        newLinkStatus: 'err-disabled',
        consoleLog: {
          deviceId: 'sw1',
          message: '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/2, putting Fa0/2 in err-disable state'
        }
      }
    ]
  };

  it('progresses through steps, updates cable to err-disabled, and appends syslog upon arrival', async () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={scenarioWithSteps} />);

    // Initially link is up
    const linkLine = screen.getByTestId('link-link-sec');
    expect(linkLine).not.toHaveClass('rnlv-cable-err-disabled');

    // Click Play to advance to Step 1
    const playBtn = screen.getByTestId('play-step-btn');
    fireEvent.click(playBtn);

    // During transit: packet envelope is visible
    expect(screen.getByTestId('active-packet-pulse')).toBeInTheDocument();
    expect(screen.getByTestId('packet-envelope')).toBeInTheDocument();

    // Fast-forward animation to completion (1.4s)
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // Destination arrival marker is triggered with delivered checkmark
    expect(screen.getByTestId('dest-arrival-marker')).toBeInTheDocument();
    expect(screen.getByTestId('dest-icon-delivered')).toBeInTheDocument();
    expect(screen.getByTestId('sim-banner')).toHaveTextContent('Step 1: ARP Request from Rogue PC');

    // Advance to Step 2 (Violation Drop)
    fireEvent.click(playBtn);

    // During transit of step 2
    expect(screen.getByTestId('packet-envelope')).toBeInTheDocument();

    // Fast-forward animation of step 2 to completion
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId('sim-banner')).toHaveTextContent('Step 2: Port Security Violation Triggered');
    expect(linkLine).toHaveClass('rnlv-cable-err-disabled');
    expect(screen.getByTestId('dest-arrival-marker')).toBeInTheDocument();
    expect(screen.getByTestId('dest-icon-dropped')).toBeInTheDocument();

    // Select SW1 and verify console syslog
    const swNode = screen.getByTestId('device-node-sw1');
    fireEvent.click(swNode);

    const syslogPanel = screen.getByTestId('device-syslog-panel');
    expect(syslogPanel).toHaveTextContent('%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/2');

    vi.useRealTimers();
  });

  it('resets simulation cleanly and cancels ongoing animation', () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={scenarioWithSteps} />);

    const playBtn = screen.getByTestId('play-step-btn');
    const resetBtn = screen.getByTestId('reset-btn');

    // Initially reset is disabled
    expect(resetBtn).toBeDisabled();

    // Advance 1 step
    fireEvent.click(playBtn);
    expect(resetBtn).not.toBeDisabled();
    expect(screen.getByTestId('packet-envelope')).toBeInTheDocument();

    // Reset immediately during animation
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();
    expect(screen.queryByTestId('active-packet-pulse')).not.toBeInTheDocument();
    expect(screen.queryByTestId('packet-envelope')).not.toBeInTheDocument();

    vi.useRealTimers();
  });

  it('updates packet position dynamically when a device is dragged during transit', () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={scenarioWithSteps} />);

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

    // Advance to Step 1 (pc1 to sw1)
    const playBtn = screen.getByTestId('play-step-btn');
    fireEvent.click(playBtn);

    const packetEnvelope = screen.getByTestId('packet-envelope');
    expect(packetEnvelope).toBeInTheDocument();

    // Drag sw1 node
    const swNode = screen.getByTestId('device-node-sw1');
    fireEvent(swNode, new MouseEvent('pointerdown', { button: 0, clientX: 400, clientY: 400, bubbles: true }));
    fireEvent(swNode, new MouseEvent('pointermove', { clientX: 200, clientY: 200, bubbles: true }));

    // Packet envelope is still rendered and seamlessly attached
    expect(screen.getByTestId('packet-envelope')).toBeInTheDocument();

    vi.useRealTimers();
  });
});
