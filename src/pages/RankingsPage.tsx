import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ChevronDown, Star } from 'lucide-react';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  EASE_EDITORIAL,
  SPRING_SHARED_COVER,
  computeStaggerDelay,
  getCoverLayoutId,
} from '../lib/motion';
import {
  computeRankings,
  formatDateReadable,
  getDisplayPlatform,
} from '../utils/gameCalculations';
import { getRatingTier } from '../utils/editorialHelpers';
import {
  filterGamesByAuthor,
  getAuthorFilterOptions,
  getGameAuthorLabel,
} from '../utils/contributorHelpers';
import { CoverArtwork } from '../components/CoverArtwork';
import { RatingRing } from '../components/RatingRing';

export function RankingsPage() {
  const { games, loading, dbError } = useGames();
  const { prefersReducedMotion } = useMotionPreferences();
  const [showComplete, setShowComplete] = useState(false);
  const [authorFilter, setAuthorFilter] = useState('All');

  useEffect(() => {
    document.title = 'Rankings — LEVELED';
  }, []);

  const authorOptions = useMemo(() => getAuthorFilterOptions(games), [games]);
  const scopedGames = useMemo(
    () => filterGamesByAuthor(games, authorFilter),
    [games, authorFilter]
  );

  const rankedGames = useMemo(() => computeRankings(scopedGames), [scopedGames]);
  const unratedCount = useMemo(
    () => scopedGames.filter((g) => g.rating === null).length,
    [scopedGames]
  );

  const topOne = rankedGames[0] ?? null;
  const podiumSecondThird = useMemo(() => rankedGames.slice(1, 3), [rankedGames]);
  const ranksFourToTen = useMemo(() => rankedGames.slice(3, 10), [rankedGames]);
  const beyondTopTen = useMemo(() => rankedGames.slice(10), [rankedGames]);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 pb-24 sm:px-6 lg:px-8 space-y-14">
      <header className="space-y-4 border-b border-[#373936] pb-10">
        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-[#BDA36C]/70" aria-hidden="true" />
          <p className="editorial-kicker text-[#A6B49A]">Curated Order</p>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2.5">
            <h1
              className="font-display font-extrabold uppercase tracking-[-0.03em] text-[#F1EEE8] leading-[0.98]"
              style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.2rem)' }}
            >
              Personal Rankings
            </h1>
            <p className="text-sm sm:text-base text-[#A7A29E] max-w-xl leading-relaxed">
              Every rated title ordered by personal score. Identical ratings share the exact same rank; unrated and wishlist titles remain excluded.
            </p>
          </div>
          {!loading && (
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <select
                aria-label="Filter rankings by contributor"
                value={authorFilter}
                onChange={(e) => setAuthorFilter(e.target.value)}
                className={`min-h-[38px] border bg-[#222222] px-3 font-mono text-[11px] uppercase tracking-[0.12em] focus:border-[#A6B49A] focus:outline-none cursor-pointer ${
                  authorFilter !== 'All'
                    ? 'border-[#A6B49A] text-[#A6B49A]'
                    : 'border-[#373936] text-[#F1EEE8]'
                }`}
              >
                <option value="All">All Contributors</option>
                {authorOptions.map((author) => (
                  <option
                    key={author.value}
                    value={author.value}
                    className="bg-[#171717] text-[#F1EEE8]"
                  >
                    By {author.label} ({author.count})
                  </option>
                ))}
              </select>
              <p className="font-mono text-xs uppercase tracking-[0.14em] tabular-nums text-[#A7A29E]">
                {String(rankedGames.length).padStart(2, '0')} Rated
                {unratedCount > 0 ? ` · ${unratedCount} unrated excluded` : ''}
              </p>
            </div>
          )}
        </div>
      </header>

      {dbError ? (
        <div className="editorial-panel p-8 text-center text-sm text-[#A7A29E]">
          {dbError}
        </div>
      ) : loading ? (
        <div className="space-y-5">
          <div className="skeleton-shimmer h-72 border border-[#373936]" />
          <div className="skeleton-shimmer h-28 border border-[#373936]" />
        </div>
      ) : rankedGames.length === 0 ? (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
          className="editorial-panel px-6 py-16 text-center space-y-3"
        >
          <h2 className="font-display text-2xl font-bold uppercase text-[#F1EEE8]">
            No rated games yet
          </h2>
          <p className="text-sm text-[#A7A29E] max-w-md mx-auto">
            Games appear in your rankings automatically as soon as they receive an overall score out of 10.
          </p>
        </motion.div>
      ) : (
        <div className="space-y-14">
          {/* Rank #01 Feature Band (Charcoal Black + Sage Green Architectural Contrast) */}
          {topOne && (
            <section aria-label="Top ranked game" className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h2 className="editorial-kicker text-[#A6B49A]">Top of the Archive</h2>
                <span className="font-mono text-xs uppercase tracking-[0.14em] tabular-nums text-[#BDA36C]">
                  {topOne.isTied ? 'Tied for Rank 01' : 'Rank 01'}
                </span>
              </div>

              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                className="group relative overflow-hidden border border-[#373936] bg-[#222222]"
              >
                {/* Oversized ghost rank numeral */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none display-stroke absolute -top-6 right-4 font-display font-extrabold leading-none opacity-45"
                  style={{ fontSize: 'clamp(7rem, 18vw, 14rem)' }}
                >
                  {String(topOne.rank).padStart(2, '0')}
                </span>

                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12">
                  {/* Left: Full-Colour Artwork Column on Charcoal Matte Surface */}
                  <div className="lg:col-span-4 p-6 sm:p-9 flex items-center justify-center bg-[#171717] border-b lg:border-b-0 lg:border-r border-[#373936]">
                    <Link
                      to={`/games/${topOne.game.slug}`}
                      state={{ coverSource: 'spotlight', from: '/rankings' }}
                      className="w-44 sm:w-56 lg:w-full max-w-[240px] block outline-none"
                    >
                      <motion.div
                        layoutId={getCoverLayoutId(
                          topOne.game.id,
                          'spotlight',
                          !prefersReducedMotion
                        )}
                        transition={SPRING_SHARED_COVER}
                        className="aspect-[3/4] overflow-hidden border border-[#373936] transition-colors group-hover:border-[#A6B49A]"
                      >
                        <CoverArtwork
                          src={topOne.game.coverUrl}
                          alt={`${topOne.game.title} cover artwork`}
                          title={topOne.game.title}
                          aspect="portrait"
                          className="h-full w-full group-hover:[&_img]:scale-[1.03]"
                          priority
                        />
                      </motion.div>
                    </Link>
                  </div>

                  {/* Right: High-Contrast Sage Green Feature Column */}
                  <div className="lg:col-span-8 editorial-surface-sage p-6 sm:p-9 lg:p-11 flex flex-col justify-between gap-6">
                    <div className="space-y-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-2 min-w-0">
                          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#171717]/75">
                            <span>{getRatingTier(topOne.game.rating).label}</span>
                            <span aria-hidden="true">/</span>
                            <span>
                              {topOne.game.developer || getDisplayPlatform(topOne.game)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5 pt-1">
                            <Link
                              to={`/games/${topOne.game.slug}`}
                              state={{ coverSource: 'spotlight', from: '/rankings' }}
                              className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold uppercase tracking-[-0.03em] text-[#171717] hover:opacity-75 transition-opacity leading-[1.02]"
                            >
                              {topOne.game.title}
                            </Link>
                            {topOne.game.isFavorite && (
                              <span
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center bg-[#171717]"
                                aria-label="Favourite"
                              >
                                <Star
                                  className="h-3.5 w-3.5 fill-[#BDA36C] text-[#BDA36C]"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                          </div>
                        </div>

                        <RatingRing
                          rating={topOne.game.rating}
                          size="lg"
                          interactiveScale
                          tooltipAlign="right"
                          tooltipPosition="bottom"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#171717]/80 border-y border-[#171717]/20 py-3">
                        <span className="font-semibold text-[#171717]">{topOne.game.status}</span>
                        <span aria-hidden="true">/</span>
                        <span>{getDisplayPlatform(topOne.game)}</span>
                        <span aria-hidden="true">/</span>
                        <span className="tabular-nums">{topOne.game.releaseYear}</span>
                        <span aria-hidden="true">/</span>
                        <span className="font-medium text-[#171717]">
                          By {getGameAuthorLabel(topOne.game)}
                        </span>
                        {topOne.game.hoursPlayed !== null && (
                          <>
                            <span aria-hidden="true">/</span>
                            <span className="tabular-nums">
                              {topOne.game.hoursPlayed}h played
                            </span>
                          </>
                        )}
                        {topOne.game.dateFinished && (
                          <>
                            <span aria-hidden="true" className="hidden sm:inline">/</span>
                            <span className="hidden sm:inline">
                              Finished {formatDateReadable(topOne.game.dateFinished)}
                            </span>
                          </>
                        )}
                      </div>

                      {topOne.game.overallThoughts &&
                        !topOne.game.spoilers.wholeReview &&
                        !topOne.game.spoilers.overallThoughts && (
                          <p className="text-sm sm:text-[15px] text-[#171717]/88 leading-relaxed line-clamp-3 max-w-2xl">
                            {topOne.game.overallThoughts}
                          </p>
                        )}
                    </div>

                    <div className="pt-2">
                      <Link
                        to={`/games/${topOne.game.slug}`}
                        state={{ coverSource: 'spotlight', from: '/rankings' }}
                        className="group/link inline-flex items-center gap-2 border border-[#171717] bg-[#171717] px-5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F1EEE8] hover:bg-transparent hover:text-[#171717] transition-colors"
                      >
                        <span>Read complete entry</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </Link>
                    </div>
                  </div>
                </div>
              </motion.div>
            </section>
          )}

          {/* Ranks 02 & 03 */}
          {podiumSecondThird.length > 0 && (
            <section aria-label="Second and third highest-rated games" className="space-y-4">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {podiumSecondThird.map(({ game, rank, isTied }, idx) => (
                  <motion.div
                    key={game.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.14 : 0.38,
                      delay: prefersReducedMotion ? 0 : 0.08 + idx * 0.07,
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <Link
                      to={`/games/${game.slug}`}
                      state={{ coverSource: 'card', from: '/rankings' }}
                      className="group editorial-panel block h-full p-5 sm:p-6 transition-colors hover:border-[#A6B49A]"
                    >
                      <div className="flex items-start gap-5">
                        <motion.div
                          layoutId={getCoverLayoutId(game.id, 'card', !prefersReducedMotion)}
                          transition={SPRING_SHARED_COVER}
                          className="w-24 sm:w-28 shrink-0 aspect-[3/4] overflow-hidden border border-[#373936] group-hover:border-[#A6B49A] transition-colors"
                        >
                          <CoverArtwork
                            src={game.coverUrl}
                            alt={`${game.title} cover artwork`}
                            title={game.title}
                            aspect="portrait"
                            className="h-full w-full group-hover:[&_img]:scale-[1.03]"
                          />
                        </motion.div>

                        <div className="min-w-0 flex-1 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-display text-3xl sm:text-4xl font-extrabold tabular-nums leading-none text-[#BDA36C] group-hover:text-[#A6B49A] transition-colors">
                                {String(rank).padStart(2, '0')}
                              </span>
                              {isTied && (
                                <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A29E]">
                                  Tied
                                </span>
                              )}
                            </div>
                            <RatingRing rating={game.rating} size="sm" />
                          </div>

                          <div className="flex items-center gap-1.5">
                            <h3 className="font-display text-lg sm:text-xl font-bold uppercase tracking-[-0.01em] text-[#F1EEE8] group-hover:text-[#A6B49A] transition-colors line-clamp-2 leading-tight">
                              {game.title}
                            </h3>
                            {game.isFavorite && (
                              <Star
                                className="h-3.5 w-3.5 shrink-0 fill-[#BDA36C] text-[#BDA36C]"
                                aria-label="Favourite"
                              />
                            )}
                          </div>

                          <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#A7A29E]">
                            {getDisplayPlatform(game)} / {game.releaseYear} / By {getGameAuthorLabel(game)}
                          </p>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </section>
          )}

          {/* Ranks 04–10 */}
          {ranksFourToTen.length > 0 && (
            <section aria-label="Top 10 remaining titles" className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-[#373936] pb-4">
                <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em] text-[#F1EEE8]">
                  Top 10 Standouts
                </h2>
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-[#A7A29E] tabular-nums">
                  {ranksFourToTen.length === 1
                    ? 'Rank 04'
                    : `Ranks 04 — ${String(Math.min(10, rankedGames.length)).padStart(2, '0')}`}
                </span>
              </div>

              <ol className="divide-y divide-[#373936] border border-[#373936] bg-[#222222]">
                {ranksFourToTen.map(({ game, rank, isTied }, index) => (
                  <motion.li
                    key={game.id}
                    layout={prefersReducedMotion ? false : 'position'}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.14 : 0.32,
                      delay: prefersReducedMotion ? 0 : computeStaggerDelay(index, 0.04, 0.24),
                      ease: EASE_EDITORIAL,
                    }}
                  >
                    <Link
                      to={`/games/${game.slug}`}
                      state={{ coverSource: 'card', from: '/rankings' }}
                      className="group flex items-center gap-4 px-4 py-4 sm:gap-6 sm:px-6 hover:bg-[#1C1D1B] transition-colors"
                    >
                      <div className="w-11 sm:w-14 shrink-0 text-center">
                        <span className="block font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-[#A7A29E] group-hover:text-[#A6B49A] transition-colors">
                          {String(rank).padStart(2, '0')}
                        </span>
                        {isTied && (
                          <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-[#7E7B76]">
                            Tied
                          </span>
                        )}
                      </div>

                      <motion.div
                        layoutId={getCoverLayoutId(game.id, 'card', !prefersReducedMotion)}
                        transition={SPRING_SHARED_COVER}
                        className="w-12 sm:w-14 shrink-0 aspect-[3/4] overflow-hidden border border-[#373936] group-hover:border-[#A6B49A] transition-colors"
                      >
                        <CoverArtwork
                          src={game.coverUrl}
                          alt={`${game.title} cover artwork`}
                          title={game.title}
                          aspect="portrait"
                          className="group-hover:[&_img]:scale-[1.03]"
                        />
                      </motion.div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-base sm:text-lg font-bold uppercase tracking-[-0.01em] text-[#F1EEE8] group-hover:text-[#A6B49A] transition-colors truncate">
                            {game.title}
                          </h3>
                          {game.isFavorite && (
                            <Star
                              className="h-3.5 w-3.5 shrink-0 fill-[#BDA36C] text-[#BDA36C]"
                              aria-label="Favourite"
                            />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A7A29E]">
                          <span>{getDisplayPlatform(game)}</span>
                          <span aria-hidden="true" className="text-[#373936]">/</span>
                          <span>{game.status}</span>
                          <span aria-hidden="true" className="text-[#373936]">/</span>
                          <span className="text-[#D9DCD0]/80">By {getGameAuthorLabel(game)}</span>
                          <span aria-hidden="true" className="text-[#373936] hidden sm:inline">/</span>
                          <span className="tabular-nums hidden sm:inline">
                            {game.releaseYear}
                          </span>
                        </div>
                      </div>

                      <RatingRing rating={game.rating} size="sm" />
                    </Link>
                  </motion.li>
                ))}
              </ol>
            </section>
          )}

          {/* Beyond Top 10 */}
          {beyondTopTen.length > 0 && (
            <section aria-label="Complete ranking beyond Top 10" className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#373936] pt-8">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-[-0.02em] text-[#F1EEE8]">
                    Complete Ranking
                  </h2>
                  <p className="text-xs text-[#A7A29E]">
                    {beyondTopTen.length} additional rated{' '}
                    {beyondTopTen.length === 1 ? 'title' : 'titles'} ranked below Top 10
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowComplete((v) => !v)}
                  aria-expanded={showComplete}
                  className="btn-tactile inline-flex items-center gap-2 border border-[#373936] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F1EEE8] hover:border-[#A6B49A] hover:text-[#A6B49A] transition-colors cursor-pointer"
                >
                  <span>
                    {showComplete ? 'Collapse List' : `Show All ${rankedGames.length} Games`}
                  </span>
                  <motion.span
                    animate={{ rotate: showComplete ? 180 : 0 }}
                    transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                    className="inline-flex"
                  >
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </motion.span>
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showComplete && (
                  <motion.ol
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: prefersReducedMotion ? 0.14 : 0.26, ease: EASE_EDITORIAL }}
                    className="divide-y divide-[#373936] border border-[#373936] bg-[#222222]"
                  >
                    {beyondTopTen.map(({ game, rank, isTied }) => (
                      <li key={game.id}>
                        <Link
                          to={`/games/${game.slug}`}
                          state={{ coverSource: 'card', from: '/rankings' }}
                          className="group flex items-center gap-4 px-4 py-3.5 sm:px-6 hover:bg-[#1C1D1B] transition-colors"
                        >
                          <div className="w-11 shrink-0 text-center font-mono text-sm tabular-nums text-[#A7A29E]">
                            <span>#{rank}</span>
                            {isTied && (
                              <span className="block text-[10px] text-[#7E7B76]">Tied</span>
                            )}
                          </div>
                          <motion.div
                            layoutId={getCoverLayoutId(game.id, 'card', !prefersReducedMotion)}
                            transition={SPRING_SHARED_COVER}
                            className="w-11 shrink-0 overflow-hidden border border-[#373936]"
                          >
                            <CoverArtwork
                              src={game.coverUrl}
                              alt={`${game.title} cover artwork`}
                              title={game.title}
                              aspect="portrait"
                              className="group-hover:[&_img]:scale-[1.03]"
                            />
                          </motion.div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-sm sm:text-base font-bold uppercase tracking-[-0.01em] text-[#F1EEE8] group-hover:text-[#A6B49A] transition-colors truncate">
                              {game.title}
                            </p>
                            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#A7A29E] truncate">
                              {getDisplayPlatform(game)} / {game.status} / By {getGameAuthorLabel(game)}
                            </p>
                          </div>
                          <RatingRing rating={game.rating} size="sm" />
                        </Link>
                      </li>
                    ))}
                  </motion.ol>
                )}
              </AnimatePresence>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
