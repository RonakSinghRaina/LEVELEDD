import React, { forwardRef } from 'react';
import { motion } from 'motion/react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { PAGE_EXIT_TRANSITION, PAGE_TRANSITION } from '../lib/motion';

interface PageTransitionProps {
  children: React.ReactNode;
}

export const PageTransition = forwardRef<HTMLDivElement, PageTransitionProps>(
  function PageTransition({ children }, ref) {
    const { prefersReducedMotion } = useMotionPreferences();

    return (
      <motion.div
        ref={ref}
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
        animate={{
          opacity: 1,
          y: 0,
          transition: prefersReducedMotion ? { duration: 0.12 } : PAGE_TRANSITION,
        }}
        exit={
          prefersReducedMotion
            ? { opacity: 0, pointerEvents: 'none', transition: { duration: 0.1 } }
            : {
                opacity: 0,
                y: -6,
                pointerEvents: 'none',
                transition: PAGE_EXIT_TRANSITION,
              }
        }
        className="w-full"
      >
        {children}
      </motion.div>
    );
  }
);
