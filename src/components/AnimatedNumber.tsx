import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL } from '../lib/motion';
import { formatOdometerTokens } from '../utils/effectHelpers';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  formatLocale?: boolean;
  suffix?: string;
  duration?: number;
  immediate?: boolean;
  className?: string;
}

const DIGIT_STACK = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function OdometerDigit({
  digit,
  duration,
  delay,
}: {
  digit: number;
  duration: number;
  delay: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-block h-[1.16em] overflow-hidden align-baseline tabular-nums leading-[1.16]"
    >
      {/* Invisible block glyph establishes exact natural width of the active typeface (e.g. wide Syne numerals) and locks height 1:1 with the 10-row stack */}
      <span className="invisible block h-[1.16em] select-none px-[0.03em] leading-[1.16]">
        {digit}
      </span>
      <motion.span
        initial={{ y: '0%' }}
        animate={{ y: `${-digit * 10}%` }}
        transition={{
          duration,
          delay,
          ease: EASE_EDITORIAL,
        }}
        className="absolute top-0 left-0 right-0 flex flex-col"
      >
        {DIGIT_STACK.map((n) => (
          <span
            key={n}
            className="flex h-[1.16em] items-center justify-center leading-[1.16]"
          >
            {n}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/**
 * Mechanical odometer rolling counter for editorial KPIs and tabular scores.
 * Degrades cleanly to plain static text under prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  formatLocale = false,
  suffix = '',
  duration = 0.58,
  immediate = false,
  className = '',
}: AnimatedNumberProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const spanRef = useRef<HTMLSpanElement>(null);
  const isInView = useInView(spanRef, { once: true, amount: 'some' });
  const [activated, setActivated] = useState(prefersReducedMotion || immediate);

  useEffect(() => {
    if (prefersReducedMotion || isInView) {
      setActivated(true);
      return;
    }
    const el = spanRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 1.1 && rect.bottom > -40) {
      setActivated(true);
    }
  }, [isInView, prefersReducedMotion, value]);

  const tokens = useMemo(
    () => formatOdometerTokens(value, decimals, formatLocale),
    [value, decimals, formatLocale]
  );

  const accessibleText = `${tokens.map((t) => t.char).join('')}${suffix}`;

  if (prefersReducedMotion) {
    return (
      <span ref={spanRef} className={`tabular-nums ${className}`}>
        {accessibleText}
      </span>
    );
  }

  return (
    <span
      ref={spanRef}
      aria-label={accessibleText}
      className={`inline-flex items-baseline tabular-nums ${className}`}
    >
      <span className="sr-only">{accessibleText}</span>
      {tokens.map((token, idx) =>
        token.kind === 'digit' && token.digit !== undefined ? (
          <OdometerDigit
            key={`d-${tokens.length - idx}`}
            digit={activated ? token.digit : 0}
            duration={duration}
            delay={Math.min(idx * 0.035, 0.14)}
          />
        ) : (
          <span key={`s-${idx}`} aria-hidden="true" className="inline-block leading-[1.16]">
            {token.char}
          </span>
        )
      )}
      {suffix && (
        <span aria-hidden="true" className="leading-[1.16]">
          {suffix}
        </span>
      )}
    </span>
  );
}
