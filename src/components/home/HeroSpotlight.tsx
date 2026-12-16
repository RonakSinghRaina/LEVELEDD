import { useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowDown, ArrowRight, Star } from 'lucide-react';
import type { GameEntry } from '../../types/game';
import { CoverArtwork } from '../CoverArtwork';
import { Magnetic } from '../Magnetic';
import { ScrambleText } from '../ScrambleText';
import { TiltGlareFrame } from '../TiltGlareFrame';
import { useIntroReveal } from '../../context/IntroRevealContext';
import { useMotionPreferences } from '../../hooks/useMotionPreferences';
import { EASE_EDITORIAL, EASE_SMOOTH } from '../../lib/motion';
import { formatRating, getDisplayPlatform } from '../../utils/gameCalculations';
import { getRatingTier } from '../../utils/editorialHelpers';
import { extractUniqueSpotlightImages } from '../../utils/spotlightMedia';

interface HeroSpotlightProps {
  featuredGame: GameEntry;
  allGames: GameEntry[];
  favoriteGames: GameEntry[];
  canSelectFeatured: boolean;
  isUsingPreviewSamples: boolean;
  onSelectFeatured: (gameId: string) => Promise<void>;
}

export function HeroSpotlight({
  featuredGame,
  allGames,
  favoriteGames,
  canSelectFeatured,
  isUsingPreviewSamples,
  onSelectFeatured,
}: HeroSpotlightProps) {
  const heroRef = useRef<HTMLElement>(null);
  const { revealStage } = useIntroReveal();
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const disableParallax = prefersReducedMotion || isTouchDevice;

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const leftCoverY = useTransform(scrollYProgress, [0, 1], [0, -24]);
  const centerArtY = useTransform(scrollYProgress, [0, 1], [0, 18]);
  const rightInsetY = useTransform(scrollYProgress, [0, 1], [0, -16]);
  const ghostX = useTransform(scrollYProgress, [0, 1], [0, -26]);

  const tier = getRatingTier(featuredGame.rating);

  // Strictly 1–3 distinct images belonging exclusively to the featured game
  const spotlightMedia = useMemo(
    () => extractUniqueSpotlightImages(featuredGame),
    [featuredGame]
  );

  const loggedCountLabel = `${String(allGames.length).padStart(2, '0')} ${
    allGames.length === 1 ? 'GAME' : 'GAMES'
  } LOGGED`;

  const scrollToArchive = () => {
    const target = document.getElementById('archive-overview');
    if (target) target.scrollIntoView({ behavior: 'smooth' });
  };

  // Coordinated post-intro choreography OR refined tab-entry cascade when returning to Home
  const isWaitingForIntro = !prefersReducedMotion && revealStage === 'intro';
  const isChoreographedReveal = !prefersReducedMotion && revealStage === 'revealing';
  const isTabReturnReveal = !prefersReducedMotion && revealStage === 'settled';

  const curtainTransition = isChoreographedReveal
    ? { duration: 0.62, delay: 0.12, ease: EASE_EDITORIAL }
    : isTabReturnReveal
      ? { duration: 0.42, ease: EASE_SMOOTH }
      : { duration: 0 };

  const artDelay = isChoreographedReveal ? 0.24 : isTabReturnReveal ? 0.16 : 0;
  const metaDelay = isChoreographedReveal ? 0.36 : isTabReturnReveal ? 0.26 : 0;

  return (
    <section
      ref={heroRef}
      aria-label="Featured archive spotlight"
      className="relative overflow-hidden"
    >
      {/* UPPER CHARCOAL BLACK BAND (#171717) */}
      <motion.div
        initial={isTabReturnReveal ? { opacity: 0 } : false}
        animate={
          isWaitingForIntro
            ? { opacity: 0, clipPath: 'inset(0% 0% 18% 0%)' }
            : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }
        }
        transition={curtainTransition}
        className="relative bg-transparent pt-10 pb-36 sm:pt-14 sm:pb-48 lg:pt-16 lg:pb-56"
      >
        {/* Subtle top archive timeline nodes */}
        <div
          aria-hidden="true"
          className="mx-auto mb-8 hidden max-w-5xl items-center justify-between px-8 sm:flex"
        >
          {['01', '02', '03', '04', '05'].map((dot, idx) => (
            <div key={dot} className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                  idx === 1 ? 'border-accent/85' : 'border-hairline'
                }`}
              >
                <span
                  className={`h-1 w-1 rounded-full ${
                    idx === 1 ? 'bg-accent' : 'bg-ink-muted/45'
                  }`}
                />
              </span>
            </div>
          ))}
        </div>

        {/* Dynamic Left-Margin Archive Count */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-36 left-6 hidden flex-col items-center gap-3 xl:flex"
        >
          <span className="h-10 w-px bg-accent/50" />
          <span className="font-mono text-[10px] tracking-[0.26em] uppercase text-ink-muted">
            <ScrambleText text={loggedCountLabel} trigger="view" />
          </span>
        </div>

        {/* Centered Editorial Heading: THE COLLECTION */}
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <motion.p
            initial={isTabReturnReveal ? { opacity: 0, y: 10 } : false}
            animate={isWaitingForIntro ? { opacity: 0, y: 6 } : { opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.46,
              delay: isChoreographedReveal ? 0.16 : isTabReturnReveal ? 0.04 : 0,
              ease: EASE_SMOOTH,
            }}
            className="editorial-kicker text-ink-muted"
          >
            <ScrambleText text="Personal Archive · Featured Spotlight" trigger="both" />
          </motion.p>

          <div className="relative mt-4 inline-flex items-center justify-center">
            <motion.span
              aria-hidden="true"
              initial={prefersReducedMotion ? false : { scaleX: 0 }}
              animate={isWaitingForIntro ? { scaleX: 0 } : { scaleX: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.72,
                delay: isChoreographedReveal ? 0.24 : isTabReturnReveal ? 0.14 : 0,
                ease: EASE_EDITORIAL,
              }}
              style={{ transformOrigin: 'center' }}
              className="pointer-events-none hidden sm:block absolute inset-x-[-56px] top-1/2 h-px bg-accent/60"
            />
            <div className="overflow-hidden relative z-10 px-1">
              <motion.h1
                initial={isTabReturnReveal ? { y: '104%', opacity: 0.01 } : false}
                animate={
                  isWaitingForIntro ? { y: '104%', opacity: 0.01 } : { y: '0%', opacity: 1 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.64,
                  delay: isChoreographedReveal ? 0.18 : isTabReturnReveal ? 0.08 : 0,
                  ease: EASE_EDITORIAL,
                }}
                className="font-display text-[1.45rem] sm:text-5xl lg:text-6xl font-extrabold uppercase tracking-[0.04em] text-ink"
              >
                THE COLLECTION
              </motion.h1>
            </div>
          </div>

          <span
            aria-hidden="true"
            className="mx-auto mt-2.5 block h-px w-16 bg-accent/60 sm:hidden"
          />

          <motion.p
            initial={isTabReturnReveal ? { opacity: 0, y: 10 } : false}
            animate={isWaitingForIntro ? { opacity: 0, y: 6 } : { opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.48,
              delay: isChoreographedReveal ? 0.28 : isTabReturnReveal ? 0.15 : 0,
              ease: EASE_SMOOTH,
            }}
            className="mt-4 text-[11px] uppercase tracking-[0.32em] text-ink-muted"
          >
            A record of everything I&apos;ve played.
          </motion.p>

          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.24em] text-accent xl:hidden">
            {loggedCountLabel}
          </p>
        </div>

        {/* Massive Hollow Outlined Ghost Release Year Behind Collage */}
        <motion.div
          aria-hidden="true"
          style={disableParallax ? undefined : { x: ghostX }}
          className="display-stroke pointer-events-none absolute inset-x-0 bottom-8 hidden select-none text-center text-[11rem] leading-none tracking-tight sm:block lg:text-[15rem]"
        >
          {featuredGame.releaseYear}
        </motion.div>
      </motion.div>

      {/* LOWER SMOKED CHARCOAL-OLIVE EDITORIAL BAND WITH OVERLAPPING MONOCHROME COLLAGE */}
      <motion.div
        initial={isTabReturnReveal ? { opacity: 0, y: 16 } : false}
        animate={
          isWaitingForIntro
            ? { opacity: 0, y: 20 }
            : { opacity: 1, y: 0 }
        }
        transition={{
          duration: prefersReducedMotion ? 0 : 0.54,
          delay: isChoreographedReveal ? 0.16 : isTabReturnReveal ? 0.08 : 0,
          ease: EASE_SMOOTH,
        }}
        className="editorial-surface-sage relative pb-16 sm:pb-24"
      >
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {/* Asymmetrical Same-Game Monochrome Photography Composition */}
          <div className="relative -mt-28 sm:-mt-40 lg:-mt-48">
            <div className="relative mx-auto max-w-3xl" data-testid="spotlight-collage">
              {/* Oversized Featured Rating Numeral Behind Collage */}
              {featuredGame.rating !== null && (
                <motion.div
                  aria-hidden="true"
                  data-testid="spotlight-rating-numeral"
                  initial={isTabReturnReveal ? { opacity: 0, y: 12 } : false}
                  animate={isWaitingForIntro ? { opacity: 0, y: 12 } : { opacity: 1, y: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.5,
                    delay: metaDelay,
                    ease: EASE_SMOOTH,
                  }}
                  className="pointer-events-none absolute -bottom-[46px] right-[5%] z-0 hidden select-none font-display text-[6.75rem] font-extrabold leading-[0.82] tracking-tight text-accent/35 sm:block md:text-[7.75rem] md:-bottom-[54px] lg:right-[7%] lg:-bottom-[66px] lg:text-[9.25rem] tabular-nums"
                >
                  {formatRating(featuredGame.rating)}
                </motion.div>
              )}

              {/* Primary Central Wide Monochrome Frame (Featured Game Only — Sole High-Priority Image) */}
              <motion.div
                data-testid="spotlight-primary-frame"
                style={disableParallax ? undefined : { y: centerArtY }}
                initial={isTabReturnReveal ? { opacity: 0, y: 18, scale: 1.015 } : false}
                animate={
                  isWaitingForIntro
                    ? { opacity: 0, y: 20, scale: 1.03 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.58,
                  delay: artDelay,
                  ease: EASE_SMOOTH,
                }}
                className="relative z-10 mx-auto w-full sm:w-[74%]"
              >
                <TiltGlareFrame maxDeg={3.4}>
                  <div className="border-beam specular-card border border-hairline bg-canvas shadow-[0_32px_64px_-20px_rgba(0,0,0,0.78)] transition-colors duration-300 hover:border-accent/70">
                    <Link
                      to={`/games/${featuredGame.slug}`}
                      state={{ coverSource: 'featured', from: '/' }}
                      aria-label={`Open ${featuredGame.title} featured spotlight`}
                      className="group block overflow-hidden"
                    >
                      <CoverArtwork
                        src={spotlightMedia.primary ?? undefined}
                        alt={`${featuredGame.title} monochrome spotlight photograph`}
                        title={featuredGame.title}
                        aspect="banner"
                        priority
                        fetchPriority="high"
                        monochrome
                        className="liquid-refract-hover w-full group-hover:[&_img]:scale-[1.04]"
                      />
                    </Link>
                  </div>
                </TiltGlareFrame>
              </motion.div>

              {/* Supporting Same-Game Monochrome Frames (Rendered Once — Flex Row on Mobile, Overlapping Layers on >= sm) */}
              {(spotlightMedia.left || spotlightMedia.right || featuredGame.rating !== null) && (
                <div className="mt-3 flex items-end justify-between gap-3 sm:contents">
                  <div className="flex items-end gap-2.5 sm:contents">
                    {/* Left Foreground Overlapping Portrait Frame (Same Featured Game, Unique URL) */}
                    {spotlightMedia.left && (
                      <motion.div
                        style={disableParallax ? undefined : { y: leftCoverY }}
                        initial={isTabReturnReveal ? { opacity: 0, y: 20 } : false}
                        animate={
                          isWaitingForIntro
                            ? { opacity: 0, y: 22 }
                            : { opacity: 1, y: 0 }
                        }
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.58,
                          delay: isChoreographedReveal || isTabReturnReveal ? artDelay + 0.08 : 0,
                          ease: EASE_SMOOTH,
                        }}
                        className="w-[84px] shrink-0 sm:absolute sm:-bottom-10 sm:left-0 sm:z-20 sm:w-[178px] lg:w-[206px]"
                      >
                        <TiltGlareFrame maxDeg={4.5}>
                          <div className="specular-card border border-hairline bg-canvas shadow-lg sm:shadow-[0_28px_56px_-14px_rgba(0,0,0,0.82)] transition-colors duration-300 hover:border-accent/70">
                            <Link
                              to={`/games/${featuredGame.slug}`}
                              state={{ coverSource: 'featured', from: '/' }}
                              aria-label={`View ${featuredGame.title} archive cover`}
                              className="group block overflow-hidden"
                            >
                              <CoverArtwork
                                src={spotlightMedia.left}
                                alt={`${featuredGame.title} monochrome portrait artwork`}
                                title={featuredGame.title}
                                aspect="portrait"
                                priority
                                fetchPriority="auto"
                                monochrome
                                className="w-full group-hover:[&_img]:scale-[1.045]"
                              />
                            </Link>
                          </div>
                        </TiltGlareFrame>
                      </motion.div>
                    )}

                    {/* Right Secondary Overlapping Scene Inset (Same Featured Game, Unique URL) */}
                    {spotlightMedia.right && (
                      <motion.div
                        style={disableParallax ? undefined : { y: rightInsetY }}
                        initial={isTabReturnReveal ? { opacity: 0, y: 16 } : false}
                        animate={
                          isWaitingForIntro
                            ? { opacity: 0, y: 18 }
                            : { opacity: 1, y: 0 }
                        }
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.58,
                          delay: isChoreographedReveal || isTabReturnReveal ? artDelay + 0.14 : 0,
                          ease: EASE_SMOOTH,
                        }}
                        className="w-[84px] shrink-0 sm:absolute sm:top-6 sm:right-0 sm:z-20 sm:w-[138px] lg:top-8 lg:w-[164px]"
                      >
                        <TiltGlareFrame maxDeg={4.5}>
                          <div className="specular-card border border-hairline bg-canvas shadow-lg sm:shadow-[0_24px_48px_-14px_rgba(0,0,0,0.75)] transition-colors duration-300 hover:border-accent/70">
                            <Link
                              to={`/games/${featuredGame.slug}`}
                              state={{ coverSource: 'featured', from: '/' }}
                              aria-label={`View ${featuredGame.title} monochrome scene`}
                              className="group block overflow-hidden"
                            >
                              <CoverArtwork
                                src={spotlightMedia.right}
                                alt={`${featuredGame.title} monochrome scene still`}
                                title={featuredGame.title}
                                aspect="portrait"
                                priority
                                fetchPriority="auto"
                                monochrome
                                className="w-full group-hover:[&_img]:scale-[1.045]"
                              />
                            </Link>
                          </div>
                        </TiltGlareFrame>
                      </motion.div>
                    )}
                  </div>

                  {/* Mobile Rating Display */}
                  {featuredGame.rating !== null && (
                    <div
                      aria-hidden="true"
                      className="font-display text-5xl font-extrabold leading-none tracking-tight text-accent tabular-nums sm:hidden"
                    >
                      {formatRating(featuredGame.rating)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Editorial Feature Copy on Smoked Charcoal-Olive Band (High-Contrast Ivory + Deep Sage) */}
          <motion.div
            initial={isTabReturnReveal ? { opacity: 0, y: 18 } : false}
            animate={isWaitingForIntro ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.52,
              delay: metaDelay,
              ease: EASE_SMOOTH,
            }}
            className="mx-auto mt-10 max-w-2xl sm:mt-24 space-y-6 text-left sm:text-center"
          >
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted sm:justify-center">
              <span className="inline-flex items-center gap-1.5 border border-accent/45 bg-canvas px-2.5 py-0.5 font-semibold text-ink">
                <Star className="h-3 w-3 fill-gold text-gold" aria-hidden="true" />
                <span>Featured Entry</span>
              </span>
              <span className="text-accent/55">/</span>
              <span className="text-accent-soft">
                {featuredGame.developer || getDisplayPlatform(featuredGame)}
              </span>
              <span className="text-accent/55">/</span>
              <span className="font-mono tabular-nums">{featuredGame.releaseYear}</span>
              {featuredGame.hoursPlayed !== null && (
                <>
                  <span className="text-accent/55">/</span>
                  <span className="font-mono tabular-nums">{featuredGame.hoursPlayed}h</span>
                </>
              )}
            </div>

            <h2 className="font-display font-display-interactive text-3xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.03] tracking-tight text-ink">
              {featuredGame.title}
            </h2>

            {featuredGame.overallThoughts &&
              !featuredGame.spoilers.wholeReview &&
              !featuredGame.spoilers.overallThoughts && (
                <p className="mx-auto max-w-xl text-sm sm:text-[15px] leading-relaxed text-ink/85">
                  <strong className="font-semibold text-accent">
                    {featuredGame.rating !== null
                      ? `${formatRating(featuredGame.rating)}/10 · ${tier.label} — `
                      : ''}
                  </strong>
                  {featuredGame.overallThoughts}
                </p>
              )}

            <div className="flex flex-wrap items-center gap-4 pt-2 sm:justify-center">
              <Magnetic strength={4}>
                <Link
                  to={`/games/${featuredGame.slug}`}
                  state={{ coverSource: 'featured', from: '/' }}
                  className="btn-tactile group inline-flex min-h-[46px] items-center gap-2.5 bg-accent px-6 text-xs font-semibold uppercase tracking-[0.16em] text-on-accent hover:bg-accent-hover"
                >
                  <span>Read Full Entry</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </Magnetic>

              <Magnetic strength={3.5}>
                <button
                  type="button"
                  onClick={scrollToArchive}
                  className="btn-tactile group inline-flex min-h-[46px] items-center gap-2 border border-hairline bg-canvas/55 px-5 text-xs font-medium uppercase tracking-[0.16em] text-ink hover:border-accent hover:bg-accent/10 hover:text-accent cursor-pointer"
                >
                  <span>Explore Archive</span>
                  <ArrowDown
                    className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-y-0.5"
                    aria-hidden="true"
                  />
                </button>
              </Magnetic>
            </div>

            {canSelectFeatured && !isUsingPreviewSamples && favoriteGames.length > 1 && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2 sm:justify-center">
                <label
                  htmlFor="featured-game-select"
                  className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-muted"
                >
                  Spotlight:
                </label>
                <select
                  id="featured-game-select"
                  value={featuredGame.id}
                  onChange={(e) => void onSelectFeatured(e.target.value)}
                  className="border border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-ink focus:border-accent focus:outline-none cursor-pointer"
                >
                  {favoriteGames.map((fav) => (
                    <option key={fav.id} value={fav.id} className="bg-canvas text-ink">
                      {fav.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </motion.div>
        </div>
      </motion.div>
    </section>
  );
}
