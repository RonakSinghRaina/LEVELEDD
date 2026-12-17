import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  WISHLIST_PRIORITIES,
  type WishlistItem,
  type WishlistPriority,
  type WishlistViewMode,
} from '../types/wishlist';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { CoverArtwork } from '../components/CoverArtwork';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Magnetic } from '../components/Magnetic';
import { ScrambleText } from '../components/ScrambleText';
import { SpotlightPanel } from '../components/SpotlightPanel';
import { TiltGlareFrame } from '../components/TiltGlareFrame';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ScrollProgressBar } from '../components/ScrollProgressBar';
import { DrawingDivider, MaskedHeading, RevealOnMount } from '../components/ScrollReveal';
import {
  filterWishlistItems,
  getDisplayWishlistPlatform,
  type WishlistSortMode,
} from '../utils/wishlistHelpers';
import { formatDateReadable } from '../utils/gameCalculations';
import { EASE_SMOOTH, SPRING_NAV_INDICATOR } from '../lib/motion';

const WISHLIST_VIEW_KEY = 'leveled_wishlist_view';

const PRIORITY_STYLE: Record<WishlistPriority, string> = {
  High: 'text-accent border-accent/75 bg-canvas/92',
  Medium: 'text-ink border-ink/30 bg-canvas/90',
  Low: 'text-ink-muted border-hairline bg-canvas/88',
};

export function WishlistPage() {
  const {
    items,
    loading,
    dbError,
    canEditWishlistEntry,
    canDeleteWishlistEntry,
    openAddWishlist,
    openEditWishlist,
    openTransferModal,
    removeWishlistItem,
    changeWishlistPriority,
    moveWishlistOrder,
  } = useWishlist();
  const { isOwner, canContribute } = useAuth();
  const { prefersReducedMotion } = useMotionPreferences();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 150);
  const [priorityFilter, setPriorityFilter] = useState<'All' | WishlistPriority>('All');
  const [sortBy, setSortBy] = useState<WishlistSortMode>('manual');
  const [viewMode, setViewMode] = useState<WishlistViewMode>(() => {
    try {
      return localStorage.getItem(WISHLIST_VIEW_KEY) === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [deleteTarget, setDeleteTarget] = useState<WishlistItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    document.title = 'Want to Play — LEVELED';
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_VIEW_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);

  const filteredItems = useMemo(
    () => filterWishlistItems(items, debouncedSearch, priorityFilter, sortBy),
    [items, debouncedSearch, priorityFilter, sortBy]
  );

  const highCount = useMemo(
    () => items.filter((i) => i.priority === 'High').length,
    [items]
  );

  const canReorder =
    canContribute && sortBy === 'manual' && priorityFilter === 'All' && !search.trim();

  const editableIndices = useMemo(() => {
    const indices: number[] = [];
    filteredItems.forEach((entry, i) => {
      if (canEditWishlistEntry(entry)) indices.push(i);
    });
    return indices;
  }, [filteredItems, canEditWishlistEntry]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeWishlistItem(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="pb-24">
      <ScrollProgressBar label="Wishlist scroll progress" />

      {/* Editorial Header */}
      <section className="relative overflow-hidden pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div
          aria-hidden="true"
          className="display-stroke pointer-events-none absolute -top-4 right-4 hidden text-[10rem] leading-none lg:block"
        >
          NEXT
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-4">
              <RevealOnMount delay={0.03} y={10} duration={0.44}>
                <p className="editorial-kicker text-accent">
                  <ScrambleText text="Separate Watchlist" trigger="view" />
                </p>
              </RevealOnMount>
              <div className="flex items-center">
                <span
                  aria-hidden="true"
                  className="mr-4 hidden h-px w-10 bg-accent/70 sm:inline-block"
                />
                <MaskedHeading delay={0.08}>
                  <h1 className="font-display font-display-interactive text-4xl sm:text-6xl font-extrabold uppercase tracking-tight text-ink">
                    Want to Play
                  </h1>
                </MaskedHeading>
              </div>
              <RevealOnMount delay={0.14} y={12} duration={0.5}>
                <p className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-ink-muted">
                  Upcoming releases and planned titles waiting in the wings. Kept strictly separate
                  from played games—entries here never affect ratings, hours played, or rankings.
                </p>
              </RevealOnMount>
            </div>

            {canContribute && (
              <RevealOnMount delay={0.18} y={10} duration={0.48}>
                <Magnetic strength={3.5}>
                  <button
                    type="button"
                    onClick={openAddWishlist}
                    className="btn-tactile inline-flex min-h-[44px] self-start items-center gap-2 bg-accent px-5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer sm:self-auto"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add to Wishlist</span>
                  </button>
                </Magnetic>
              </RevealOnMount>
            )}
          </div>

          {/* Minimalist Hairline Metadata Bar */}
          <div className="space-y-6">
            <DrawingDivider trigger="mount" delay={0.18} />
            <RevealOnMount delay={0.2} y={14} duration={0.5}>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                <div>
                  <p className="editorial-kicker text-ink-muted">Titles Queued</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-ink">
                    <AnimatedNumber value={items.length} duration={0.62} />
                  </p>
                </div>
                <div>
                  <p className="editorial-kicker text-ink-muted">High Priority</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-accent">
                    <AnimatedNumber value={highCount} duration={0.65} />
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="editorial-kicker text-ink-muted">Stats Isolation</p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    Excluded from played totals, ratings &amp; rankings until transferred.
                  </p>
                </div>
              </div>
            </RevealOnMount>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-10">
          <DrawingDivider trigger="mount" delay={0.26} />
        </div>
      </section>

      {/* Controls & Collection */}
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 lg:px-8 space-y-8">
        {dbError ? (
          <div className="border border-hairline bg-surface p-8 text-center space-y-3">
            <h2 className="font-display text-xl font-bold text-ink">
              Unable to load Want to Play
            </h2>
            <p className="text-sm text-ink-muted">{dbError}</p>
          </div>
        ) : (
          <>
            {/* Filter & View Strip */}
            <RevealOnMount delay={0.24} y={14} duration={0.5}>
            <SpotlightPanel className="specular-card flex flex-col gap-4 border border-hairline bg-surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by priority">
                  {(['All', ...WISHLIST_PRIORITIES] as const).map((prio) => {
                    const active = priorityFilter === prio;
                    return (
                      <button
                        key={prio}
                        type="button"
                        onClick={() => setPriorityFilter(prio)}
                        aria-pressed={active}
                        className={`relative min-h-[36px] px-3 text-xs font-medium uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                          active ? 'text-on-accent' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={prefersReducedMotion ? undefined : 'wishlist-priority-bg'}
                            transition={SPRING_NAV_INDICATOR}
                            aria-hidden="true"
                            className="absolute inset-0 bg-accent"
                          />
                        )}
                        <span className="relative z-10">{prio}</span>
                      </button>
                    );
                  })}
                </div>

                {/* View Mode Toggle with Sliding Active Indicator */}
                <div
                  role="group"
                  aria-label="Wishlist layout mode"
                  className="inline-flex self-start border border-hairline bg-canvas p-0.5"
                >
                  {(
                    [
                      { id: 'grid', label: 'Cover Grid', Icon: LayoutGrid },
                      { id: 'list', label: 'Compact List', Icon: List },
                    ] as const
                  ).map(({ id, label, Icon }) => {
                    const active = viewMode === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setViewMode(id)}
                        aria-pressed={active}
                        className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                          active ? 'text-on-accent' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={prefersReducedMotion ? undefined : 'wishlist-view-mode-bg'}
                            transition={SPRING_NAV_INDICATOR}
                            aria-hidden="true"
                            className="absolute inset-0 bg-accent"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-hairline pt-3.5 sm:grid-cols-12">
                <div className="relative sm:col-span-8">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search planned titles, studios, genres, notes..."
                    aria-label="Search Want to Play list"
                    className="min-h-[40px] w-full border border-hairline bg-canvas pr-3 pl-10 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <select
                    aria-label="Sort Want to Play items"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as WishlistSortMode)}
                    className="min-h-[40px] w-full border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none cursor-pointer"
                  >
                    <option value="manual" className="bg-canvas text-ink">Manual Order</option>
                    <option value="priority" className="bg-canvas text-ink">Highest Priority First</option>
                    <option value="date-desc" className="bg-canvas text-ink">Recently Added</option>
                    <option value="title-asc" className="bg-canvas text-ink">Title (A–Z)</option>
                  </select>
                </div>
              </div>
            </SpotlightPanel>
            </RevealOnMount>

            {/* Content */}
            {loading ? (
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="space-y-3">
                    <div className="skeleton-shimmer aspect-[3/4] w-full" />
                    <div className="skeleton-shimmer h-4 w-3/4" />
                    <div className="skeleton-shimmer h-3 w-1/2" />
                  </div>
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="editorial-surface-pale-sage p-8 sm:p-14 text-center space-y-4">
                <p className="editorial-kicker text-accent">Empty Queue</p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-ink">
                  Nothing on the Want to Play list yet
                </h2>
                <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-muted">
                  Keep upcoming releases and future playthroughs curated here until you are ready
                  to start playing and move them into your main archive.
                </p>
                {canContribute && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={openAddWishlist}
                      className="btn-tactile inline-flex min-h-[44px] items-center gap-2 bg-accent px-5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add First Wishlist Game</span>
                    </button>
                  </div>
                )}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="border border-hairline bg-surface px-6 py-14 text-center space-y-3">
                <h2 className="font-display text-xl font-bold text-ink">
                  No wishlist titles match your filter
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPriorityFilter('All');
                  }}
                  className="text-xs font-medium uppercase tracking-[0.14em] text-accent hover:text-ink cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredItems.map((item, idx) => {
                  const displayPlatform = getDisplayWishlistPlatform(item);
                  const canEditItem = canEditWishlistEntry(item);
                  const canDeleteItem = canDeleteWishlistEntry(item);
                  const showItemReorder = canReorder && canEditItem && (isOwner || editableIndices.length > 1);
                  const canMoveUp = isOwner ? idx > 0 : editableIndices.some((i) => i < idx);
                  const canMoveDown = isOwner
                    ? idx < filteredItems.length - 1
                    : editableIndices.some((i) => i > idx);

                  return (
                    <motion.article
                      key={item.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.08, margin: '0px 0px -24px 0px' }}
                      transition={{
                        duration: 0.52,
                        delay: (idx % 4) * 0.06,
                        ease: EASE_SMOOTH,
                      }}
                      className="specular-card group flex flex-col border border-hairline bg-surface transition-all duration-300 hover:border-accent/75 hover:shadow-xl"
                    >
                        <TiltGlareFrame maxDeg={3.6}>
                          <div className="relative overflow-hidden bg-canvas">
                            <CoverArtwork
                              src={item.coverUrl}
                              alt={`${item.title} cover artwork`}
                              title={item.title}
                              subtitle={item.developer}
                              aspect="portrait"
                              className="w-full group-hover:[&_img]:scale-[1.045]"
                            />
                            <span
                              className={`absolute top-3 left-3 border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] backdrop-blur-xs ${PRIORITY_STYLE[item.priority]}`}
                            >
                              {item.priority}
                            </span>
                          </div>
                        </TiltGlareFrame>

                        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 space-y-4">
                          <div className="space-y-2">
                            <h3 className="font-display text-lg font-bold leading-snug text-ink">
                              {item.title}
                            </h3>
                            <p className="text-xs text-ink-muted">
                              {[
                                item.developer,
                                item.expectedReleaseDate || (item.releaseYear ? String(item.releaseYear) : ''),
                                displayPlatform,
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Planned release'}
                            </p>
                            {item.genres.length > 0 && (
                              <p className="text-[11px] text-ink-subtle">
                                {item.genres.slice(0, 3).join(' / ')}
                              </p>
                            )}
                            {item.note && (
                              <p className="pt-1 text-xs leading-relaxed text-ink/85 line-clamp-3">
                                {item.note}
                              </p>
                            )}
                          </div>

                          <div className="space-y-3 border-t border-hairline pt-3.5">
                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
                              Added {formatDateReadable(item.dateAdded)}
                            </p>

                            {(canEditItem || canDeleteItem) && (
                              <div className="space-y-2.5">
                                {canDeleteItem && (
                                  <button
                                    type="button"
                                    onClick={() => openTransferModal(item)}
                                    className="btn-tactile flex min-h-[38px] w-full items-center justify-center gap-1.5 bg-accent px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer"
                                  >
                                    <span>Move to Collection</span>
                                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}

                                <div className="flex items-center justify-between gap-2">
                                  {canEditItem ? (
                                    <select
                                      aria-label={`Change priority for ${item.title}`}
                                      value={item.priority}
                                      onChange={(e) =>
                                        void changeWishlistPriority(
                                          item,
                                          e.target.value as WishlistPriority
                                        )
                                      }
                                      className="h-8 border border-hairline bg-canvas px-2 text-[11px] text-ink focus:border-accent focus:outline-none cursor-pointer"
                                    >
                                      {WISHLIST_PRIORITIES.map((p) => (
                                        <option key={p} value={p} className="bg-canvas text-ink">
                                          {p} Priority
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span />
                                  )}

                                  <div className="flex items-center gap-1">
                                    {showItemReorder && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={!canMoveUp}
                                          onClick={() => void moveWishlistOrder(item.id, 'up')}
                                          aria-label={`Move ${item.title} earlier`}
                                          className="flex h-8 w-8 items-center justify-center border border-hairline text-ink-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                                        >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={!canMoveDown}
                                          onClick={() => void moveWishlistOrder(item.id, 'down')}
                                          aria-label={`Move ${item.title} later`}
                                          className="flex h-8 w-8 items-center justify-center border border-hairline text-ink-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                                        >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                      </>
                                    )}
                                    {canEditItem && (
                                      <button
                                        type="button"
                                        onClick={() => openEditWishlist(item)}
                                        aria-label={`Edit ${item.title}`}
                                        className="flex h-8 w-8 items-center justify-center border border-hairline text-ink-muted hover:border-accent hover:text-accent cursor-pointer"
                                      >
                                        <Edit3 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                    {canDeleteItem && (
                                      <button
                                        type="button"
                                        onClick={() => setDeleteTarget(item)}
                                        aria-label={`Delete ${item.title}`}
                                        className="flex h-8 w-8 items-center justify-center border border-hairline text-ink-muted hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                    </motion.article>
                  );
                })}
              </div>
            ) : (
              /* Compact List View */
              <div className="divide-y divide-hairline border border-hairline bg-surface">
                {filteredItems.map((item, idx) => {
                  const displayPlatform = getDisplayWishlistPlatform(item);
                  const canEditItem = canEditWishlistEntry(item);
                  const canDeleteItem = canDeleteWishlistEntry(item);
                  const showItemReorder = canReorder && canEditItem && (isOwner || editableIndices.length > 1);
                  const canMoveUp = isOwner ? idx > 0 : editableIndices.some((i) => i < idx);
                  const canMoveDown = isOwner
                    ? idx < filteredItems.length - 1
                    : editableIndices.some((i) => i > idx);

                  return (
                    <motion.div
                      key={item.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.1, margin: '0px 0px -20px 0px' }}
                      transition={{
                        duration: 0.45,
                        delay: (idx % 6) * 0.04,
                        ease: EASE_SMOOTH,
                      }}
                      className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:px-6"
                    >
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          <span className="w-6 shrink-0 font-mono text-xs text-ink-subtle tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="aspect-[3/4] w-12 shrink-0 overflow-hidden bg-canvas">
                            <CoverArtwork
                              src={item.coverUrl}
                              alt={`${item.title} cover`}
                              title={item.title}
                              aspect="portrait"
                              className="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-bold text-ink truncate">
                                {item.title}
                              </h3>
                              <span
                                className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${PRIORITY_STYLE[item.priority]}`}
                              >
                                {item.priority}
                              </span>
                            </div>
                            <p className="text-xs text-ink-muted">
                              {[
                                item.developer,
                                displayPlatform,
                                item.expectedReleaseDate || (item.releaseYear ? String(item.releaseYear) : ''),
                                item.genres.slice(0, 2).join(', '),
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            {item.note && (
                              <p className="text-xs text-ink/85 line-clamp-1">{item.note}</p>
                            )}
                          </div>
                        </div>

                        {(canEditItem || canDeleteItem) && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {canDeleteItem && (
                              <button
                                type="button"
                                onClick={() => openTransferModal(item)}
                                className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 bg-accent px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-on-accent hover:bg-accent-hover cursor-pointer"
                              >
                                <span>Move to Collection</span>
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            )}
                            {showItemReorder && (
                              <>
                                <button
                                  type="button"
                                  disabled={!canMoveUp}
                                  onClick={() => void moveWishlistOrder(item.id, 'up')}
                                  aria-label={`Move ${item.title} up`}
                                  className="flex h-9 w-9 items-center justify-center border border-hairline text-ink-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canMoveDown}
                                  onClick={() => void moveWishlistOrder(item.id, 'down')}
                                  aria-label={`Move ${item.title} down`}
                                  className="flex h-9 w-9 items-center justify-center border border-hairline text-ink-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {canEditItem && (
                              <button
                                type="button"
                                onClick={() => openEditWishlist(item)}
                                aria-label={`Edit ${item.title}`}
                                className="flex h-9 w-9 items-center justify-center border border-hairline text-ink-muted hover:border-accent hover:text-accent cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDeleteItem && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                aria-label={`Delete ${item.title}`}
                                className="flex h-9 w-9 items-center justify-center border border-hairline text-ink-muted hover:border-rose-500/60 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove from Want to Play?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" from your Want to Play list? This does not affect your played collection.`
            : ''
        }
        confirmLabel="Remove"
        destructive
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
