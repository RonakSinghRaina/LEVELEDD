import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL } from '../lib/motion';

export type MorphButtonState = 'idle' | 'loading' | 'success';

interface MorphActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  state: MorphButtonState;
  idleLabel: string;
  loadingLabel?: string;
  successLabel?: string;
  idleIcon?: ReactNode;
  className?: string;
}

export function MorphActionButton({
  state,
  idleLabel,
  loadingLabel = 'Working…',
  successLabel = 'Done',
  idleIcon,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: MorphActionButtonProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const isDisabled = disabled || state === 'loading';

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`btn-tactile relative inline-flex items-center justify-center gap-2 overflow-hidden ${className}`}
      {...rest}
    >
      <AnimatePresence mode="wait" initial={false}>
        {state === 'loading' ? (
          <motion.span
            key="loading"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.1, ease: EASE_EDITORIAL }}
            className="inline-flex items-center gap-2"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>{loadingLabel}</span>
          </motion.span>
        ) : state === 'success' ? (
          <motion.span
            key="success"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: EASE_EDITORIAL }}
            className="inline-flex items-center gap-2 text-accent"
          >
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5 shrink-0"
              fill="none"
              aria-hidden="true"
            >
              <motion.path
                d="M3.2 8.4L6.4 11.6L12.8 4.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: EASE_EDITORIAL }}
              />
            </svg>
            <span>{successLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.09, ease: EASE_EDITORIAL }}
            className="inline-flex items-center gap-2"
          >
            {idleIcon}
            <span>{idleLabel}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
