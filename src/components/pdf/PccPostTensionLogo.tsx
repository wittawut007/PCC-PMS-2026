import React from "react";

interface PccPostTensionLogoProps {
  size?: number;
  className?: string;
}

/**
 * Official PCC POST-TENSION rounded-square blue P/T monogram logo.
 * Matches the reference PDF templates cleanly in both screen and print PDFs.
 */
export function PccPostTensionLogo({ size = 44, className }: PccPostTensionLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-label="PCC POST-TENSION Logo"
    >
      <rect width="64" height="64" rx="14" fill="#2563EB" />
      <path
        d="M15.0 17.0H36.0C43.8 17.0 49.0 21.9 49.0 29.6C49.0 37.3 43.8 42.2 36.0 42.2H25.4L22.5 48.0H16.3L24.8 31.0H20.0L17.25 25.5H36.0L38.75 31.0H31.0L28.15 36.7H35.8C40.4 36.7 43.3 33.8 43.3 29.6C43.3 25.4 40.4 22.5 35.8 22.5H17.75L15.0 17.0Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
