import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutGrid,
  ListOrdered,
  Plus,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  GAME_PLATFORMS,
  GAME_STATUSES,
  type CollectionViewMode,
  type GameFilterState,
  type SortOption,
} from '../types/game';
import { useGames } from '../context/GamesContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import {
  computeCollectionStats,
  filterAndSortGames,
  formatDateReadable,
  formatRating,
  getDisplayPlatform,
} from '../utils/gameCalculations';
import {
  computeCollectionProgress,
  getRecentGames,
  getShelfGames,
} from '../utils/editorialHelpers';
import {
  getAuthorFilterOptions,
  getGameAuthorLabel,
} from '../utils/contributorHelpers';
import { CoverArtwork } from '../components/CoverArtwork';
import { GameCard } from '../components/GameCard';
import { ScrollProgressBar } from '../components/ScrollProgressBar';
import { HeroSpotlight } from '../components/home/HeroSpotlight';
import { EditorialHighlights } from '../components/home/EditorialHighlights';
import { HorizontalGameShelf } from '../components/home/HorizontalGameShelf';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  computeStaggerDelay,
  EASE_EDITORIAL,
  getCoverLayoutId,
  SPRING_NAV_INDICATOR,
  SPRING_SHARED_COVER,
} from '../lib/motion';

const VIEW_MODE_KEY = 'ronak_gamelog_home_view';

const INITIAL_FILTERS: GameFilterState = {
  search: '',
  platform: 'All',
  genre: 'All',
  status: 'All',
  author: 'All',
  sortBy: 'rating-desc',
};

export function HomePage() {
  const {
    games,
    loading,
    dbError,
    featuredGame,
    hasSampleEntries,
    isUsingPreviewSamples,
    openAddGame,
    chooseFeaturedGame,
  } = useGames();
  const { items: wishlistItems } = useWishlist();
  const { isOwner, canContribute } = useAuth();
  const { prefersReducedMotion } = useMotionPreferences();

  const [filters, setFilters] = useState<GameFilterState>(INITIAL_FILTERS);
  const debouncedSearch = useDebouncedValue(filters.search, 150);

  const [viewMode, setViewMode] = useState<CollectionViewMode>(() => {
    try {
      const stored = localStorage.getItem(VIEW_MODE_KEY);
      return stored === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  useEffect(() => {
    document.title = 'LEVELED — Personal Video Game Archive & Review Journal';
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      // ignore storage quota errors
    }
  }, [viewMode]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>(GAME_PLATFORMS.filter((p) => p !== 'Custom'));
    games.forEach((g) => set.add(getDisplayPlatform(g)));
    return Array.from(set);
  }, [games]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    games.forEach((g) => g.genres.forEach((genre) => set.add(genre)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [games]);

  const availableAuthors = useMemo(() => getAuthorFilterOptions(games), [games]);

  const favoriteGames = useMemo(() => games.filter((g) => g.isFavorite), [games]);
  const stats = useMemo(() => computeCollectionStats(games), [games]);
  const progress = useMemo(() => computeCollectionProgress(games), [games]);
  const recentGames = useMemo(() => getRecentGames(games, 4), [games]);
  const shelfGames = useMemo(() => getShelfGames(games, 10), [games]);

  const filteredGames = useMemo(
    () =>
      filterAndSortGames(games, {
        ...filters,
        search: debouncedSearch,
      }),
    [games, filters, debouncedSearch]
  );

  const statusCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set('All', games.length);
    for (const s of GAME_STATUSES) {
      map.set(s, games.filter((g) => g.status === s).length);
    }
    return map;
  }, [games]);

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (filters.search.trim()) {
      chips.push({
        key: 'search',
        label: `Search: "${filters.search.trim()}"`,
        onRemove: () => setFilters((prev) => ({ ...prev, search: '' })),
      });
    }
    if (filters.platform !== 'All') {
      chips.push({
        key: 'platform',
        label: `Platform: ${filters.platform}`,
        onRemove: () => setFilters((prev) => ({ ...prev, platform: 'All' })),
      });
    }
    if (filters.genre !== 'All') {
      chips.push({
        key: 'genre',
        label: `Genre: ${filters.genre}`,
        onRemove: () => setFilters((prev) => ({ ...prev, genre: 'All' })),
      });
    }
    if (filters.status !== 'All') {
      chips.push({
        key: 'status',
        label: `Status: ${filters.status}`,
        onRemove: () => setFilters((prev) => ({ ...prev, status: 'All' })),
      });
    }
    if (filters.author && filters.author !== 'All') {
      chips.push({
        key: 'author',
        label: `Contributor: ${filters.author}`,
        onRemove: () => setFilters((prev) => ({ ...prev, author: 'All' })),
      });
    }
    return chips;
  }, [filters]);

  const hasActiveFilters = activeFilterChips.length > 0;
  const clearFilters = () => setFilters(INITIAL_FILTERS);

  if (dbError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="border border-[#373936] bg-[#222222] p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#F1EEE8]">
            Unable to load the collection
          </h1>
          <p className="text-sm text-[#A7A29E] max-w-md mx-auto leading-relaxed">{dbError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-tactile bg-[#A6B49A] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#B9C5AE] cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-16">
      <ScrollProgressBar label="Archive scroll progress" />

      {hasSampleEntries && (
        <div className="border-b border-[#373936] bg-[#1C1D1B]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-[#A7A29E] sm:px-6 lg:px-8">
            <p>
              <span className="font-medium uppercase tracking-[0.14em] text-[#A6B49A]">
                Sample Showcase
              </span>
              <span className="mx-2 text-[#373936]">/</span>
              {isUsingPreviewSamples
                ? 'Displaying sample entries so you can explore the layout. Sign in as owner to begin logging your own games.'
                : 'Your archive includes clearly marked sample entries that can be deleted from Owner Studio.'}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <section
          aria-label="Loading featured game"
          className="skeleton-shimmer h-[540px] sm:h-[640px] w-full border-b border-[#373936]"
        />
      ) : featuredGame ? (
        <HeroSpotlight
          featuredGame={featuredGame}
          allGames={games}
          favoriteGames={favoriteGames}
          isOwner={isOwner}
          isUsingPreviewSamples={isUsingPreviewSamples}
          onSelectFeatured={chooseFeaturedGame}
        />
      ) : null}

      <div className="space-y-24 pt-20 sm:pt-24">
        {!loading && games.length > 0 && (
          <EditorialHighlights
            stats={stats}
            progress={progress}
            recentGames={recentGames}
            topGames={shelfGames}
            wishlistItems={wishlistItems}
            featuredGameId={featuredGame?.id}
          />
        )}

        {!loading && shelfGames.length >= 2 && <HorizontalGameShelf games={shelfGames} />}

        <section
          id="archive-collection"
          aria-label="Game collection"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8"
        >
          <div className="flex flex-col gap-5 border-b border-[#373936] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <p className="editorial-kicker text-[#A6B49A]">04 · Complete Catalogue</p>
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F1EEE8]">
                Full Archive
              </h2>
              <p className="text-sm text-[#A7A29E] tabular-nums">
                {loading
                  ? 'Loading archive...'
                  : `${filteredGames.length} of ${games.length} ${games.length === 1 ? 'title' : 'titles'} shown`}
              </p>
            </div>

            <div
              role="group"
              aria-label="Collection view mode"
              className="inline-flex self-start border border-[#373936] bg-[#222222] p-0.5"
            >
              {(
                [
                  { id: 'grid', label: 'Cover Grid', Icon: LayoutGrid },
                  { id: 'list', label: 'Ranked List', Icon: ListOrdered },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = viewMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewMode(id)}
                    aria-pressed={active}
                    className={`btn-tactile relative inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors whitespace-nowrap cursor-pointer ${
                      active ? 'text-[#171717]' : 'text-[#A7A29E] hover:text-[#F1EEE8]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={prefersReducedMotion ? undefined : 'home-view-mode-bg'}
                        transition={SPRING_NAV_INDICATOR}
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#D9DCD0]"
                      />
                    )}
                    <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border border-[#373936] bg-[#222222] p-4 sm:p-5 space-y-4">
            {!loading && games.length > 0 && (
              <div
                role="group"
                aria-label="Quick status filter"
                className="flex flex-wrap items-center gap-1.5 border-b border-[#373936] pb-3.5"
              >
                {(['All', ...GAME_STATUSES] as const).map((status) => {
                  const active = filters.status === status;
                  const count = statusCounts.get(status) ?? 0;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFilters((prev) => ({ ...prev, status }))}
                      aria-pressed={active}
                      className={`btn-tactile relative inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium uppercase tracking-[0.12em] transition-colors whitespace-nowrap cursor-pointer ${
                        active ? 'text-[#171717]' : 'text-[#A7A29E] hover:text-[#F1EEE8]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={prefersReducedMotion ? undefined : 'home-status-pill'}
                          transition={SPRING_NAV_INDICATOR}
                          aria-hidden="true"
                          className="absolute inset-0 bg-[#A6B49A]"
                        />
                      )}
                      <span className="relative z-10">{status}</span>
                      <span
                        className={`relative z-10 font-mono text-[11px] tabular-nums ${
                          active ? 'text-[#171717]/75' : 'text-[#7E7B76]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="relative sm:col-span-2 lg:col-span-6">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A7A29E]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  placeholder="Search titles, studios, contributors, tags..."
                  aria-label="Search games by title"
                  className="min-h-[42px] w-full border border-[#373936] bg-[#171717] pr-3 pl-10 text-sm text-[#F1EEE8] placeholder:text-[#7E7B76] focus:border-[#A6B49A] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3">
                <select
                  aria-label="Filter by contributor"
                  value={filters.author ?? 'All'}
                  onChange={(e) => setFilters((prev) => ({ ...prev, author: e.target.value }))}
                  className={`min-h-[42px] w-full border bg-[#171717] px-3 text-sm focus:border-[#A6B49A] focus:outline-none cursor-pointer ${
                    filters.author && filters.author !== 'All'
                      ? 'border-[#A6B49A] text-[#A6B49A]'
                      : 'border-[#373936] text-[#F1EEE8]'
                  }`}
                >
                  <option value="All">All Contributors</option>
                  {availableAuthors.map((author) => (
                    <option
                      key={author.value}
                      value={author.value}
                      className="bg-[#171717] text-[#F1EEE8]"
                    >
                      By {author.label} ({author.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <select
                  aria-label="Sort games"
                  value={filters.sortBy}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, sortBy: e.target.value as SortOption }))
                  }
                  className="min-h-[42px] w-full border border-[#373936] bg-[#171717] px-3 text-sm text-[#F1EEE8] focus:border-[#A6B49A] focus:outline-none cursor-pointer"
                >
                  <option value="rating-desc">Highest Rated</option>
                  <option value="rating-asc">Lowest Rated</option>
                  <option value="finished-desc">Recently Finished</option>
                  <option value="finished-asc">Oldest Finished</option>
                  <option value="title-asc">Title (A–Z)</option>
                  <option value="title-desc">Title (Z–A)</option>
                </select>
              </div>

              <div className="lg:col-span-4">
                <select
                  aria-label="Filter by platform"
                  value={filters.platform}
                  onChange={(e) => setFilters((prev) => ({ ...prev, platform: e.target.value }))}
                  className={`min-h-[42px] w-full border bg-[#171717] px-3 text-sm focus:border-[#A6B49A] focus:outline-none cursor-pointer ${
                    filters.platform !== 'All'
                      ? 'border-[#A6B49A] text-[#A6B49A]'
                      : 'border-[#373936] text-[#F1EEE8]'
                  }`}
                >
                  <option value="All">All Platforms</option>
                  {availablePlatforms.map((p) => (
                    <option key={p} value={p} className="bg-[#171717] text-[#F1EEE8]">
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-4">
                <select
                  aria-label="Filter by genre"
                  value={filters.genre}
                  onChange={(e) => setFilters((prev) => ({ ...prev, genre: e.target.value }))}
                  className={`min-h-[42px] w-full border bg-[#171717] px-3 text-sm focus:border-[#A6B49A] focus:outline-none cursor-pointer ${
                    filters.genre !== 'All'
                      ? 'border-[#A6B49A] text-[#A6B49A]'
                      : 'border-[#373936] text-[#F1EEE8]'
                  }`}
                >
                  <option value="All">All Genres</option>
                  {availableGenres.map((g) => (
                    <option key={g} value={g} className="bg-[#171717] text-[#F1EEE8]">
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <select
                  aria-label="Filter by status"
                  value={filters.status}
                  onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
                  className={`min-h-[42px] w-full border bg-[#171717] px-3 text-sm focus:border-[#A6B49A] focus:outline-none cursor-pointer ${
                    filters.status !== 'All'
                      ? 'border-[#A6B49A] text-[#A6B49A]'
                      : 'border-[#373936] text-[#F1EEE8]'
                  }`}
                >
                  <option value="All">All Statuses</option>
                  {GAME_STATUSES.map((s) => (
                    <option key={s} value={s} className="bg-[#171717] text-[#F1EEE8]">
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {hasActiveFilters && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-[#373936] pt-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {activeFilterChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={chip.onRemove}
                        aria-label={`Remove filter ${chip.label}`}
                        className="inline-flex items-center gap-1.5 border border-[#A6B49A]/50 bg-[#A6B49A]/12 px-2.5 py-1 text-xs text-[#A6B49A] hover:bg-[#A6B49A]/20 cursor-pointer"
                      >
                        <span>{chip.label}</span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#A6B49A] hover:text-[#D9DCD0] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear all</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <div className="skeleton-shimmer aspect-[3/4] w-full" />
                  <div className="skeleton-shimmer h-4 w-3/4" />
                  <div className="skeleton-shimmer h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : games.length === 0 ? (
            <div className="border border-[#373936] bg-[#222222] px-6 py-16 text-center space-y-4">
              <h3 className="font-display text-2xl font-bold text-[#F1EEE8]">
                Your game archive is empty
              </h3>
              <p className="text-sm text-[#A7A29E] max-w-md mx-auto leading-relaxed">
                No games have been logged yet. When you add your first title, its cover artwork,
                rating, and personal review will appear here automatically.
              </p>
              {canContribute && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={openAddGame}
                    className="btn-tactile inline-flex items-center gap-2 bg-[#A6B49A] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#B9C5AE] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add First Review</span>
                  </button>
                </div>
              )}
            </div>
          ) : filteredGames.length === 0 ? (
            <div className="border border-[#373936] bg-[#222222] px-6 py-14 text-center space-y-4">
              <h3 className="font-display text-xl font-bold text-[#F1EEE8]">
                No matching games found
              </h3>
              <p className="text-sm text-[#A7A29E] max-w-md mx-auto">
                Try broadening your search terms or clearing one of your active filters.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="btn-tactile inline-flex items-center gap-2 border border-[#A6B49A] px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-[#A6B49A] hover:bg-[#A6B49A]/12 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All Filters</span>
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {filteredGames.map((game, index) => (
                  <GameCard key={game.id} game={game} index={index} />
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="divide-y divide-[#373936] border border-[#373936] bg-[#222222]">
              <AnimatePresence mode="popLayout">
                {filteredGames.map((game, index) => (
                  <motion.div
                    key={game.id}
                    layout={!prefersReducedMotion ? 'position' : false}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: computeStaggerDelay(index, 0.03, 0.2),
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <Link
                      to={`/games/${game.slug}`}
                      state={{ coverSource: 'card', from: '/' }}
                      className="group flex items-center gap-4 px-4 py-4 sm:gap-6 sm:px-6 hover:bg-[#1C1D1B] transition-colors"
                    >
                      <span
                        className={`w-7 shrink-0 font-mono text-xs tabular-nums transition-colors ${
                          index === 0
                            ? 'text-[#BDA36C] font-semibold'
                            : 'text-[#7E7B76] group-hover:text-[#A6B49A]'
                        }`}
                      >
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <motion.div
                        layoutId={getCoverLayoutId(game.id, 'card', !prefersReducedMotion)}
                        transition={SPRING_SHARED_COVER}
                        className="aspect-[3/4] w-12 sm:w-14 shrink-0 overflow-hidden bg-[#171717]"
                      >
                        <CoverArtwork
                          src={game.coverUrl}
                          alt={`${game.title} cover artwork`}
                          title={game.title}
                          aspect="portrait"
                          className="h-full w-full group-hover:[&_img]:scale-[1.04]"
                        />
                      </motion.div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base sm:text-lg font-bold text-[#F1EEE8] group-hover:text-[#A6B49A] transition-colors truncate">
                            {game.title}
                          </h3>
                          {game.isFavorite && (
                            <Star
                              className="h-3.5 w-3.5 shrink-0 fill-[#BDA36C] text-[#BDA36C]"
                              aria-label="Favourite"
                            />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A7A29E]">
                          <span>{game.status}</span>
                          <span aria-hidden="true" className="text-[#373936]">
                            /
                          </span>
                          <span>{getDisplayPlatform(game)}</span>
                          <span aria-hidden="true" className="text-[#373936]">
                            /
                          </span>
                          <span className="text-[#D9DCD0]/80">By {getGameAuthorLabel(game)}</span>
                          {game.dateFinished && (
                            <>
                              <span aria-hidden="true" className="text-[#373936] hidden sm:inline">
                                /
                              </span>
                              <span className="hidden sm:inline">
                                Finished {formatDateReadable(game.dateFinished)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <span className="font-mono text-sm font-semibold tabular-nums text-[#A6B49A]">
                        {game.rating !== null ? formatRating(game.rating) : '—'}
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
