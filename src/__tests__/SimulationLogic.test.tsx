import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

  it('progresses through steps, updates cable to err-disabled, and appends syslog', () => {
    render(<NetworkLabPlayer scenario={scenarioWithSteps} />);

    // Initially link is up
    const linkLine = screen.getByTestId('link-link-sec');
    expect(linkLine).not.toHaveClass('rnlv-cable-err-disabled');

    // Click Play to advance to Step 1
    const playBtn = screen.getByTestId('play-step-btn');
    fireEvent.click(playBtn);

    expect(screen.getByTestId('sim-banner')).toHaveTextContent('Step 1: ARP Request from Rogue PC');
    expect(screen.getByTestId('active-packet-pulse')).toBeInTheDocument();

    // Advance to Step 2 (Violation)
    fireEvent.click(playBtn);

    expect(screen.getByTestId('sim-banner')).toHaveTextContent('Step 2: Port Security Violation Triggered');
    expect(linkLine).toHaveClass('rnlv-cable-err-disabled');

    // Select SW1 and verify console syslog
    const swNode = screen.getByTestId('device-node-sw1');
    fireEvent.click(swNode);

    const syslogPanel = screen.getByTestId('device-syslog-panel');
    expect(syslogPanel).toHaveTextContent('%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/2');
  });

  it('resets simulation cleanly', () => {
    render(<NetworkLabPlayer scenario={scenarioWithSteps} />);

    const playBtn = screen.getByTestId('play-step-btn');
    const resetBtn = screen.getByTestId('reset-btn');

    // Initially reset is disabled
    expect(resetBtn).toBeDisabled();

    // Advance 1 step
    fireEvent.click(playBtn);
    expect(resetBtn).not.toBeDisabled();

    // Reset
    fireEvent.click(resetBtn);
    expect(resetBtn).toBeDisabled();
    expect(screen.queryByTestId('active-packet-pulse')).not.toBeInTheDocument();
  });
});
