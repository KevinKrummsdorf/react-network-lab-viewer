import React from 'react';
import { NetworkDevice, NetworkLink } from '../types';

export interface CableLinkProps {
  link: NetworkLink;
  sourceDevice: NetworkDevice;
  targetDevice: NetworkDevice;
  currentStatus: 'up' | 'down' | 'err-disabled' | 'negotiating';
  activeVlanFilter: number | 'all' | null;
  getVlanColor: (vlanId: number) => string;
  activeZoom: number;
  aspectRatio?: number;
}

export const CableLink: React.FC<CableLinkProps> = React.memo(({
  link,
  sourceDevice,
  targetDevice,
  currentStatus,
  activeVlanFilter,
  getVlanColor,
  activeZoom,
  aspectRatio = 1.0
}) => {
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

  const isLinkActiveInFilter = (() => {
    if (activeVlanFilter === null || activeVlanFilter === 'all') return true;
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
  })();

  const isDimmed = (activeVlanFilter !== null && activeVlanFilter !== 'all') && !isLinkActiveInFilter;
  const isHighlighted = (activeVlanFilter !== null && activeVlanFilter !== 'all') && isLinkActiveInFilter;

  // Coordinates scaled to 1000x1000 coordinate space
  const x1 = sourceDevice.x * 10;
  const y1 = sourceDevice.y * 10;
  const x2 = targetDevice.x * 10;
  const y2 = targetDevice.y * 10;

  // Cable CSS class
  const cableTypeClass = `rnlv-cable-${link.cableType}`;
  const statusClass = isErrDisabled ? 'rnlv-cable-err-disabled' : '';

  // Vector calculations for badges and LEDs
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Perpendicular unit vector (normal)
  const nx = -uy;
  const ny = ux;

  // Midpoint
  const midX = x1 + dx * 0.5;
  const midY = y1 + dy * 0.5;

  // LED Dot Positions: placed outside device icon radius (~28-32 units)
  const ledDistance = Math.min(len * 0.12, 32);
  const ledSrcX = x1 + ux * ledDistance;
  const ledSrcY = y1 + uy * ledDistance;
  const ledTgtX = x2 - ux * ledDistance;
  const ledTgtY = y2 - uy * ledDistance;

  // Smart Port Badge Positions:
  // Positioned clear of device bounding box (min 52 units) and ~22-30% along cable
  const portDist = Math.min(len * 0.32, Math.max(len * 0.20, 52));
  // Perpendicular offset ensures badge never collides with or obscures the cable stroke
  const portPerp = 14;

  const srcPortX = x1 + ux * portDist + nx * portPerp;
  const srcPortY = y1 + uy * portDist + ny * portPerp;

  const tgtPortX = x2 - ux * portDist + nx * portPerp;
  const tgtPortY = y2 - uy * portDist + ny * portPerp;

  // Midpoint Badges (Standard & Trunk):
  const hasStandard = Boolean(link.standard);
  const hasTrunkBadge = Boolean(isTrunk && allowedVlans.length > 0);

  // If both standard and trunk badges exist, place standard above cable, trunk below cable
  const stdPerp = hasTrunkBadge ? -13 : -10;
  const stdX = midX + nx * stdPerp;
  const stdY = midY + ny * stdPerp;

  const trunkPerp = hasStandard ? 13 : 10;
  const trunkX = midX + nx * trunkPerp;
  const trunkY = midY + ny * trunkPerp;

  // Scale factor: counteracts canvas zoom so badges remain at constant screen size at normal zoom,
  // clamped at 2.0x so at maximum zoom (3.0x) badges stay easily readable and crisp without shrinking into blurry microscopic text,
  // while aspectY counteracts non-square viewBox stretch from preserveAspectRatio="none"
  const invScale = 1 / Math.min(2.0, activeZoom);
  const aspectY = aspectRatio && aspectRatio > 0 ? aspectRatio : 1;
  const badgeTransform =
    aspectRatio && aspectRatio !== 1
      ? `scale(${invScale}, ${invScale * aspectY})`
      : `scale(${invScale})`;

  // Standard badge width estimate based on string length
  const badgeText = link.standard || '';
  const badgeWidth = Math.max(50, badgeText.length * 6.5 + 16);

  // Trunk badge text & width
  const trunkBadgeText = `802.1Q: [${allowedVlans.join(', ')}]`;
  const trunkBadgeWidth = Math.max(76, trunkBadgeText.length * 6.2 + 20);

  return (
    <g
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
          transform={`translate(${srcPortX}, ${srcPortY}) ${badgeTransform}`}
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
            fill="#f8fafc"
            style={{
              fontSize: '8.5px',
              fontWeight: 500,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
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
          transform={`translate(${tgtPortX}, ${tgtPortY}) ${badgeTransform}`}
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
            fill="#f8fafc"
            style={{
              fontSize: '8.5px',
              fontWeight: 500,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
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
          transform={`translate(${stdX}, ${stdY}) ${badgeTransform}`}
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
            fill="#38bdf8"
            style={{
              fontSize: '9px',
              fontWeight: 700,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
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
          transform={`translate(${trunkX}, ${trunkY}) ${badgeTransform}`}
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
            fill="#67e8f9"
            style={{
              fontSize: '8.5px',
              fontWeight: 700,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
            }}
          >
            {trunkBadgeText}
          </text>
        </g>
      )}
    </g>
  );
});
