import { useEffect, useRef } from 'react';
import { useInView } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { resolveScrambleFrame } from '../utils/effectHelpers';

interface ScrambleTextProps {
  text: string;
  className?: string;
  trigger?: 'view' | 'hover' | 'both';
  durationMs?: number;
}

export function ScrambleText({
  text,
  className = '',
  trigger = 'view',
  durationMs = 260,
}: ScrambleTextProps) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const isInView = useInView(spanRef, { once: true, amount: 'some' });
  const hasPlayedViewRef = useRef(false);
  const rafRef = useRef<number>(0);

  const runScramble = () => {
    const el = spanRef.current;
    if (!el || prefersReducedMotion) {
      if (el) el.textContent = text;
      return;
    }

    cancelAnimationFrame(rafRef.current);
    const start = performance.now();
    let frameIndex = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      frameIndex += 1;
      el.textContent = resolveScrambleFrame(text, progress, frameIndex);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        el.textContent = text;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    hasPlayedViewRef.current = false;
    const el = spanRef.current;
    if (el) el.textContent = text;
  }, [text]);

  useEffect(() => {
    if ((trigger === 'view' || trigger === 'both') && isInView && !hasPlayedViewRef.current) {
      hasPlayedViewRef.current = true;
      runScramble();
    }
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInView, text, trigger, prefersReducedMotion]);

  return (
    <span
      ref={spanRef}
      aria-label={text}
      onMouseEnter={
        (trigger === 'hover' || trigger === 'both') && !isTouchDevice
          ? runScramble
          : undefined
      }
      className={className}
    >
      {text}
    </span>
  );
}
