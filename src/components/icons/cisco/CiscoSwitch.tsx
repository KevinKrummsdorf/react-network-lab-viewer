import React from 'react';
import { CiscoIconProps } from './CiscoRouter';

export const CiscoSwitch: React.FC<CiscoIconProps> = ({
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
      className={`cisco-icon cisco-switch ${className}`}
      aria-label="Cisco Switch"
      {...props}
    >
      {/* 3D Isometric / Orthographic Switch Chassis */}
      {/* Bottom chassis base */}
      <path
        d="M6 36 L58 36 L58 44 L6 44 Z"
        fill="currentColor"
        fillOpacity="0.4"
      />
      {/* Front Face */}
      <rect
        x="6"
        y="26"
        width="52"
        height="14"
        rx="2"
        fill="currentColor"
        fillOpacity="0.85"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* Top 3D bevel / shelf */}
      <path
        d="M6 26 L16 16 L58 16 L58 26 Z"
        fill="currentColor"
        fillOpacity="0.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Opposing Horizontal Switch Arrows */}
      <g stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Top arrow pointing right */}
        <path d="M16 29 L48 29" />
        <path d="M43 26 L48 29 L43 32" />

        {/* Bottom arrow pointing left */}
        <path d="M48 37 L16 37" />
        <path d="M21 34 L16 37 L21 40" />
      </g>

      {/* Port indicator LEDs on side */}
      <circle cx="10" cy="30" r="1" fill="#4ade80" />
      <circle cx="10" cy="36" r="1" fill="#4ade80" />
    </svg>
  );
};
