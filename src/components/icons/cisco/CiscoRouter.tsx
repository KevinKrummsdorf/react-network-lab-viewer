import React from 'react';

export interface CiscoIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  className?: string;
}

export const CiscoRouter: React.FC<CiscoIconProps> = ({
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
      className={`cisco-icon cisco-router ${className}`}
      aria-label="Cisco Router"
      {...props}
    >
      {/* 3D Cylindrical Puck Body */}
      {/* Lower Cylinder Shadow / Base */}
      <path
        d="M6 34 C6 44 58 44 58 34 L58 42 C58 52 6 52 6 42 Z"
        fill="currentColor"
        fillOpacity="0.3"
      />
      {/* Cylinder Rim & Side */}
      <path
        d="M6 22 C6 32 58 32 58 22 L58 36 C58 46 6 46 6 36 Z"
        fill="currentColor"
        fillOpacity="0.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      {/* Top Face Ellipse */}
      <ellipse
        cx="32"
        cy="22"
        rx="26"
        ry="12"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
      />

      {/* 4 Crossing Cisco Arrows (2 converging in, 2 diverging out) */}
      <g stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Top-Left to Center-Right arrow (Inward left) */}
        <path d="M16 19 L28 23" />
        <path d="M24 19 L28 23 L24 25" />

        {/* Bottom-Right to Center-Left arrow (Inward right) */}
        <path d="M48 25 L36 21" />
        <path d="M40 25 L36 21 L40 19" />

        {/* Center outward arrow to Top-Right */}
        <path d="M36 21 L46 17" />
        <path d="M42 16 L46 17 L44 20" />

        {/* Center outward arrow to Bottom-Left */}
        <path d="M28 23 L18 27" />
        <path d="M20 24 L18 27 L22 28" />
      </g>
    </svg>
  );
};
