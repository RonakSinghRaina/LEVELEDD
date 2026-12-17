import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { KineticMarquee } from '../components/KineticMarquee';
import { ScrambleText } from '../components/ScrambleText';
import { ScrollProgressBar } from '../components/ScrollProgressBar';
import { DrawingDivider, MaskedHeading, ScrollReveal } from '../components/ScrollReveal';
import { SpotlightPanel } from '../components/SpotlightPanel';
import { HeroSpotlight } from '../components/home/HeroSpotlight';
import { EditorialHighlights } from '../components/home/EditorialHighlights';
import { HorizontalGameShelf } from '../components/home/HorizontalGameShelf';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  EASE_EDITORIAL,
  EASE_SMOOTH,
  SPRING_NAV_INDICATOR,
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
  const clearFilters = useCallback(() => setFilters(INITIAL_FILTERS), []);

  if (dbError) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="border border-hairline bg-surface p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-ink">
            Unable to load the collection
          </h1>
          <p className="text-sm text-ink-muted max-w-md mx-auto leading-relaxed">{dbError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-tactile bg-accent px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer"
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
        <div className="border-b border-hairline bg-band">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-ink-muted sm:px-6 lg:px-8">
            <p>
              <span className="font-medium uppercase tracking-[0.14em] text-accent">
                Sample Showcase
              </span>
              <span className="mx-2 text-hairline">/</span>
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
          className="skeleton-shimmer h-[540px] sm:h-[640px] w-full border-b border-hairline"
        />
      ) : featuredGame ? (
        <HeroSpotlight
          featuredGame={featuredGame}
          allGames={games}
          favoriteGames={favoriteGames}
          canSelectFeatured={isOwner}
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

        {!loading && games.length > 0 && <KineticMarquee />}

        <section
          id="archive-collection"
          aria-label="Game collection"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8"
        >
          <ScrollReveal y={18} duration={0.54}>
            <div className="space-y-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-2">
                  <p className="editorial-kicker text-accent">
                    <ScrambleText text="04 · Complete Catalogue" trigger="view" />
                  </p>
                  <MaskedHeading trigger="scroll">
                    <h2 className="font-display font-display-interactive text-3xl sm:text-5xl font-extrabold text-ink">
                      Full Archive
                    </h2>
                  </MaskedHeading>
                  <p className="text-sm text-ink-muted tabular-nums">
                    {loading
                      ? 'Loading archive...'
                      : `${filteredGames.length} of ${games.length} ${games.length === 1 ? 'title' : 'titles'} shown`}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Collection view mode"
                  className="inline-flex self-start border border-hairline bg-surface p-0.5"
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
                          active ? 'text-on-accent' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={prefersReducedMotion ? undefined : 'home-view-mode-bg'}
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
              <DrawingDivider />
            </div>
          </ScrollReveal>

          <ScrollReveal y={16} delay={0.06} duration={0.52}>
            <SpotlightPanel className="specular-card border border-hairline bg-surface p-4 sm:p-5">
            <div className="space-y-4">
            {!loading && games.length > 0 && (
              <div
                role="group"
                aria-label="Quick status filter"
                className="flex flex-wrap items-center gap-1.5 border-b border-hairline pb-3.5"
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
                        active ? 'text-on-accent' : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId={prefersReducedMotion ? undefined : 'home-status-pill'}
                          transition={SPRING_NAV_INDICATOR}
                          aria-hidden="true"
                          className="absolute inset-0 bg-accent"
                        />
                      )}
                      <span className="relative z-10">{status}</span>
                      <span
                        className={`relative z-10 font-mono text-[11px] tabular-nums ${
                          active ? 'text-on-accent/75' : 'text-ink-subtle'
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
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                  placeholder="Search titles, studios, contributors, tags..."
                  aria-label="Search games by title"
                  className="min-h-[42px] w-full border border-hairline bg-canvas pr-3 pl-10 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                />
              </div>

              <div className="lg:col-span-3">
                <select
                  aria-label="Filter by contributor"
                  value={filters.author ?? 'All'}
                  onChange={(e) => setFilters((prev) => ({ ...prev, author: e.target.value }))}
                  className={`min-h-[42px] w-full border bg-canvas px-3 text-sm focus:border-accent focus:outline-none cursor-pointer ${
                    filters.author && filters.author !== 'All'
                      ? 'border-accent text-accent'
                      : 'border-hairline text-ink'
                  }`}
                >
                  <option value="All" className="bg-canvas text-ink">All Contributors</option>
                  {availableAuthors.map((author) => (
                    <option
                      key={author.value}
                      value={author.value}
                      className="bg-canvas text-ink"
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
                  className="min-h-[42px] w-full border border-hairline bg-canvas px-3 text-sm text-ink focus:border-accent focus:outline-none cursor-pointer"
                >
                  <option value="rating-desc" className="bg-canvas text-ink">Highest Rated</option>
                  <option value="rating-asc" className="bg-canvas text-ink">Lowest Rated</option>
                  <option value="finished-desc" className="bg-canvas text-ink">Recently Finished</option>
                  <option value="finished-asc" className="bg-canvas text-ink">Oldest Finished</option>
                  <option value="title-asc" className="bg-canvas text-ink">Title (A–Z)</option>
                  <option value="title-desc" className="bg-canvas text-ink">Title (Z–A)</option>
                </select>
              </div>

              <div className="lg:col-span-4">
                <select
                  aria-label="Filter by platform"
                  value={filters.platform}
                  onChange={(e) => setFilters((prev) => ({ ...prev, platform: e.target.value }))}
                  className={`min-h-[42px] w-full border bg-canvas px-3 text-sm focus:border-accent focus:outline-none cursor-pointer ${
                    filters.platform !== 'All'
                      ? 'border-accent text-accent'
                      : 'border-hairline text-ink'
                  }`}
                >
                  <option value="All" className="bg-canvas text-ink">All Platforms</option>
                  {availablePlatforms.map((p) => (
                    <option key={p} value={p} className="bg-canvas text-ink">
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
                  className={`min-h-[42px] w-full border bg-canvas px-3 text-sm focus:border-accent focus:outline-none cursor-pointer ${
                    filters.genre !== 'All'
                      ? 'border-accent text-accent'
                      : 'border-hairline text-ink'
                  }`}
                >
                  <option value="All" className="bg-canvas text-ink">All Genres</option>
                  {availableGenres.map((g) => (
                    <option key={g} value={g} className="bg-canvas text-ink">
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
                  className={`min-h-[42px] w-full border bg-canvas px-3 text-sm focus:border-accent focus:outline-none cursor-pointer ${
                    filters.status !== 'All'
                      ? 'border-accent text-accent'
                      : 'border-hairline text-ink'
                  }`}
                >
                  <option value="All" className="bg-canvas text-ink">All Statuses</option>
                  {GAME_STATUSES.map((s) => (
                    <option key={s} value={s} className="bg-canvas text-ink">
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
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {activeFilterChips.map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={chip.onRemove}
                        aria-label={`Remove filter ${chip.label}`}
                        className="inline-flex items-center gap-1.5 border border-accent/50 bg-accent/12 px-2.5 py-1 text-xs text-accent hover:bg-accent/20 cursor-pointer"
                      >
                        <span>{chip.label}</span>
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-accent hover:text-ink cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear all</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
            </div>
            </SpotlightPanel>
          </ScrollReveal>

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
            <div className="border border-hairline bg-surface px-6 py-16 text-center space-y-4">
              <h3 className="font-display text-2xl font-bold text-ink">
                Your game archive is empty
              </h3>
              <p className="text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
                No games have been logged yet. When you add your first title, its cover artwork,
                rating, and personal review will appear here automatically.
              </p>
              {canContribute && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={openAddGame}
                    className="btn-tactile inline-flex items-center gap-2 bg-accent px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add First Review</span>
                  </button>
                </div>
              )}
            </div>
          ) : filteredGames.length === 0 ? (
            <div className="border border-hairline bg-surface px-6 py-14 text-center space-y-4">
              <h3 className="font-display text-xl font-bold text-ink">
                No matching games found
              </h3>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Try broadening your search terms or clearing one of your active filters.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="btn-tactile inline-flex items-center gap-2 border border-accent px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-accent hover:bg-accent/12 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear All Filters</span>
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              {filteredGames.map((game, index) => (
                <GameCard key={game.id} game={game} index={index} />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-hairline border border-hairline bg-surface">
              {filteredGames.map((game, index) => (
                <motion.div
                  key={game.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1, margin: '0px 0px -20px 0px' }}
                  transition={{
                    duration: 0.45,
                    delay: (index % 6) * 0.035,
                    ease: EASE_SMOOTH,
                  }}
                >
                  <Link
                    to={`/games/${game.slug}`}
                    state={{ coverSource: 'card', from: '/' }}
                    className="group flex items-center gap-4 px-4 py-4 sm:gap-6 sm:px-6 hover:bg-surface-hover transition-colors"
                  >
                    <span
                      className={`w-7 shrink-0 font-mono text-xs tabular-nums transition-colors ${
                        index === 0
                          ? 'text-accent font-semibold'
                          : 'text-ink-subtle group-hover:text-accent'
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <div className="aspect-[3/4] w-12 sm:w-14 shrink-0 overflow-hidden border border-hairline bg-canvas group-hover:border-accent/70 transition-colors">
                      <CoverArtwork
                        src={game.coverUrl}
                        alt={`${game.title} cover artwork`}
                        title={game.title}
                        aspect="portrait"
                        compact
                        className="h-full w-full group-hover:[&_img]:scale-[1.045]"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-display-interactive text-base sm:text-lg font-bold text-ink group-hover:text-accent transition-colors truncate">
                          {game.title}
                        </h3>
                        {game.isFavorite && (
                          <Star
                            className="h-3.5 w-3.5 shrink-0 fill-gold text-gold"
                            aria-label="Favourite"
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted">
                        <span>{game.status}</span>
                        <span aria-hidden="true" className="text-hairline">
                          /
                        </span>
                        <span>{getDisplayPlatform(game)}</span>
                        <span aria-hidden="true" className="text-hairline">
                          /
                        </span>
                        <span className="text-accent-soft">By {getGameAuthorLabel(game)}</span>
                        {game.dateFinished && (
                          <>
                            <span aria-hidden="true" className="text-hairline hidden sm:inline">
                              /
                            </span>
                            <span className="hidden sm:inline">
                              Finished {formatDateReadable(game.dateFinished)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <span className="font-mono text-sm font-semibold tabular-nums text-accent">
                      {game.rating !== null ? formatRating(game.rating) : '—'}
                    </span>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
