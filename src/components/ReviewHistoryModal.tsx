import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock, History, Loader2, X } from 'lucide-react';
import type { GameEntry, ReviewRevision } from '../types/game';
import { fetchRevisionsForReview } from '../lib/contributorsService';
import { summarizeRevisionChanges } from '../utils/contributorHelpers';
import { formatRating } from '../utils/gameCalculations';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, SPRING_MODAL } from '../lib/motion';

interface ReviewHistoryModalProps {
  open: boolean;
  game: GameEntry;
  onClose: () => void;
}

export function ReviewHistoryModal({ open, game, onClose }: ReviewHistoryModalProps) {
  const { prefersReducedMotion } = useMotionPreferences();
  const [revisions, setRevisions] = useState<ReviewRevision[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const list = await fetchRevisionsForReview(game.id);
        if (active) setRevisions(list);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load revision history.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, game.id, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-history-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.2, ease: EASE_EDITORIAL }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/82 p-3 sm:p-6 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
            transition={prefersReducedMotion ? { duration: 0.1 } : SPRING_MODAL}
            className="my-8 w-full max-w-2xl border border-[#373936] bg-[#171717] shadow-[0_32px_72px_-20px_rgba(0,0,0,0.95)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#373936] px-5 py-4 sm:px-7">
              <div className="space-y-1 min-w-0">
                <p className="editorial-kicker text-[#A6B49A] inline-flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Immutable Revision History</span>
                </p>
                <h2
                  id="review-history-title"
                  className="font-display text-lg sm:text-xl font-bold uppercase text-[#F1EEE8] truncate"
                >
                  {game.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close history modal"
                className="flex h-9 w-9 items-center justify-center border border-transparent text-[#A7A29E] hover:border-[#373936] hover:text-[#F1EEE8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto px-5 py-6 sm:px-7 space-y-4">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-xs text-[#A7A29E] gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-[#A6B49A]" />
                  <span>Loading revisions...</span>
                </div>
              ) : error ? (
                <p className="border border-rose-500/35 bg-rose-950/30 p-4 text-xs text-rose-200">
                  {error}
                </p>
              ) : revisions.length === 0 ? (
                <div className="border border-[#373936] bg-[#222222]/60 px-5 py-10 text-center space-y-1.5">
                  <p className="font-display text-base font-bold text-[#F1EEE8]">
                    Original version — no edits recorded yet
                  </p>
                  <p className="text-xs text-[#A7A29E]">
                    Future edits to this review will preserve immutable previous snapshots here.
                  </p>
                </div>
              ) : (
                <ol className="space-y-4">
                  {revisions.map((rev, idx) => {
                    const summary = summarizeRevisionChanges(rev.previousData, game);
                    const ts = new Date(rev.revisedAt);
                    const dateLabel = Number.isNaN(ts.getTime())
                      ? rev.revisedAt
                      : ts.toLocaleString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        });
                    return (
                      <li
                        key={rev.id}
                        className="border border-[#373936] bg-[#222222] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#373936] pb-2">
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A6B49A]">
                            Snapshot #{revisions.length - idx} · Edited by {rev.editorDisplayName}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#A7A29E]">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            {dateLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#D9DCD0]">{summary.join(' · ')}</p>
                        <div className="border border-[#373936] bg-[#171717] p-3 space-y-1.5 text-xs">
                          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                            Previous: {rev.previousData.status} · Score{' '}
                            {formatRating(rev.previousData.rating)}
                            {rev.previousData.hoursPlayed !== null
                              ? ` · ${rev.previousData.hoursPlayed}h`
                              : ''}
                          </p>
                          {rev.previousData.overallThoughts && (
                            <p className="text-[#F1EEE8]/80 leading-relaxed whitespace-pre-line">
                              {rev.previousData.overallThoughts.slice(0, 500)}
                              {rev.previousData.overallThoughts.length > 500 ? '...' : ''}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
