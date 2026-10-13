import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { LabScenarioData } from '../types';

describe('Attack-Mode vs. Defense-Mode (Simulation Variants)', () => {
  const dualModeScenario: LabScenarioData = {
    id: 'attack-defense-lab',
    title: 'Dual-Mode Port-Security Lab',
    defaultVariant: 'vulnerable',
    devices: [
      {
        id: 'sw1',
        name: 'Access-SW1',
        type: 'switch',
        x: 40,
        y: 50,
        configs: [{ title: 'running-config', content: 'interface Fa0/1\n switchport mode access' }]
      },
      {
        id: 'pc1',
        name: 'Alice-PC',
        type: 'pc',
        x: 80,
        y: 30
      },
      {
        id: 'pc2',
        name: 'Attacker-PC',
        type: 'pc',
        x: 80,
        y: 70
      }
    ],
    links: [
      {
        id: 'link-alice',
        source: 'sw1',
        target: 'pc1',
        cableType: 'copper-straight',
        sourcePort: 'Fa0/1',
        targetPort: 'Eth0',
        status: 'up'
      },
      {
        id: 'link-attacker',
        source: 'sw1',
        target: 'pc2',
        cableType: 'copper-straight',
        sourcePort: 'Fa0/2',
        targetPort: 'Eth0',
        status: 'up'
      }
    ],
    variants: [
      {
        id: 'vulnerable',
        label: 'Ungehärtet (Attack Flow)',
        description: 'No port-security enforced: spoofed frames pass freely.',
        badgeText: 'POLICY: UNRESTRICTED',
        deviceOverrides: [
          {
            deviceId: 'sw1',
            configs: [
              {
                title: 'show port-security',
                content: 'Port Security is disabled'
              }
            ],
            initialState: [
              {
                command: 'show port-security interface Fa0/2',
                output: 'Port Security: Disabled'
              }
            ]
          }
        ],
        steps: [
          {
            step: 1,
            title: 'Alice Transmits Baseline ARP',
            source: 'pc1',
            target: 'sw1',
            packetLabel: 'ARP Req',
            result: 'delivered',
            explanation: 'Alice communicates legitimately.'
          },
          {
            step: 2,
            title: 'Attacker Transmits Spoofed Frame',
            source: 'pc2',
            target: 'sw1',
            packetLabel: 'Spoofed Frame',
            result: 'delivered',
            explanation: 'Ohne Port-Security akzeptiert der Switch den Frame. Der Angreifer infiltriert das Subnetz.'
          }
        ]
      },
      {
        id: 'hardened',
        label: 'Gehärtet (Mitigation Flow)',
        description: 'Port-Security actively drops violation and triggers err-disable.',
        badgeText: 'POLICY: HARDENED',
        deviceOverrides: [
          {
            deviceId: 'sw1',
            configs: [
              {
                title: 'show port-security',
                content: 'Port Security is enabled on Fa0/2 with violation shutdown'
              }
            ],
            initialState: [
              {
                command: 'show port-security interface Fa0/2',
                output: 'Port Security: Enabled\nPort Status: Secure-up\nViolation Mode: Shutdown'
              }
            ]
          }
        ],
        steps: [
          {
            step: 1,
            title: 'Alice Transmits Baseline ARP',
            source: 'pc1',
            target: 'sw1',
            packetLabel: 'ARP Req',
            result: 'delivered',
            explanation: 'Alice communicates legitimately.'
          },
          {
            step: 2,
            title: 'Attacker Transmits Spoofed Frame',
            source: 'pc2',
            target: 'sw1',
            packetLabel: 'Spoofed Frame',
            result: 'dropped',
            explanation: 'Port-Security greift: Switch droppt den Frame und schaltet Fa0/2 sofort ab.',
            affectedLinkId: 'link-attacker',
            newLinkStatus: 'err-disabled',
            consoleLog: {
              deviceId: 'sw1',
              message: '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/2'
            }
          }
        ]
      }
    ]
  };

  it('asserts toolbar hides toggle when variants is undefined', () => {
    const singleTrackScenario: LabScenarioData = {
      id: 'single-track',
      title: 'Simple Single-Track Lab',
      devices: dualModeScenario.devices,
      links: dualModeScenario.links,
      steps: [
        {
          step: 1,
          title: 'Direct Packet',
          source: 'pc1',
          target: 'sw1',
          packetLabel: 'Packet',
          result: 'delivered',
          explanation: 'Standard step.'
        }
      ]
    };

    render(<NetworkLabPlayer scenario={singleTrackScenario} />);
    expect(screen.queryByTestId('variant-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('variant-switcher')).not.toBeInTheDocument();
    expect(screen.queryByTestId('variant-btn-vulnerable')).not.toBeInTheDocument();
    expect(screen.queryByTestId('variant-btn-hardened')).not.toBeInTheDocument();
  });

  it('asserts toolbar hides toggle when variants has length <= 1', () => {
    const oneVariantScenario: LabScenarioData = {
      id: 'one-variant',
      title: 'Single Variant Lab',
      devices: dualModeScenario.devices,
      links: dualModeScenario.links,
      variants: [dualModeScenario.variants![0]]
    };

    render(<NetworkLabPlayer scenario={oneVariantScenario} />);
    expect(screen.queryByTestId('variant-toggle')).not.toBeInTheDocument();
  });

  it('renders cyber-styled segmented switch and micro-badge when variants > 1', () => {
    render(<NetworkLabPlayer scenario={dualModeScenario} />);

    expect(screen.getByTestId('variant-toggle')).toBeInTheDocument();
    expect(screen.getByTestId('variant-switcher')).toBeInTheDocument();

    const vulnBtn = screen.getByTestId('variant-btn-vulnerable');
    const hardBtn = screen.getByTestId('variant-btn-hardened');

    expect(vulnBtn).toBeInTheDocument();
    expect(hardBtn).toBeInTheDocument();

    // Default variant is vulnerable
    expect(vulnBtn).toHaveClass('active');
    expect(hardBtn).not.toHaveClass('active');

    // Micro-badge displays policy state
    const badge = screen.getByTestId('variant-badge');
    expect(badge).toHaveTextContent('POLICY: UNRESTRICTED');
  });

  it('asserts switching between vulnerable and hardened swaps active step timelines correctly', () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={dualModeScenario} />);

    const playBtn = screen.getByTestId('play-step-btn');
    const vulnBtn = screen.getByTestId('variant-btn-vulnerable');
    const hardBtn = screen.getByTestId('variant-btn-hardened');

    // Advance vulnerable mode: Step 1
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // Advance vulnerable mode: Step 2 (Spoofed frame delivered)
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId('sim-banner')).toHaveTextContent(
      'Ohne Port-Security akzeptiert der Switch den Frame. Der Angreifer infiltriert das Subnetz.'
    );
    expect(screen.getByTestId('step-result-badge')).toHaveTextContent('DELIVERED');

    // Switch to Hardened mode
    fireEvent.click(hardBtn);

    expect(hardBtn).toHaveClass('active');
    expect(vulnBtn).not.toHaveClass('active');
    expect(screen.getByTestId('variant-badge')).toHaveTextContent('POLICY: HARDENED');

    // Runner is reset to start
    expect(playBtn).toHaveTextContent('Start Simulation');

    // Advance hardened mode: Step 1
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // Advance hardened mode: Step 2 (Spoofed frame dropped by port-security)
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(screen.getByTestId('sim-banner')).toHaveTextContent(
      'Port-Security greift: Switch droppt den Frame und schaltet Fa0/2 sofort ab.'
    );
    expect(screen.getByTestId('step-result-badge')).toHaveTextContent('DROPPED');

    vi.useRealTimers();
  });

  it('asserts resetting state works cleanly without stale link statuses leaking across variants', () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={dualModeScenario} initialVariant="hardened" />);

    const playBtn = screen.getByTestId('play-step-btn');
    const vulnBtn = screen.getByTestId('variant-btn-vulnerable');
    const attackerLink = screen.getByTestId('link-link-attacker');

    // Step 1
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // Step 2 in hardened mode: link is dropped and turns err-disabled
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    expect(attackerLink).toHaveClass('rnlv-cable-err-disabled');

    // Select SW1 and verify syslog was logged
    fireEvent.click(screen.getByTestId('device-node-sw1'));
    expect(screen.getByTestId('device-syslog-panel')).toHaveTextContent('%PM-4-ERR_DISABLE');

    // Hot-reload variant back to vulnerable mode
    fireEvent.click(vulnBtn);

    // Stale link status must be wiped immediately
    expect(attackerLink).not.toHaveClass('rnlv-cable-err-disabled');

    // Syslogs must be cleared
    expect(screen.queryByTestId('device-syslog-panel')).not.toBeInTheDocument();

    // Simulation runner is reset back to step index -1
    expect(screen.getByTestId('play-step-btn')).toHaveTextContent('Start Simulation');

    vi.useRealTimers();
  });

  it('applies variant-specific deviceOverrides dynamically to configs and CLI operational state', () => {
    render(<NetworkLabPlayer scenario={dualModeScenario} />);

    // Select SW1 in vulnerable mode
    fireEvent.click(screen.getByTestId('device-node-sw1'));

    // Check Running-Config tab for vulnerable override
    expect(screen.getByText('Port Security is disabled')).toBeInTheDocument();

    // Check Operational tab for vulnerable initialState
    fireEvent.click(screen.getByTestId('tab-operational'));
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Port Security: Disabled');

    // Switch to Hardened mode
    fireEvent.click(screen.getByTestId('variant-btn-hardened'));

    // Device is updated with hardened overrides
    fireEvent.click(screen.getByTestId('device-node-sw1'));
    fireEvent.click(screen.getByTestId('tab-config'));
    expect(
      screen.getByText('Port Security is enabled on Fa0/2 with violation shutdown')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('tab-operational'));
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Port Status: Secure-up');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Violation Mode: Shutdown');
  });

  it('triggers onVariantChange callback when variant changes', () => {
    const onVariantChange = vi.fn();
    render(
      <NetworkLabPlayer
        scenario={dualModeScenario}
        onVariantChange={onVariantChange}
      />
    );

    const hardBtn = screen.getByTestId('variant-btn-hardened');
    fireEvent.click(hardBtn);

    expect(onVariantChange).toHaveBeenCalledWith('hardened');
  });
});
