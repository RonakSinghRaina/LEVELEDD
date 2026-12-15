import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Eye, EyeOff, ShieldAlert } from 'lucide-react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL } from '../lib/motion';

interface SpoilerGuardProps {
  isSpoiler?: boolean;
  label?: string;
  children: React.ReactNode;
}

export function SpoilerGuard({
  isSpoiler = false,
  label = 'This section contains story spoilers',
  children,
}: SpoilerGuardProps) {
  const [revealed, setRevealed] = useState(false);
  const { prefersReducedMotion } = useMotionPreferences();

  if (!isSpoiler) {
    return <>{children}</>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!revealed ? (
        <motion.div
          key="spoiler-locked"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.22, ease: EASE_EDITORIAL }}
          className="border border-[#373936] bg-[#222222] px-5 py-6 text-center space-y-3"
        >
          <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#BDA36C]">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Spoiler Protection</span>
          </div>
          <p className="text-xs sm:text-sm text-[#A7A29E] max-w-md mx-auto leading-relaxed">
            {label}
          </p>
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="btn-tactile inline-flex items-center gap-2 border border-[#373936] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F1EEE8] hover:border-[#8FA184] hover:text-[#8FA184] transition-colors cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reveal Spoilers</span>
          </button>
        </motion.div>
      ) : (
        <motion.div
          key="spoiler-revealed"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.24, ease: EASE_EDITORIAL }}
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#373936] pb-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#BDA36C]">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Spoiler Revealed</span>
            </span>
            <button
              type="button"
              onClick={() => setRevealed(false)}
              className="btn-tactile inline-flex items-center gap-1.5 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A29E] hover:text-[#F1EEE8] transition-colors cursor-pointer"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide</span>
            </button>
          </div>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
