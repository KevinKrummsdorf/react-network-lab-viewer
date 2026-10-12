import React from 'react';
import { CiscoIconProps } from './CiscoRouter';

export const CiscoMultilayerSwitch: React.FC<CiscoIconProps> = ({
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
      className={`cisco-icon cisco-multilayer-switch ${className}`}
      aria-label="Cisco Multilayer Switch"
      {...props}
    >
      {/* 3D Box Chassis */}
      {/* Front Face */}
      <rect
        x="6"
        y="28"
        width="52"
        height="18"
        rx="2"
        fill="currentColor"
        fillOpacity="0.85"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* 3D Top Perspective */}
      <path
        d="M6 28 L18 16 L58 16 L58 28 Z"
        fill="currentColor"
        fillOpacity="0.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />

      {/* Multilayer / Layer 3 4-Way Cross Arrows on Front Face */}
      <g stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Horizontal bidirectional */}
        <path d="M16 37 L48 37" />
        <path d="M43 34 L48 37 L43 40" />
        <path d="M21 34 L16 37 L21 40" />

        {/* Diagonal Cross (Layer 3 Routing Matrix) */}
        <path d="M24 31 L40 43" />
        <path d="M40 31 L24 43" />
      </g>

      {/* Mini Top Matrix Indicator */}
      <circle cx="38" cy="22" r="1.5" fill="#ffffff" fillOpacity="0.7" />
      <circle cx="44" cy="22" r="1.5" fill="#ffffff" fillOpacity="0.7" />
      <circle cx="32" cy="22" r="1.5" fill="#ffffff" fillOpacity="0.7" />
    </svg>
  );
};
