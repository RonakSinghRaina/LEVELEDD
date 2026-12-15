import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Clock,
  History,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { ContributorRecord, ReviewRevision } from '../types/game';
import { useAuth } from '../context/AuthContext';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  inviteContributor,
  removeContributorRecord,
  setContributorStatus,
  subscribeContributors,
  subscribeRecentRevisions,
} from '../lib/contributorsService';
import { OWNER_EMAIL } from '../lib/firebase';
import {
  isValidEmailAddress,
  normalizeEmail,
  summarizeRevisionChanges,
} from '../utils/contributorHelpers';
import { formatRating } from '../utils/gameCalculations';
import { EASE_EDITORIAL, SPRING_MODAL } from '../lib/motion';

function formatIsoDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatIsoTimestampFull(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function ManageContributorsModal() {
  const { isOwner, canContribute } = useAuth();
  const {
    games,
    manageContributorsOpen,
    manageContributorsInitialTab,
    closeManageContributors,
    showToast,
  } = useGames();
  const { prefersReducedMotion } = useMotionPreferences();

  const [activeTab, setActiveTab] = useState<'contributors' | 'activity'>('contributors');
  const [contributors, setContributors] = useState<ContributorRecord[]>([]);
  const [loadingContributors, setLoadingContributors] = useState(false);
  const [contributorsError, setContributorsError] = useState<string | null>(null);

  const [revisions, setRevisions] = useState<ReviewRevision[]>([]);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [revisionsError, setRevisionsError] = useState<string | null>(null);
  const [expandedRevId, setExpandedRevId] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (manageContributorsOpen) {
      setActiveTab(isOwner ? manageContributorsInitialTab : 'activity');
      setFormError(null);
    }
  }, [manageContributorsOpen, manageContributorsInitialTab, isOwner]);

  useEffect(() => {
    if (!manageContributorsOpen || !canContribute) return;

    let unsubContributors: (() => void) | null = null;
    if (isOwner) {
      setLoadingContributors(true);
      setContributorsError(null);
      unsubContributors = subscribeContributors(
        (list) => {
          setContributors(list);
          setLoadingContributors(false);
        },
        (err) => {
          setContributorsError(err.message);
          setLoadingContributors(false);
        }
      );
    }

    setLoadingRevisions(true);
    setRevisionsError(null);
    const unsubRevisions = subscribeRecentRevisions(
      (list) => {
        setRevisions(list);
        setLoadingRevisions(false);
      },
      (err) => {
        setRevisionsError(err.message);
        setLoadingRevisions(false);
      }
    );

    return () => {
      if (unsubContributors) unsubContributors();
      unsubRevisions();
    };
  }, [manageContributorsOpen, canContribute, isOwner]);

  useEffect(() => {
    if (!manageContributorsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeManageContributors();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manageContributorsOpen, closeManageContributors]);

  const gamesById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);

  const activeCount = useMemo(
    () => contributors.filter((c) => c.status === 'active').length,
    [contributors]
  );

  if (!canContribute) return null;

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const normalized = normalizeEmail(emailInput);
    if (!isValidEmailAddress(normalized)) {
      setFormError('Enter a valid Google email address (e.g. friend@gmail.com).');
      return;
    }
    if (normalized === OWNER_EMAIL) {
      setFormError('Your owner account already has full administrative access.');
      return;
    }

    setSubmittingInvite(true);
    try {
      const result = await inviteContributor(normalized, displayNameInput);
      setEmailInput('');
      setDisplayNameInput('');
      showToast(
        result.restored
          ? `Restored contributor access for ${result.email}.`
          : `Invited ${result.email} as a contributor.`,
        'success'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to invite contributor.');
    } finally {
      setSubmittingInvite(false);
    }
  };

  const handleToggleStatus = async (record: ContributorRecord) => {
    const nextStatus = record.status === 'active' ? 'revoked' : 'active';
    setBusyEmail(record.email);
    try {
      await setContributorStatus(record.email, nextStatus);
      showToast(
        nextStatus === 'revoked'
          ? `Paused contributor access for ${record.displayName}.`
          : `Restored contributor access for ${record.displayName}.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update contributor status.', 'error');
    } finally {
      setBusyEmail(null);
    }
  };

  const handleDeleteRecord = async (record: ContributorRecord) => {
    setBusyEmail(record.email);
    try {
      await removeContributorRecord(record.email);
      showToast(`Removed ${record.displayName} from the contributor list.`, 'neutral');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not remove contributor.', 'error');
    } finally {
      setBusyEmail(null);
    }
  };

  return (
    <AnimatePresence>
      {manageContributorsOpen && (
        <motion.div
          key="contributors-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-contributors-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.2, ease: EASE_EDITORIAL }}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/82 p-3 sm:p-6 backdrop-blur-sm"
          onClick={closeManageContributors}
        >
          <motion.div
            key="contributors-modal-panel"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
            transition={prefersReducedMotion ? { duration: 0.1 } : SPRING_MODAL}
            className="my-6 w-full max-w-3xl border border-[#373936] bg-[#171717] shadow-[0_32px_72px_-20px_rgba(0,0,0,0.95)]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#373936] px-5 py-4 sm:px-7">
              <div className="space-y-1">
                <p className="editorial-kicker text-[#8FA184]">
                  {isOwner ? 'Owner Administration' : 'Archive Activity'}
                </p>
                <h2
                  id="manage-contributors-title"
                  className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em] text-[#F1EEE8]"
                >
                  {isOwner ? 'Contributors & Activity' : 'Recent Revision Activity'}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeManageContributors}
                aria-label="Close contributors modal"
                className="btn-tactile flex h-10 w-10 items-center justify-center border border-transparent text-[#A7A29E] hover:border-[#373936] hover:bg-[#222222] hover:text-[#F1EEE8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[#373936] bg-[#1B1C1A] px-5 sm:px-7">
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setActiveTab('contributors')}
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                    activeTab === 'contributors'
                      ? 'border-[#8FA184] text-[#8FA184]'
                      : 'border-transparent text-[#A7A29E] hover:text-[#F1EEE8]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Manage Contributors ({activeCount})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  activeTab === 'activity' || !isOwner
                    ? 'border-[#8FA184] text-[#8FA184]'
                    : 'border-transparent text-[#A7A29E] hover:text-[#F1EEE8]'
                }`}
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Recent Activity ({revisions.length})</span>
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[72vh] overflow-y-auto px-5 py-6 sm:px-7 space-y-6">
              {isOwner && activeTab === 'contributors' ? (
                <>
                  {/* Invite Form */}
                  <form
                    onSubmit={handleInviteSubmit}
                    className="border border-[#373936] bg-[#222222] p-4 sm:p-5 space-y-4"
                  >
                    <div className="space-y-1">
                      <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F1EEE8]">
                        Invite a Friend by Google Email
                      </h3>
                      <p className="text-xs text-[#A7A29E] leading-relaxed">
                        Invited friends can sign in with their verified Google account to publish
                        reviews and edit or delete only their own entries. Only their public display
                        name appears on the site—email addresses remain private.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="sm:col-span-6 space-y-1">
                        <label
                          htmlFor="contributor-email"
                          className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A29E]"
                        >
                          Google Email <span className="text-[#8FA184]">*</span>
                        </label>
                        <input
                          id="contributor-email"
                          type="email"
                          required
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="friend@gmail.com"
                          className="min-h-[40px] w-full border border-[#373936] bg-[#171717] px-3 text-sm text-[#F1EEE8] placeholder:text-[#7E7B76] focus:border-[#8FA184] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-6 space-y-1">
                        <label
                          htmlFor="contributor-name"
                          className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A29E]"
                        >
                          Public Display Name <span className="text-[#7E7B76]">(Optional)</span>
                        </label>
                        <input
                          id="contributor-name"
                          type="text"
                          maxLength={80}
                          value={displayNameInput}
                          onChange={(e) => setDisplayNameInput(e.target.value)}
                          placeholder="e.g. Alex"
                          className="min-h-[40px] w-full border border-[#373936] bg-[#171717] px-3 text-sm text-[#F1EEE8] placeholder:text-[#7E7B76] focus:border-[#8FA184] focus:outline-none"
                        />
                      </div>
                    </div>

                    {formError && <p className="text-xs text-rose-300">{formError}</p>}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#8FA184]" aria-hidden="true" />
                        <span>Enforced server-side in Firestore Security Rules</span>
                      </span>

                      <button
                        type="submit"
                        disabled={submittingInvite}
                        className="btn-tactile inline-flex min-h-[38px] items-center gap-2 bg-[#8FA184] px-4 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] disabled:opacity-50 cursor-pointer"
                      >
                        {submittingInvite ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{submittingInvite ? 'Saving...' : 'Approve Contributor'}</span>
                      </button>
                    </div>
                  </form>

                  {/* Contributors List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#373936] pb-2">
                      <h3 className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#A7A29E]">
                        Approved &amp; Revoked Contributors
                      </h3>
                      <span className="font-mono text-[11px] tabular-nums text-[#7E7B76]">
                        {contributors.length} total
                      </span>
                    </div>

                    {contributorsError ? (
                      <p className="border border-rose-500/35 bg-rose-950/30 p-4 text-xs text-rose-200">
                        {contributorsError}
                      </p>
                    ) : loadingContributors ? (
                      <div className="space-y-2">
                        <div className="skeleton-shimmer h-16 border border-[#373936]" />
                        <div className="skeleton-shimmer h-16 border border-[#373936]" />
                      </div>
                    ) : contributors.length === 0 ? (
                      <div className="border border-[#373936] bg-[#222222]/60 px-5 py-10 text-center space-y-1.5">
                        <p className="font-display text-base font-bold text-[#F1EEE8]">
                          No contributors invited yet
                        </p>
                        <p className="text-xs text-[#A7A29E] max-w-md mx-auto">
                          Add a friend&apos;s Google email above so they can sign in and contribute
                          their own reviews to the archive.
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#373936] border border-[#373936] bg-[#222222]">
                        {contributors.map((record) => {
                          const isBusy = busyEmail === record.email;
                          const isActive = record.status === 'active';
                          return (
                            <li
                              key={record.email}
                              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display text-base font-bold text-[#F1EEE8]">
                                    {record.displayName}
                                  </span>
                                  <span
                                    className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                                      isActive
                                        ? 'border-[#8FA184]/60 bg-[#8FA184]/12 text-[#8FA184]'
                                        : 'border-[#373936] bg-[#171717] text-[#A7A29E]'
                                    }`}
                                  >
                                    {isActive ? 'Active' : 'Revoked'}
                                  </span>
                                </div>
                                <p className="font-mono text-xs text-[#A7A29E] break-all">
                                  {record.email}
                                </p>
                                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7E7B76]">
                                  Invited {formatIsoDateTime(record.invitedAt)}
                                  {' · '}
                                  {record.joinedAt
                                    ? `Joined ${formatIsoDateTime(record.joinedAt)}`
                                    : 'Not signed in yet'}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleStatus(record)}
                                  className={`btn-tactile inline-flex min-h-[34px] items-center gap-1.5 border px-3 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-50 ${
                                    isActive
                                      ? 'border-[#373936] text-[#A7A29E] hover:border-amber-400/50 hover:text-amber-200'
                                      : 'border-[#8FA184]/60 text-[#8FA184] hover:bg-[#8FA184]/15'
                                  }`}
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : isActive ? (
                                    <UserMinus className="h-3 w-3" />
                                  ) : (
                                    <RotateCcw className="h-3 w-3" />
                                  )}
                                  <span>{isActive ? 'Revoke' : 'Restore'}</span>
                                </button>

                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteRecord(record)}
                                  aria-label={`Remove ${record.displayName} permanently`}
                                  className="btn-tactile flex h-[34px] w-[34px] items-center justify-center border border-[#373936] text-[#A7A29E] hover:border-rose-400/60 hover:text-rose-300 cursor-pointer disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </>
              ) : (
                /* Activity & Immutable Revision History Tab */
                <div className="space-y-4">
                  <p className="text-xs text-[#A7A29E] leading-relaxed">
                    Every edit or deletion automatically records an immutable snapshot before the
                    change is applied. Revision history is read-only and visible to the archive
                    owner and active contributors.
                  </p>

                  {revisionsError ? (
                    <p className="border border-rose-500/35 bg-rose-950/30 p-4 text-xs text-rose-200">
                      {revisionsError}
                    </p>
                  ) : loadingRevisions ? (
                    <div className="space-y-2">
                      <div className="skeleton-shimmer h-20 border border-[#373936]" />
                      <div className="skeleton-shimmer h-20 border border-[#373936]" />
                    </div>
                  ) : revisions.length === 0 ? (
                    <div className="border border-[#373936] bg-[#222222]/60 px-5 py-10 text-center space-y-1.5">
                      <p className="font-display text-base font-bold text-[#F1EEE8]">
                        No revision snapshots recorded yet
                      </p>
                      <p className="text-xs text-[#A7A29E] max-w-md mx-auto">
                        Whenever you or an invited contributor edits or deletes a review, the
                        previous version will be archived here automatically.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#373936] border border-[#373936] bg-[#222222]">
                      {revisions.map((rev) => {
                        const currentGame = gamesById.get(rev.reviewId) ?? null;
                        const changes = summarizeRevisionChanges(rev.previousData, currentGame);
                        const isExpanded = expandedRevId === rev.id;

                        return (
                          <li key={rev.id} className="p-4 space-y-2.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                                      rev.action === 'delete'
                                        ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                                        : 'border-[#8FA184]/50 bg-[#8FA184]/12 text-[#8FA184]'
                                    }`}
                                  >
                                    {rev.action === 'delete' ? 'Deleted' : 'Edited'}
                                  </span>
                                  {currentGame ? (
                                    <Link
                                      to={`/games/${currentGame.slug}`}
                                      onClick={closeManageContributors}
                                      className="font-display text-sm font-bold text-[#F1EEE8] hover:text-[#8FA184] transition-colors"
                                    >
                                      {rev.reviewTitle}
                                    </Link>
                                  ) : (
                                    <span className="font-display text-sm font-bold text-[#A7A29E]">
                                      {rev.reviewTitle}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                                  <span>By {rev.editorDisplayName}</span>
                                  <span aria-hidden="true" className="text-[#373936]">/</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3" aria-hidden="true" />
                                    {formatIsoTimestampFull(rev.revisedAt)}
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setExpandedRevId(isExpanded ? null : rev.id)}
                                aria-expanded={isExpanded}
                                className="inline-flex items-center gap-1 border border-[#373936] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E] hover:border-[#8FA184] hover:text-[#F1EEE8] cursor-pointer"
                              >
                                <span>{isExpanded ? 'Hide Snapshot' : 'Previous Version'}</span>
                                <ChevronDown
                                  className={`h-3 w-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                />
                              </button>
                            </div>

                            <p className="text-xs text-[#C8D0C1]/85">{changes.join(' · ')}</p>

                            {isExpanded && (
                              <div className="border border-[#373936] bg-[#171717] p-3.5 space-y-2 text-xs">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E]">
                                  <span>Status: {rev.previousData.status}</span>
                                  <span>Score: {formatRating(rev.previousData.rating)}</span>
                                  {rev.previousData.hoursPlayed !== null && (
                                    <span>Hours: {rev.previousData.hoursPlayed}h</span>
                                  )}
                                  <span>Author: {rev.previousData.authorDisplayName}</span>
                                </div>
                                {rev.previousData.overallThoughts && (
                                  <p className="text-[#F1EEE8]/80 leading-relaxed whitespace-pre-line">
                                    {rev.previousData.overallThoughts.slice(0, 600)}
                                    {rev.previousData.overallThoughts.length > 600 ? '...' : ''}
                                  </p>
                                )}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
