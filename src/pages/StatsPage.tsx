import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useGames } from '../context/GamesContext';
import { useTheme } from '../context/ThemeContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  EASE_EDITORIAL,
  EASE_SMOOTH,
  SPRING_NAV_INDICATOR,
  computeStaggerDelay,
} from '../lib/motion';
import {
  computeCollectionStats,
  formatRating,
  getDisplayPlatform,
} from '../utils/gameCalculations';
import { computeCollectionProgress, getRatingTier } from '../utils/editorialHelpers';
import { filterGamesByAuthor, getAuthorFilterOptions } from '../utils/contributorHelpers';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { CoverArtwork } from '../components/CoverArtwork';
import { RatingRing } from '../components/RatingRing';
import { ScrambleText } from '../components/ScrambleText';
import { SpotlightPanel } from '../components/SpotlightPanel';
import { DrawingDivider, MaskedHeading, RevealOnMount } from '../components/ScrollReveal';

export function StatsPage() {
  const { games, loading, dbError, hasSampleEntries } = useGames();
  const { chartPalette } = useTheme();
  const { prefersReducedMotion } = useMotionPreferences();
  const [includeSamples, setIncludeSamples] = useState(true);
  const [authorFilter, setAuthorFilter] = useState('All');

  useEffect(() => {
    document.title = 'Stats — LEVELED';
  }, []);

  const authorOptions = useMemo(() => getAuthorFilterOptions(games), [games]);

  const scopedGames = useMemo(() => {
    const base = includeSamples ? games : games.filter((g) => !g.isSample);
    return filterGamesByAuthor(base, authorFilter);
  }, [games, includeSamples, authorFilter]);

  const stats = useMemo(() => computeCollectionStats(scopedGames), [scopedGames]);
  const progress = useMemo(() => computeCollectionProgress(scopedGames), [scopedGames]);
  const topSpotlight = stats.highestRatedGames[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 pb-24 sm:px-6 lg:px-8 space-y-12">
      <header className="space-y-4 pb-2">
        <RevealOnMount delay={0.02} y={10} duration={0.36}>
          <div className="flex items-center gap-3">
            <span className="h-px w-8 bg-accent/70" aria-hidden="true" />
            <p className="editorial-kicker text-accent">
              <ScrambleText text="Archive Report" trigger="view" />
            </p>
          </div>
        </RevealOnMount>

        <div className="flex flex-col gap-5 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2.5">
            <MaskedHeading delay={0.04} duration={0.46}>
              <h1
                className="font-display font-display-interactive font-extrabold uppercase tracking-[-0.03em] text-ink leading-[0.98]"
                style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.2rem)' }}
              >
                Collection Statistics
              </h1>
            </MaskedHeading>
            <RevealOnMount delay={0.06} y={10} duration={0.38}>
              <p className="text-sm sm:text-base text-ink-muted max-w-xl leading-relaxed">
                Computed strictly from your played game archive. Titles saved in Want to Play remain completely isolated from every figure below.
              </p>
            </RevealOnMount>
          </div>

          <RevealOnMount delay={0.08} y={10} duration={0.38}>
            <div className="flex flex-wrap items-center gap-4 shrink-0">
              {!loading && (
                <select
                  aria-label="Filter statistics by contributor"
                  value={authorFilter}
                  onChange={(e) => setAuthorFilter(e.target.value)}
                  className={`min-h-[38px] border bg-surface px-3 font-mono text-[11px] uppercase tracking-[0.12em] focus:border-accent focus:outline-none cursor-pointer ${
                    authorFilter !== 'All'
                      ? 'border-accent text-accent'
                      : 'border-hairline text-ink'
                  }`}
                >
                  <option value="All">All Contributors</option>
                  {authorOptions.map((author) => (
                    <option
                      key={author.value}
                      value={author.value}
                      className="bg-canvas text-ink"
                    >
                      By {author.label} ({author.count})
                    </option>
                  ))}
                </select>
              )}

              {hasSampleEntries && (
                <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={includeSamples}
                    onClick={() => setIncludeSamples((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center border transition-colors duration-200 cursor-pointer ${
                      includeSamples
                        ? 'border-accent bg-accent/20'
                        : 'border-hairline bg-surface'
                    }`}
                  >
                    <motion.span
                      animate={{ x: includeSamples ? 22 : 4 }}
                      transition={prefersReducedMotion ? { duration: 0.08 } : SPRING_NAV_INDICATOR}
                      className="inline-block h-3.5 w-3.5 bg-accent"
                    />
                  </button>
                  <span>Include sample entries</span>
                </div>
              )}
            </div>
          </RevealOnMount>
        </div>

        <AnimatePresence>
          {hasSampleEntries && includeSamples && (
            <motion.p
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              className="text-xs text-accent"
            >
              Note: Sample entries are currently included in these figures for preview purposes. Toggle off above or remove sample entries in Owner Mode to view only your personal history.
            </motion.p>
          )}
        </AnimatePresence>
        <DrawingDivider trigger="mount" delay={0.1} duration={0.48} />
      </header>

      {dbError ? (
        <div className="editorial-panel p-8 text-center text-sm text-ink-muted">
          {dbError}
        </div>
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="skeleton-shimmer h-36 border border-hairline"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="skeleton-shimmer h-72 border border-hairline"
              />
            ))}
          </div>
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {stats.totalGames === 0 ? (
            <motion.div
              key="stats-empty"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              className="editorial-panel px-6 py-16 text-center space-y-3"
            >
              <h2 className="font-display text-2xl font-bold uppercase text-ink">
                Not enough data yet
              </h2>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                {hasSampleEntries && !includeSamples
                  ? 'You have no personal games logged yet beyond the sample entries. Add your first game or toggle sample entries back on to preview the charts.'
                  : 'Add games to your collection to generate live ratings, playtime, genre, and yearly completion charts.'}
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="stats-populated"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
              className="space-y-10"
            >
              {/* Primary KPI Band */}
              <RevealOnMount delay={0.08} y={14} duration={0.42}>
                <section aria-label="Core statistics">
                  <SpotlightPanel className="editorial-surface-pale-sage border-beam specular-card p-7 sm:p-10">
                    <div className="grid grid-cols-1 gap-8 sm:grid-cols-3">
                      <div className="space-y-2">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
                          Total Games Logged
                        </p>
                        <p className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums text-ink leading-none">
                          <AnimatedNumber value={stats.totalGames} duration={0.44} immediate />
                        </p>
                        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted tabular-nums">
                          {stats.ratedCount} rated · {stats.unratedCount} unrated
                        </p>
                      </div>

                      <div className="space-y-2 sm:border-l sm:border-hairline sm:pl-8">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
                          Average Rating
                        </p>
                        <p className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums text-accent leading-none">
                          {stats.averageRating !== null ? (
                            <AnimatedNumber
                              value={stats.averageRating}
                              decimals={2}
                              duration={0.46}
                              immediate
                            />
                          ) : (
                            '—'
                          )}
                        </p>
                        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
                          {stats.ratedCount > 0
                            ? `${getRatingTier(stats.averageRating).label} · out of 10`
                            : 'No ratings recorded yet'}
                        </p>
                      </div>

                      <div className="space-y-2 sm:border-l sm:border-hairline sm:pl-8">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-muted">
                          Total Hours Played
                        </p>
                        <p className="font-display text-5xl sm:text-6xl font-extrabold tabular-nums text-ink leading-none">
                          <AnimatedNumber
                            value={stats.totalHoursPlayed}
                            formatLocale
                            duration={0.48}
                            immediate
                          />
                          <span className="ml-1 text-2xl text-ink-muted">h</span>
                        </p>
                        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
                          Across entries with hours logged
                        </p>
                      </div>
                    </div>
                  </SpotlightPanel>
                </section>
              </RevealOnMount>

              {/* Progress + Highest-Rated Spotlight */}
              <section
                aria-label="Collection completion and highest-rated spotlight"
                className="grid grid-cols-1 gap-6 lg:grid-cols-12"
              >
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12, margin: '0px 0px -32px 0px' }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.56, ease: EASE_SMOOTH }}
                  className="lg:col-span-7 editorial-panel p-6 sm:p-8"
                >
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                          Collection Progress
                        </h2>
                        <p className="text-xs text-ink-muted mt-0.5">
                          Completed titles relative to your played archive
                        </p>
                      </div>
                      <span className="font-mono text-xl font-semibold tabular-nums text-accent">
                        <AnimatedNumber value={progress.completionRate} duration={0.46} immediate />%
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="h-2 w-full overflow-hidden bg-hairline">
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? { scaleX: progress.completionRate / 100 }
                              : { scaleX: 0 }
                          }
                          whileInView={{ scaleX: progress.completionRate / 100 }}
                          viewport={{ once: true, amount: 0.3 }}
                          transition={{
                            duration: prefersReducedMotion ? 0.01 : 0.78,
                            ease: EASE_EDITORIAL,
                          }}
                          style={{ transformOrigin: 'left' }}
                          className="h-full w-full bg-accent"
                        />
                      </div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.1em] tabular-nums text-ink-muted">
                        {progress.completed} of {progress.total}{' '}
                        {progress.total === 1 ? 'title' : 'titles'} marked Completed
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 pt-2">
                      {[
                        { label: 'Completed', value: stats.completedCount },
                        { label: 'Playing', value: stats.playingCount },
                        { label: 'Replaying', value: stats.replayingCount },
                        { label: 'Dropped', value: stats.droppedCount },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="border-t border-hairline pt-3 space-y-1"
                        >
                          <p className="font-mono text-2xl font-semibold tabular-nums text-ink">
                            <AnimatedNumber value={item.value} duration={0.44} immediate />
                          </p>
                          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                            {item.label}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12, margin: '0px 0px -32px 0px' }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.56,
                    delay: prefersReducedMotion ? 0 : 0.1,
                    ease: EASE_SMOOTH,
                  }}
                  className="lg:col-span-5"
                >
                  {topSpotlight ? (
                    <SpotlightPanel className="editorial-panel specular-card h-full transition-all duration-300 hover:border-accent/80 hover:shadow-xl">
                      <Link
                        to={`/games/${topSpotlight.slug}`}
                        state={{ coverSource: 'spotlight', from: '/stats' }}
                        className="group block h-full p-6 sm:p-8"
                      >
                        <div className="flex h-full items-center gap-5">
                          <div className="w-24 sm:w-28 shrink-0 aspect-[3/4] overflow-hidden border border-hairline group-hover:border-accent transition-colors">
                            <CoverArtwork
                              src={topSpotlight.coverUrl}
                              alt={`${topSpotlight.title} cover artwork`}
                              title={topSpotlight.title}
                              aspect="portrait"
                              priority
                              className="h-full w-full group-hover:[&_img]:scale-[1.045]"
                            />
                          </div>

                          <div className="min-w-0 flex-1 space-y-2.5">
                            <p className="editorial-kicker text-accent">Highest-Rated Title</p>
                            <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-[-0.01em] text-ink group-hover:text-accent transition-colors leading-tight line-clamp-2">
                              {topSpotlight.title}
                            </h2>
                            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted">
                              {getDisplayPlatform(topSpotlight)} / {topSpotlight.releaseYear}
                            </p>

                            <div className="flex items-center gap-3 pt-1">
                              <RatingRing rating={topSpotlight.rating} size="sm" />
                              <div className="text-xs text-ink-muted">
                                <p className="font-mono text-accent tabular-nums">
                                  {formatRating(topSpotlight.rating)} / 10
                                  {stats.highestRatedGames.length > 1
                                    ? ` (+${stats.highestRatedGames.length - 1} tied)`
                                    : ''}
                                </p>
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted group-hover:text-ink transition-colors">
                                  <span>Read entry</span>
                                  <ArrowUpRight className="h-3 w-3 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </Link>
                    </SpotlightPanel>
                  ) : (
                    <div className="editorial-panel flex h-full flex-col justify-center p-6 text-center space-y-2">
                      <p className="editorial-kicker text-ink-muted">Highest-Rated Title</p>
                      <p className="font-display text-xl font-bold uppercase text-ink-muted">
                        No rated games yet
                      </p>
                    </div>
                  )}
                </motion.div>
              </section>

              {/* Charts Row */}
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12, margin: '0px 0px -36px 0px' }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.58, ease: EASE_SMOOTH }}
                  className="editorial-panel p-6 sm:p-8 space-y-6"
                >
                  <div className="border-b border-hairline pb-4">
                    <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                      Rating Distribution
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Count of rated titles grouped by score (1–10)
                    </p>
                  </div>
                  {stats.ratedCount > 0 ? (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stats.ratingDistribution}
                          margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                        >
                          <CartesianGrid stroke={chartPalette.grid} vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fill: chartPalette.tick, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                            axisLine={{ stroke: chartPalette.grid }}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fill: chartPalette.tick, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: chartPalette.cursorFill }}
                            contentStyle={{
                              backgroundColor: chartPalette.tooltipBg,
                              border: `1px solid ${chartPalette.tooltipBorder}`,
                              borderRadius: '0px',
                              fontSize: '12px',
                              color: chartPalette.tooltipText,
                            }}
                          />
                          <Bar
                            dataKey="count"
                            name="Games"
                            fill={chartPalette.barPrimary}
                            radius={[0, 0, 0, 0]}
                            maxBarSize={32}
                            isAnimationActive={!prefersReducedMotion}
                            animationDuration={360}
                            animationEasing="ease-out"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="py-12 text-center text-sm text-ink-muted">
                      Add ratings to see your score distribution.
                    </p>
                  )}
                </motion.div>

                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12, margin: '0px 0px -36px 0px' }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.58,
                    delay: prefersReducedMotion ? 0 : 0.1,
                    ease: EASE_SMOOTH,
                  }}
                  className="editorial-panel p-6 sm:p-8 space-y-6"
                >
                  <div className="border-b border-hairline pb-4">
                    <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                      Games Completed Per Year
                    </h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                      Based on logged completion dates
                    </p>
                  </div>
                  {stats.completedPerYear.length > 0 ? (
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={stats.completedPerYear}
                          margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                        >
                          <CartesianGrid stroke={chartPalette.grid} vertical={false} />
                          <XAxis
                            dataKey="year"
                            tick={{ fill: chartPalette.tick, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                            axisLine={{ stroke: chartPalette.grid }}
                            tickLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fill: chartPalette.tick, fontSize: 11, fontFamily: 'JetBrains Mono' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: chartPalette.cursorFill }}
                            contentStyle={{
                              backgroundColor: chartPalette.tooltipBg,
                              border: `1px solid ${chartPalette.tooltipBorder}`,
                              borderRadius: '0px',
                              fontSize: '12px',
                              color: chartPalette.tooltipText,
                            }}
                          />
                          <Bar
                            dataKey="count"
                            name="Finished"
                            fill={chartPalette.barSecondary}
                            radius={[0, 0, 0, 0]}
                            maxBarSize={40}
                            isAnimationActive={!prefersReducedMotion}
                            animationDuration={360}
                            animationEasing="ease-out"
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <p className="py-12 text-center text-sm text-ink-muted">
                      Add completion dates to entries to track your yearly gaming history.
                    </p>
                  )}
                </motion.div>
              </section>

              {/* Genre & Platform Breakdown */}
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12, margin: '0px 0px -36px 0px' }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.58, ease: EASE_SMOOTH }}
                  className="editorial-panel p-6 sm:p-8 space-y-6"
                >
                  <div className="flex items-baseline justify-between gap-2 border-b border-hairline pb-4">
                    <div>
                      <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                        Top Genres
                      </h2>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Volume and average score across genres
                      </p>
                    </div>
                    {stats.mostCommonGenre && (
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent shrink-0">
                        Top: {stats.mostCommonGenre.name}
                      </span>
                    )}
                  </div>
                  {stats.genreMetrics.length > 0 ? (
                    <div className="space-y-4">
                      {stats.genreMetrics.slice(0, 8).map((g, idx) => {
                        const maxCount = stats.genreMetrics[0]?.count || 1;
                        const fraction = Math.max(0.08, Math.min(1, g.count / maxCount));
                        return (
                          <div key={g.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-ink font-medium">{g.name}</span>
                              <span className="font-mono tabular-nums text-ink-muted">
                                {g.count} {g.count === 1 ? 'game' : 'games'}
                                {g.averageRating !== null && (
                                  <span className="ml-2 text-accent">
                                    · Avg {g.averageRating.toFixed(1)}
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden bg-hairline">
                              <motion.div
                                initial={
                                  prefersReducedMotion ? { scaleX: fraction } : { scaleX: 0 }
                                }
                                whileInView={{ scaleX: fraction }}
                                viewport={{ once: true, amount: 0.3 }}
                                transition={{
                                  duration: prefersReducedMotion ? 0.01 : 0.6,
                                  delay: prefersReducedMotion
                                    ? 0
                                    : computeStaggerDelay(idx, 0.045, 0.28),
                                  ease: EASE_EDITORIAL,
                                }}
                                style={{ transformOrigin: 'left' }}
                                className="h-full w-full bg-accent"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-ink-muted">No genres logged yet.</p>
                  )}
                </motion.div>

                <motion.div
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12, margin: '0px 0px -36px 0px' }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.58,
                    delay: prefersReducedMotion ? 0 : 0.1,
                    ease: EASE_SMOOTH,
                  }}
                  className="editorial-panel p-6 sm:p-8 space-y-6"
                >
                  <div className="flex items-baseline justify-between gap-2 border-b border-hairline pb-4">
                    <div>
                      <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                        Platforms
                      </h2>
                      <p className="text-xs text-ink-muted mt-0.5">
                        Library count and average rating by platform
                      </p>
                    </div>
                    {stats.mostPlayedPlatform && (
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent shrink-0">
                        Top: {stats.mostPlayedPlatform.name}
                      </span>
                    )}
                  </div>
                  {stats.platformMetrics.length > 0 ? (
                    <div className="space-y-4">
                      {stats.platformMetrics.map((p, idx) => {
                        const maxCount = stats.platformMetrics[0]?.count || 1;
                        const fraction = Math.max(0.08, Math.min(1, p.count / maxCount));
                        return (
                          <div key={p.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-ink font-medium">{p.name}</span>
                              <span className="font-mono tabular-nums text-ink-muted">
                                {p.count} {p.count === 1 ? 'game' : 'games'}
                                {p.averageRating !== null && (
                                  <span className="ml-2 text-accent">
                                    · Avg {p.averageRating.toFixed(1)}
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden bg-hairline">
                              <motion.div
                                initial={
                                  prefersReducedMotion ? { scaleX: fraction } : { scaleX: 0 }
                                }
                                whileInView={{ scaleX: fraction }}
                                viewport={{ once: true, amount: 0.3 }}
                                transition={{
                                  duration: prefersReducedMotion ? 0.01 : 0.6,
                                  delay: prefersReducedMotion
                                    ? 0
                                    : computeStaggerDelay(idx, 0.045, 0.28),
                                  ease: EASE_EDITORIAL,
                                }}
                                style={{ transformOrigin: 'left' }}
                                className="h-full w-full bg-accent-soft"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-ink-muted">
                      No platform entries logged yet.
                    </p>
                  )}
                </motion.div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
