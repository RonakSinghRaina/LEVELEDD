import React, { memo, useEffect, useRef } from 'react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { computeTiltTransform } from '../utils/effectHelpers';

interface TiltGlareFrameProps {
  children: React.ReactNode;
  className?: string;
  maxDeg?: number;
}

/**
 * Dignified 3D perspective tilt + diagonal specular glare wrapper for showcase frames.
 * Zero resting Motion subscriptions, zero permanent GPU layers, and zero React re-renders
 * during hover: runs a short-lived demand-driven RAF lerp only while hovered/settling, then sleeps.
 */
export const TiltGlareFrame = memo(function TiltGlareFrame({
  children,
  className = '',
  maxDeg = 4,
}: TiltGlareFrameProps) {
  const { allowTilt } = useMotionPreferences();
  const frameRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({
    hovered: false,
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
    targetRx: 0,
    targetRy: 0,
    targetGx: 50,
    targetGy: 50,
    opacity: 0,
    rafId: null as number | null,
  });

  useEffect(() => {
    const s = stateRef.current;
    return () => {
      if (s.rafId !== null) {
        window.cancelAnimationFrame(s.rafId);
        s.rafId = null;
      }
    };
  }, []);

  if (!allowTilt || maxDeg <= 0) {
    return <div className={className}>{children}</div>;
  }

  const scheduleTick = () => {
    const s = stateRef.current;
    if (s.rafId !== null) return;

    const tick = () => {
      const frame = frameRef.current;
      const glare = glareRef.current;
      if (!frame) {
        s.rafId = null;
        return;
      }

      const ease = 0.22;
      s.rx += (s.targetRx - s.rx) * ease;
      s.ry += (s.targetRy - s.ry) * ease;
      s.gx += (s.targetGx - s.gx) * ease;
      s.gy += (s.targetGy - s.gy) * ease;
      const targetOpacity = s.hovered ? 1 : 0;
      s.opacity += (targetOpacity - s.opacity) * 0.24;

      const settled =
        !s.hovered &&
        Math.abs(s.rx) < 0.02 &&
        Math.abs(s.ry) < 0.02 &&
        s.opacity < 0.01;

      if (settled) {
        s.rx = 0;
        s.ry = 0;
        s.gx = 50;
        s.gy = 50;
        s.opacity = 0;
        frame.style.transform = '';
        frame.style.willChange = 'auto';
        if (glare) {
          glare.style.opacity = '0';
          glare.style.background = 'none';
        }
        s.rafId = null;
        return;
      }

      frame.style.willChange = 'transform';
      frame.style.transform = `perspective(980px) rotateX(${s.rx.toFixed(3)}deg) rotateY(${s.ry.toFixed(3)}deg)`;

      if (glare) {
        glare.style.opacity = s.opacity.toFixed(3);
        glare.style.background = `radial-gradient(280px circle at ${s.gx.toFixed(1)}% ${s.gy.toFixed(1)}%, rgba(255, 255, 255, 0.14), transparent 68%)`;
      }

      s.rafId = window.requestAnimationFrame(tick);
    };

    s.rafId = window.requestAnimationFrame(tick);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const next = computeTiltTransform(nx, ny, maxDeg);
    const s = stateRef.current;
    s.targetRx = next.rotateX;
    s.targetRy = next.rotateY;
    s.targetGx = next.glareX;
    s.targetGy = next.glareY;
    scheduleTick();
  };

  const handleMouseEnter = () => {
    stateRef.current.hovered = true;
    scheduleTick();
  };

  const handleMouseLeave = () => {
    const s = stateRef.current;
    s.hovered = false;
    s.targetRx = 0;
    s.targetRy = 0;
    s.targetGx = 50;
    s.targetGy = 50;
    scheduleTick();
  };

  return (
    <div
      ref={frameRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative ${className}`}
    >
      {children}
      <div
        ref={glareRef}
        aria-hidden="true"
        style={{ opacity: 0 }}
        className="pointer-events-none absolute inset-0 z-20"
      />
    </div>
  );
});
