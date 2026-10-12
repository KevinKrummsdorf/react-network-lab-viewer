import React from 'react';
import { CiscoIconProps } from './CiscoRouter';

export const CiscoFirewall: React.FC<CiscoIconProps> = ({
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
      className={`cisco-icon cisco-firewall ${className}`}
      aria-label="Cisco Firewall"
      {...props}
    >
      {/* 3D Slanted Brick Wall Structure (Classic Cisco PIX / ASA Firewall) */}
      {/* Front Face with Brick Pattern */}
      <rect
        x="10"
        y="18"
        width="44"
        height="32"
        rx="2"
        fill="currentColor"
        fillOpacity="0.85"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* 3D Top Depth */}
      <path
        d="M10 18 L20 8 L54 8 L44 18 Z"
        fill="currentColor"
        fillOpacity="0.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* 3D Right Side Depth */}
      <path
        d="M54 8 L54 40 L44 50 L44 18 Z"
        fill="currentColor"
        fillOpacity="0.45"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Mortar Brick Lines */}
      {/* Horizontal Mortar */}
      <line x1="10" y1="26" x2="44" y2="26" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="10" y1="34" x2="44" y2="34" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="10" y1="42" x2="44" y2="42" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />

      {/* Row 1 Vertical Mortar */}
      <line x1="22" y1="18" x2="22" y2="26" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="34" y1="18" x2="34" y2="26" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />

      {/* Row 2 Vertical Mortar */}
      <line x1="16" y1="26" x2="16" y2="34" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="28" y1="26" x2="28" y2="34" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="40" y1="26" x2="40" y2="34" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />

      {/* Row 3 Vertical Mortar */}
      <line x1="22" y1="34" x2="22" y2="42" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="34" y1="34" x2="34" y2="42" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />

      {/* Row 4 Vertical Mortar */}
      <line x1="16" y1="42" x2="16" y2="50" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="28" y1="42" x2="28" y2="50" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />
      <line x1="40" y1="42" x2="40" y2="50" stroke="#ffffff" strokeWidth="1.2" strokeOpacity="0.9" />

      {/* Flame / Protection Badge in Center */}
      <path
        d="M27 40 C25 36 26 31 30 29 C30 32 32 31 33 28 C36 32 37 36 34 39 C33 40 31 41 29 41 C28 41 27.5 40.5 27 40 Z"
        fill="#f97316"
      />
    </svg>
  );
};
