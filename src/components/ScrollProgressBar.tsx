import { motion, useScroll, useSpring } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { SPRING_SCROLL_BAR } from '../lib/motion';

interface ScrollProgressBarProps {
  offsetTopClass?: string;
  label?: string;
}

export function ScrollProgressBar({
  offsetTopClass = 'top-16',
  label = 'Reading progress',
}: ScrollProgressBarProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, SPRING_SCROLL_BAR);

  return (
    <div
      aria-label={label}
      className={`pointer-events-none fixed right-0 left-0 ${offsetTopClass} z-30 h-[2px] bg-[#373936]/55`}
    >
      <motion.div
        style={{
          scaleX: prefersReducedMotion ? scrollYProgress : smoothProgress,
          transformOrigin: '0% 50%',
        }}
        className="h-full w-full bg-[#8FA184]"
      />
    </div>
  );
}
