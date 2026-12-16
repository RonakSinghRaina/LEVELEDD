import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ArrowRight, Loader2, X } from 'lucide-react';
import { GAME_STATUSES, type GameStatus } from '../types/game';
import { useGames } from '../context/GamesContext';
import { useWishlist } from '../context/WishlistContext';
import { CoverArtwork } from './CoverArtwork';
import {
  findDuplicateInCollection,
  getDisplayWishlistPlatform,
} from '../utils/wishlistHelpers';
import { EASE_EDITORIAL } from '../lib/motion';

export function MoveToCollectionModal() {
  const { games } = useGames();
  const { transferTarget, closeTransferModal, transferToCollection } = useWishlist();

  const [status, setStatus] = useState<GameStatus>('Playing');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (transferTarget) {
      setStatus('Playing');
      setError(null);
      setSubmitting(false);
    }
  }, [transferTarget]);

  const duplicate = transferTarget
    ? findDuplicateInCollection(transferTarget, games)
    : null;

  const handleConfirm = async (overrideDuplicate = false) => {
    if (!transferTarget || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await transferToCollection(transferTarget, status, overrideDuplicate);
      closeTransferModal();
    } catch (err) {
      let message = 'Could not transfer this game right now. Your wishlist item was kept safely.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          const rawErr = parsed?.error || err.message;
          message = rawErr.toLowerCase().includes('insufficient permissions')
            ? 'Missing or insufficient permissions. Ensure your Google account is an Active contributor and try signing out and back in.'
            : rawErr;
        } catch {
          message = err.message;
        }
      }
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {transferTarget && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) closeTransferModal();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            className="w-full max-w-lg border border-hairline bg-canvas p-6 sm:p-7 space-y-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <p className="editorial-kicker text-accent">Collection Transfer</p>
                <h2
                  id="transfer-modal-title"
                  className="mt-1 font-display text-2xl font-bold text-ink"
                >
                  Move to My Collection
                </h2>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={closeTransferModal}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Game preview */}
            <div className="flex gap-4 border border-hairline bg-surface p-3.5">
              <div className="aspect-[3/4] w-16 shrink-0 overflow-hidden bg-canvas">
                <CoverArtwork
                  src={transferTarget.coverUrl}
                  alt={`${transferTarget.title} cover`}
                  title={transferTarget.title}
                  aspect="portrait"
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-display text-lg font-bold text-ink truncate">
                  {transferTarget.title}
                </p>
                <p className="text-xs text-ink-muted">
                  {[
                    transferTarget.developer,
                    getDisplayWishlistPlatform(transferTarget),
                    transferTarget.releaseYear ? String(transferTarget.releaseYear) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Metadata preserved automatically'}
                </p>
                {transferTarget.genres.length > 0 && (
                  <p className="text-[11px] text-ink-subtle truncate">
                    {transferTarget.genres.join(' · ')}
                  </p>
                )}
              </div>
            </div>

            {duplicate ? (
              <div className="border border-accent/45 bg-surface p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-sm text-ink">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <p className="font-medium">Already in your played collection</p>
                    <p className="text-xs leading-relaxed text-ink/85">
                      &ldquo;{duplicate.title}&rdquo; is already logged as{' '}
                      <span className="text-accent">{duplicate.status}</span>. To avoid
                      creating a duplicate entry, you can open the existing log or remove this
                      item from Want to Play.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to={`/games/${duplicate.slug}`}
                    onClick={closeTransferModal}
                    className="inline-flex items-center gap-1.5 border border-hairline px-3.5 py-2 text-xs font-medium uppercase tracking-[0.12em] text-ink hover:border-accent hover:text-accent"
                  >
                    <span>Open Existing Entry</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirm(true)}
                    className="btn-tactile inline-flex items-center gap-1.5 bg-accent px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-on-accent hover:bg-accent-hover cursor-pointer disabled:opacity-50"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Remove from Wishlist Only</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  <label className="block editorial-kicker text-ink-muted">
                    Select Initial Status in Collection
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {GAME_STATUSES.map((option) => {
                      const active = status === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          onClick={() => setStatus(option)}
                          aria-pressed={active}
                          className={`min-h-[42px] border px-3 text-xs font-medium uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                            active
                              ? 'border-accent bg-accent text-on-accent'
                              : 'border-hairline bg-surface text-ink-muted hover:border-accent/60 hover:text-ink'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Title, artwork, developer, platform, genres, release year, and your personal
                    note will transfer into your played archive. The wishlist item is removed only
                    after the transfer succeeds.
                  </p>
                </div>

                {error && (
                  <p role="alert" className="border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 border-t border-hairline pt-4">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={closeTransferModal}
                    className="btn-tactile min-h-[40px] border border-hairline px-4 text-xs font-medium uppercase tracking-[0.14em] text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirm(false)}
                    className="btn-tactile inline-flex min-h-[40px] items-center gap-2 bg-accent px-5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{submitting ? 'Transferring...' : 'Confirm Transfer'}</span>
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
