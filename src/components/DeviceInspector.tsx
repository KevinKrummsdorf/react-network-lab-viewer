import React, { useState } from 'react';
import { NetworkDevice, SimulationStep, NetworkLink } from '../types';
import { Terminal, Cpu, Info, Layers } from 'lucide-react';
import { SupportedLanguage, translations } from '../i18n/translations';
import { PduInspector } from './PduInspector';

export interface DeviceInspectorProps {
  device: NetworkDevice | null;
  syslogs?: Array<{ deviceId: string; message: string }>;
  language?: SupportedLanguage;
  width?: number;
  activeTab?: 'cli' | 'pdu';
  onTabChange?: (tab: 'cli' | 'pdu') => void;
  activeStep?: SimulationStep;
  devices?: NetworkDevice[];
  links?: NetworkLink[];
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
  links = []
}) => {
  const t = translations[language] || translations.en;
  const [internalTab, setInternalTab] = useState<'cli' | 'pdu'>('cli');
  const activeTab = controlledTab !== undefined ? controlledTab : internalTab;

  const handleTabChange = (tab: 'cli' | 'pdu') => {
    setInternalTab(tab);
    if (onTabChange) {
      onTabChange(tab);
    }
  };

  const deviceSyslogs = device
    ? syslogs.filter((log) => log.deviceId === device.id)
    : [];

  return (
    <aside
      className="rnlv-inspector-pane"
      data-testid="device-inspector"
      style={width ? { width: `${width}px` } : undefined}
    >
      {/* Inspector Dual Tab Navigation */}
      <div className="rnlv-inspector-header">
        <div className="rnlv-inspector-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cli'}
            className={`rnlv-inspector-tab-btn ${activeTab === 'cli' ? 'active' : ''}`}
            onClick={() => handleTabChange('cli')}
            data-testid="tab-cli"
          >
            <Terminal size={14} />
            <span>{t.cliInspector}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pdu'}
            className={`rnlv-inspector-tab-btn ${activeTab === 'pdu' ? 'active' : ''}`}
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
        </div>

        {activeTab === 'cli' && device && (
          <span className="rnlv-sim-badge" data-testid="selected-device-type">
            {device.type.toUpperCase()}
          </span>
        )}

        {activeTab === 'pdu' && activeStep && (
          <span className="rnlv-sim-badge" data-testid="pdu-active-badge">
            {activeStep.packetLabel}
          </span>
        )}
      </div>

      <div className="rnlv-inspector-body">
        {activeTab === 'cli' ? (
          /* CLI / Running-Config Panel */
          !device ? (
            <div className="rnlv-empty-inspector">
              <Info size={36} style={{ marginBottom: 12, opacity: 0.5 }} />
              <p>{t.emptyInspectorPrompt}</p>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 8 }}>
                <Cpu size={16} color="var(--rnlv-text-highlight)" />
                <strong style={{ fontSize: '0.95rem' }} data-testid="device-inspector-name">
                  {device.name}
                </strong>
                <span style={{ fontSize: '0.75rem', color: 'var(--rnlv-text-muted)' }}>
                  ({device.id})
                </span>
              </div>

              {/* Syslog events if available */}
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
          )
        ) : (
          /* PDU Header Inspector Panel */
          <PduInspector
            activeStep={activeStep}
            devices={devices}
            links={links}
            language={language}
          />
        )}
      </div>
    </aside>
  );
};
