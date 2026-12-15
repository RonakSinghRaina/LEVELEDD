import { useEffect, useState } from 'react';

function getInitialMatch(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

export function useMotionPreferences() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    getInitialMatch('(prefers-reduced-motion: reduce)')
  );
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() =>
    getInitialMatch('(hover: none), (pointer: coarse)')
  );

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerQuery = window.matchMedia('(hover: none), (pointer: coarse)');

    const update = () => {
      setPrefersReducedMotion(motionQuery.matches);
      setIsTouchDevice(pointerQuery.matches);
    };

    update();
    motionQuery.addEventListener('change', update);
    pointerQuery.addEventListener('change', update);
    return () => {
      motionQuery.removeEventListener('change', update);
      pointerQuery.removeEventListener('change', update);
    };
  }, []);

  return {
    prefersReducedMotion,
    isTouchDevice,
    allowTilt: !prefersReducedMotion && !isTouchDevice,
  };
}
