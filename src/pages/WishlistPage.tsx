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
  High: 'text-[#8FA184] border-[#8FA184]/75 bg-[#171717]/92',
  Medium: 'text-[#F1EEE8] border-[#F1EEE8]/30 bg-[#171717]/90',
  Low: 'text-[#A7A29E] border-[#373936] bg-[#171717]/88',
};

export function WishlistPage() {
  const {
    items,
    loading,
    dbError,
    openAddWishlist,
    openEditWishlist,
    openTransferModal,
    removeWishlistItem,
    changeWishlistPriority,
    moveWishlistOrder,
  } = useWishlist();
  const { canContribute } = useAuth();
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
                <p className="editorial-kicker text-[#8FA184]">Separate Watchlist</p>
              </RevealOnMount>
              <div className="flex items-center">
                <span
                  aria-hidden="true"
                  className="mr-4 hidden h-px w-10 bg-[#BDA36C]/70 sm:inline-block"
                />
                <MaskedHeading delay={0.08}>
                  <h1 className="font-display text-4xl sm:text-6xl font-extrabold uppercase tracking-tight text-[#F1EEE8]">
                    Want to Play
                  </h1>
                </MaskedHeading>
              </div>
              <RevealOnMount delay={0.14} y={12} duration={0.5}>
                <p className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-[#A7A29E]">
                  Upcoming releases and planned titles waiting in the wings. Kept strictly separate
                  from played games—entries here never affect ratings, hours played, or rankings.
                </p>
              </RevealOnMount>
            </div>

            {canContribute && (
              <RevealOnMount delay={0.18} y={10} duration={0.48}>
                <button
                  type="button"
                  onClick={openAddWishlist}
                  className="btn-tactile inline-flex min-h-[44px] self-start items-center gap-2 bg-[#8FA184] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] cursor-pointer sm:self-auto"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Add to Wishlist</span>
                </button>
              </RevealOnMount>
            )}
          </div>

          {/* Minimalist Hairline Metadata Bar */}
          <div className="space-y-6">
            <DrawingDivider trigger="mount" delay={0.18} />
            <RevealOnMount delay={0.2} y={14} duration={0.5}>
              <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
                <div>
                  <p className="editorial-kicker text-[#A7A29E]">Titles Queued</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#F1EEE8]">
                    <AnimatedNumber value={items.length} duration={0.62} />
                  </p>
                </div>
                <div>
                  <p className="editorial-kicker text-[#A7A29E]">High Priority</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#8FA184]">
                    <AnimatedNumber value={highCount} duration={0.65} />
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="editorial-kicker text-[#A7A29E]">Stats Isolation</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#A7A29E]">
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
          <div className="border border-[#373936] bg-[#222222] p-8 text-center space-y-3">
            <h2 className="font-display text-xl font-bold text-[#F1EEE8]">
              Unable to load Want to Play
            </h2>
            <p className="text-sm text-[#A7A29E]">{dbError}</p>
          </div>
        ) : (
          <>
            {/* Filter & View Strip */}
            <RevealOnMount delay={0.24} y={14} duration={0.5}>
            <div className="flex flex-col gap-4 border border-[#373936] bg-[#20211F] p-4 sm:p-5">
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
                          active ? 'text-[#171717]' : 'text-[#A7A29E] hover:text-[#F1EEE8]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={prefersReducedMotion ? undefined : 'wishlist-priority-bg'}
                            transition={SPRING_NAV_INDICATOR}
                            aria-hidden="true"
                            className="absolute inset-0 bg-[#8FA184]"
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
                  className="inline-flex self-start border border-[#373936] bg-[#171717] p-0.5"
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
                          active ? 'text-[#171717]' : 'text-[#A7A29E] hover:text-[#F1EEE8]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={prefersReducedMotion ? undefined : 'wishlist-view-mode-bg'}
                            transition={SPRING_NAV_INDICATOR}
                            aria-hidden="true"
                            className="absolute inset-0 bg-[#C8D0C1]"
                          />
                        )}
                        <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                        <span className="relative z-10">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[#373936] pt-3.5 sm:grid-cols-12">
                <div className="relative sm:col-span-8">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A7A29E]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search planned titles, studios, genres, notes..."
                    aria-label="Search Want to Play list"
                    className="min-h-[40px] w-full border border-[#373936] bg-[#171717] pr-3 pl-10 text-sm text-[#F1EEE8] placeholder:text-[#7E7B76] focus:border-[#8FA184] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <select
                    aria-label="Sort Want to Play items"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as WishlistSortMode)}
                    className="min-h-[40px] w-full border border-[#373936] bg-[#171717] px-3 text-sm text-[#F1EEE8] focus:border-[#8FA184] focus:outline-none cursor-pointer"
                  >
                    <option value="manual">Manual Order</option>
                    <option value="priority">Highest Priority First</option>
                    <option value="date-desc">Recently Added</option>
                    <option value="title-asc">Title (A–Z)</option>
                  </select>
                </div>
              </div>
            </div>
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
                <p className="editorial-kicker text-[#8FA184]">Empty Queue</p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F1EEE8]">
                  Nothing on the Want to Play list yet
                </h2>
                <p className="mx-auto max-w-md text-sm leading-relaxed text-[#A7A29E]">
                  Keep upcoming releases and future playthroughs curated here until you are ready
                  to start playing and move them into your main archive.
                </p>
                {canContribute && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={openAddWishlist}
                      className="btn-tactile inline-flex min-h-[44px] items-center gap-2 bg-[#8FA184] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add First Wishlist Game</span>
                    </button>
                  </div>
                )}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="border border-[#373936] bg-[#20211F] px-6 py-14 text-center space-y-3">
                <h2 className="font-display text-xl font-bold text-[#F1EEE8]">
                  No wishlist titles match your filter
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPriorityFilter('All');
                  }}
                  className="text-xs font-medium uppercase tracking-[0.14em] text-[#8FA184] hover:text-[#C8D0C1] cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredItems.map((item, idx) => {
                  const displayPlatform = getDisplayWishlistPlatform(item);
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
                      className="group flex flex-col border border-[#373936] bg-[#20211F] transition-all duration-300 hover:border-[#8FA184]/75 hover:shadow-[0_18px_36px_-22px_rgba(143,161,132,0.26)]"
                    >
                        <div className="relative overflow-hidden bg-[#171717]">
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

                        <div className="flex flex-1 flex-col justify-between p-4 sm:p-5 space-y-4">
                          <div className="space-y-2">
                            <h3 className="font-display text-lg font-bold leading-snug text-[#F1EEE8]">
                              {item.title}
                            </h3>
                            <p className="text-xs text-[#A7A29E]">
                              {[
                                item.developer,
                                item.expectedReleaseDate || (item.releaseYear ? String(item.releaseYear) : ''),
                                displayPlatform,
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Planned release'}
                            </p>
                            {item.genres.length > 0 && (
                              <p className="text-[11px] text-[#7E7B76]">
                                {item.genres.slice(0, 3).join(' / ')}
                              </p>
                            )}
                            {item.note && (
                              <p className="pt-1 text-xs leading-relaxed text-[#D8D4CD] line-clamp-3">
                                {item.note}
                              </p>
                            )}
                          </div>

                          <div className="space-y-3 border-t border-[#373936] pt-3.5">
                            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#7E7B76]">
                              Added {formatDateReadable(item.dateAdded)}
                            </p>

                            {canContribute && (
                              <div className="space-y-2.5">
                                <button
                                  type="button"
                                  onClick={() => openTransferModal(item)}
                                  className="btn-tactile flex min-h-[38px] w-full items-center justify-center gap-1.5 bg-[#8FA184] px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] cursor-pointer"
                                >
                                  <span>Move to Collection</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>

                                <div className="flex items-center justify-between gap-2">
                                  <select
                                    aria-label={`Change priority for ${item.title}`}
                                    value={item.priority}
                                    onChange={(e) =>
                                      void changeWishlistPriority(
                                        item,
                                        e.target.value as WishlistPriority
                                      )
                                    }
                                    className="h-8 border border-[#373936] bg-[#171717] px-2 text-[11px] text-[#F1EEE8] focus:border-[#8FA184] focus:outline-none cursor-pointer"
                                  >
                                    {WISHLIST_PRIORITIES.map((p) => (
                                      <option key={p} value={p} className="bg-[#171717]">
                                        {p} Priority
                                      </option>
                                    ))}
                                  </select>

                                  <div className="flex items-center gap-1">
                                    {canReorder && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() => void moveWishlistOrder(item.id, 'up')}
                                          aria-label={`Move ${item.title} earlier`}
                                          className="flex h-8 w-8 items-center justify-center border border-[#373936] text-[#A7A29E] hover:text-[#F1EEE8] disabled:opacity-30 cursor-pointer"
                                        >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === filteredItems.length - 1}
                                          onClick={() => void moveWishlistOrder(item.id, 'down')}
                                          aria-label={`Move ${item.title} later`}
                                          className="flex h-8 w-8 items-center justify-center border border-[#373936] text-[#A7A29E] hover:text-[#F1EEE8] disabled:opacity-30 cursor-pointer"
                                        >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                      </>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => openEditWishlist(item)}
                                      aria-label={`Edit ${item.title}`}
                                      className="flex h-8 w-8 items-center justify-center border border-[#373936] text-[#A7A29E] hover:border-[#8FA184] hover:text-[#A4B59A] cursor-pointer"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(item)}
                                      aria-label={`Delete ${item.title}`}
                                      className="flex h-8 w-8 items-center justify-center border border-[#373936] text-[#A7A29E] hover:border-rose-400/60 hover:text-rose-300 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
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
              <div className="divide-y divide-[#373936] border border-[#373936] bg-[#20211F]">
                {filteredItems.map((item, idx) => {
                  const displayPlatform = getDisplayWishlistPlatform(item);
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
                          <span className="w-6 shrink-0 font-mono text-xs text-[#7E7B76] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="aspect-[3/4] w-12 shrink-0 overflow-hidden bg-[#171717]">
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
                              <h3 className="font-display text-base font-bold text-[#F1EEE8] truncate">
                                {item.title}
                              </h3>
                              <span
                                className={`border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${PRIORITY_STYLE[item.priority]}`}
                              >
                                {item.priority}
                              </span>
                            </div>
                            <p className="text-xs text-[#A7A29E]">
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
                              <p className="text-xs text-[#D8D4CD] line-clamp-1">{item.note}</p>
                            )}
                          </div>
                        </div>

                        {canContribute && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openTransferModal(item)}
                              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 bg-[#8FA184] px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#171717] hover:bg-[#A4B59A] cursor-pointer"
                            >
                              <span>Move to Collection</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                            {canReorder && (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void moveWishlistOrder(item.id, 'up')}
                                  aria-label={`Move ${item.title} up`}
                                  className="flex h-9 w-9 items-center justify-center border border-[#373936] text-[#A7A29E] hover:text-[#F1EEE8] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === filteredItems.length - 1}
                                  onClick={() => void moveWishlistOrder(item.id, 'down')}
                                  aria-label={`Move ${item.title} down`}
                                  className="flex h-9 w-9 items-center justify-center border border-[#373936] text-[#A7A29E] hover:text-[#F1EEE8] disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditWishlist(item)}
                              aria-label={`Edit ${item.title}`}
                              className="flex h-9 w-9 items-center justify-center border border-[#373936] text-[#A7A29E] hover:border-[#8FA184] hover:text-[#A4B59A] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Delete ${item.title}`}
                              className="flex h-9 w-9 items-center justify-center border border-[#373936] text-[#A7A29E] hover:border-rose-400/60 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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
