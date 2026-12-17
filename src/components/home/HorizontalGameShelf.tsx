import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowUpRight, Star } from 'lucide-react';
import type { GameEntry } from '../../types/game';
import { CoverArtwork } from '../CoverArtwork';
import { ScrambleText } from '../ScrambleText';
import { DrawingDivider, MaskedHeading, ScrollReveal } from '../ScrollReveal';
import { useScrollVelocity } from '../SmoothScrollProvider';
import { useMotionPreferences } from '../../hooks/useMotionPreferences';
import { clampScrollVelocitySkew } from '../../utils/effectHelpers';
import { formatRating, getDisplayPlatform } from '../../utils/gameCalculations';

interface HorizontalGameShelfProps {
  games: GameEntry[];
}

export const HorizontalGameShelf = memo(function HorizontalGameShelf({ games }: HorizontalGameShelfProps) {
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const lastIndexRef = useRef(0);

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [maxShift, setMaxShift] = useState(0);

  const enableStickyScroll =
    isDesktop && !prefersReducedMotion && !isTouchDevice && games.length >= 3;

  useEffect(() => {
    const updateMeasurements = () => {
      const desktop = window.innerWidth >= 1024;
      setIsDesktop(desktop);
      if (trackRef.current && wrapperRef.current) {
        const overflow = Math.max(0, trackRef.current.scrollWidth - wrapperRef.current.clientWidth);
        setMaxShift(overflow);
      }
    };

    updateMeasurements();
    window.addEventListener('resize', updateMeasurements);
    return () => window.removeEventListener('resize', updateMeasurements);
  }, [games.length]);

  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start start', 'end end'],
  });

  const translateX = useTransform(scrollYProgress, [0, 1], [0, -maxShift]);
  const fallbackVelocity = useMotionValue(0);
  const scrollVelocity = useScrollVelocity() ?? fallbackVelocity;
  const rawSkew = useTransform(scrollVelocity, (v) =>
    prefersReducedMotion ? 0 : clampScrollVelocitySkew(v, 1.5)
  );
  const skewX = useSpring(rawSkew, { stiffness: 180, damping: 28, mass: 0.5 });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (!enableStickyScroll || games.length <= 1) return;
    const idx = Math.min(games.length - 1, Math.max(0, Math.round(latest * (games.length - 1))));
    if (idx === lastIndexRef.current) return;
    lastIndexRef.current = idx;
    if (counterRef.current) {
      counterRef.current.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(games.length).padStart(2, '0')}`;
    }
  });

  if (games.length < 2) return null;

  const wrapperHeightPx = enableStickyScroll
    ? Math.max(760, Math.round(maxShift + 560))
    : undefined;

  return (
    <section
      aria-label="Favourites and highest-rated gallery"
      className="relative border-y border-hairline bg-band"
    >
      <div
        ref={wrapperRef}
        style={wrapperHeightPx ? { height: `${wrapperHeightPx}px` } : undefined}
        className="relative"
      >
        <div
          className={
            enableStickyScroll
              ? 'sticky top-16 flex min-h-[calc(100vh-4rem)] flex-col justify-center overflow-hidden py-12'
              : 'py-16'
          }
        >
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal y={18} duration={0.54}>
              <div className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="editorial-kicker text-accent">
                      <ScrambleText text="Curated Shelf" trigger="view" />
                    </p>
                    <MaskedHeading trigger="scroll">
                      <h2 className="font-display font-display-interactive text-3xl sm:text-4xl font-extrabold text-ink">
                        Favourites &amp; Highest-Rated
                      </h2>
                    </MaskedHeading>
                  </div>

                  <div className="flex items-center gap-4">
                    {enableStickyScroll && (
                      <div className="hidden items-center gap-3 lg:flex">
                        <span ref={counterRef} className="font-mono text-xs text-accent tabular-nums">
                          01 / {String(games.length).padStart(2, '0')}
                        </span>
                        <div className="h-[2px] w-24 overflow-hidden bg-hairline">
                          <motion.div
                            style={{ scaleX: scrollYProgress, transformOrigin: '0% 50%' }}
                            className="h-full w-full bg-accent"
                          />
                        </div>
                      </div>
                    )}
                    <Link
                      to="/rankings"
                      className="group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-ink-muted hover:text-accent transition-colors"
                    >
                      <span>Full Rankings</span>
                      <ArrowUpRight
                        className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </div>
                <DrawingDivider />
              </div>
            </ScrollReveal>
          </div>

          <div
            className={
              enableStickyScroll
                ? 'fade-edge-x mt-9 w-full overflow-hidden'
                : 'fade-edge-x mt-9 w-full overflow-x-auto no-scrollbar'
            }
          >
            <motion.div
              ref={trackRef}
              style={
                enableStickyScroll
                  ? { x: translateX, skewX }
                  : prefersReducedMotion
                    ? undefined
                    : { skewX }
              }
              className={`flex gap-6 px-4 sm:px-6 lg:px-[max(2rem,calc((100vw-72rem)/2+2rem))] ${
                enableStickyScroll ? 'will-change-transform' : ''
              }`}
            >
              {games.map((game, index) => (
                <Link
                  key={game.id}
                  to={`/games/${game.slug}`}
                  state={{ coverSource: 'shelf', from: '/' }}
                  className="group relative flex w-[230px] sm:w-[260px] shrink-0 flex-col space-y-3.5"
                >
                  <div className="specular-card relative aspect-[3/4] w-full overflow-hidden border border-hairline bg-surface transition-all duration-300 group-hover:border-accent/80 group-hover:shadow-xl">
                    <CoverArtwork
                      src={game.coverUrl}
                      alt={`${game.title} cover artwork`}
                      title={game.title}
                      aspect="portrait"
                      className="h-full w-full group-hover:[&_img]:scale-[1.045]"
                    />
                    <span
                      className={`absolute top-3 left-3 bg-canvas/90 px-2 py-0.5 font-mono text-[10px] tracking-[0.16em] tabular-nums ${
                        index === 0 ? 'text-accent font-semibold' : 'text-ink'
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {game.rating !== null && (
                      <span className="absolute right-3 bottom-3 bg-canvas/92 px-2.5 py-1 font-mono text-xs font-semibold text-accent tabular-nums">
                        {formatRating(game.rating)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display font-display-interactive text-base font-bold text-ink group-hover:text-accent transition-colors truncate">
                        {game.title}
                      </h3>
                      {game.isFavorite && (
                        <Star
                          className="h-3.5 w-3.5 shrink-0 fill-gold text-gold"
                          aria-label="Favourite"
                        />
                      )}
                    </div>
                    <p className="text-xs text-ink-muted">
                      {getDisplayPlatform(game)} · {game.releaseYear}
                    </p>
                  </div>
                </Link>
              ))}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
});
