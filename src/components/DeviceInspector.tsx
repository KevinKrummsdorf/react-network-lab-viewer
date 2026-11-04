import React, { useState, useMemo } from 'react';
import { NetworkDevice, SimulationStep, NetworkLink, DeviceCommandOutput } from '../types';
import { Terminal, Cpu, Info, Layers, Activity, FileText, Database } from 'lucide-react';
import { SupportedLanguage, translations } from '../i18n/translations';
import { PduInspector } from './PduInspector';
import { ForwardingTablesView } from './ForwardingTablesView';

export type DeviceInspectorTab = 'config' | 'operational' | 'syslog' | 'pdu' | 'cli' | 'tables';

export interface DeviceInspectorProps {
  device: NetworkDevice | null;
  syslogs?: Array<{ deviceId: string; message: string }>;
  language?: SupportedLanguage;
  width?: number;
  activeTab?: DeviceInspectorTab | string;
  onTabChange?: (tab: DeviceInspectorTab | string) => void;
  activeStep?: SimulationStep;
  devices?: NetworkDevice[];
  links?: NetworkLink[];
  operationalState?: DeviceCommandOutput[];
  operationalStates?: Record<string, DeviceCommandOutput[]>;
  steps?: SimulationStep[];
  scenarioId?: string;
}

export const DeviceInspector: React.FC<DeviceInspectorProps> = ({
  device,
  syslogs = [],
  language = 'en',
  width,
  activeTab: controlledTab,
  onTabChange,
  activeStep,
  devices = [],
  links = [],
  operationalState = [],
  operationalStates = {},
  steps = [],
  scenarioId
}) => {
  const t = translations[language] || translations.en;
  const [internalTab, setInternalTab] = useState<DeviceInspectorTab>('config');
  const [selectedCmdIndex, setSelectedCmdIndex] = useState<number>(0);

  // Normalize controlled tab (e.g. legacy 'cli' maps to 'config', 'fib' maps to 'tables')
  const normalizedTab: DeviceInspectorTab = useMemo(() => {
    if (!controlledTab) return internalTab;
    if (controlledTab === 'cli') return 'config';
    if (controlledTab === 'tables' || controlledTab === 'fib') return 'tables';
    if (
      controlledTab === 'operational' ||
      controlledTab === 'syslog' ||
      controlledTab === 'pdu' ||
      controlledTab === 'config'
    ) {
      return controlledTab as DeviceInspectorTab;
    }
    return 'config';
  }, [controlledTab, internalTab]);

  const handleTabChange = (tab: DeviceInspectorTab) => {
    setInternalTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  // Commands available for current device
  const availableCommands = useMemo(() => {
    if (!device) return [];
    if (operationalState && operationalState.length > 0) {
      return operationalState;
    }
    if (operationalStates[device.id] && operationalStates[device.id].length > 0) {
      return operationalStates[device.id];
    }
    if (device.initialState && device.initialState.length > 0) {
      return device.initialState;
    }
    return [];
  }, [device, operationalState, operationalStates]);

  const activeCommand = availableCommands[selectedCmdIndex] || availableCommands[0];

  const deviceSyslogs = device
    ? syslogs.filter((log) => log.deviceId === device.id)
    : [];

  // Syntax highlight Cisco CLI output rows for transitions (err-disabled, connected, sticky MACs)
  const renderHighlightedOutput = (output: string) => {
    const lines = output.split('\n');
    return lines.map((line, idx) => {
      const isErrDisabled = /err-disabled|err-disable|Secure-shutdown|Secure-down/i.test(line);
      const isConnected = !isErrDisabled && /connected|Secure-up\b/i.test(line);
      const isMacEntry = /STICKY|DYNAMIC|STATIC/i.test(line);

      let className = '';
      if (isErrDisabled) {
        className = 'rnlv-line-danger';
      } else if (isConnected) {
        className = 'rnlv-line-success';
      } else if (isMacEntry) {
        className = 'rnlv-line-highlight';
      }

      return (
        <span key={idx} className={className ? `rnlv-cli-line ${className}` : undefined}>
          {line}
          {idx < lines.length - 1 ? '\n' : ''}
        </span>
      );
    });
  };

  return (
    <aside
      className="rnlv-inspector-pane w-full lg:w-[540px] xl:w-[580px] 2xl:w-[680px] shrink-0"
      data-testid="device-inspector"
      style={width ? { width: `${width}px` } : undefined}
    >
      {/* Inspector Dual/Multi-Tab Navigation */}
      <div className="rnlv-inspector-header">
        <div className="rnlv-inspector-tabs" role="tablist">
          {/* Tab 1: Running Config */}
          <button
            type="button"
            role="tab"
            aria-selected={normalizedTab === 'config'}
            className={`rnlv-inspector-tab-btn ${normalizedTab === 'config' ? 'active' : ''}`}
            onClick={() => handleTabChange('config')}
            data-testid="tab-config"
            title={t.cliInspector}
          >
            <Terminal size={14} />
            <span>{t.tabConfig || 'Running-Config'}</span>
          </button>

          {/* Tab 2: Operational State */}
          <button
            type="button"
            role="tab"
            aria-selected={normalizedTab === 'operational'}
            className={`rnlv-inspector-tab-btn ${normalizedTab === 'operational' ? 'active' : ''}`}
            onClick={() => handleTabChange('operational')}
            data-testid="tab-operational"
          >
            <Activity size={14} />
            <span>{t.tabOperational || 'Operational State (CLI)'}</span>
            {availableCommands.length > 0 && (
              <span className="rnlv-tab-counter-badge" data-testid="operational-command-count">
                {availableCommands.length}
              </span>
            )}
          </button>

          {/* Tab 3: Syslog Console */}
          <button
            type="button"
            role="tab"
            aria-selected={normalizedTab === 'syslog'}
            className={`rnlv-inspector-tab-btn ${normalizedTab === 'syslog' ? 'active' : ''}`}
            onClick={() => handleTabChange('syslog')}
            data-testid="tab-syslog"
          >
            <FileText size={14} />
            <span>{t.tabSyslog || 'Syslog Console'}</span>
            {deviceSyslogs.length > 0 && (
              <span className="rnlv-tab-counter-badge rnlv-tab-counter-syslog" data-testid="syslog-count-badge">
                {deviceSyslogs.length}
              </span>
            )}
          </button>

          {/* Tab 4: PDU Header Inspector */}
          <button
            type="button"
            role="tab"
            aria-selected={normalizedTab === 'pdu'}
            className={`rnlv-inspector-tab-btn ${normalizedTab === 'pdu' ? 'active' : ''}`}
            onClick={() => handleTabChange('pdu')}
            data-testid="tab-pdu"
          >
            <Layers size={14} />
            <span>{t.tabPdu || 'PDU Header Inspector'}</span>
            {activeStep && (
              <span className="rnlv-pdu-step-indicator" data-testid="pdu-step-indicator">
                Step {activeStep.step}
              </span>
            )}
          </button>

          {/* Tab 5: FIB / State Tables */}
          <button
            type="button"
            role="tab"
            aria-selected={normalizedTab === 'tables'}
            className={`rnlv-inspector-tab-btn ${normalizedTab === 'tables' ? 'active' : ''}`}
            onClick={() => handleTabChange('tables')}
            data-testid="tab-tables"
            title={t.tabTables || 'FIB / State Tables'}
          >
            <Database size={14} />
            <span>{t.tabTables || 'Tables'}</span>
            {device?.tables && (
              <span className="rnlv-tab-counter-badge" data-testid="tables-count-badge">
                {(device.tables.macTable?.length || 0) +
                  (device.tables.routingTable?.length || 0) +
                  (device.tables.arpTable?.length || 0)}
              </span>
            )}
          </button>
        </div>

        {/* Subtitle / Type Indicator */}
        {device && (
          <span className="rnlv-sim-badge shrink-0" data-testid="selected-device-type">
            {device.type.toUpperCase()}
          </span>
        )}
      </div>

      <div className="rnlv-inspector-body">
        {/* PDU Inspector View */}
        {normalizedTab === 'pdu' ? (
          <PduInspector
            activeStep={activeStep}
            devices={devices}
            links={links}
            language={language}
            steps={steps}
            scenarioId={scenarioId}
          />
        ) : !device ? (
          /* Empty Device Selection State */
          <div className="rnlv-empty-inspector">
            <Info size={36} style={{ marginBottom: 12, opacity: 0.5 }} />
            <h4 style={{ margin: '0 0 6px 0', fontSize: '0.95rem' }}>{t.cliInspector}</h4>
            <p>{t.emptyInspectorPrompt}</p>
          </div>
        ) : (
          <>
            {/* Device Identity Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 4 }}>
              <Cpu size={16} color="var(--rnlv-text-highlight)" />
              <strong style={{ fontSize: '0.95rem' }} data-testid="device-inspector-name">
                {device.name}
              </strong>
              <span style={{ fontSize: '0.75rem', color: 'var(--rnlv-text-muted)' }}>
                ({device.id})
              </span>
            </div>

            {/* TAB 1: RUNNING CONFIG */}
            {normalizedTab === 'config' && (
              <>
                {/* Syslog events if available (preserved in config view for backward compatibility) */}
                {deviceSyslogs.length > 0 && (
                  <div className="rnlv-syslog-panel" data-testid="device-syslog-panel">
                    <div className="rnlv-syslog-heading">{t.syslogBuffer}</div>
                    {deviceSyslogs.map((log, idx) => (
                      <div key={idx} className="rnlv-syslog-entry" data-testid="syslog-entry">
                        {log.message}
                      </div>
                    ))}
                  </div>
                )}

                {/* Configuration Tabs / Blocks */}
                {device.configs && device.configs.length > 0 ? (
                  device.configs.map((cfg, idx) => (
                    <div key={idx} className="rnlv-terminal-viewer" data-testid={`config-block-${idx}`}>
                      <div className="rnlv-terminal-titlebar">
                        <Terminal size={12} />
                        <span>{cfg.title}</span>
                      </div>
                      <pre className="rnlv-terminal-pre">{cfg.content}</pre>
                    </div>
                  ))
                ) : (
                  <div className="rnlv-terminal-viewer">
                    <div className="rnlv-terminal-titlebar">
                      <Terminal size={12} />
                      <span>terminal session</span>
                    </div>
                    <pre className="rnlv-terminal-pre">
                      {`Router# show running-config\nBuilding configuration...\n\n! Current configuration : 1024 bytes\nversion 15.4\nservice timestamps log datetime msec\nno service password-encryption\n!\nhostname ${device.name}\n!\nend`}
                    </pre>
                  </div>
                )}
              </>
            )}

            {/* TAB 2: OPERATIONAL STATE (LIVE CLI COMMANDS) */}
            {normalizedTab === 'operational' && (
              <>
                {availableCommands.length === 0 ? (
                  <div className="rnlv-empty-inspector" data-testid="no-operational-commands">
                    <Activity size={32} style={{ marginBottom: 10, opacity: 0.5 }} />
                    <p>{t.noCommands}</p>
                  </div>
                ) : (
                  <>
                    {/* Command selector pill bar */}
                    <div className="rnlv-command-selector-bar" data-testid="command-selector-bar">
                      {availableCommands.map((cmd, idx) => (
                        <button
                          key={cmd.command}
                          type="button"
                          className={`rnlv-command-pill ${
                            (selectedCmdIndex >= availableCommands.length ? 0 : selectedCmdIndex) === idx
                              ? 'active'
                              : ''
                          }`}
                          onClick={() => setSelectedCmdIndex(idx)}
                          data-testid={`command-pill-${idx}`}
                        >
                          <span className="rnlv-command-prompt-symbol">&gt;</span>
                          <span className="rnlv-command-name">{cmd.command}</span>
                        </button>
                      ))}
                    </div>

                    {/* Terminal Window with Prompt & Output */}
                    <div className="rnlv-terminal-viewer" data-testid="operational-terminal">
                      <div className="rnlv-terminal-titlebar">
                        <Terminal size={12} />
                        <span>terminal session - {device.name}#</span>
                      </div>
                      <div className="rnlv-cli-prompt-line" data-testid="cli-prompt">
                        <span className="rnlv-cli-prompt-hostname">{device.name}#</span>{' '}
                        <span className="rnlv-cli-prompt-command">{activeCommand?.command}</span>
                      </div>
                      <pre className="rnlv-terminal-pre rnlv-operational-pre" data-testid="operational-output">
                        {activeCommand ? renderHighlightedOutput(activeCommand.output) : ''}
                      </pre>
                    </div>
                  </>
                )}
              </>
            )}

            {/* TAB 3: SYSLOG CONSOLE (ACCUMULATED STREAM) */}
            {normalizedTab === 'syslog' && (
              <div className="rnlv-terminal-viewer" data-testid="syslog-console-panel">
                <div className="rnlv-terminal-titlebar">
                  <FileText size={12} />
                  <span>
                    syslog stream - {device.name} ({deviceSyslogs.length} events)
                  </span>
                </div>
                {deviceSyslogs.length === 0 ? (
                  <div className="rnlv-empty-inspector" style={{ padding: 24 }}>
                    <p style={{ margin: 0, color: 'var(--rnlv-text-muted)' }}>
                      No syslog buffer messages recorded for {device.name}.
                    </p>
                  </div>
                ) : (
                  <div className="rnlv-syslog-stream" data-testid="device-syslog-panel">
                    {deviceSyslogs.map((log, idx) => {
                      const isAlert = /ERR|DOWN|FAIL|VIOLATION/i.test(log.message);
                      return (
                        <div
                          key={idx}
                          className={`rnlv-syslog-stream-entry ${isAlert ? 'alert' : ''}`}
                          data-testid="syslog-entry"
                        >
                          <span className="rnlv-syslog-index">[{String(idx + 1).padStart(2, '0')}]</span>
                          <span className="rnlv-syslog-msg">{log.message}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: FORWARDING TABLES (FIB / MAC / ARP) */}
            {normalizedTab === 'tables' && (
              <ForwardingTablesView
                device={device}
                activeStep={activeStep}
                language={language}
              />
            )}
          </>
        )}
      </div>
    </aside>
  );
};
