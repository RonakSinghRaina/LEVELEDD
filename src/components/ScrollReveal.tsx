import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_SMOOTH } from '../lib/motion';

interface RevealOnMountProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  duration?: number;
  className?: string;
}

/**
 * GPU-composited entrance for above-the-fold elements on tab entry.
 * Staggers header, controls, and lead content so pages unfold smoothly
 * rather than snapping in all at once.
 */
export function RevealOnMount({
  children,
  delay = 0,
  y = 18,
  duration = 0.52,
  className,
}: RevealOnMountProps) {
  const { prefersReducedMotion } = useMotionPreferences();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration,
        delay,
        ease: EASE_SMOOTH,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ScrollRevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  duration?: number;
  amount?: number;
  className?: string;
}

/**
 * Progressive scroll-triggered reveal for below-the-fold sections and cards.
 * Uses opacity + translateY only (compositor-only, zero layout reflow)
 * and fires once as each block enters the viewport.
 */
export function ScrollReveal({
  children,
  delay = 0,
  y = 22,
  duration = 0.58,
  amount = 0.1,
  className,
}: ScrollRevealProps) {
  const { prefersReducedMotion } = useMotionPreferences();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount, margin: '0px 0px -36px 0px' }}
      transition={{
        duration,
        delay,
        ease: EASE_SMOOTH,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
