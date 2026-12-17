import React, { forwardRef } from 'react';
import { motion } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_SMOOTH } from '../lib/motion';

interface PageTransitionProps {
  children: React.ReactNode;
}

export const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(
  function PageTransition({ children }, ref) {
    const { prefersReducedMotion } = useMotionPreferences();

    return (
      <motion.div
        ref={ref}
        initial={prefersReducedMotion ? { opacity: 0.92 } : { opacity: 0, y: 4 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: prefersReducedMotion
            ? { duration: 0.08 }
            : { duration: 0.18, ease: EASE_SMOOTH },
        }}
        className="w-full"
      >
        {children}
      </motion.div>
    );
  }
);
