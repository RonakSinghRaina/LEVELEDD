import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, X } from 'lucide-react';
import { useToasts } from '../context/ToastContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, SPRING_FAVORITE } from '../lib/motion';

function formatToastMessage(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      return parsed.error;
    }
  } catch {
    // plain text toast
  }
  return raw;
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToasts();
  const { prefersReducedMotion } = useMotionPreferences();
  const [isExpanded, setIsExpanded] = useState(false);

  const visibleToasts = toasts.slice(-4);
  const total = visibleToasts.length;

  return (
    <div
      aria-live="polite"
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
      className="pointer-events-none fixed right-4 bottom-4 z-[90] flex flex-col items-end sm:right-6 sm:bottom-6"
    >
      <div className="relative flex flex-col-reverse gap-2.5">
        <AnimatePresence mode="popLayout">
          {visibleToasts.map((toast, idx) => {
            const depthFromFront = total - 1 - idx;
            const stackedScale =
              !isExpanded && !prefersReducedMotion
                ? Math.max(0.88, 1 - depthFromFront * 0.045)
                : 1;
            const stackedY =
              !isExpanded && !prefersReducedMotion ? depthFromFront * 46 : 0;
            const stackedOpacity =
              !isExpanded && depthFromFront >= 3 ? 0 : Math.max(0.72, 1 - depthFromFront * 0.12);

            return (
              <motion.div
                key={toast.id}
                layout={prefersReducedMotion ? false : 'position'}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
                animate={{
                  opacity: isExpanded ? 1 : stackedOpacity,
                  y: stackedY,
                  scale: stackedScale,
                }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.94 }}
                transition={{
                  duration: prefersReducedMotion ? 0.12 : 0.28,
                  ease: EASE_EDITORIAL,
                }}
                style={{
                  zIndex: idx + 1,
                  transformOrigin: 'bottom right',
                }}
                className="pointer-events-auto specular-card flex w-[min(92vw,360px)] items-start gap-3 border border-hairline bg-surface/95 px-4 py-3 text-sm text-ink shadow-2xl backdrop-blur-md"
              >
                {toast.tone === 'success' && (
                  <span className="mt-0.5 shrink-0 text-accent" aria-hidden="true">
                    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none">
                      <motion.path
                        d="M3.2 8.4L6.4 11.6L12.8 4.8"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.34, ease: EASE_EDITORIAL }}
                      />
                    </svg>
                  </span>
                )}
                {toast.tone === 'error' && (
                  <motion.span
                    initial={prefersReducedMotion ? false : { scale: 0.6 }}
                    animate={{ scale: 1 }}
                    transition={SPRING_FAVORITE}
                    className="mt-0.5 shrink-0"
                  >
                    <AlertCircle
                      className="h-4 w-4 text-rose-600 dark:text-rose-400"
                      aria-hidden="true"
                    />
                  </motion.span>
                )}
                <span className="min-w-0 flex-1 break-words leading-snug">
                  {formatToastMessage(toast.message)}
                </span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="btn-tactile ml-auto shrink-0 p-0.5 text-ink-muted transition-colors hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
