import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import { ArrowUpRight, Star } from 'lucide-react';
import type { GameEntry } from '../../types/game';
import { CoverArtwork } from '../CoverArtwork';
import { DrawingDivider, MaskedHeading, ScrollReveal } from '../ScrollReveal';
import { useMotionPreferences } from '../../hooks/useMotionPreferences';
import { formatRating, getDisplayPlatform } from '../../utils/gameCalculations';

interface HorizontalGameShelfProps {
  games: GameEntry[];
}

export function HorizontalGameShelf({ games }: HorizontalGameShelfProps) {
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [maxShift, setMaxShift] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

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

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (!enableStickyScroll || games.length <= 1) return;
    const idx = Math.min(games.length - 1, Math.max(0, Math.round(latest * (games.length - 1))));
    setActiveIndex(idx);
  });

  if (games.length < 2) return null;

  const wrapperHeightPx = enableStickyScroll
    ? Math.max(760, Math.round(maxShift + 560))
    : undefined;

  return (
    <section
      aria-label="Favourites and highest-rated gallery"
      className="relative border-y border-[#373936] bg-[#1C1D1B]"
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
                    <p className="editorial-kicker text-[#8FA184]">Curated Shelf</p>
                    <MaskedHeading trigger="scroll">
                      <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F1EEE8]">
                        Favourites &amp; Highest-Rated
                      </h2>
                    </MaskedHeading>
                  </div>

                  <div className="flex items-center gap-4">
                    {enableStickyScroll && (
                      <div className="hidden items-center gap-3 lg:flex">
                        <span className="font-mono text-xs text-[#8FA184] tabular-nums">
                          {String(activeIndex + 1).padStart(2, '0')} / {String(games.length).padStart(2, '0')}
                        </span>
                        <div className="h-[2px] w-24 overflow-hidden bg-[#373936]">
                          <motion.div
                            style={{ scaleX: scrollYProgress, transformOrigin: '0% 50%' }}
                            className="h-full w-full bg-[#8FA184]"
                          />
                        </div>
                      </div>
                    )}
                    <Link
                      to="/rankings"
                      className="group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-[#A7A29E] hover:text-[#A4B59A] transition-colors"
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
                ? 'mt-9 w-full overflow-hidden'
                : 'mt-9 w-full overflow-x-auto no-scrollbar'
            }
          >
            <motion.div
              ref={trackRef}
              style={enableStickyScroll ? { x: translateX } : undefined}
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
                  <div className="relative aspect-[3/4] w-full overflow-hidden border border-[#373936] bg-[#20211F] transition-all duration-300 group-hover:border-[#8FA184]/80 group-hover:shadow-[0_18px_36px_-22px_rgba(143,161,132,0.3)]">
                    <CoverArtwork
                      src={game.coverUrl}
                      alt={`${game.title} cover artwork`}
                      title={game.title}
                      aspect="portrait"
                      className="h-full w-full group-hover:[&_img]:scale-[1.045]"
                    />
                    <span
                      className={`absolute top-3 left-3 bg-[#171717]/90 px-2 py-0.5 font-mono text-[10px] tracking-[0.16em] tabular-nums ${
                        index === 0 ? 'text-[#BDA36C] font-semibold' : 'text-[#F1EEE8]'
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    {game.rating !== null && (
                      <span className="absolute right-3 bottom-3 bg-[#171717]/92 px-2.5 py-1 font-mono text-xs font-semibold text-[#8FA184] tabular-nums">
                        {formatRating(game.rating)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display text-base font-bold text-[#F1EEE8] group-hover:text-[#A4B59A] transition-colors truncate">
                        {game.title}
                      </h3>
                      {game.isFavorite && (
                        <Star
                          className="h-3.5 w-3.5 shrink-0 fill-[#BDA36C] text-[#BDA36C]"
                          aria-label="Favourite"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#A7A29E]">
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
}
