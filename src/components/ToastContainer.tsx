import { AnimatePresence, motion } from 'motion/react';
import { Check, AlertCircle, X } from 'lucide-react';
import { useGames } from '../context/GamesContext';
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
  const { toasts, dismissToast } = useGames();
  const { prefersReducedMotion } = useMotionPreferences();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-[90] flex flex-col gap-2 sm:right-6 sm:bottom-6"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout={prefersReducedMotion ? false : 'position'}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.24,
              ease: EASE_EDITORIAL,
            }}
            className="pointer-events-auto flex items-start gap-3 border border-hairline bg-surface px-4 py-3 text-sm text-ink max-w-sm shadow-2xl"
          >
            {toast.tone === 'success' && (
              <motion.span
                initial={prefersReducedMotion ? false : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={SPRING_FAVORITE}
                className="mt-0.5 shrink-0"
              >
                <Check className="h-4 w-4 text-accent" aria-hidden="true" />
              </motion.span>
            )}
            {toast.tone === 'error' && (
              <motion.span
                initial={prefersReducedMotion ? false : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={SPRING_FAVORITE}
                className="mt-0.5 shrink-0"
              >
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              </motion.span>
            )}
            <span className="min-w-0 flex-1 break-words leading-snug">
              {formatToastMessage(toast.message)}
            </span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="btn-tactile ml-auto shrink-0 p-0.5 text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
