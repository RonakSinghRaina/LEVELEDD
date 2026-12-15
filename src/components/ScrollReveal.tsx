import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, EASE_SMOOTH } from '../lib/motion';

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

interface MaskedHeadingProps {
  children: ReactNode;
  delay?: number;
  duration?: number;
  trigger?: 'mount' | 'scroll';
  className?: string;
}

/**
 * Editorial masked headline reveal: display typography glides smoothly up
 * from behind a clean overflow-hidden baseline mask.
 */
export function MaskedHeading({
  children,
  delay = 0,
  duration = 0.64,
  trigger = 'mount',
  className,
}: MaskedHeadingProps) {
  const { prefersReducedMotion } = useMotionPreferences();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  if (trigger === 'scroll') {
    return (
      <div className={`overflow-hidden ${className ?? ''}`}>
        <motion.div
          initial={{ y: '104%', opacity: 0.01 }}
          whileInView={{ y: '0%', opacity: 1 }}
          viewport={{ once: true, amount: 0.25, margin: '0px 0px -24px 0px' }}
          transition={{ duration, delay, ease: EASE_EDITORIAL }}
        >
          {children}
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden ${className ?? ''}`}>
      <motion.div
        initial={{ y: '104%', opacity: 0.01 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{ duration, delay, ease: EASE_EDITORIAL }}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface DrawingDividerProps {
  delay?: number;
  duration?: number;
  trigger?: 'mount' | 'scroll';
  tone?: 'graphite' | 'sage' | 'gold';
  className?: string;
}

const DIVIDER_TONE_CLASS = {
  graphite: 'bg-[#373936]',
  sage: 'bg-[#8FA184]/45',
  gold: 'bg-[#BDA36C]/55',
} as const;

/**
 * Architectural horizontal hairline that draws smoothly left-to-right
 * using GPU-composited scaleX.
 */
export function DrawingDivider({
  delay = 0.06,
  duration = 0.72,
  trigger = 'scroll',
  tone = 'graphite',
  className = '',
}: DrawingDividerProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const colorClass = DIVIDER_TONE_CLASS[tone];

  if (prefersReducedMotion) {
    return <div aria-hidden="true" className={`h-px w-full ${colorClass} ${className}`} />;
  }

  if (trigger === 'mount') {
    return (
      <motion.div
        aria-hidden="true"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration, delay, ease: EASE_EDITORIAL }}
        style={{ transformOrigin: 'left' }}
        className={`h-px w-full ${colorClass} ${className}`}
      />
    );
  }

  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.4 }}
      transition={{ duration, delay, ease: EASE_EDITORIAL }}
      style={{ transformOrigin: 'left' }}
      className={`h-px w-full ${colorClass} ${className}`}
    />
  );
}
