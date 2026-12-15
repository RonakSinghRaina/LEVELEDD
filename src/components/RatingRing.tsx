import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useInView } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL } from '../lib/motion';
import { getRatingTier, RATING_SCALE_LEGEND } from '../utils/editorialHelpers';

interface RatingRingProps {
  rating: number | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  interactiveScale?: boolean;
  tooltipAlign?: 'left' | 'right';
  tooltipPosition?: 'top' | 'bottom';
}

const SIZE_MAP = {
  sm: { px: 42, stroke: 2, textClass: 'text-xs' },
  md: { px: 54, stroke: 2.5, textClass: 'text-sm' },
  lg: { px: 76, stroke: 3, textClass: 'text-xl' },
} as const;

export function RatingRing({
  rating,
  size = 'md',
  className = '',
  interactiveScale = false,
  tooltipAlign = 'left',
  tooltipPosition = 'bottom',
}: RatingRingProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const containerRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(containerRef, { once: true, amount: 0.35 });
  const hasEnteredRef = useRef(false);
  const currentScoreRef = useRef<number>(rating ?? 0);
  const tooltipId = useId();

  const [scaleOpen, setScaleOpen] = useState(false);
  const [displayScore, setDisplayScore] = useState<number | null>(() => rating);

  useEffect(() => {
    if (rating === null) {
      currentScoreRef.current = 0;
      setDisplayScore(null);
      return;
    }

    if (prefersReducedMotion) {
      hasEnteredRef.current = true;
      currentScoreRef.current = rating;
      setDisplayScore(rating);
      return;
    }

    if (!isInView && !hasEnteredRef.current) {
      currentScoreRef.current = rating;
      setDisplayScore(rating);
      return;
    }

    const from = hasEnteredRef.current ? currentScoreRef.current : Math.max(0, rating - 1.5);
    const isInitialReveal = !hasEnteredRef.current;
    hasEnteredRef.current = true;

    const controls = animate(from, rating, {
      duration: isInitialReveal ? 0.55 : 0.42,
      ease: EASE_EDITORIAL,
      onUpdate: (latest) => {
        currentScoreRef.current = latest;
        setDisplayScore(latest);
      },
      onComplete: () => {
        currentScoreRef.current = rating;
        setDisplayScore(rating);
      },
    });

    return () => controls.stop();
  }, [rating, isInView, prefersReducedMotion]);

  const { px, stroke, textClass } = SIZE_MAP[size];
  const radius = (px - stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = rating !== null ? Math.min(1, Math.max(0, rating / 10)) : 0;
  const targetOffset = circumference * (1 - progress);
  const shouldDraw = prefersReducedMotion || isInView || hasEnteredRef.current;
  const activeTier = getRatingTier(rating);

  const label = (() => {
    if (rating === null || displayScore === null) return '—';
    const snapped = Math.round(displayScore * 10) / 10;
    if (Math.abs(snapped - rating) < 0.05) {
      return Number.isInteger(rating) ? `${rating}` : rating.toFixed(1);
    }
    return Number.isInteger(rating) && snapped >= rating - 0.1
      ? `${Math.round(snapped)}`
      : snapped.toFixed(1);
  })();

  const ringCore = (
    <div
      ref={containerRef}
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full bg-[#171717]/94 border border-[#373936] ${
        interactiveScale
          ? 'transition-colors duration-200 hover:border-[#8FA184] focus-visible:ring-1 focus-visible:ring-[#8FA184]'
          : ''
      } ${className}`}
      style={{ width: px, height: px }}
      aria-label={
        rating !== null
          ? `Rated ${rating} out of 10, ${activeTier.label}`
          : 'Not yet rated'
      }
      aria-describedby={interactiveScale && scaleOpen ? tooltipId : undefined}
      tabIndex={interactiveScale ? 0 : undefined}
    >
      <svg
        width={px}
        height={px}
        viewBox={`0 0 ${px} ${px}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={px / 2}
          cy={px / 2}
          r={radius}
          fill="none"
          stroke="rgba(241, 238, 232, 0.12)"
          strokeWidth={stroke}
        />
        {rating !== null && (
          <motion.circle
            cx={px / 2}
            cy={px / 2}
            r={radius}
            fill="none"
            stroke="#8FA184"
            strokeWidth={stroke}
            strokeLinecap="butt"
            strokeDasharray={circumference}
            initial={false}
            animate={{
              strokeDashoffset: shouldDraw ? targetOffset : circumference,
            }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.72, ease: EASE_EDITORIAL }
            }
          />
        )}
      </svg>
      <span
        className={`absolute font-mono font-semibold tabular-nums tracking-tight ${
          rating !== null ? 'text-[#F1EEE8]' : 'text-[#A7A29E]'
        } ${textClass}`}
      >
        {label}
      </span>
    </div>
  );

  if (!interactiveScale) {
    return ringCore;
  }

  const positionClass =
    tooltipPosition === 'top' ? 'bottom-full mb-3' : 'top-full mt-3';
  const alignClass = tooltipAlign === 'right' ? 'right-0' : 'left-0';

  return (
    <div
      className="relative inline-flex"
      onMouseEnter={() => setScaleOpen(true)}
      onMouseLeave={() => setScaleOpen(false)}
      onFocus={() => setScaleOpen(true)}
      onBlur={() => setScaleOpen(false)}
    >
      {ringCore}

      <AnimatePresence>
        {scaleOpen && (
          <motion.div
            id={tooltipId}
            role="tooltip"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: tooltipPosition === 'top' ? 6 : -6 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: tooltipPosition === 'top' ? 4 : -4 }
            }
            transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
            className={`pointer-events-none absolute ${alignClass} ${positionClass} z-50 w-64 border border-[#373936] bg-[#20211F] p-4 text-left shadow-[0_24px_48px_-16px_rgba(0,0,0,0.9)]`}
          >
            <div className="flex items-baseline justify-between gap-2 border-b border-[#373936] pb-2.5">
              <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-[#8FA184]">
                {activeTier.label}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#A7A29E]">
                {rating !== null ? `${rating} / 10` : 'Unrated'}
              </span>
            </div>
            <p className="mt-2.5 text-xs text-[#F1EEE8]/85 leading-relaxed">
              {activeTier.description}
            </p>
            <div className="mt-3 space-y-1 border-t border-[#373936] pt-2.5">
              {RATING_SCALE_LEGEND.slice(0, 5).map((tier) => {
                const isCurrent = tier.label === activeTier.label;
                return (
                  <div
                    key={tier.label}
                    className={`flex items-center justify-between text-[11px] ${
                      isCurrent ? 'text-[#8FA184] font-medium' : 'text-[#A7A29E]/75'
                    }`}
                  >
                    <span>{tier.label}</span>
                    <span className="font-mono tabular-nums">{tier.range}</span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
