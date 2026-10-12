import React from 'react';
import { CiscoIconProps } from './CiscoRouter';

export const CiscoServer: React.FC<CiscoIconProps> = ({
  size = 56,
  className = '',
  ...props
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`cisco-icon cisco-server ${className}`}
      aria-label="Cisco Server"
      {...props}
    >
      {/* Server Tower / Rack Chassis */}
      {/* Outer Enclosure */}
      <rect
        x="12"
        y="8"
        width="40"
        height="48"
        rx="3"
        fill="currentColor"
        fillOpacity="0.85"
        stroke="currentColor"
        strokeWidth="1.5"
      />

      {/* Bay 1 (Top Module) */}
      <rect x="16" y="12" width="32" height="8" rx="1.5" fill="#1e293b" />
      <line x1="20" y1="16" x2="38" y2="16" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="43" cy="16" r="1.5" fill="#22c55e" />

      {/* Bay 2 (Middle Drive Bays) */}
      <rect x="16" y="24" width="32" height="12" rx="1.5" fill="#1e293b" />
      {/* Drive caddies */}
      <line x1="20" y1="28" x2="30" y2="28" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="20" y1="32" x2="30" y2="32" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="34" y1="28" x2="44" y2="28" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="34" y1="32" x2="44" y2="32" stroke="#94a3b8" strokeWidth="1.2" />

      {/* Bay 3 (Bottom Module & Power) */}
      <rect x="16" y="40" width="32" height="10" rx="1.5" fill="#1e293b" />
      {/* Grille ventilation lines */}
      <line x1="20" y1="44" x2="28" y2="44" stroke="#64748b" strokeWidth="1" />
      <line x1="20" y1="47" x2="28" y2="47" stroke="#64748b" strokeWidth="1" />
      {/* Status LEDs */}
      <circle cx="38" cy="45" r="1.5" fill="#38bdf8" />
      <circle cx="43" cy="45" r="1.5" fill="#22c55e" />

      {/* Pedestal feet */}
      <rect x="16" y="56" width="6" height="3" rx="0.5" fill="currentColor" />
      <rect x="42" y="56" width="6" height="3" rx="0.5" fill="currentColor" />
    </svg>
  );
};
