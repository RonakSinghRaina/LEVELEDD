import { memo, useMemo } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useScrollVelocity } from './SmoothScrollProvider';
import { clampScrollVelocitySkew } from '../utils/effectHelpers';
import { formatRating } from '../utils/gameCalculations';

interface KineticMarqueeProps {
  className?: string;
}

export const KineticMarquee = memo(function KineticMarquee({ className = '' }: KineticMarqueeProps) {
  const { games } = useGames();
  const { prefersReducedMotion } = useMotionPreferences();
  const fallbackVelocity = useMotionValue(0);
  const scrollVelocity = useScrollVelocity() ?? fallbackVelocity;

  const rawSkew = useTransform(scrollVelocity, (v) =>
    prefersReducedMotion ? 0 : clampScrollVelocitySkew(v, 1.4)
  );
  const skewX = useSpring(rawSkew, { stiffness: 180, damping: 28, mass: 0.5 });

  const items = useMemo(() => {
    const topGames = [...games]
      .filter((g) => g.rating !== null)
      .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
      .slice(0, 8);

    if (topGames.length === 0) {
      return ['LEVELED ARCHIVE', 'CURATED CRITIQUE', 'EDITORIAL SCOREBOOK'];
    }

    return topGames.map(
      (g) => `${g.title.toUpperCase()} — ${formatRating(g.rating)}/10`
    );
  }, [games]);

  const ribbonContent = (
    <div className="flex shrink-0 items-center gap-8 pr-8 font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">
      {items.map((label, idx) => (
        <span key={`${label}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
          <span>{label}</span>
          <span className="h-1 w-1 rotate-45 bg-accent/70" aria-hidden="true" />
        </span>
      ))}
    </div>
  );

  return (
    <section
      aria-label="Archive highlights ticker"
      className={`relative overflow-hidden border-y border-hairline/70 bg-surface/40 py-3.5 ${className}`}
    >
      <div className="fade-edge-x mx-auto max-w-[1600px] overflow-hidden">
        <motion.div
          style={prefersReducedMotion ? undefined : { skewX }}
          className="flex w-max items-center"
        >
          <div
            className="flex items-center"
            style={
              prefersReducedMotion
                ? undefined
                : { animation: 'editorial-marquee 42s linear infinite' }
            }
          >
            {ribbonContent}
            {!prefersReducedMotion && ribbonContent}
          </div>
        </motion.div>
      </div>
    </section>
  );
});
