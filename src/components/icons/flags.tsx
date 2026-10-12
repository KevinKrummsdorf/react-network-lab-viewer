import React from 'react';

export const FlagUK: React.FC<{ size?: number }> = ({ size = 16 }) => {
  const height = Math.round((size * 12) / 16);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 60 30"
      style={{ borderRadius: 2, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    >
      <clipPath id="uk-flag-clip">
        <rect width="60" height="30" rx="3" />
      </clipPath>
      <g clipPath="url(#uk-flag-clip)">
        <rect width="60" height="30" fill="#012169" />
        {/* White diagonals */}
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        {/* Red diagonals */}
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="2" />
        {/* White cross */}
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        {/* Red cross */}
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
};

export const FlagGermany: React.FC<{ size?: number }> = ({ size = 16 }) => {
  const height = Math.round((size * 12) / 16);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 5 3"
      style={{ borderRadius: 2, display: 'inline-block', verticalAlign: 'middle' }}
      aria-hidden="true"
    >
      <clipPath id="de-flag-clip">
        <rect width="5" height="3" rx="0.3" />
      </clipPath>
      <g clipPath="url(#de-flag-clip)">
        <rect width="5" height="1" y="0" fill="#000000" />
        <rect width="5" height="1" y="1" fill="#DD0000" />
        <rect width="5" height="1" y="2" fill="#FFCE00" />
      </g>
    </svg>
  );
};
