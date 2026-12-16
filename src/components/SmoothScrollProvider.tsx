import React, { createContext, useContext, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { useMotionValue, type MotionValue } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';

interface SmoothScrollContextValue {
  scrollVelocity: MotionValue<number>;
}

const SmoothScrollContext = createContext<SmoothScrollContextValue | null>(null);

export function useScrollVelocity(): MotionValue<number> | null {
  return useContext(SmoothScrollContext)?.scrollVelocity ?? null;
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
      lerp: 0.088,
      smoothWheel: true,
      wheelMultiplier: 0.94,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ({ velocity }: { velocity: number }) => {
      scrollVelocity.set(velocity);
    });

    const syncModalPause = () => {
      const hasOpenModal = Boolean(
        document.querySelector('[role="dialog"][aria-modal="true"]')
      );
      if (hasOpenModal) {
        lenis.stop();
      } else {
        lenis.start();
      }
    };

    const observer = new MutationObserver(syncModalPause);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-modal', 'role'],
    });
    syncModalPause();

    let rafId = 0;
    const tick = (time: number) => {
      lenis.raf(time);
      // Smoothly decay velocity toward 0 when wheel rests
      const currentV = scrollVelocity.get();
      if (Math.abs(currentV) > 0.02 && !lenis.isScrolling) {
        scrollVelocity.set(currentV * 0.85);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      lenis.destroy();
      lenisRef.current = null;
      scrollVelocity.set(0);
    };
  }, [prefersReducedMotion, isTouchDevice, scrollVelocity]);

  return (
    <SmoothScrollContext.Provider value={{ scrollVelocity }}>
      {children}
    </SmoothScrollContext.Provider>
  );
}
