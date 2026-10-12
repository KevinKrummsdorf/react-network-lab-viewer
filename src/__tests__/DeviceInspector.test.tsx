import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React from 'react';
import { DeviceInspector } from '../components/DeviceInspector';
import { NetworkLabPlayer } from '../components/NetworkLabPlayer';
import { NetworkDevice, DeviceCommandOutput } from '../types';
import { campusScenario } from '../../dev/mockData';

describe('DeviceInspector Unit Tests', () => {
  const testDevice: NetworkDevice = {
    id: 'sw1',
    name: 'Floor1-Access-SW',
    type: 'switch',
    x: 50,
    y: 50,
    configs: [
      {
        title: 'running-config',
        content: 'hostname Floor1-Access-SW\n!\ninterface FastEthernet0/1\n switchport mode access\n switchport port-security'
      }
    ],
    initialState: [
      {
        command: 'show port-security interface Fa0/1',
        output: 'Port Security              : Enabled\nPort Status                : Secure-up\nViolation Mode             : Shutdown\nSecurity Violation Count   : 0'
      },
      {
        command: 'show mac address-table',
        output: '          Mac Address Table\n-------------------------------------------\nTotal Mac Addresses for this criterion: 0'
      }
    ]
  };

  const testSyslogs = [
    { deviceId: 'sw1', message: '%LINEPROTO-5-UPDOWN: Line protocol on Interface FastEthernet0/1, changed state to up' },
    { deviceId: 'sw1', message: '%PM-4-ERR_DISABLE: psecure-violation error detected on Fa0/1' }
  ];

  it('asserts tabs switch cleanly between Running-Config, Operational State, and Syslog', () => {
    render(
      <DeviceInspector
        device={testDevice}
        syslogs={testSyslogs}
        operationalState={testDevice.initialState}
      />
    );

    const tabConfig = screen.getByTestId('tab-config');
    const tabOperational = screen.getByTestId('tab-operational');
    const tabSyslog = screen.getByTestId('tab-syslog');

    // 1. Initially Running-Config is active
    expect(tabConfig).toHaveClass('active');
    expect(tabOperational).not.toHaveClass('active');
    expect(tabSyslog).not.toHaveClass('active');
    expect(screen.getByText(/hostname Floor1-Access-SW/)).toBeInTheDocument();

    // 2. Switch to Operational State
    fireEvent.click(tabOperational);
    expect(tabOperational).toHaveClass('active');
    expect(tabConfig).not.toHaveClass('active');
    expect(tabSyslog).not.toHaveClass('active');
    expect(screen.getByTestId('operational-terminal')).toBeInTheDocument();
    expect(screen.getByTestId('cli-prompt')).toHaveTextContent('Floor1-Access-SW# show port-security interface Fa0/1');

    // 3. Switch to Syslog Console
    fireEvent.click(tabSyslog);
    expect(tabSyslog).toHaveClass('active');
    expect(tabOperational).not.toHaveClass('active');
    expect(tabConfig).not.toHaveClass('active');
    expect(screen.getByTestId('syslog-console-panel')).toBeInTheDocument();
    expect(screen.getByText(/%LINEPROTO-5-UPDOWN/)).toBeInTheDocument();
    expect(screen.getByText(/%PM-4-ERR_DISABLE/)).toBeInTheDocument();

    // 4. Switch back to Running-Config
    fireEvent.click(tabConfig);
    expect(tabConfig).toHaveClass('active');
    expect(tabSyslog).not.toHaveClass('active');
    expect(screen.getByText(/hostname Floor1-Access-SW/)).toBeInTheDocument();
  });

  it('asserts selecting a command renders the exact IOS output string', () => {
    render(
      <DeviceInspector
        device={testDevice}
        operationalState={testDevice.initialState}
        activeTab="operational"
      />
    );

    expect(screen.getByTestId('operational-terminal')).toBeInTheDocument();

    // Initial selected command is Fa0/1 port-security
    expect(screen.getByTestId('cli-prompt')).toHaveTextContent('Floor1-Access-SW# show port-security interface Fa0/1');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Port Status : Secure-up');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Security Violation Count : 0');

    // Click command pill 1: show mac address-table
    const macPill = screen.getByTestId('command-pill-1');
    expect(macPill).toHaveTextContent('show mac address-table');
    fireEvent.click(macPill);

    // Prompt updates
    expect(screen.getByTestId('cli-prompt')).toHaveTextContent('Floor1-Access-SW# show mac address-table');

    // Exact output rendered
    const outputEl = screen.getByTestId('operational-output');
    expect(outputEl).toHaveTextContent('Mac Address Table');
    expect(outputEl).toHaveTextContent('Total Mac Addresses for this criterion: 0');
  });

  it('asserts state updates when currentStep changes', () => {
    vi.useFakeTimers();
    render(<NetworkLabPlayer scenario={campusScenario} />);

    // Select Access Switch SW1
    const swNode = screen.getByTestId('device-node-sw1');
    fireEvent.click(swNode);

    // Switch to Operational State Tab
    const tabOperational = screen.getByTestId('tab-operational');
    fireEvent.click(tabOperational);

    // Initial state: Fa0/1 port status is Secure-up, Violation count is 0
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Port Status : Secure-up');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Security Violation Count : 0');

    // Advance to Step 1 (Alice communicates)
    const playBtn = screen.getByTestId('play-step-btn');
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // In Step 1, Fa0/1 learned Alice's sticky MAC
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Total MAC Addresses : 1');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Sticky MAC Addresses : 1');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('0050.7966.6801:10');

    // Inspect MAC address table at Step 1
    const macPill = screen.getByTestId('command-pill-1');
    fireEvent.click(macPill);
    expect(screen.getByTestId('operational-output')).toHaveTextContent('0050.7966.6801 STICKY Fa0/1');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Total Mac Addresses for this criterion: 1');

    // Advance to Step 2 (Rogue Laptop triggers port-security violation)
    fireEvent.click(playBtn);
    act(() => {
      vi.advanceTimersByTime(1500);
    });

    // Switch back to port-security command
    const portSecPill = screen.getByTestId('command-pill-0');
    fireEvent.click(portSecPill);

    // Port-security status updated to Secure-shutdown, Violation count = 1, rogue MAC recorded
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Port Status : Secure-shutdown');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Security Violation Count : 1');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('0050.79aa.bbcc:10');

    // Check interfaces status command at Step 2
    const intStatusPill = screen.getByTestId('command-pill-2');
    fireEvent.click(intStatusPill);
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Fa0/1 Workstation-Alice err-disabled');

    // Reset restores initial operational state cleanly
    const resetBtn = screen.getByTestId('reset-btn');
    fireEvent.click(resetBtn);

    // After reset, re-select SW1 and check initial state
    fireEvent.click(swNode);
    fireEvent.click(tabOperational);
    fireEvent.click(screen.getByTestId('command-pill-0'));
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Port Status : Secure-up');
    expect(screen.getByTestId('operational-output')).toHaveTextContent('Security Violation Count : 0');

    vi.useRealTimers();
  });
});
