import React from 'react';
import { NetworkDevice } from '../types';
import { Terminal, Cpu, Info } from 'lucide-react';
import { SupportedLanguage, translations } from '../i18n/translations';

interface DeviceInspectorProps {
  device: NetworkDevice | null;
  syslogs?: Array<{ deviceId: string; message: string }>;
  language?: SupportedLanguage;
  width?: number;
}

export const DeviceInspector: React.FC<DeviceInspectorProps> = ({
  device,
  syslogs = [],
  language = 'en',
  width
}) => {
  const t = translations[language] || translations.en;
  const deviceSyslogs = device
    ? syslogs.filter((log) => log.deviceId === device.id)
    : [];

  return (
    <aside
      className="rnlv-inspector-pane"
      data-testid="device-inspector"
      style={width ? { width: `${width}px` } : undefined}
    >
      <div className="rnlv-inspector-header">
        <h3 className="rnlv-inspector-title">
          <Terminal size={18} />
          <span>{t.cliInspector}</span>
        </h3>
        {device && (
          <span className="rnlv-sim-badge" data-testid="selected-device-type">
            {device.type.toUpperCase()}
          </span>
        )}
      </div>

      <div className="rnlv-inspector-body">
        {!device ? (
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
        )}
      </div>
    </aside>
  );
};
