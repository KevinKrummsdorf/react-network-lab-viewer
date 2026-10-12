import React from 'react';
import { CiscoIconProps } from './CiscoRouter';

export const CiscoPC: React.FC<CiscoIconProps> = ({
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
      className={`cisco-icon cisco-pc ${className}`}
      aria-label="Cisco Workstation PC"
      {...props}
    >
      {/* Desktop Monitor Screen Enclosure */}
      <rect
        x="10"
        y="10"
        width="44"
        height="30"
        rx="2.5"
        fill="currentColor"
        fillOpacity="0.85"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* Screen Glare/Inner Bezel */}
      <rect
        x="14"
        y="14"
        width="36"
        height="22"
        rx="1"
        fill="#0f172a"
      />
      {/* Terminal prompt symbol on screen */}
      <path
        d="M18 22 L22 25 L18 28"
        stroke="#38bdf8"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="24"
        y1="28"
        x2="28"
        y2="28"
        stroke="#38bdf8"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Monitor Stand */}
      <path
        d="M28 40 L36 40 L38 46 L26 46 Z"
        fill="currentColor"
        fillOpacity="0.7"
      />

      {/* Workstation Base / Keyboard / Desk Unit */}
      <rect
        x="12"
        y="46"
        width="40"
        height="6"
        rx="1.5"
        fill="currentColor"
        fillOpacity="0.9"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      {/* Power LED and optical slot */}
      <line x1="16" y1="49" x2="30" y2="49" stroke="#94a3b8" strokeWidth="1" strokeLinecap="round" />
      <circle cx="47" cy="49" r="1.2" fill="#22c55e" />
    </svg>
  );
};
