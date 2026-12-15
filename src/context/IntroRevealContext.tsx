import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { INTRO_SESSION_KEY, shouldShowIntro } from '../lib/motion';

export type RevealStage = 'intro' | 'revealing' | 'settled';

interface IntroRevealContextValue {
  revealStage: RevealStage;
  isPostIntroReveal: boolean;
  startIntro: () => void;
  beginReveal: (reducedMotion?: boolean) => void;
}

const IntroRevealContext = createContext<IntroRevealContextValue | null>(null);

export function getNavigationType(): string | undefined {
  if (
    typeof performance === 'undefined' ||
    typeof performance.getEntriesByType !== 'function'
  ) {
    return undefined;
  }
  const nav = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  return nav?.type;
}

function getInitialRevealStage(): RevealStage {
  if (typeof window === 'undefined') return 'settled';
  try {
    const seen = sessionStorage.getItem(INTRO_SESSION_KEY);
    return shouldShowIntro(seen, window.location.search, getNavigationType())
      ? 'intro'
      : 'settled';
  } catch {
    return 'intro';
  }
}

export function IntroRevealProvider({ children }: { children: ReactNode }) {
  const [revealStage, setRevealStage] = useState<RevealStage>(getInitialRevealStage);
  const settleTimerRef = useRef<number | null>(null);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  const startIntro = useCallback(() => {
    clearSettleTimer();
    setRevealStage('intro');
  }, [clearSettleTimer]);

  const beginReveal = useCallback(
    (reducedMotion = false) => {
      clearSettleTimer();
      if (reducedMotion) {
        setRevealStage('settled');
        return;
      }
      setRevealStage('revealing');
      settleTimerRef.current = window.setTimeout(() => {
        setRevealStage('settled');
        settleTimerRef.current = null;
      }, 1150);
    },
    [clearSettleTimer]
  );

  useEffect(() => {
    return () => clearSettleTimer();
  }, [clearSettleTimer]);

  const value = useMemo<IntroRevealContextValue>(
    () => ({
      revealStage,
      isPostIntroReveal: revealStage === 'revealing',
      startIntro,
      beginReveal,
    }),
    [revealStage, startIntro, beginReveal]
  );

  return (
    <IntroRevealContext.Provider value={value}>
      {children}
    </IntroRevealContext.Provider>
  );
}

export function useIntroReveal(): IntroRevealContextValue {
  const ctx = useContext(IntroRevealContext);
  if (!ctx) {
    return {
      revealStage: 'settled',
      isPostIntroReveal: false,
      startIntro: () => {},
      beginReveal: () => {},
    };
  }
  return ctx;
}
