import React from 'react';

interface BrandMarkProps {
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="rsg-hex-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#22D3EE" />
        <stop offset="52%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#8B5CF6" />
      </linearGradient>
    </defs>
    <polygon
      points="20,2 36,11 36,29 20,38 4,29 4,11"
      fill="#0B1124"
      stroke="url(#rsg-hex-grad)"
      strokeWidth="2.2"
    />
    <path
      d="M13 27V13H22.2C25.3 13 27.2 14.7 27.2 17.4C27.2 19.6 25.8 21.1 23.6 21.6L27.8 27H23.7L19.9 22H16.6V27H13ZM16.6 19.1H21.7C22.9 19.1 23.7 18.4 23.7 17.4C23.7 16.4 22.9 15.8 21.7 15.8H16.6V19.1Z"
      fill="url(#rsg-hex-grad)"
    />
    <path d="M10 31.5L20 37L30 31.5" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.2" />
  </svg>
);
