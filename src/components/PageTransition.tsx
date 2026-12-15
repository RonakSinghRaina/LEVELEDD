import React, { forwardRef } from 'react';
import { motion } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { PAGE_TRANSITION } from '../lib/motion';

interface PageTransitionProps {
  children: React.ReactNode;
}

export const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(
  function PageTransition({ children }, ref) {
    const { prefersReducedMotion } = useMotionPreferences();

    return (
      <motion.div
        ref={ref}
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={
          prefersReducedMotion
            ? { opacity: 0, pointerEvents: 'none' }
            : { opacity: 0, y: -8, pointerEvents: 'none' }
        }
        transition={prefersReducedMotion ? { duration: 0.14 } : PAGE_TRANSITION}
        className="w-full"
      >
        {children}
      </motion.div>
    );
  }
);
