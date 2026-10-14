import React, { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { NetworkDevice, NetworkLink, SimulationStep, DeviceType, VlanDefinition } from '../types';
import { resolveStepPdu } from '../utils/pduSynthesizer';
import { SupportedLanguage, translations } from '../i18n/translations';
import { VlanLegendOverlay } from './VlanLegendOverlay';
import {
  CiscoRouter,
  CiscoSwitch,
  CiscoMultilayerSwitch,
  CiscoServer,
  CiscoPC,
  CiscoFirewall
} from './icons/cisco';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.0;

const DEFAULT_VLAN_COLORS: Record<number, string> = {
  1: '#94a3b8',
  10: '#38bdf8', // Sky Blue
  20: '#34d399', // Emerald Green
  30: '#f87171', // Coral Red
  40: '#fbbf24', // Amber
  50: '#a855f7', // Purple
  99: '#f59e0b', // Native / Mgmt Amber
  100: '#ec4899', // Pink
};

function getVlanColorFromMap(
  vlanId: number,
  vlanMap: Map<number, VlanDefinition>
): string {
  if (vlanMap.has(vlanId)) {
    return vlanMap.get(vlanId)!.color;
  }
  if (DEFAULT_VLAN_COLORS[vlanId]) {
    return DEFAULT_VLAN_COLORS[vlanId];
  }
  // Deterministic high-contrast HSL color for any arbitrary VLAN ID
  const hue = (vlanId * 137.508) % 360;
  return `hsl(${Math.round(hue)}, 80%, 60%)`;
}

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
  language?: SupportedLanguage;
  zoom?: number;
  onZoomChange?: (zoom: number) => void;
  pan?: { x: number; y: number };
  onPanChange?: (pan: { x: number; y: number }) => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomReset?: () => void;
  vlans?: VlanDefinition[];
  activeVlanFilter?: number | 'all' | null;
  onVlanFilterChange?: (vlanId: number | 'all' | null) => void;
  showVlanLegend?: boolean;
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
  onPacketClick,
  language = 'en',
  zoom: controlledZoom,
  onZoomChange,
  pan: controlledPan,
  onPanChange,
  onZoomIn: propOnZoomIn,
  onZoomOut: propOnZoomOut,
  onZoomReset: propOnZoomReset,
  vlans = [],
  activeVlanFilter: controlledVlanFilter,
  onVlanFilterChange,
  showVlanLegend = true
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPacketHovered, setIsPacketHovered] = useState<boolean>(false);
  const t = translations[language] || translations.en;

  // Controlled or uncontrolled zoom & pan state
  const [internalZoom, setInternalZoom] = useState<number>(1.0);
  const [internalPan, setInternalPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const activeZoom = controlledZoom !== undefined ? controlledZoom : internalZoom;
  const activePan = controlledPan !== undefined ? controlledPan : internalPan;

  const zoomStateRef = useRef({ zoom: activeZoom, pan: activePan });
  zoomStateRef.current = { zoom: activeZoom, pan: activePan };

  const [isPanning, setIsPanning] = useState(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef<{ startX: number; startY: number; initialPanX: number; initialPanY: number }>({
    startX: 0,
    startY: 0,
    initialPanX: 0,
    initialPanY: 0
  });

  const setZoomAndPan = useCallback(
    (newZoom: number, newPan: { x: number; y: number }) => {
      const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(newZoom * 100) / 100));
      setInternalZoom(clampedZoom);
      setInternalPan(newPan);
      if (onZoomChange) onZoomChange(clampedZoom);
      if (onPanChange) onPanChange(newPan);
    },
    [onZoomChange, onPanChange]
  );

  // VLAN filter state: controlled or uncontrolled
  const [internalVlanFilter, setInternalVlanFilter] = useState<number | 'all' | null>(null);
  const activeVlanFilter = controlledVlanFilter !== undefined ? controlledVlanFilter : internalVlanFilter;

  const handleVlanFilterChange = useCallback((vlanId: number | 'all' | null) => {
    setInternalVlanFilter(vlanId);
    if (onVlanFilterChange) {
      onVlanFilterChange(vlanId);
    }
  }, [onVlanFilterChange]);

  const vlanMap = useMemo(() => {
    const map = new Map<number, VlanDefinition>();
    vlans.forEach((v) => map.set(v.id, v));
    return map;
  }, [vlans]);

  const getVlanColor = useCallback((vlanId: number): string => {
    return getVlanColorFromMap(vlanId, vlanMap);
  }, [vlanMap]);

  const isLinkInActiveVlan = useCallback((link: NetworkLink): boolean => {
    if (activeVlanFilter === null || activeVlanFilter === 'all') return true;
    const vlanCfg = link.vlanConfig || link.vlan;
    if (!vlanCfg) return false;
    if (vlanCfg.mode === 'access') {
      return vlanCfg.accessVlan === activeVlanFilter;
    }
    if (vlanCfg.mode === 'trunk') {
      return (
        Boolean(vlanCfg.allowedVlans?.includes(activeVlanFilter)) ||
        vlanCfg.nativeVlan === activeVlanFilter
      );
    }
    return false;
  }, [activeVlanFilter]);

  const isDeviceInActiveVlan = useCallback((deviceId: string): boolean => {
    if (activeVlanFilter === null || activeVlanFilter === 'all') return true;
    return links.some((link) => {
      if (link.source !== deviceId && link.target !== deviceId) return false;
      return isLinkInActiveVlan(link);
    });
  }, [activeVlanFilter, links, isLinkInActiveVlan]);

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
    if (e.button !== undefined && e.button !== 0) return; // only left click
    e.stopPropagation();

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

      const currentZoom = zoomStateRef.current.zoom || 1.0;
      const deltaXPercent = (deltaXPixels / (rectWidth * currentZoom)) * 100;
      const deltaYPercent = (deltaYPixels / (rectHeight * currentZoom)) * 100;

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

  // Zoom control helpers
  const handleZoomIn = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (propOnZoomIn) {
        propOnZoomIn();
        return;
      }
      const curZoom = zoomStateRef.current.zoom;
      const curPan = zoomStateRef.current.pan;
      const nextZoom = Math.min(MAX_ZOOM, Math.round((curZoom + 0.25) * 100) / 100);
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? rect.width / 2 : 500;
      const cy = rect ? rect.height / 2 : 400;
      const worldX = (cx - curPan.x) / curZoom;
      const worldY = (cy - curPan.y) / curZoom;
      const newPanX = cx - worldX * nextZoom;
      const newPanY = cy - worldY * nextZoom;
      setZoomAndPan(nextZoom, { x: Math.round(newPanX), y: Math.round(newPanY) });
    },
    [propOnZoomIn, setZoomAndPan]
  );

  const handleZoomOut = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (propOnZoomOut) {
        propOnZoomOut();
        return;
      }
      const curZoom = zoomStateRef.current.zoom;
      const curPan = zoomStateRef.current.pan;
      const nextZoom = Math.max(MIN_ZOOM, Math.round((curZoom - 0.25) * 100) / 100);
      const rect = containerRef.current?.getBoundingClientRect();
      const cx = rect ? rect.width / 2 : 500;
      const cy = rect ? rect.height / 2 : 400;
      const worldX = (cx - curPan.x) / curZoom;
      const worldY = (cy - curPan.y) / curZoom;
      const newPanX = cx - worldX * nextZoom;
      const newPanY = cy - worldY * nextZoom;
      setZoomAndPan(nextZoom, { x: Math.round(newPanX), y: Math.round(newPanY) });
    },
    [propOnZoomOut, setZoomAndPan]
  );

  const handleZoomReset = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (propOnZoomReset) {
        propOnZoomReset();
        return;
      }
      setZoomAndPan(1.0, { x: 0, y: 0 });
    },
    [propOnZoomReset, setZoomAndPan]
  );

  // Keyboard shortcut listener for zooming (Ctrl + '+', Ctrl + '-', Ctrl + '0')
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          handleZoomIn();
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          handleZoomOut();
        } else if (e.key === '0') {
          e.preventDefault();
          handleZoomReset();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleZoomIn, handleZoomOut, handleZoomReset]);

  // Canvas background pointer down for panning
  const handleCanvasPointerDown = (
    e: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>
  ) => {
    if (e.button !== undefined && e.button !== 0 && e.button !== 1) return;
    if (draggingDeviceIdRef.current) return;

    const target = e.target as HTMLElement;
    if (
      target &&
      typeof target.closest === 'function' &&
      (
        target.closest('.rnlv-device-node') ||
        target.closest('.rnlv-zoom-toolbar') ||
        target.closest('.rnlv-packet-envelope')
      )
    ) {
      return;
    }

    const clientX = e.clientX !== undefined ? e.clientX : (e.pageX || 0);
    const clientY = e.clientY !== undefined ? e.clientY : (e.pageY || 0);

    isPanningRef.current = true;
    setIsPanning(true);
    panStartRef.current = {
      startX: clientX,
      startY: clientY,
      initialPanX: zoomStateRef.current.pan.x,
      initialPanY: zoomStateRef.current.pan.y
    };
  };

  // Wheel zoom listener on canvas container with smooth interpolation and Ctrl+Wheel support
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const step = e.ctrlKey || e.metaKey ? 0.08 : 0.12;
      const zoomFactor = e.deltaY < 0 ? 1 + step : 1 - step;

      const curZoom = zoomStateRef.current.zoom;
      const curPan = zoomStateRef.current.pan;
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(curZoom * zoomFactor * 100) / 100));
      if (nextZoom === curZoom) return;

      const worldX = (mouseX - curPan.x) / curZoom;
      const worldY = (mouseY - curPan.y) / curZoom;

      const newPanX = mouseX - worldX * nextZoom;
      const newPanY = mouseY - worldY * nextZoom;

      setZoomAndPan(nextZoom, { x: Math.round(newPanX), y: Math.round(newPanY) });
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [setZoomAndPan]);

  // Global drag & pan listener on window for completely seamless dragging even outside container
  useEffect(() => {
    const handleGlobalPointerMove = (e: MouseEvent | PointerEvent) => {
      const clientX = e.clientX !== undefined ? e.clientX : (e.pageX || 0);
      const clientY = e.clientY !== undefined ? e.clientY : (e.pageY || 0);

      // Pan canvas
      if (isPanningRef.current) {
        const dx = clientX - panStartRef.current.startX;
        const dy = clientY - panStartRef.current.startY;
        const curZoom = zoomStateRef.current.zoom;
        setZoomAndPan(curZoom, {
          x: panStartRef.current.initialPanX + dx,
          y: panStartRef.current.initialPanY + dy
        });
        return;
      }

      // Drag device
      const activeId = draggingDeviceIdRef.current;
      if (!activeId || !containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const rectWidth = rect.width || 1000;
      const rectHeight = rect.height || 800;

      const deltaXPixels = clientX - dragStartRef.current.startX;
      const deltaYPixels = clientY - dragStartRef.current.startY;

      if (Math.abs(deltaXPixels) > 1 || Math.abs(deltaYPixels) > 1) {
        dragStartRef.current.hasMoved = true;
      }

      const currentZoom = zoomStateRef.current.zoom || 1.0;
      const deltaXPercent = (deltaXPixels / (rectWidth * currentZoom)) * 100;
      const deltaYPercent = (deltaYPixels / (rectHeight * currentZoom)) * 100;

      // Clamp between 5% and 95%
      const newX = Math.max(5, Math.min(95, dragStartRef.current.initialDevX + deltaXPercent));
      const newY = Math.max(5, Math.min(95, dragStartRef.current.initialDevY + deltaYPercent));

      if (onDeviceMove) {
        onDeviceMove(activeId, Math.round(newX * 10) / 10, Math.round(newY * 10) / 10);
      }
    };

    const handleGlobalPointerUp = () => {
      if (isPanningRef.current) {
        isPanningRef.current = false;
        setIsPanning(false);
      }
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
  }, [onDeviceMove, setZoomAndPan]);

  return (
    <div
      ref={containerRef}
      className={`rnlv-canvas-pane ${isPanning ? 'is-panning' : ''}`}
      data-testid="topology-canvas"
      onPointerDown={handleCanvasPointerDown}
      onMouseDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onMouseMove={handlePointerMove}
      onDoubleClick={(e) => {
        const target = e.target as HTMLElement;
        if (!target.closest('.rnlv-device-node') && !target.closest('.rnlv-zoom-toolbar')) {
          handleZoomReset();
        }
      }}
      style={{
        backgroundPosition: `${activePan.x}px ${activePan.y}px`,
        backgroundSize: `${24 * activeZoom}px ${24 * activeZoom}px`
      }}
    >
      {/* Transformed Content Viewport */}
      <div
        className="rnlv-canvas-viewport"
        data-testid="canvas-viewport"
        style={{
          transform: `translate(${activePan.x}px, ${activePan.y}px) scale(${activeZoom})`,
          transformOrigin: '0 0'
        }}
      >
      {/* Dynamic SVG Cable Overlay Layer */}
      <svg
        className="rnlv-cable-svg"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        data-testid="cables-svg"
        shapeRendering="geometricPrecision"
        textRendering="geometricPrecision"
      >
        {links.map((link) => {
          const src = deviceMap.get(link.source);
          const tgt = deviceMap.get(link.target);
          if (!src || !tgt) return null;

          const currentStatus = linkStatusOverrides[link.id] || link.status || 'up';
          const isErrDisabled = currentStatus === 'err-disabled';

          const vlanCfg = link.vlanConfig || link.vlan;
          const isAccess = vlanCfg?.mode === 'access';
          const isTrunk = vlanCfg?.mode === 'trunk';
          const accessVlan = isAccess ? vlanCfg?.accessVlan : undefined;
          const accessColor = accessVlan !== undefined ? getVlanColor(accessVlan) : undefined;
          const allowedVlans = isTrunk
            ? (vlanCfg?.allowedVlans && vlanCfg.allowedVlans.length > 0
                ? vlanCfg.allowedVlans
                : (vlanCfg?.nativeVlan ? [vlanCfg.nativeVlan] : [10, 20]))
            : [];

          const isLinkActiveInFilter = isLinkInActiveVlan(link);
          const isDimmed = (activeVlanFilter !== null && activeVlanFilter !== 'all') && !isLinkActiveInFilter;
          const isHighlighted = (activeVlanFilter !== null && activeVlanFilter !== 'all') && isLinkActiveInFilter;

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

          // Trunk badge text & width
          const trunkBadgeText = `802.1Q: [${allowedVlans.join(', ')}]`;
          const trunkBadgeWidth = Math.max(76, trunkBadgeText.length * 6.2 + 20);

          return (
            <g
              key={link.id}
              data-testid={`link-group-${link.id}`}
              className={`rnlv-link-group ${isDimmed ? 'is-vlan-dimmed' : ''} ${isHighlighted ? 'is-vlan-highlighted' : ''}`}
              style={{
                opacity: isDimmed ? 0.15 : 1,
                transition: 'opacity 0.25s ease'
              }}
            >
              {/* Highlight Aura when active in filtered VLAN */}
              {isHighlighted && (
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={accessColor || '#38bdf8'}
                  strokeWidth="8"
                  opacity="0.35"
                  vectorEffect="non-scaling-stroke"
                  className="rnlv-vlan-highlight-halo"
                  data-testid={`vlan-highlight-halo-${link.id}`}
                />
              )}

              {/* Cable Line */}
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                strokeLinecap="butt"
                vectorEffect="non-scaling-stroke"
                className={`rnlv-cable-path ${cableTypeClass} ${statusClass}`}
                data-testid={`link-${link.id}`}
              />

              {/* Access Port VLAN Accent Stroke */}
              {isAccess && accessColor && (
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={accessColor}
                  strokeWidth="2.5"
                  strokeLinecap="butt"
                  opacity="0.9"
                  vectorEffect="non-scaling-stroke"
                  className="rnlv-cable-vlan-accent"
                  data-testid={`vlan-accent-${link.id}`}
                />
              )}

              {/* 802.1Q Trunk Multi-Color Dash Segments */}
              {isTrunk && allowedVlans.length > 0 && (
                <g data-testid={`trunk-cables-${link.id}`} className="rnlv-trunk-multi-strand">
                  {/* Underlay casing */}
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="rgba(15, 23, 42, 0.9)"
                    strokeWidth="5"
                    strokeLinecap="butt"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-trunk-casing"
                  />
                  {allowedVlans.map((vId, idx) => {
                    const strandColor = getVlanColor(vId);
                    const totalStrands = allowedVlans.length;
                    const dashLen = 14;
                    const gapLen = dashLen * (totalStrands - 1);
                    const offset = idx * dashLen;
                    return (
                      <line
                        key={`trunk-strand-${link.id}-${vId}`}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={strandColor}
                        strokeWidth="3.2"
                        strokeDasharray={`${dashLen} ${gapLen}`}
                        strokeDashoffset={-offset}
                        strokeLinecap="butt"
                        vectorEffect="non-scaling-stroke"
                        className="rnlv-trunk-vlan-strand"
                        data-testid={`trunk-segment-${link.id}-${vId}`}
                      />
                    );
                  })}
                </g>
              )}

              {/* Status LEDs on cable endpoints */}
              <circle
                cx={ledSrcX}
                cy={ledSrcY}
                r="4.5"
                vectorEffect="non-scaling-stroke"
                className={`rnlv-link-led rnlv-led-${currentStatus}`}
                data-testid={`led-src-${link.id}`}
              />
              <circle
                cx={ledTgtX}
                cy={ledTgtY}
                r="4.5"
                vectorEffect="non-scaling-stroke"
                className={`rnlv-link-led rnlv-led-${currentStatus}`}
                data-testid={`led-tgt-${link.id}`}
              />

              {/* LED VLAN Accent Rings for Access Ports */}
              {isAccess && accessColor && (
                <>
                  <circle
                    cx={ledSrcX}
                    cy={ledSrcY}
                    r="7"
                    fill="none"
                    stroke={accessColor}
                    strokeWidth="1.5"
                    opacity="0.85"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-led-vlan-ring"
                    data-testid={`led-vlan-ring-src-${link.id}`}
                  />
                  <circle
                    cx={ledTgtX}
                    cy={ledTgtY}
                    r="7"
                    fill="none"
                    stroke={accessColor}
                    strokeWidth="1.5"
                    opacity="0.85"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-led-vlan-ring"
                    data-testid={`led-vlan-ring-tgt-${link.id}`}
                  />
                </>
              )}

              {/* Source Port Badge with background pill */}
              {link.sourcePort && (
                <g
                  data-testid={`port-src-group-${link.id}`}
                  transform={`translate(${srcPortX}, ${srcPortY}) scale(${1 / activeZoom})`}
                >
                  <rect
                    x={-(link.sourcePort.length * 3.5 + 5 + (accessColor ? 5 : 0))}
                    y={-18}
                    width={link.sourcePort.length * 7 + 10 + (accessColor ? 10 : 0)}
                    height="14"
                    rx="3"
                    ry="3"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-badge-pill"
                    style={{
                      borderColor: accessColor,
                      stroke: accessColor || undefined
                    }}
                  />
                  {accessColor && (
                    <circle
                      cx={-(link.sourcePort.length * 3.5) - 1}
                      cy={-11}
                      r="2.5"
                      fill={accessColor}
                      data-testid={`vlan-port-dot-src-${link.id}`}
                    />
                  )}
                  <text
                    x={accessColor ? 4 : 0}
                    y={-8}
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
                <g
                  data-testid={`port-tgt-group-${link.id}`}
                  transform={`translate(${tgtPortX}, ${tgtPortY}) scale(${1 / activeZoom})`}
                >
                  <rect
                    x={-(link.targetPort.length * 3.5 + 5 + (accessColor ? 5 : 0))}
                    y={-18}
                    width={link.targetPort.length * 7 + 10 + (accessColor ? 10 : 0)}
                    height="14"
                    rx="3"
                    ry="3"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-badge-pill"
                    style={{
                      borderColor: accessColor,
                      stroke: accessColor || undefined
                    }}
                  />
                  {accessColor && (
                    <circle
                      cx={-(link.targetPort.length * 3.5) - 1}
                      cy={-11}
                      r="2.5"
                      fill={accessColor}
                      data-testid={`vlan-port-dot-tgt-${link.id}`}
                    />
                  )}
                  <text
                    x={accessColor ? 4 : 0}
                    y={-8}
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
                <g
                  data-testid={`standard-badge-${link.id}`}
                  transform={`translate(${midX}, ${midY}) scale(${1 / activeZoom})`}
                >
                  <rect
                    x={-badgeWidth / 2}
                    y={-9}
                    width={badgeWidth}
                    height="16"
                    rx="3"
                    ry="3"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-badge-pill"
                  />
                  <text
                    x={0}
                    y={3}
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

              {/* Explicit 802.1Q Trunk Badge at midpoint */}
              {isTrunk && (
                <g
                  data-testid={`trunk-badge-${link.id}`}
                  transform={`translate(${midX}, ${midY + (link.standard ? 16 : 0)}) scale(${1 / activeZoom})`}
                  className="rnlv-trunk-badge-group"
                >
                  <rect
                    x={-trunkBadgeWidth / 2}
                    y={-8}
                    width={trunkBadgeWidth}
                    height="16"
                    rx="3"
                    ry="3"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-badge-pill rnlv-trunk-badge-pill"
                  />
                  <text
                    x={0}
                    y={3}
                    textAnchor="middle"
                    className="rnlv-trunk-badge-label"
                    style={{
                      fontSize: '8.5px',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      fill: '#38bdf8'
                    }}
                  >
                    {trunkBadgeText}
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

            const activeLink = links.find((l) =>
              l.id === activeStep.affectedLinkId ||
              (l.source === activeStep.source && l.target === activeStep.target) ||
              (l.source === activeStep.target && l.target === activeStep.source)
            );

            const activeVlanCfg = activeLink?.vlanConfig || activeLink?.vlan;
            const stepIsTrunk = activeVlanCfg?.mode === 'trunk';
            const stepIsAccess = activeVlanCfg?.mode === 'access';

            // Resolve PDU information for tooltip badge
            const stepPdu = resolveStepPdu(activeStep, devices, links);

            const activeVlanId =
              activeStep.vlanId ??
              stepPdu?.layer2?.vlanId ??
              (stepIsAccess ? activeVlanCfg?.accessVlan : undefined) ??
              (stepIsTrunk ? (activeVlanCfg?.allowedVlans?.[0] ?? activeVlanCfg?.nativeVlan ?? 10) : undefined);

            const activeVlanColor = activeVlanId !== undefined ? getVlanColor(activeVlanId) : '#38bdf8';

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
                      stroke={isDropped ? 'rgba(239, 68, 68, 0.4)' : (stepIsTrunk ? `${activeVlanColor}66` : 'rgba(14, 165, 233, 0.4)')}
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
                    fill={isDropped && hasArrived ? 'var(--rnlv-pulse-dropped)' : (stepIsTrunk ? activeVlanColor : '#0ea5e9')}
                  />
                  {/* Flap lines for envelope */}
                  <path
                    d="M -10 -7 L 0 1 L 10 -7"
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-packet-envelope-flap"
                  />
                  <line
                    x1={-10}
                    y1={7}
                    x2={-3}
                    y2={0}
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-packet-envelope-crease"
                  />
                  <line
                    x1={10}
                    y1={7}
                    x2={3}
                    y2={0}
                    vectorEffect="non-scaling-stroke"
                    className="rnlv-packet-envelope-crease"
                  />

                  {/* Monospace label tag floating directly above envelope */}
                  <g transform={`translate(0, -16) scale(${1 / activeZoom})`}>
                    <rect
                      x={-packetTextWidth / 2}
                      y={-8}
                      width={packetTextWidth}
                      height={14}
                      rx={3}
                      ry={3}
                      vectorEffect="non-scaling-stroke"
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

                  {/* Visual 802.1Q Frame Tagging badge when traveling on Trunk */}
                  {stepIsTrunk && activeVlanId !== undefined && (
                    <g
                      data-testid="packet-8021q-tag-badge"
                      className="rnlv-packet-8021q-badge"
                      transform={`translate(0, 16) scale(${1 / activeZoom})`}
                    >
                      <rect
                        x={-36}
                        y={-7}
                        width={72}
                        height={14}
                        rx={3}
                        ry={3}
                        vectorEffect="non-scaling-stroke"
                        className="rnlv-packet-8021q-pill"
                        style={{
                          fill: 'rgba(15, 23, 42, 0.95)',
                          stroke: activeVlanColor,
                          strokeWidth: 1.4
                        }}
                      />
                      <text
                        x={0}
                        y={3}
                        textAnchor="middle"
                        className="rnlv-packet-8021q-text"
                        style={{
                          fontSize: '8px',
                          fontWeight: 700,
                          fontFamily: 'monospace',
                          fill: activeVlanColor
                        }}
                      >
                        {`[VLAN ${activeVlanId}]`}
                      </text>
                    </g>
                  )}

                  {/* Untagged indicator when exiting an access port */}
                  {stepIsAccess && (
                    <g
                      data-testid="packet-untagged-badge"
                      className="rnlv-packet-untagged-badge"
                      transform={`translate(0, 16) scale(${1 / activeZoom})`}
                    >
                      <rect
                        x={-30}
                        y={-6.5}
                        width={60}
                        height={13}
                        rx={3}
                        ry={3}
                        vectorEffect="non-scaling-stroke"
                        className="rnlv-packet-untagged-pill"
                        style={{
                          fill: 'rgba(15, 23, 42, 0.9)',
                          stroke: 'var(--rnlv-text-muted)',
                          strokeWidth: 0.9,
                          strokeDasharray: '2 2'
                        }}
                      />
                      <text
                        x={0}
                        y={2.5}
                        textAnchor="middle"
                        className="rnlv-packet-untagged-text"
                        style={{
                          fontSize: '7.2px',
                          fontWeight: 600,
                          fontFamily: 'monospace',
                          fill: 'var(--rnlv-text-muted)'
                        }}
                      >
                        [Untagged]
                      </text>
                    </g>
                  )}

                  {/* Micro-tooltip badge on hover: [PDU: <srcIp> -> <dstIp>] */}
                  {isPacketHovered && (
                    <g
                      transform={`translate(0, -34) scale(${1 / activeZoom})`}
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
                        vectorEffect="non-scaling-stroke"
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
                    transform={`translate(${destPortX}, ${destPortY}) scale(${1 / activeZoom})`}
                    className={`rnlv-dest-badge ${isDropped ? 'dropped' : 'delivered'}`}
                    data-testid="dest-arrival-marker"
                  >
                    {/* Pulsing ring animation */}
                    <circle
                      cx={0}
                      cy={0}
                      r={14}
                      vectorEffect="non-scaling-stroke"
                      className={`rnlv-dest-ring ${isDropped ? 'dropped' : 'delivered'}`}
                    />

                    {/* Completion Badge Pill */}
                    <circle
                      cx={0}
                      cy={0}
                      r={9}
                      vectorEffect="non-scaling-stroke"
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
                        vectorEffect="non-scaling-stroke"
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
                        vectorEffect="non-scaling-stroke"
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
        const isDeviceInVlan = isDeviceInActiveVlan(device.id);
        const isDeviceDimmed = (activeVlanFilter !== null && activeVlanFilter !== 'all') && !isDeviceInVlan;

        return (
          <div
            key={device.id}
            className={`rnlv-device-node ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''} ${isDeviceDimmed ? 'is-vlan-dimmed' : ''}`}
            style={{
              left: `${device.x}%`,
              top: `${device.y}%`,
              opacity: isDeviceDimmed ? 0.25 : 1,
              transition: 'opacity 0.25s ease'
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

      {/* Floating Zoom Controls Toolbar */}
      <div
        className="rnlv-zoom-toolbar"
        data-testid="zoom-toolbar"
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="rnlv-zoom-btn"
          onClick={handleZoomIn}
          disabled={activeZoom >= 3.0}
          title={t.zoomIn}
          aria-label={t.zoomIn}
          data-testid="zoom-in-btn"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button
          type="button"
          className="rnlv-zoom-btn rnlv-zoom-level"
          onClick={handleZoomReset}
          title={t.resetZoom}
          aria-label={t.resetZoom}
          data-testid="zoom-level-indicator"
        >
          {Math.round(activeZoom * 100)}%
        </button>
        <button
          type="button"
          className="rnlv-zoom-btn"
          onClick={handleZoomOut}
          disabled={activeZoom <= 0.5}
          title={t.zoomOut}
          aria-label={t.zoomOut}
          data-testid="zoom-out-btn"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <button
          type="button"
          className="rnlv-zoom-btn rnlv-zoom-reset"
          onClick={handleZoomReset}
          title={t.resetZoom}
          aria-label={t.resetZoom}
          data-testid="zoom-reset-btn"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
      </div>

      {/* Floating VLAN Legend & Domain Isolation HUD */}
      {showVlanLegend && vlans && vlans.length > 0 && (
        <VlanLegendOverlay
          vlans={vlans}
          activeVlanFilter={activeVlanFilter}
          onVlanFilterChange={handleVlanFilterChange}
          language={language}
          links={links}
        />
      )}
    </div>
  );
};
