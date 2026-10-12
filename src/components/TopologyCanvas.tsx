import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { NetworkDevice, NetworkLink, SimulationStep, DeviceType } from '../types';
import { resolveStepPdu } from '../utils/pduSynthesizer';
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
  onDeviceMove?: (deviceId: string, x: number, y: number) => void;
  activeStep?: SimulationStep;
  linkStatusOverrides?: Record<string, 'up' | 'down' | 'err-disabled' | 'negotiating'>;
  animationProgress?: number; // 0.0 to 1.0 (default 1.0)
  isPacketAnimating?: boolean;
  onPacketClick?: (step: SimulationStep) => void;
}

export const TopologyCanvas: React.FC<TopologyCanvasProps> = ({
  devices,
  links,
  selectedDevice,
  onSelectDevice,
  onDeviceMove,
  activeStep,
  linkStatusOverrides = {},
  animationProgress = 1.0,
  isPacketAnimating = false,
  onPacketClick
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPacketHovered, setIsPacketHovered] = useState<boolean>(false);

  // Dragging state
  const [draggingDeviceId, setDraggingDeviceId] = useState<string | null>(null);
  const draggingDeviceIdRef = useRef<string | null>(null);
  const dragStartRef = useRef<{
    startX: number;
    startY: number;
    initialDevX: number;
    initialDevY: number;
    hasMoved: boolean;
  }>({
    startX: 0,
    startY: 0,
    initialDevX: 0,
    initialDevY: 0,
    hasMoved: false
  });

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

  const handlePointerDown = (
    e: React.PointerEvent | React.MouseEvent,
    device: NetworkDevice
  ) => {
    if (e.button !== 0) return; // only left click

    // Attempt pointer capture if supported
    if (
      'pointerId' in e &&
      e.currentTarget &&
      typeof (e.currentTarget as HTMLElement).setPointerCapture === 'function'
    ) {
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // safe ignore in environments where pointerId is not active
      }
    }

    const clientX = e.clientX !== undefined ? e.clientX : (e.pageX || 0);
    const clientY = e.clientY !== undefined ? e.clientY : (e.pageY || 0);

    draggingDeviceIdRef.current = device.id;
    setDraggingDeviceId(device.id);
    dragStartRef.current = {
      startX: clientX,
      startY: clientY,
      initialDevX: device.x,
      initialDevY: device.y,
      hasMoved: false
    };
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent | React.MouseEvent) => {
      const activeId = draggingDeviceIdRef.current;
      if (!activeId || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const rectWidth = rect.width || 1000;
      const rectHeight = rect.height || 800;

      const clientX = e.clientX !== undefined ? e.clientX : (e.pageX || 0);
      const clientY = e.clientY !== undefined ? e.clientY : (e.pageY || 0);

      const deltaXPixels = clientX - dragStartRef.current.startX;
      const deltaYPixels = clientY - dragStartRef.current.startY;

      if (Math.abs(deltaXPixels) > 1 || Math.abs(deltaYPixels) > 1) {
        dragStartRef.current.hasMoved = true;
      }

      const deltaXPercent = (deltaXPixels / rectWidth) * 100;
      const deltaYPercent = (deltaYPixels / rectHeight) * 100;

      // Clamp between 5% and 95%
      const newX = Math.max(5, Math.min(95, dragStartRef.current.initialDevX + deltaXPercent));
      const newY = Math.max(5, Math.min(95, dragStartRef.current.initialDevY + deltaYPercent));

      if (onDeviceMove) {
        onDeviceMove(activeId, Math.round(newX * 10) / 10, Math.round(newY * 10) / 10);
      }
    },
    [onDeviceMove]
  );

  const handlePointerUp = (
    e: React.PointerEvent | React.MouseEvent,
    device: NetworkDevice
  ) => {
    if (draggingDeviceIdRef.current !== device.id) return;
    if (
      'pointerId' in e &&
      e.currentTarget &&
      typeof (e.currentTarget as HTMLElement).releasePointerCapture === 'function'
    ) {
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    const hadMoved = dragStartRef.current.hasMoved;
    draggingDeviceIdRef.current = null;
    setDraggingDeviceId(null);

    // If it was a click without significant movement, select the device
    if (!hadMoved) {
      onSelectDevice(device);
    }
  };

  // Global drag listener on window for completely seamless dragging even outside container
  useEffect(() => {
    const handleGlobalPointerMove = (e: MouseEvent | PointerEvent) => {
      const activeId = draggingDeviceIdRef.current;
      if (!activeId || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const rectWidth = rect.width || 1000;
      const rectHeight = rect.height || 800;

      const clientX = e.clientX !== undefined ? e.clientX : (e.pageX || 0);
      const clientY = e.clientY !== undefined ? e.clientY : (e.pageY || 0);

      const deltaXPixels = clientX - dragStartRef.current.startX;
      const deltaYPixels = clientY - dragStartRef.current.startY;

      if (Math.abs(deltaXPixels) > 1 || Math.abs(deltaYPixels) > 1) {
        dragStartRef.current.hasMoved = true;
      }

      const deltaXPercent = (deltaXPixels / rectWidth) * 100;
      const deltaYPercent = (deltaYPixels / rectHeight) * 100;

      // Clamp between 5% and 95%
      const newX = Math.max(5, Math.min(95, dragStartRef.current.initialDevX + deltaXPercent));
      const newY = Math.max(5, Math.min(95, dragStartRef.current.initialDevY + deltaYPercent));

      if (onDeviceMove) {
        onDeviceMove(activeId, Math.round(newX * 10) / 10, Math.round(newY * 10) / 10);
      }
    };

    const handleGlobalPointerUp = () => {
      if (draggingDeviceIdRef.current) {
        draggingDeviceIdRef.current = null;
        setDraggingDeviceId(null);
      }
    };

    window.addEventListener('pointermove', handleGlobalPointerMove);
    window.addEventListener('mousemove', handleGlobalPointerMove);
    window.addEventListener('pointerup', handleGlobalPointerUp);
    window.addEventListener('mouseup', handleGlobalPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      window.removeEventListener('mousemove', handleGlobalPointerMove);
      window.removeEventListener('pointerup', handleGlobalPointerUp);
      window.removeEventListener('mouseup', handleGlobalPointerUp);
    };
  }, [onDeviceMove]);

  return (
    <div
      ref={containerRef}
      className="rnlv-canvas-pane"
      data-testid="topology-canvas"
      onPointerMove={handlePointerMove}
      onMouseMove={handlePointerMove}
    >
      {/* Dynamic SVG Cable Overlay Layer */}
      <svg
        className="rnlv-cable-svg"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        data-testid="cables-svg"
      >
        {links.map((link) => {
          const src = deviceMap.get(link.source);
          const tgt = deviceMap.get(link.target);
          if (!src || !tgt) return null;

          const currentStatus = linkStatusOverrides[link.id] || link.status || 'up';
          const isErrDisabled = currentStatus === 'err-disabled';

          // Coordinates scaled to 1000x1000 coordinate space
          const x1 = src.x * 10;
          const y1 = src.y * 10;
          const x2 = tgt.x * 10;
          const y2 = tgt.y * 10;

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

          // Standard badge width estimate based on string length
          const badgeText = link.standard || '';
          const badgeWidth = Math.max(50, badgeText.length * 6.5 + 16);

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
                r="4.5"
                className={`rnlv-link-led rnlv-led-${currentStatus}`}
                data-testid={`led-src-${link.id}`}
              />
              <circle
                cx={ledTgtX}
                cy={ledTgtY}
                r="4.5"
                className={`rnlv-link-led rnlv-led-${currentStatus}`}
                data-testid={`led-tgt-${link.id}`}
              />

              {/* Source Port Badge with background pill */}
              {link.sourcePort && (
                <g data-testid={`port-src-group-${link.id}`}>
                  <rect
                    x={srcPortX - (link.sourcePort.length * 3.5 + 5)}
                    y={srcPortY - 18}
                    width={link.sourcePort.length * 7 + 10}
                    height="14"
                    rx="3"
                    ry="3"
                    className="rnlv-badge-pill"
                  />
                  <text
                    x={srcPortX}
                    y={srcPortY - 8}
                    textAnchor="middle"
                    className="rnlv-port-badge"
                    style={{
                      fontSize: '8.5px',
                      fontWeight: 500,
                      fontFamily: 'monospace'
                    }}
                    data-testid={`port-src-${link.id}`}
                  >
                    {link.sourcePort}
                  </text>
                </g>
              )}

              {/* Target Port Badge with background pill */}
              {link.targetPort && (
                <g data-testid={`port-tgt-group-${link.id}`}>
                  <rect
                    x={tgtPortX - (link.targetPort.length * 3.5 + 5)}
                    y={tgtPortY - 18}
                    width={link.targetPort.length * 7 + 10}
                    height="14"
                    rx="3"
                    ry="3"
                    className="rnlv-badge-pill"
                  />
                  <text
                    x={tgtPortX}
                    y={tgtPortY - 8}
                    textAnchor="middle"
                    className="rnlv-port-badge"
                    style={{
                      fontSize: '8.5px',
                      fontWeight: 500,
                      fontFamily: 'monospace'
                    }}
                    data-testid={`port-tgt-${link.id}`}
                  >
                    {link.targetPort}
                  </text>
                </g>
              )}

              {/* Link Standard Badge with background pill */}
              {link.standard && (
                <g data-testid={`standard-badge-${link.id}`}>
                  <rect
                    x={midX - badgeWidth / 2}
                    y={midY - 9}
                    width={badgeWidth}
                    height="16"
                    rx="3"
                    ry="3"
                    className="rnlv-badge-pill"
                  />
                  <text
                    x={midX}
                    y={midY + 3}
                    textAnchor="middle"
                    className="rnlv-standard-badge"
                    style={{
                      fontSize: '9px',
                      fontWeight: 600,
                      fontFamily: 'monospace'
                    }}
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

            // Scaled coordinates in 1000x1000 coordinate space
            const x1 = src.x * 10;
            const y1 = src.y * 10;
            const x2 = tgt.x * 10;
            const y2 = tgt.y * 10;

            // Vector calculations
            const dx = x2 - x1;
            const dy = y2 - y1;
            const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

            // Current packet position according to animationProgress (0.0 to 1.0)
            const clampedProgress = Math.max(0, Math.min(1, animationProgress));
            const px = x1 + dx * clampedProgress;
            const py = y1 + dy * clampedProgress;

            const isDropped = activeStep.result === 'dropped';
            const packetTextWidth = Math.max(48, activeStep.packetLabel.length * 6.5 + 16);
            const hasArrived = clampedProgress >= 0.98;

            // Target port position (approx 82% along vector) or device center (x2, y2)
            const destPortX = x1 + dx * 0.82;
            const destPortY = y1 + dy * 0.82;

            // Resolve PDU information for tooltip badge
            const stepPdu = resolveStepPdu(activeStep, devices, links);
            const tooltipSrc = stepPdu?.layer3?.srcIp || stepPdu?.layer2?.srcMac || activeStep.source;
            const tooltipDst = stepPdu?.layer3?.dstIp || stepPdu?.layer2?.dstMac || activeStep.target;
            const pduTooltipText = `[PDU: ${tooltipSrc} -> ${tooltipDst}]`;
            const tooltipPillWidth = Math.max(72, pduTooltipText.length * 6.2 + 16);

            return (
              <g
                data-testid="active-packet-pulse"
                className={`rnlv-packet-simulation-layer ${isPacketAnimating ? 'in-transit' : 'arrived'}`}
              >
                {/* Traveling Packet Envelope Icon & Badge */}
                <g
                  className="rnlv-packet-group rnlv-packet-clickable"
                  transform={`translate(${px}, ${py})`}
                  data-testid="packet-envelope"
                  style={{ cursor: 'pointer', pointerEvents: 'auto' }}
                  onMouseEnter={() => setIsPacketHovered(true)}
                  onMouseLeave={() => setIsPacketHovered(false)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onPacketClick) {
                      onPacketClick(activeStep);
                    }
                  }}
                >
                  <title data-testid="packet-title-tooltip">{pduTooltipText}</title>

                  {/* Subtle directional orientation / glow */}
                  <g transform={`rotate(${angleDeg})`}>
                    <line
                      x1={-14}
                      y1={0}
                      x2={14}
                      y2={0}
                      stroke={isDropped ? 'rgba(239, 68, 68, 0.4)' : 'rgba(14, 165, 233, 0.4)'}
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* Packet Envelope Body (20x14 px) */}
                  <rect
                    x={-10}
                    y={-7}
                    width={20}
                    height={14}
                    rx={2.5}
                    ry={2.5}
                    className="rnlv-packet-envelope-body"
                    fill={isDropped && hasArrived ? 'var(--rnlv-pulse-dropped)' : '#0ea5e9'}
                  />
                  {/* Flap lines for envelope */}
                  <path
                    d="M -10 -7 L 0 1 L 10 -7"
                    className="rnlv-packet-envelope-flap"
                  />
                  <line
                    x1={-10}
                    y1={7}
                    x2={-3}
                    y2={0}
                    className="rnlv-packet-envelope-crease"
                  />
                  <line
                    x1={10}
                    y1={7}
                    x2={3}
                    y2={0}
                    className="rnlv-packet-envelope-crease"
                  />

                  {/* Monospace label tag floating directly above envelope */}
                  <g transform="translate(0, -16)">
                    <rect
                      x={-packetTextWidth / 2}
                      y={-8}
                      width={packetTextWidth}
                      height={14}
                      rx={3}
                      ry={3}
                      className="rnlv-packet-tag-pill"
                    />
                    <text
                      x={0}
                      y={2}
                      textAnchor="middle"
                      className="rnlv-packet-tag-text"
                    >
                      {activeStep.packetLabel}
                    </text>
                  </g>

                  {/* Micro-tooltip badge on hover: [PDU: <srcIp> -> <dstIp>] */}
                  {isPacketHovered && (
                    <g
                      transform="translate(0, -34)"
                      className="rnlv-packet-micro-tooltip"
                      data-testid="pdu-micro-tooltip"
                    >
                      <rect
                        x={-tooltipPillWidth / 2}
                        y={-9}
                        width={tooltipPillWidth}
                        height={16}
                        rx={3}
                        ry={3}
                        className="rnlv-packet-tooltip-bg"
                      />
                      <text
                        x={0}
                        y={3}
                        textAnchor="middle"
                        className="rnlv-packet-tooltip-text"
                      >
                        {pduTooltipText}
                      </text>
                    </g>
                  )}
                </g>

                {/* Destination Arrival Marker (When packet reaches destination or finished) */}
                {hasArrived && (
                  <g
                    transform={`translate(${destPortX}, ${destPortY})`}
                    className={`rnlv-dest-badge ${isDropped ? 'dropped' : 'delivered'}`}
                    data-testid="dest-arrival-marker"
                  >
                    {/* Pulsing ring animation */}
                    <circle
                      cx={0}
                      cy={0}
                      r={14}
                      className={`rnlv-dest-ring ${isDropped ? 'dropped' : 'delivered'}`}
                    />

                    {/* Completion Badge Pill */}
                    <circle
                      cx={0}
                      cy={0}
                      r={9}
                      fill={isDropped ? 'var(--rnlv-pulse-dropped)' : 'var(--rnlv-pulse-delivered)'}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />

                    {/* Green checkmark or Red cross glyph */}
                    {isDropped ? (
                      <path
                        d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                        stroke="#ffffff"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        data-testid="dest-icon-dropped"
                      />
                    ) : (
                      <path
                        d="M -3.5 0 L -1 3 L 4 -3"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        data-testid="dest-icon-delivered"
                      />
                    )}
                  </g>
                )}
              </g>
            );
          })()
        )}
      </svg>

      {/* Interactive Device Nodes */}
      {devices.map((device) => {
        const isSelected = selectedDevice?.id === device.id;
        const isDragging = draggingDeviceId === device.id;

        return (
          <div
            key={device.id}
            className={`rnlv-device-node ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
            style={{
              left: `${device.x}%`,
              top: `${device.y}%`
            }}
            onPointerDown={(e) => handlePointerDown(e, device)}
            onPointerUp={(e) => handlePointerUp(e, device)}
            onPointerMove={handlePointerMove}
            onMouseDown={(e) => handlePointerDown(e, device)}
            onMouseUp={(e) => handlePointerUp(e, device)}
            onMouseMove={handlePointerMove}
            onClick={() => {
              if (!dragStartRef.current.hasMoved) {
                onSelectDevice(device);
              }
            }}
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
