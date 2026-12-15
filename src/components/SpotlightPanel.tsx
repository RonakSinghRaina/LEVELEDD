import React from 'react';

interface SpotlightPanelProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

/**
 * Restrained architectural editorial container with crisp hairline border support.
 * Intentionally avoids cursor-following glows in favour of clean print-like surfaces.
 */
export function SpotlightPanel({
  children,
  className = '',
}: SpotlightPanelProps) {
  return (
    <div className={`relative ${className}`}>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
