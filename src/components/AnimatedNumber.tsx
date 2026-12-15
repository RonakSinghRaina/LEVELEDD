import { useEffect, useRef, useState } from 'react';
import { animate, useInView } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL } from '../lib/motion';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  formatLocale?: boolean;
  suffix?: string;
  duration?: number;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  formatLocale = false,
  suffix = '',
  duration = 0.75,
  className = '',
}: AnimatedNumberProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const spanRef = useRef<HTMLSpanElement>(null);
  const isInView = useInView(spanRef, { once: true, amount: 0.3 });
  const hasAnimatedRef = useRef(false);
  const currentValueRef = useRef(0);
  const [displayValue, setDisplayValue] = useState(() =>
    prefersReducedMotion ? value : 0
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      currentValueRef.current = value;
      setDisplayValue(value);
      return;
    }

    if (!isInView && !hasAnimatedRef.current) {
      return;
    }

    const from = hasAnimatedRef.current ? currentValueRef.current : 0;
    hasAnimatedRef.current = true;

    const controls = animate(from, value, {
      duration: from === 0 ? duration : 0.45,
      ease: EASE_EDITORIAL,
      onUpdate: (latest) => {
        currentValueRef.current = latest;
        setDisplayValue(latest);
      },
      onComplete: () => {
        currentValueRef.current = value;
        setDisplayValue(value);
      },
    });

    return () => controls.stop();
  }, [value, isInView, prefersReducedMotion, duration]);

  const formatted = (() => {
    if (!Number.isFinite(displayValue)) return '0';
    if (decimals > 0) {
      return displayValue.toFixed(decimals);
    }
    const rounded = Math.round(displayValue);
    return formatLocale ? rounded.toLocaleString() : String(rounded);
  })();

  return (
    <span ref={spanRef} className={className}>
      {formatted}
      {suffix}
    </span>
  );
}
