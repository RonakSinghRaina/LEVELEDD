import React, { memo, useRef } from 'react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';

interface SpotlightPanelProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

/**
 * Editorial architectural surface with mouse-tracking specular 1px border glow
 * and whisper-soft radial sheen. Updates CSS variables directly on DOM refs
 * for zero-re-render 60fps pointer responsiveness.
 */
export const SpotlightPanel = memo(function SpotlightPanel({
  children,
  className = '',
  interactive = true,
}: SpotlightPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { allowTilt } = useMotionPreferences();
  const trackPointer = interactive && allowTilt;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!trackPointer || !panelRef.current) return;
    const rect = panelRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    panelRef.current.style.setProperty('--spotlight-x', `${x.toFixed(1)}px`);
    panelRef.current.style.setProperty('--spotlight-y', `${y.toFixed(1)}px`);
    panelRef.current.style.setProperty('--spotlight-opacity', '1');
  };

  const handleMouseLeave = () => {
    if (!trackPointer || !panelRef.current) return;
    panelRef.current.style.setProperty('--spotlight-opacity', '0');
  };

  return (
    <div
      ref={panelRef}
      onMouseMove={trackPointer ? handleMouseMove : undefined}
      onMouseLeave={trackPointer ? handleMouseLeave : undefined}
      className={`editorial-spotlight ${className}`}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
});
