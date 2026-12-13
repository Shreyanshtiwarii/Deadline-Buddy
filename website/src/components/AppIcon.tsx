import React, { useId } from 'react';

interface AppIconProps {
  className?: string;
}

/**
 * Brand squircle icon for Deadline Buddy (clock + calm checkmark motif).
 */
export const AppIcon: React.FC<AppIconProps> = ({ className = 'h-9 w-9' }) => {
  // Unique per instance: a shared id breaks the gradient when one copy is hidden
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#8b6ff5" />
          <stop offset="100%" stopColor="#6142d4" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />
      <circle
        cx="32"
        cy="34"
        r="16"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeOpacity="0.96"
      />
      <path
        d="M32 25v9l6 4"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 17l5-4M46 17l-5-4"
        stroke="#E2D9FF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="45" cy="46" r="8" fill="#1D1B29" />
      <path
        d="M41.5 46l2.4 2.4 4.8-5"
        stroke="#A7F3D0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
