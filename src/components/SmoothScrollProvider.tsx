import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import Lenis from 'lenis';
import { useMotionValue, type MotionValue } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';

interface SmoothScrollContextValue {
  scrollVelocity: MotionValue<number>;
  scrollToTopImmediate: () => void;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue | null>(null);

export function useScrollVelocity(): MotionValue<number> | null {
  return useContext(SmoothScrollContext)?.scrollVelocity ?? null;
}

export function useSmoothScroll(): SmoothScrollContextValue | null {
  return useContext(SmoothScrollContext);
}

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const scrollVelocity = useMotionValue(0);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || isTouchDevice || typeof window === 'undefined') {
      scrollVelocity.set(0);
      return;
    }

    const lenis = new Lenis({
      lerp: 0.095,
      smoothWheel: true,
      wheelMultiplier: 0.96,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    let lastActivityAt = performance.now();

    const tick = (time: number) => {
      lenis.raf(time);
      const currentV = scrollVelocity.get();
      if (!lenis.isScrolling && Math.abs(currentV) > 0.02) {
        scrollVelocity.set(currentV * 0.82);
      }

      const settled =
        !lenis.isScrolling &&
        Math.abs(lenis.velocity) < 0.015 &&
        Math.abs(scrollVelocity.get()) <= 0.02 &&
        time - lastActivityAt > 140;

      if (settled) {
        scrollVelocity.set(0);
        rafId = 0;
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const wakeLoop = () => {
      lastActivityAt = performance.now();
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    lenis.on('scroll', ({ velocity }: { velocity: number }) => {
      scrollVelocity.set(velocity);
      wakeLoop();
    });

    // Wake demand-driven Lenis RAF loop on wheel/key/scroll activity
    window.addEventListener('wheel', wakeLoop, { passive: true });
    window.addEventListener('scroll', wakeLoop, { passive: true });
    window.addEventListener('keydown', wakeLoop, { passive: true });

    let modalSyncRaf = 0;
    const syncModalPause = () => {
      modalSyncRaf = 0;
      const hasOpenModal = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]')
      );
      if (hasOpenModal) {
        lenis.stop();
      } else {
        lenis.start();
      }
    };

    const scheduleModalSync = () => {
      if (modalSyncRaf === 0) {
        modalSyncRaf = window.requestAnimationFrame(syncModalPause);
      }
    };

    // Observe only modal/dialog candidates without scanning on every card/list render
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes') {
          scheduleModalSync();
          return;
        }
        for (const node of m.addedNodes) {
          if (
            node instanceof Element &&
            (node.getAttribute('role') === 'dialog' || node.querySelector('[role="dialog"][aria-modal="true"]'))
          ) {
            scheduleModalSync();
            return;
          }
        }
        for (const node of m.removedNodes) {
          if (
            node instanceof Element &&
            (node.getAttribute('role') === 'dialog' || node.querySelector('[role="dialog"][aria-modal="true"]'))
          ) {
            scheduleModalSync();
            return;
          }
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-modal', 'role'],
    });
    syncModalPause();

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (modalSyncRaf !== 0) window.cancelAnimationFrame(modalSyncRaf);
      window.removeEventListener('wheel', wakeLoop);
      window.removeEventListener('scroll', wakeLoop);
      window.removeEventListener('keydown', wakeLoop);
      observer.disconnect();
      lenis.destroy();
      lenisRef.current = null;
      scrollVelocity.set(0);
    };
  }, [prefersReducedMotion, isTouchDevice, scrollVelocity]);

  const scrollToTopImmediate = useCallback(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true, force: true });
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    scrollVelocity.set(0);
  }, [scrollVelocity]);

  const value = useMemo(
    () => ({ scrollVelocity, scrollToTopImmediate }),
    [scrollVelocity, scrollToTopImmediate]
  );

  return (
    <SmoothScrollContext.Provider value={value}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
