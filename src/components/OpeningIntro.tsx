import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useGames } from '../context/GamesContext';
import { getNavigationType, useIntroReveal } from '../context/IntroRevealContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, INTRO_SESSION_KEY, shouldShowIntro } from '../lib/motion';
import { extractUniqueSpotlightImages, preloadSpotlightImages } from '../utils/spotlightMedia';

const WORDMARK_LETTERS = ['L', 'E', 'V', 'E', 'L', 'E', 'D'];
const LEVEL_MARKERS = [0, 1, 2, 3, 4];

type IntroPhase = 'showing' | 'fading' | 'done';

export const REPLAY_INTRO_EVENT = 'leveled:replay-intro';

export function OpeningIntro() {
  const { prefersReducedMotion } = useMotionPreferences();
  const { featuredGame, loading: gamesLoading } = useGames();
  const { startIntro, beginReveal } = useIntroReveal();

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<IntroPhase>(() => {
    if (typeof window === 'undefined') return 'done';
    try {
      const seen = sessionStorage.getItem(INTRO_SESSION_KEY);
      return shouldShowIntro(seen, window.location.search, getNavigationType())
        ? 'showing'
        : 'done';
    } catch {
      return 'showing';
    }
  });

  const fadeTimerRef = useRef<number | null>(null);
  const phaseRef = useRef<IntroPhase>(phase);
  phaseRef.current = phase;
  const minHoldElapsedRef = useRef(false);
  const preloadDoneRef = useRef(false);
  const dismissedRef = useRef(false);

  const dismiss = useCallback(() => {
    if (dismissedRef.current || phaseRef.current !== 'showing') return;
    dismissedRef.current = true;
    try {
      sessionStorage.setItem(INTRO_SESSION_KEY, 'true');
    } catch {
      // ignore storage limits
    }
    const fadeDurationMs = prefersReducedMotion ? 160 : 420;
    phaseRef.current = 'fading';
    setPhase('fading');
    beginReveal(prefersReducedMotion);
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
    }
    fadeTimerRef.current = window.setTimeout(() => {
      phaseRef.current = 'done';
      setPhase('done');
      fadeTimerRef.current = null;
    }, fadeDurationMs);
  }, [prefersReducedMotion, beginReveal]);

  const tryFinish = useCallback(() => {
    if (minHoldElapsedRef.current && preloadDoneRef.current) {
      dismiss();
    }
  }, [dismiss]);

  // Targeted preload of ONLY the featured game's 1–3 spotlight images + fonts during intro
  useEffect(() => {
    if (phase !== 'showing') return;
    if (gamesLoading && !featuredGame) return;

    let cancelled = false;
    const spotlightUrls = extractUniqueSpotlightImages(featuredGame).allUrls;

    const fontsReady =
      typeof document !== 'undefined' && document.fonts?.ready
        ? document.fonts.ready.catch(() => undefined)
        : Promise.resolve();

    Promise.all([
      preloadSpotlightImages(spotlightUrls, { timeoutMs: 1250 }),
      fontsReady,
    ]).then(() => {
      if (cancelled) return;
      preloadDoneRef.current = true;
      tryFinish();
    });

    return () => {
      cancelled = true;
    };
  }, [phase, featuredGame, gamesLoading, tryFinish]);

  // Minimum intro beat + hard max-wait safety cap so slow networks never stall the intro
  useEffect(() => {
    if (phase !== 'showing') return;

    dismissedRef.current = false;
    minHoldElapsedRef.current = false;

    const minHoldMs = prefersReducedMotion ? 480 : 1550;
    const maxHoldMs = prefersReducedMotion ? 850 : 2400;

    const minTimer = window.setTimeout(() => {
      minHoldElapsedRef.current = true;
      tryFinish();
    }, minHoldMs);

    const maxTimer = window.setTimeout(() => {
      preloadDoneRef.current = true;
      minHoldElapsedRef.current = true;
      dismiss();
    }, maxHoldMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, prefersReducedMotion, dismiss, tryFinish]);

  useEffect(() => {
    const handleReplay = () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
      dismissedRef.current = false;
      minHoldElapsedRef.current = false;
      preloadDoneRef.current = false;
      startIntro();
      setRunId((n) => n + 1);
      phaseRef.current = 'showing';
      setPhase('showing');
    };
    window.addEventListener(REPLAY_INTRO_EVENT, handleReplay);
    return () => {
      window.removeEventListener(REPLAY_INTRO_EVENT, handleReplay);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, [startIntro]);

  if (phase === 'done') return null;

  const isFading = phase === 'fading';

  return (
    <div
      key={runId}
      role="presentation"
      data-testid="opening-intro"
      aria-label="Leveled introduction"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-canvas select-none transition-opacity ease-[cubic-bezier(0.16,1,0.3,1)] ${
        prefersReducedMotion ? 'duration-150' : 'duration-[420ms]'
      } ${isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
    >
      {/* Subtle architectural Sage horizontal light sweep */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ x: '-110%', opacity: 0 }}
          animate={{ x: ['-110%', '115%'], opacity: [0, 0.72, 0.72, 0] }}
          transition={{ duration: 0.86, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-y-0 left-0 w-[38vw] max-w-lg"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, color-mix(in oklab, var(--accent-sage) 16%, transparent) 50%, transparent 100%)',
          }}
        />
      )}

      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center transition-transform duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isFading && !prefersReducedMotion ? '-translate-y-2 scale-[0.985]' : 'translate-y-0 scale-100'
        }`}
      >
        {/* Sequential minimalist level markers in Moody Sage / Botanical Lichen */}
        <div aria-hidden="true" className="mb-7 flex items-center gap-2.5">
          {LEVEL_MARKERS.map((step) => (
            <motion.span
              key={step}
              initial={prefersReducedMotion ? { opacity: 0.9 } : { opacity: 0.14, scaleY: 0.6 }}
              animate={
                prefersReducedMotion
                  ? { opacity: 0.9 }
                  : { opacity: [0.14, 1, 0.78], scaleY: [0.6, 1.12, 1] }
              }
              transition={{
                duration: 0.38,
                delay: prefersReducedMotion ? 0 : 0.14 + step * 0.07,
                ease: EASE_EDITORIAL,
              }}
              className="block h-3.5 w-[2px] bg-accent"
            />
          ))}
        </div>

        {/* Wide Syne Wordmark with restrained Sage hairline */}
        <div className="relative flex items-center justify-center">
          <motion.span
            aria-hidden="true"
            initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.62, delay: 0.22, ease: EASE_EDITORIAL }}
            className="pointer-events-none absolute inset-x-[-28px] top-1/2 h-px bg-accent/55"
          />
          <p
            aria-label="LEVELED"
            className="font-display relative z-10 flex items-center justify-center text-4xl sm:text-6xl font-extrabold tracking-[0.22em] text-ink pl-[0.22em]"
          >
            {WORDMARK_LETTERS.map((char, idx) => (
              <span key={`${char}-${idx}`} className="inline-block overflow-hidden py-1">
                <motion.span
                  className="inline-block"
                  initial={prefersReducedMotion ? { opacity: 1 } : { y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: prefersReducedMotion ? 0.15 : 0.48,
                    delay: prefersReducedMotion ? 0 : 0.28 + idx * 0.044,
                    ease: EASE_EDITORIAL,
                  }}
                >
                  {char}
                </motion.span>
              </span>
            ))}
          </p>
        </div>

        {/* Thin Sage progress line */}
        <div className="mt-5 h-px w-52 sm:w-64 overflow-hidden bg-hairline">
          <motion.div
            initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0.15 : 0.68,
              delay: prefersReducedMotion ? 0 : 0.52,
              ease: EASE_EDITORIAL,
            }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full bg-accent"
          />
        </div>

        {/* Spaced editorial tagline */}
        <motion.p
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.15 : 0.42,
            delay: prefersReducedMotion ? 0 : 0.82,
            ease: EASE_EDITORIAL,
          }}
          className="mt-5 text-xs sm:text-sm tracking-[0.18em] uppercase text-ink-muted"
        >
          A record of everything I&apos;ve played.
        </motion.p>
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="btn-tactile fixed right-5 bottom-5 sm:right-8 sm:bottom-8 z-20 inline-flex min-h-[38px] items-center border border-hairline bg-canvas px-3.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink-muted hover:border-accent hover:text-ink cursor-pointer"
      >
        Skip Intro
      </button>
    </div>
  );
}
