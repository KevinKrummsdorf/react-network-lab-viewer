import React, { useMemo } from 'react';
import { NetworkDevice, NetworkLink, SimulationStep, DeviceType } from '../types';
import {
  CiscoRouter,
  CiscoSwitch,
  CiscoMultilayerSwitch,
  CiscoServer,
  CiscoPC,
  CiscoFirewall
} from './icons/cisco';

interface TopologyCanvasProps {
  devices: NetworkDevice[];
  links: NetworkLink[];
  selectedDevice: NetworkDevice | null;
  onSelectDevice: (device: NetworkDevice) => void;
  activeStep?: SimulationStep;
  linkStatusOverrides?: Record<string, 'up' | 'down' | 'err-disabled' | 'negotiating'>;
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  devices,
  links,
  selectedDevice,
  onSelectDevice,
  activeStep,
  linkStatusOverrides = {}
}) => {
  // Map of device IDs to device object for rapid link lookup
  const deviceMap = useMemo(() => {
    const map = new Map<string, NetworkDevice>();
    devices.forEach((d) => map.set(d.id, d));
    return map;
  }, [devices]);

  const renderDeviceIcon = (type: DeviceType) => {
    switch (type) {
      case 'router':
        return <CiscoRouter size={52} />;
      case 'switch':
        return <CiscoSwitch size={52} />;
      case 'multilayer-switch':
        return <CiscoMultilayerSwitch size={52} />;
      case 'server':
        return <CiscoServer size={52} />;
      case 'pc':
        return <CiscoPC size={52} />;
      case 'firewall':
        return <CiscoFirewall size={52} />;
      default:
        return <CiscoRouter size={52} />;
    }
  };

  return (
    <div className="rnlv-canvas-pane" data-testid="topology-canvas">
      {/* Dynamic SVG Cable Overlay Layer */}
      <svg
        className="rnlv-cable-svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        data-testid="cables-svg"
      >
        {links.map((link) => {
          const src = deviceMap.get(link.source);
          const tgt = deviceMap.get(link.target);
          if (!src || !tgt) return null;

          const currentStatus = linkStatusOverrides[link.id] || link.status || 'up';
          const isErrDisabled = currentStatus === 'err-disabled';

          // Coordinates in percentage space (0 to 100)
          const x1 = src.x;
          const y1 = src.y;
          const x2 = tgt.x;
          const y2 = tgt.y;

          // Cable CSS class
          const cableTypeClass = `rnlv-cable-${link.cableType}`;
          const statusClass = isErrDisabled ? 'rnlv-cable-err-disabled' : '';

          // Vector calculations for badges and LEDs
          const dx = x2 - x1;
          const dy = y2 - y1;

          // Port Badge Positions: ~18% along vector from each node
          const srcPortX = x1 + dx * 0.18;
          const srcPortY = y1 + dy * 0.18;
          const tgtPortX = x1 + dx * 0.82;
          const tgtPortY = y1 + dy * 0.82;

          // Standard Badge Position: centered at midpoint 50%
          const midX = x1 + dx * 0.5;
          const midY = y1 + dy * 0.5;

          // LED Dot Positions: ~8% along vector from each node
          const ledSrcX = x1 + dx * 0.08;
          const ledSrcY = y1 + dy * 0.08;
          const ledTgtX = x1 + dx * 0.92;
          const ledTgtY = y1 + dy * 0.92;

          return (
            <g key={link.id} data-testid={`link-group-${link.id}`}>
              {/* Cable Line */}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                vectorEffect="non-scaling-stroke"
                className={`rnlv-cable-path ${cableTypeClass} ${statusClass}`}
                data-testid={`link-${link.id}`}
              />

              {/* Status LEDs on cable endpoints */}
              <circle
                cx={ledSrcX}
                cy={ledSrcY}
                r="1.2"
                className={`rnlv-link-led rnlv-led-${currentStatus}`}
                data-testid={`led-src-${link.id}`}
              />
              <circle
                cx={ledTgtX}
                cy={ledTgtY}
                r="1.2"
                className={`rnlv-link-led rnlv-led-${currentStatus}`}
                data-testid={`led-tgt-${link.id}`}
              />

              {/* Source Port Badge */}
              {link.sourcePort && (
                <text
                  x={srcPortX}
                  y={srcPortY - 1.5}
                  textAnchor="middle"
                  className="rnlv-port-badge"
                  data-testid={`port-src-${link.id}`}
                >
                  {link.sourcePort}
                </text>
              )}

              {/* Target Port Badge */}
              {link.targetPort && (
                <text
                  x={tgtPortX}
                  y={tgtPortY - 1.5}
                  textAnchor="middle"
                  className="rnlv-port-badge"
                  data-testid={`port-tgt-${link.id}`}
                >
                  {link.targetPort}
                </text>
              )}

              {/* Link Standard Badge */}
              {link.standard && (
                <g data-testid={`standard-badge-${link.id}`}>
                  <rect
                    x={midX - 5}
                    y={midY - 2.5}
                    width="10"
                    height="4"
                    rx="1"
                    fill="var(--rnlv-bg-primary)"
                    stroke="var(--rnlv-border-default)"
                    strokeWidth="0.5"
                  />
                  <text
                    x={midX}
                    y={midY + 0.6}
                    textAnchor="middle"
                    className="rnlv-standard-badge"
                  >
                    {link.standard}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Dynamic Simulation Packet Animation */}
        {activeStep && (
          (() => {
            const src = deviceMap.get(activeStep.source);
            const tgt = deviceMap.get(activeStep.target);
            if (!src || !tgt) return null;

            // Packet midway point
            const px = (src.x + tgt.x) / 2;
            const py = (src.y + tgt.y) / 2;
            const isDropped = activeStep.result === 'dropped';

            return (
              <g data-testid="active-packet-pulse">
                <circle
                  cx={px}
                  cy={py}
                  r="3.5"
                  className={`rnlv-packet-pulse ${isDropped ? 'rnlv-led-dropped' : ''}`}
                  fill={isDropped ? 'var(--rnlv-pulse-dropped)' : 'var(--rnlv-accent-teal)'}
                />
                <text
                  x={px}
                  y={py - 4}
                  textAnchor="middle"
                  className="rnlv-packet-text"
                >
                  {activeStep.packetLabel}
                </text>
              </g>
            );
          })()
        )}
      </svg>

      {/* Interactive Device Nodes */}
      {devices.map((device) => {
        const isSelected = selectedDevice?.id === device.id;

        return (
          <div
            key={device.id}
            className={`rnlv-device-node ${isSelected ? 'selected' : ''}`}
            style={{
              left: `${device.x}%`,
              top: `${device.y}%`
            }}
            onClick={() => onSelectDevice(device)}
            data-testid={`device-node-${device.id}`}
            role="button"
            tabIndex={0}
            aria-label={`${device.name} (${device.type})`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                onSelectDevice(device);
              }
            }}
          >
            <div className="rnlv-device-icon-wrapper">
              {renderDeviceIcon(device.type)}
            </div>
            <span className="rnlv-device-label">{device.name}</span>
          </div>
        );
      })}
    </div>
  );
};
