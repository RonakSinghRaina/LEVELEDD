import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Plus,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { GameEntry } from '../types/game';
import { useGames } from '../context/GamesContext';
import { useTheme } from '../context/ThemeContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { CoverArtwork } from '../components/CoverArtwork';
import { Magnetic } from '../components/Magnetic';
import { ScrambleText } from '../components/ScrambleText';
import { SpoilerGuard } from '../components/SpoilerGuard';
import { SpotlightPanel } from '../components/SpotlightPanel';
import { TiltGlareFrame } from '../components/TiltGlareFrame';
import { ScrollProgressBar } from '../components/ScrollProgressBar';
import { DrawingDivider, MaskedHeading, RevealOnMount, ScrollReveal } from '../components/ScrollReveal';
import { EASE_EDITORIAL, EASE_SMOOTH } from '../lib/motion';
import {
  buildAllScoreComparisonRows,
  buildRadarComparisonData,
  formatComparisonScore,
} from '../utils/comparisonHelpers';
import { formatRating, getDisplayPlatform } from '../utils/gameCalculations';

const MAX_COMPARE = 4;

export function ComparePage() {
  const { games, loading } = useGames();
  const { chartPalette } = useTheme();
  const seriesColors = chartPalette.radarSeries;
  const { prefersReducedMotion } = useMotionPreferences();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 150);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    document.title = 'Compare — LEVELED';
  }, []);

  // Initialize from URL ?games=slug1,slug2 or default to first 2 rated games for instant editorial showcase
  useEffect(() => {
    if (loading || hasInitialized || games.length === 0) return;

    const paramRaw = searchParams.get('games');
    if (paramRaw) {
      const requested = paramRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const matched = requested
        .map((token) => games.find((g) => g.slug === token || g.id === token)?.id)
        .filter((id): id is string => Boolean(id));
      const unique = Array.from(new Set(matched)).slice(0, MAX_COMPARE);
      if (unique.length > 0) {
        setSelectedIds(unique);
        setHasInitialized(true);
        return;
      }
    }

    const sorted = [...games].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    setSelectedIds(sorted.slice(0, Math.min(2, sorted.length)).map((g) => g.id));
    setHasInitialized(true);
  }, [loading, hasInitialized, games, searchParams]);

  // Keep selectedIds valid if a game is deleted in Firestore
  const selectedGames: GameEntry[] = useMemo(() => {
    const byId = new Map(games.map((g) => [g.id, g]));
    return selectedIds
      .map((id) => byId.get(id))
      .filter((g): g is GameEntry => Boolean(g));
  }, [games, selectedIds]);

  const syncQuery = (nextIds: string[]) => {
    const slugs = nextIds
      .map((id) => games.find((g) => g.id === id)?.slug)
      .filter((s): s is string => Boolean(s));
    if (slugs.length > 0) {
      setSearchParams({ games: slugs.join(',') }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const toggleGame = (gameId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(gameId)) {
        const next = prev.filter((id) => id !== gameId);
        syncQuery(next);
        return next;
      }
      if (prev.length >= MAX_COMPARE) return prev;
      const next = [...prev, gameId];
      syncQuery(next);
      return next;
    });
  };

  const removeGame = (gameId: string) => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => id !== gameId);
      syncQuery(next);
      return next;
    });
  };

  const resetComparison = () => {
    setSelectedIds([]);
    setSearchQuery('');
    setPickerOpen(true);
    setSearchParams({}, { replace: true });
  };

  const searchResults = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    const sorted = [...games].sort(
      (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.title.localeCompare(b.title)
    );
    if (!q) return sorted;
    return sorted.filter((g) => {
      const hay = `${g.title} ${g.developer} ${getDisplayPlatform(g)} ${g.genres.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [games, debouncedSearchQuery]);

  const scoreRows = useMemo(
    () => buildAllScoreComparisonRows(selectedGames),
    [selectedGames]
  );

  const radarData = useMemo(
    () => buildRadarComparisonData(selectedGames),
    [selectedGames]
  );

  const canCompare = selectedGames.length >= 2;
  const slotsRemaining = MAX_COMPARE - selectedGames.length;

  return (
    <div className="pb-24">
      <ScrollProgressBar label="Comparison reading progress" />

      {/* Editorial Header Band */}
      <section className="relative overflow-hidden border-b border-hairline pt-14 pb-12 sm:pt-20 sm:pb-16">
        <div
          aria-hidden="true"
          className="display-stroke pointer-events-none absolute -top-6 right-4 hidden text-[11rem] leading-none lg:block"
        >
          VS
        </div>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-4">
              <RevealOnMount delay={0.03} y={10} duration={0.44}>
                <p className="editorial-kicker text-accent">
                  <ScrambleText text="Side-by-Side Study" trigger="view" />
                </p>
              </RevealOnMount>
              <div className="relative inline-flex items-center">
                <span
                  aria-hidden="true"
                  className="mr-4 hidden h-px w-10 bg-accent/70 sm:inline-block"
                />
                <MaskedHeading delay={0.08}>
                  <h1 className="font-display font-display-interactive text-4xl sm:text-6xl font-extrabold uppercase tracking-tight text-ink">
                    Compare
                  </h1>
                </MaskedHeading>
              </div>
              <RevealOnMount delay={0.14} y={12} duration={0.5}>
                <p className="max-w-xl text-sm sm:text-[15px] leading-relaxed text-ink-muted">
                  Select two to four titles from your played archive to examine scores, play
                  habits, and written reflections side by side—without reducing personal taste to
                  an automatic winner.
                </p>
              </RevealOnMount>
            </div>

            <RevealOnMount delay={0.18} y={10} duration={0.48}>
              <div className="flex flex-wrap items-center gap-3">
                <Magnetic strength={3}>
                  <button
                    type="button"
                    onClick={() => setPickerOpen((v) => !v)}
                    className="btn-tactile inline-flex min-h-[42px] items-center gap-2 border border-hairline bg-surface px-4 text-xs font-medium uppercase tracking-[0.14em] text-ink hover:border-accent hover:text-accent cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{pickerOpen ? 'Hide Selector' : 'Select Games'}</span>
                    <span className="font-mono text-ink-muted tabular-nums">
                      ({selectedGames.length}/{MAX_COMPARE})
                    </span>
                  </button>
                </Magnetic>

                {selectedGames.length > 0 && (
                  <button
                    type="button"
                    onClick={resetComparison}
                    className="btn-tactile inline-flex min-h-[42px] items-center gap-2 border border-hairline px-4 text-xs font-medium uppercase tracking-[0.14em] text-ink-muted hover:border-accent/60 hover:text-ink cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </RevealOnMount>
          </div>

          {/* Selected Strip (Always prominent before comparison) */}
          <RevealOnMount delay={0.22} y={14} duration={0.52}>
          <div className="mt-10 pt-6 space-y-3">
            <DrawingDivider trigger="mount" delay={0.2} />
            <div className="mb-3 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              <span>Selected for Comparison</span>
              <span className="font-mono tabular-nums">
                {selectedGames.length} of {MAX_COMPARE} slots filled
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {selectedGames.map((game, idx) => (
                <motion.div
                  key={game.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: EASE_SMOOTH }}
                  className="flex items-center gap-3 border border-hairline bg-surface p-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="h-10 w-[3px] shrink-0"
                    style={{ backgroundColor: seriesColors[idx % seriesColors.length] }}
                  />
                  <div className="aspect-[3/4] w-9 shrink-0 overflow-hidden bg-canvas">
                    <CoverArtwork
                      src={game.coverUrl}
                      alt={`${game.title} cover`}
                      title={game.title}
                      aspect="portrait"
                      compact
                      className="h-full w-full"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-bold text-ink">
                      {game.title}
                    </p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {getDisplayPlatform(game)} ·{' '}
                      {game.rating !== null ? `${formatRating(game.rating)}/10` : 'Not rated'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeGame(game.id)}
                    aria-label={`Remove ${game.title} from comparison`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center text-ink-muted hover:text-accent cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </motion.div>
              ))}

              {slotsRemaining > 0 && (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex min-h-[62px] items-center justify-center gap-2 border border-dashed border-hairline bg-transparent px-4 text-xs uppercase tracking-[0.16em] text-ink-muted transition-colors hover:border-accent hover:text-accent cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Title</span>
                </button>
              )}
            </div>
          </div>
          </RevealOnMount>

          {/* Search & Selection Drawer */}
          <AnimatePresence initial={false}>
            {(pickerOpen || !canCompare) && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                className="overflow-hidden"
              >
                <div className="mt-6 border border-hairline bg-surface p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 max-w-md">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search your archive by title, studio, or platform..."
                        aria-label="Search games to compare"
                        className="min-h-[42px] w-full border border-hairline bg-canvas pr-3 pl-10 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                      />
                    </div>
                    <p className="text-xs text-ink-muted">
                      {slotsRemaining > 0
                        ? `Select up to ${slotsRemaining} more ${slotsRemaining === 1 ? 'game' : 'games'}.`
                        : 'Maximum 4 games selected. Remove one to swap.'}
                    </p>
                  </div>

                  {loading ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="skeleton-shimmer h-16 w-full" />
                      ))}
                    </div>
                  ) : searchResults.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink-muted">
                      No games in your collection match &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    <div
                      data-lenis-prevent
                      className="grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      {searchResults.map((game) => {
                        const isSelected = selectedIds.includes(game.id);
                        const disabled = !isSelected && selectedIds.length >= MAX_COMPARE;
                        return (
                          <button
                            key={game.id}
                            type="button"
                            disabled={disabled}
                            onClick={() => toggleGame(game.id)}
                            aria-pressed={isSelected}
                            className={`flex items-center gap-3 border p-2.5 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                              isSelected
                                ? 'border-accent bg-accent/12'
                                : 'border-hairline bg-canvas hover:border-accent/55'
                            }`}
                          >
                            <div className="aspect-[3/4] w-10 shrink-0 overflow-hidden bg-surface">
                              <CoverArtwork
                                src={game.coverUrl}
                                alt={`${game.title} cover`}
                                title={game.title}
                                aspect="portrait"
                                compact
                                className="h-full w-full"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-sm font-bold text-ink">
                                {game.title}
                              </p>
                              <p className="text-[11px] text-ink-muted tabular-nums">
                                {getDisplayPlatform(game)} ·{' '}
                                {game.rating !== null ? `${formatRating(game.rating)}/10` : 'Not rated'}
                              </p>
                            </div>
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center border text-xs ${
                                isSelected
                                  ? 'border-accent bg-accent text-on-accent'
                                  : 'border-hairline text-ink-muted'
                              }`}
                            >
                              {isSelected ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Main Comparison Body */}
      <div className="mx-auto max-w-6xl px-4 pt-12 sm:px-6 lg:px-8 space-y-16">
        {!loading && games.length < 2 ? (
          <div className="border border-hairline bg-surface px-6 py-16 text-center space-y-4">
            <h2 className="font-display text-2xl font-bold text-ink">
              Log at least two games to compare
            </h2>
            <p className="mx-auto max-w-md text-sm text-ink-muted">
              Comparison draws directly from your played collection. Once two or more titles are
              logged, you can inspect their ratings and reviews side by side here.
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 border border-accent bg-accent px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover"
            >
              Return to Archive
            </Link>
          </div>
        ) : !canCompare ? (
          <div className="border border-hairline bg-surface px-6 py-14 text-center space-y-2">
            <p className="editorial-kicker text-accent">Ready When You Are</p>
            <h2 className="font-display text-2xl font-bold text-ink">
              Choose at least 2 titles above to begin comparing
            </h2>
            <p className="text-sm text-ink-muted">
              Select between two and four games from the search selector above.
            </p>
          </div>
        ) : (
          <div
            key={selectedGames.map((g) => g.id).join('|')}
            className="space-y-16"
          >
            {/* 1. Portrait Cover Header Row */}
            <RevealOnMount delay={0.26} y={20} duration={0.56}>
            <section aria-label="Selected games artwork" className="space-y-4">
              <div className="flex items-baseline justify-between border-b border-hairline pb-3">
                <p className="editorial-kicker text-ink-muted">01 · Titles Under Review</p>
                <p className="font-mono text-[11px] text-ink-muted tabular-nums">
                  {selectedGames.length} Selected
                </p>
              </div>

              <div className="overflow-x-auto pb-2">
                <div
                  className="grid gap-5"
                  style={{
                    gridTemplateColumns: `repeat(${selectedGames.length}, minmax(200px, 1fr))`,
                    minWidth: selectedGames.length > 2 ? `${selectedGames.length * 215}px` : undefined,
                  }}
                >
                  {selectedGames.map((game, idx) => (
                    <SpotlightPanel
                      key={game.id}
                      className="specular-card group relative border border-hairline bg-surface"
                    >
                      <div className="flex h-full flex-col">
                        <div
                          aria-hidden="true"
                          className="h-[3px] w-full"
                          style={{ backgroundColor: seriesColors[idx % seriesColors.length] }}
                        />
                        <Link
                          to={`/games/${game.slug}`}
                          state={{ coverSource: 'card', from: '/compare' }}
                          className="block h-56 sm:h-64 overflow-hidden bg-canvas"
                        >
                          <TiltGlareFrame maxDeg={3.5} className="h-full w-full">
                            <CoverArtwork
                              src={game.coverUrl}
                              alt={`${game.title} portrait cover`}
                              title={game.title}
                              aspect="portrait"
                              className="!aspect-auto h-full w-full [&_img]:object-top group-hover:[&_img]:scale-[1.045]"
                            />
                          </TiltGlareFrame>
                        </Link>
                        <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/games/${game.slug}`}
                                state={{ coverSource: 'card', from: '/compare' }}
                                className="font-display text-lg font-bold leading-snug text-ink hover:text-accent transition-colors"
                              >
                                {game.title}
                              </Link>
                              {game.isFavorite && (
                                <Star
                                  className="mt-1 h-3.5 w-3.5 shrink-0 fill-gold text-gold"
                                  aria-label="Favourite"
                                />
                              )}
                            </div>
                            <p className="text-xs text-ink-muted">
                              {game.developer || getDisplayPlatform(game)} · {game.releaseYear}
                            </p>
                          </div>

                          <div className="flex items-center justify-between border-t border-hairline pt-3">
                            <span className="font-mono text-sm font-semibold tabular-nums text-ink">
                              {game.rating !== null ? `${formatRating(game.rating)} / 10` : 'Not rated'}
                            </span>
                            <Link
                              to={`/games/${game.slug}`}
                              state={{ coverSource: 'card', from: '/compare' }}
                              className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-accent hover:text-ink"
                            >
                              <span>Review</span>
                              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </SpotlightPanel>
                  ))}
                </div>
              </div>
            </section>
            </RevealOnMount>

            {/* 2. Score Comparison Bars + Optional Radar Chart */}
            <ScrollReveal y={24} duration={0.58}>
            <section aria-label="Rating breakdown comparison" className="space-y-8">
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="editorial-kicker text-accent">02 · Score Breakdown</p>
                    <MaskedHeading trigger="scroll">
                      <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-ink">
                        Ratings Across Disciplines
                      </h2>
                    </MaskedHeading>
                  </div>
                  <p className="text-xs text-ink-muted">
                    Accent highlight marks the highest score where comparable ratings exist.
                  </p>
                </div>
                <DrawingDivider />
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Side-by-side Rating Bars */}
                <div className={`${radarData.length >= 3 ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-6`}>
                  {scoreRows.map((row) => (
                    <div
                      key={row.key}
                      className="border border-hairline bg-surface p-4 sm:p-5 space-y-3.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-ink">
                          {row.label}
                        </h3>
                        {row.spread !== null && row.comparableCount >= 2 && (
                          <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                            {row.spread === 0 ? 'Even' : `Spread ${row.spread.toFixed(1)}`}
                          </span>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        {row.cells.map((cell, idx) => {
                          const game = selectedGames[idx];
                          if (!game) return null;
                          const pct = cell.value !== null ? Math.min(100, (cell.value / 10) * 100) : 0;
                          return (
                            <div key={cell.gameId} className="space-y-1">
                              <div className="flex items-center justify-between gap-3 text-xs">
                                <span
                                  className={`truncate ${
                                    cell.isHighest
                                      ? 'font-medium text-ink'
                                      : 'text-ink-muted'
                                  }`}
                                >
                                  {game.title}
                                </span>
                                <div className="flex shrink-0 items-center gap-2 font-mono tabular-nums">
                                  {cell.deltaFromLeader !== null && cell.deltaFromLeader < 0 && (
                                    <span className="text-[11px] text-ink-subtle">
                                      {cell.deltaFromLeader.toFixed(1)}
                                    </span>
                                  )}
                                  <span
                                    className={
                                      cell.value === null
                                        ? 'text-ink-subtle'
                                        : cell.isHighest
                                          ? 'font-semibold text-accent'
                                          : 'text-ink'
                                    }
                                  >
                                    {formatComparisonScore(cell.value)}
                                  </span>
                                </div>
                              </div>

                              <div className="h-[5px] w-full overflow-hidden bg-hairline">
                                {cell.value !== null && (
                                  <motion.div
                                    initial={prefersReducedMotion ? false : { scaleX: 0 }}
                                    whileInView={{ scaleX: 1 }}
                                    viewport={{ once: true, amount: 0.2 }}
                                    transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
                                    style={{
                                      width: `${pct}%`,
                                      transformOrigin: '0% 50%',
                                      backgroundColor: cell.isHighest
                                        ? chartPalette.barPrimary
                                        : seriesColors[idx % seriesColors.length],
                                      opacity: cell.isHighest ? 1 : 0.62,
                                    }}
                                    className="h-full"
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Optional Radar Chart */}
                {radarData.length >= 3 && (
                  <div className="lg:col-span-5">
                    <div className="lg:sticky lg:top-24 border border-hairline bg-surface p-5 sm:p-6 space-y-5">
                      <div className="space-y-1 border-b border-hairline pb-4">
                        <p className="editorial-kicker text-accent">Profile Shape</p>
                        <h3 className="font-display text-lg font-bold text-ink">
                          Category Balance
                        </h3>
                        <p className="text-xs text-ink-muted">
                          Plotted strictly across categories rated for all selected games.
                        </p>
                      </div>

                      <div className="h-[290px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="74%">
                            <PolarGrid stroke={chartPalette.grid} />
                            <PolarAngleAxis
                              dataKey="category"
                              tick={{ fill: chartPalette.tick, fontSize: 11, fontFamily: 'Inter, sans-serif' }}
                            />
                            <PolarRadiusAxis
                              angle={90}
                              domain={[0, 10]}
                              tickCount={6}
                              tick={{ fill: chartPalette.radarLabel, fontSize: 10 }}
                              axisLine={false}
                            />
                            {selectedGames.map((game, idx) => (
                              <Radar
                                key={game.id}
                                name={game.title}
                                dataKey={game.id}
                                stroke={seriesColors[idx % seriesColors.length]}
                                fill={seriesColors[idx % seriesColors.length]}
                                fillOpacity={idx === 0 ? 0.2 : 0.1}
                                strokeWidth={2}
                              />
                            ))}
                            <Tooltip
                              contentStyle={{
                                backgroundColor: chartPalette.tooltipBg,
                                border: `1px solid ${chartPalette.tooltipBorder}`,
                                borderRadius: 0,
                                fontSize: '12px',
                                color: chartPalette.tooltipText,
                              }}
                            />
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-hairline pt-4">
                        {selectedGames.map((game, idx) => (
                          <div key={game.id} className="flex items-center gap-2 text-xs text-ink">
                            <span
                              aria-hidden="true"
                              className="inline-block h-2.5 w-2.5 shrink-0"
                              style={{ backgroundColor: seriesColors[idx % seriesColors.length] }}
                            />
                            <span className="truncate max-w-[160px]">{game.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
            </ScrollReveal>

            {/* 3. Structured Metadata Comparison Table */}
            <ScrollReveal y={24} duration={0.58}>
            <section aria-label="Metadata comparison table" className="space-y-5">
              <div className="border-b border-hairline pb-4">
                <p className="editorial-kicker text-ink-muted">03 · Archival Specs</p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-ink">
                  Play Record &amp; Metadata
                </h2>
              </div>

              <div className="overflow-x-auto border border-hairline bg-surface">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline bg-band">
                      <th className="w-44 px-5 py-4 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-muted">
                        Attribute
                      </th>
                      {selectedGames.map((game) => (
                        <th
                          key={game.id}
                          className="px-5 py-4 font-display text-sm font-bold text-ink"
                        >
                          {game.title}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {[
                      {
                        label: 'Hours Played',
                        render: (g: GameEntry) =>
                          g.hoursPlayed !== null ? `${g.hoursPlayed}h` : '—',
                        mono: true,
                      },
                      {
                        label: 'Platform',
                        render: (g: GameEntry) => getDisplayPlatform(g),
                      },
                      {
                        label: 'Genre',
                        render: (g: GameEntry) =>
                          g.genres.length > 0 ? g.genres.join(', ') : '—',
                      },
                      {
                        label: 'Release Year',
                        render: (g: GameEntry) => String(g.releaseYear),
                        mono: true,
                      },
                      {
                        label: 'Developer',
                        render: (g: GameEntry) => g.developer || '—',
                      },
                      {
                        label: 'Completion Status',
                        render: (g: GameEntry) => g.status,
                      },
                      {
                        label: 'Replay Value',
                        render: (g: GameEntry) => g.replayValue || '—',
                      },
                      {
                        label: 'Playthroughs',
                        render: (g: GameEntry) =>
                          g.playthroughs !== null ? String(g.playthroughs) : '—',
                        mono: true,
                      },
                    ].map((spec) => (
                      <tr key={spec.label} className="hover:bg-band/80 transition-colors">
                        <td className="px-5 py-3.5 text-xs uppercase tracking-[0.12em] text-ink-muted">
                          {spec.label}
                        </td>
                        {selectedGames.map((game) => (
                          <td
                            key={game.id}
                            className={`px-5 py-3.5 text-ink ${
                              spec.mono ? 'font-mono tabular-nums' : ''
                            }`}
                          >
                            {spec.render(game)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            </ScrollReveal>

            {/* 4. Written Opinion Comparison */}
            <ScrollReveal y={24} duration={0.58}>
            <section aria-label="Written review comparison" className="space-y-6">
              <div className="space-y-4">
                <div>
                  <p className="editorial-kicker text-accent">04 · Critical Notes</p>
                  <MaskedHeading trigger="scroll">
                    <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-ink">
                      Written Reflections Side by Side
                    </h2>
                  </MaskedHeading>
                </div>
                <DrawingDivider />
              </div>

              <div
                className={`grid grid-cols-1 gap-6 ${
                  selectedGames.length === 2
                    ? 'md:grid-cols-2'
                    : selectedGames.length === 3
                      ? 'lg:grid-cols-3'
                      : 'md:grid-cols-2 xl:grid-cols-4'
                }`}
              >
                {selectedGames.map((game, idx) => (
                  <article
                    key={game.id}
                    className="flex flex-col border border-hairline bg-surface p-5 sm:p-6 space-y-6"
                  >
                    <header className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
                      <div>
                        <span
                          aria-hidden="true"
                          className="mb-2 block h-[2px] w-8"
                          style={{ backgroundColor: seriesColors[idx % seriesColors.length] }}
                        />
                        <Link
                          to={`/games/${game.slug}`}
                          state={{ coverSource: 'card', from: '/compare' }}
                          className="font-display text-lg font-bold text-ink hover:text-accent transition-colors"
                        >
                          {game.title}
                        </Link>
                      </div>
                      <span className="font-mono text-xs text-accent tabular-nums">
                        {formatComparisonScore(game.rating)}
                      </span>
                    </header>

                    {/* Overall Thoughts */}
                    <div className="space-y-2">
                      <h3 className="editorial-kicker text-ink-muted">Overall Thoughts</h3>
                      {game.overallThoughts ? (
                        <SpoilerGuard
                          isSpoiler={game.spoilers.wholeReview || game.spoilers.overallThoughts}
                          label="Overall thoughts contain spoilers"
                        >
                          <p className="text-sm leading-relaxed text-ink/85">
                            {game.overallThoughts}
                          </p>
                        </SpoilerGuard>
                      ) : (
                        <p className="text-xs text-ink-subtle">No written thoughts logged yet.</p>
                      )}
                    </div>

                    {/* What I Liked */}
                    <div className="space-y-2 border-t border-hairline pt-5">
                      <h3 className="editorial-kicker text-accent">What I Liked</h3>
                      {game.liked.length > 0 ? (
                        <SpoilerGuard
                          isSpoiler={game.spoilers.wholeReview || game.spoilers.liked}
                          label="Highlights contain spoilers"
                        >
                          <ul className="space-y-2 text-sm leading-relaxed text-ink/85">
                            {game.liked.map((point, i) => (
                              <li key={i} className="flex gap-2.5">
                                <span className="font-mono text-accent">+</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </SpoilerGuard>
                      ) : (
                        <p className="text-xs text-ink-subtle">None noted.</p>
                      )}
                    </div>

                    {/* What I Didn't Like */}
                    <div className="space-y-2 border-t border-hairline pt-5">
                      <h3 className="editorial-kicker text-ink-muted">What I Didn&apos;t Like</h3>
                      {game.disliked.length > 0 ? (
                        <SpoilerGuard
                          isSpoiler={game.spoilers.wholeReview || game.spoilers.disliked}
                          label="Criticisms contain spoilers"
                        >
                          <ul className="space-y-2 text-sm leading-relaxed text-ink-muted">
                            {game.disliked.map((point, i) => (
                              <li key={i} className="flex gap-2.5">
                                <span className="font-mono text-ink-subtle">−</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </SpoilerGuard>
                      ) : (
                        <p className="text-xs text-ink-subtle">None noted.</p>
                      )}
                    </div>

                    {/* Favourite Moment */}
                    <div className="space-y-2 border-t border-hairline pt-5">
                      <h3 className="editorial-kicker text-accent">Favourite Moment</h3>
                      {game.favoriteMoment ? (
                        <SpoilerGuard
                          isSpoiler={game.spoilers.wholeReview || game.spoilers.favoriteMoment}
                          label="Favourite moment contains spoilers"
                        >
                          <blockquote className="text-sm italic leading-relaxed text-ink/90">
                            &ldquo;{game.favoriteMoment}&rdquo;
                          </blockquote>
                        </SpoilerGuard>
                      ) : (
                        <p className="text-xs text-ink-subtle">None recorded.</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </section>
            </ScrollReveal>
          </div>
        )}
      </div>
    </div>
  );
}
