import React, { useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { SPRING_CARD_TILT } from '../lib/motion';
import { computeTiltTransform } from '../utils/effectHelpers';

interface TiltGlareFrameProps {
  children: React.ReactNode;
  className?: string;
  maxDeg?: number;
}

/**
 * Dignified 3D perspective tilt + diagonal specular glare wrapper for showcase frames.
 * Automatically degrades to a plain wrapper on touch screens and reduced-motion preferences.
 */
export function TiltGlareFrame({
  children,
  className = '',
  maxDeg = 4,
}: TiltGlareFrameProps) {
  const { allowTilt } = useMotionPreferences();
  const frameRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawGlareX = useMotionValue(50);
  const rawGlareY = useMotionValue(50);

  const rotateX = useSpring(rawRotateX, SPRING_CARD_TILT);
  const rotateY = useSpring(rawRotateY, SPRING_CARD_TILT);
  const glareX = useSpring(rawGlareX, SPRING_CARD_TILT);
  const glareY = useSpring(rawGlareY, SPRING_CARD_TILT);

  const glareBackground = useMotionTemplate`radial-gradient(280px circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.14), transparent 68%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!allowTilt || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    const next = computeTiltTransform(nx, ny, maxDeg);
    rawRotateX.set(next.rotateX);
    rawRotateY.set(next.rotateY);
    rawGlareX.set(next.glareX);
    rawGlareY.set(next.glareY);
  };

  const handleMouseEnter = () => {
    if (allowTilt) setHovered(true);
  };

  const handleMouseLeave = () => {
    if (!allowTilt) return;
    setHovered(false);
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawGlareX.set(50);
    rawGlareY.set(50);
  };

  if (!allowTilt) {
    return (
      <div className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      ref={frameRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        transformPerspective: 980,
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      className={`relative will-change-transform ${className}`}
    >
      {children}
      <motion.div
        aria-hidden="true"
        style={{ background: glareBackground }}
        animate={{ opacity: hovered ? 1 : 0 }}
        transition={{ duration: 0.24 }}
        className="pointer-events-none absolute inset-0 z-20"
      />
    </motion.div>
  );
}
