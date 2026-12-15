import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import { ArrowUpRight, ChevronDown, RotateCcw, Search, Star } from 'lucide-react';
import { GAME_STATUSES } from '../types/game';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  EASE_EDITORIAL,
  EASE_SMOOTH,
  SPRING_NAV_INDICATOR,
} from '../lib/motion';
import {
  filterAndSortGames,
  formatDateReadable,
  getDisplayPlatform,
} from '../utils/gameCalculations';
import { estimateReadingMinutes, getRatingTier } from '../utils/editorialHelpers';
import { getAuthorFilterOptions, getGameAuthorLabel } from '../utils/contributorHelpers';
import { CoverArtwork } from '../components/CoverArtwork';
import { RatingRing } from '../components/RatingRing';
import { SpoilerGuard } from '../components/SpoilerGuard';
import { DrawingDivider, MaskedHeading, RevealOnMount } from '../components/ScrollReveal';

interface LeadReviewBannerProps {
  src: string;
  entryNumber: string;
  readingMins: number;
  disableParallax: boolean;
}

function LeadReviewBanner({
  src,
  entryNumber,
  readingMins,
  disableParallax,
}: LeadReviewBannerProps) {
  const bannerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: bannerRef,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-14, 24]);

  return (
    <div
      ref={bannerRef}
      className="relative h-40 sm:h-52 w-full overflow-hidden border-b border-[#373936] bg-[#171717]"
    >
      <motion.img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        style={disableParallax ? undefined : { y, scale: 1.08 }}
        className={`h-full w-full object-cover object-center opacity-50 ${
          disableParallax ? '' : 'will-change-transform'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#20211F] via-[#20211F]/55 to-transparent" />
      <div className="absolute top-4 left-6 right-6 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-[#A7A29E]">
        <span className="tabular-nums text-[#8FA184]">
          Entry {entryNumber} · Lead Review
        </span>
        {readingMins > 0 && <span>{readingMins} min read</span>}
      </div>
    </div>
  );
}

export function JournalPage() {
  const { games, loading, dbError } = useGames();
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const disableParallax = prefersReducedMotion || isTouchDevice;
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 150);
  const [statusFilter, setStatusFilter] = useState('All');
  const [authorFilter, setAuthorFilter] = useState('All');
  const [expandedOverrides, setExpandedOverrides] = useState<Record<string, boolean>>({});

  useEffect(() => {
    document.title = 'Journal — LEVELED';
  }, []);

  const authorOptions = useMemo(() => getAuthorFilterOptions(games), [games]);

  const entries = useMemo(() => {
    return filterAndSortGames(games, {
      search: debouncedSearch,
      platform: 'All',
      genre: 'All',
      status: statusFilter,
      author: authorFilter,
      sortBy: 'finished-desc',
    });
  }, [games, debouncedSearch, statusFilter, authorFilter]);

  const hasFilters = Boolean(search.trim()) || statusFilter !== 'All' || authorFilter !== 'All';

  const isEntryExpanded = (gameId: string, index: number): boolean => {
    if (gameId in expandedOverrides) {
      return expandedOverrides[gameId];
    }
    return index === 0;
  };

  const toggleExpanded = (gameId: string, currentlyExpanded: boolean) => {
    setExpandedOverrides((prev) => ({
      ...prev,
      [gameId]: !currentlyExpanded,
    }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-12 pb-24 sm:px-6 lg:px-8 space-y-14">
      {/* Editorial Header */}
      <header className="space-y-8 pb-2">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <RevealOnMount delay={0.03} y={10} duration={0.44}>
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-[#BDA36C]/70" aria-hidden="true" />
                <p className="editorial-kicker text-[#8FA184]">Editorial Diary</p>
              </div>
            </RevealOnMount>
            <MaskedHeading delay={0.08}>
              <h1
                className="font-display font-extrabold uppercase tracking-[-0.03em] text-[#F1EEE8] leading-[0.98]"
                style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.2rem)' }}
              >
                The Review Journal
              </h1>
            </MaskedHeading>
            <RevealOnMount delay={0.14} y={12} duration={0.5}>
              <p className="text-sm sm:text-base text-[#A7A29E] max-w-xl leading-relaxed">
                Long-form reflections, highlights, frustrations, and moments that lingered long after the credits.
              </p>
            </RevealOnMount>
          </div>
          {!loading && (
            <RevealOnMount delay={0.16} y={10} duration={0.46}>
              <p className="font-mono text-xs uppercase tracking-[0.14em] tabular-nums text-[#A7A29E] shrink-0">
                {String(entries.length).padStart(2, '0')}{' '}
                {entries.length === 1 ? 'Entry' : 'Entries'}
              </p>
            </RevealOnMount>
          )}
        </div>

        {/* Minimal Filter Row */}
        <RevealOnMount delay={0.2} y={14} duration={0.5}>
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A7A29E]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search journal entries..."
              aria-label="Search journal entries"
              className="min-h-[42px] w-full border border-[#373936] bg-[#20211F] pr-3 pl-10 text-sm text-[#F1EEE8] placeholder:text-[#7E7B76] transition-colors focus:border-[#8FA184] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter journal by status"
            className="flex flex-wrap items-center gap-1 border border-[#373936] bg-[#20211F] p-1"
          >
            {['All', ...GAME_STATUSES].map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  aria-pressed={active}
                  className={`relative px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#171717] font-semibold' : 'text-[#A7A29E] hover:text-[#F1EEE8]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="journal-status-bg"
                      transition={prefersReducedMotion ? { duration: 0.1 } : SPRING_NAV_INDICATOR}
                      aria-hidden="true"
                      className="absolute inset-0 bg-[#8FA184]"
                    />
                  )}
                  <span className="relative z-10">{status}</span>
                </button>
              );
            })}
          </div>

          <select
            aria-label="Filter journal by contributor"
            value={authorFilter}
            onChange={(e) => setAuthorFilter(e.target.value)}
            className={`min-h-[42px] border bg-[#20211F] px-3 font-mono text-[11px] uppercase tracking-[0.12em] focus:border-[#8FA184] focus:outline-none cursor-pointer ${
              authorFilter !== 'All'
                ? 'border-[#8FA184] text-[#8FA184]'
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

          <AnimatePresence>
            {hasFilters && (
              <motion.button
                type="button"
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                onClick={() => {
                  setSearch('');
                  setStatusFilter('All');
                  setAuthorFilter('All');
                }}
                className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 border border-[#373936] px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A7A29E] hover:border-[#8FA184] hover:text-[#F1EEE8] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        </RevealOnMount>
        <DrawingDivider trigger="mount" delay={0.22} />
      </header>

      {dbError ? (
        <div className="editorial-panel p-8 text-center text-sm text-[#A7A29E]">
          {dbError}
        </div>
      ) : loading ? (
        <div className="space-y-8">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="skeleton-shimmer h-72 border border-[#373936]"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
          className="editorial-panel px-6 py-16 text-center space-y-3"
        >
          <h2 className="font-display text-2xl font-bold uppercase text-[#F1EEE8]">
            No journal entries match
          </h2>
          <p className="text-sm text-[#A7A29E]">
            {games.length === 0
              ? 'Once you log games with your reviews, they will unfold here like magazine spreads.'
              : 'Adjust your search or status filter to read other entries.'}
          </p>
        </motion.div>
      ) : (
        <div className="space-y-14">
          {entries.map((game, index) => {
            const isLeadSpread = index === 0;
            const isReversedSpread = !isLeadSpread && index % 2 === 1;
            const platformLabel = getDisplayPlatform(game);
            const ratingTier = getRatingTier(game.rating);
            const readingMins = estimateReadingMinutes(game);
            const excerpt =
              game.overallThoughts.length > 240
                ? `${game.overallThoughts.slice(0, 240).trimEnd()}...`
                : game.overallThoughts;
            const expanded = isEntryExpanded(game.id, index);
            const hasExpandableBody = Boolean(
              game.overallThoughts ||
                game.liked.length > 0 ||
                game.disliked.length > 0 ||
                game.favoriteMoment ||
                game.personalTags.length > 0
            );

            return (
              <motion.article
                key={game.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
                animate={isLeadSpread ? { opacity: 1, y: 0 } : undefined}
                whileInView={isLeadSpread ? undefined : { opacity: 1, y: 0 }}
                viewport={isLeadSpread ? undefined : { once: true, amount: 0.08, margin: '0px 0px -36px 0px' }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.58,
                  delay: prefersReducedMotion ? 0 : isLeadSpread ? 0.25 : 0.04,
                  ease: EASE_SMOOTH,
                }}
                className="editorial-panel"
              >
                  {isLeadSpread && (game.bannerUrl || game.coverUrl) && (
                    <LeadReviewBanner
                      src={game.bannerUrl || game.coverUrl}
                      entryNumber={String(index + 1).padStart(2, '0')}
                      readingMins={readingMins}
                      disableParallax={disableParallax}
                    />
                  )}

                  <div className="p-5 sm:p-8 lg:p-10 space-y-7">
                    {!isLeadSpread && (
                      <div className="flex items-center justify-between border-b border-[#373936] pb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#A7A29E]">
                        <span className="tabular-nums text-[#8FA184]">
                          Entry {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="flex items-center gap-2">
                          {readingMins > 0 && <span>{readingMins} min read</span>}
                          {game.dateFinished && (
                            <>
                              {readingMins > 0 && <span aria-hidden="true">/</span>}
                              <span>{formatDateReadable(game.dateFinished)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    )}

                    <div
                      className={`grid grid-cols-[96px_1fr] gap-5 sm:gap-8 md:gap-10 items-start ${
                        isLeadSpread
                          ? 'sm:grid-cols-[190px_1fr] md:grid-cols-[215px_1fr] sm:-mt-24 relative z-10'
                          : isReversedSpread
                          ? 'sm:grid-cols-[1fr_175px] md:grid-cols-[1fr_195px]'
                          : 'sm:grid-cols-[175px_1fr] md:grid-cols-[195px_1fr]'
                      }`}
                    >
                      <Link
                        to={`/games/${game.slug}`}
                        state={{ coverSource: 'card', from: '/journal' }}
                        className={`group block focus-visible:outline-none ${
                          isReversedSpread ? 'sm:order-2' : ''
                        }`}
                      >
                        <div className="overflow-hidden border border-[#373936] bg-[#171717] transition-all duration-300 group-hover:border-[#8FA184]/80 group-hover:shadow-[0_18px_36px_-22px_rgba(143,161,132,0.3)]">
                          <CoverArtwork
                            src={game.coverUrl}
                            alt={`${game.title} cover artwork`}
                            title={game.title}
                            subtitle={platformLabel}
                            aspect="portrait"
                            className="group-hover:[&_img]:scale-[1.045]"
                          />
                        </div>
                      </Link>

                      <div
                        className={`min-w-0 space-y-4 ${
                          isLeadSpread ? 'sm:pt-16' : ''
                        } ${isReversedSpread ? 'sm:order-1' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 space-y-1.5">
                            {game.developer && (
                              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#A7A29E]">
                                {game.developer}
                              </p>
                            )}
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/games/${game.slug}`}
                                state={{ coverSource: 'card', from: '/journal' }}
                                className={`font-display font-bold uppercase tracking-[-0.02em] text-[#F1EEE8] hover:text-[#A4B59A] transition-colors leading-[1.05] ${
                                  isLeadSpread ? 'text-2xl sm:text-4xl' : 'text-xl sm:text-3xl'
                                }`}
                              >
                                {game.title}
                              </Link>
                              {game.isFavorite && (
                                <Star
                                  className="h-4 w-4 shrink-0 fill-[#BDA36C] text-[#BDA36C]"
                                  aria-label="Favourite"
                                />
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.1em] text-[#A7A29E]">
                              <span className="text-[#F1EEE8]">{game.status}</span>
                              <span aria-hidden="true" className="text-[#373936]">/</span>
                              <span>{platformLabel}</span>
                              <span aria-hidden="true" className="text-[#373936]">/</span>
                              <span className="text-[#C8D0C1]/85">By {getGameAuthorLabel(game)}</span>
                              {game.dateFinished && (
                                <>
                                  <span aria-hidden="true" className="text-[#373936]">/</span>
                                  <span>Finished {formatDateReadable(game.dateFinished)}</span>
                                </>
                              )}
                              {game.hoursPlayed !== null && (
                                <>
                                  <span aria-hidden="true" className="text-[#373936]">/</span>
                                  <span className="tabular-nums">{game.hoursPlayed}h</span>
                                </>
                              )}
                              {game.isSample && (
                                <>
                                  <span aria-hidden="true" className="text-[#373936]">/</span>
                                  <span className="text-[#8FA184]">Sample Entry</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <RatingRing
                              rating={game.rating}
                              size="md"
                              interactiveScale
                              tooltipAlign="right"
                              tooltipPosition="bottom"
                            />
                            <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] text-[#8FA184]">
                              {ratingTier.label}
                            </span>
                          </div>
                        </div>

                        {!expanded &&
                          excerpt &&
                          !game.spoilers.wholeReview &&
                          !game.spoilers.overallThoughts && (
                            <p className="hidden sm:block text-sm sm:text-[15px] text-[#F1EEE8]/80 leading-relaxed max-w-[65ch]">
                              {excerpt}
                            </p>
                          )}

                        {game.genres.length > 0 && (
                          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#A7A29E]/80">
                            {game.genres.join(' · ')}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          {hasExpandableBody && (
                            <button
                              type="button"
                              onClick={() => toggleExpanded(game.id, expanded)}
                              aria-expanded={expanded}
                              className="btn-tactile inline-flex items-center gap-2 border border-[#373936] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F1EEE8] hover:border-[#8FA184] hover:text-[#A4B59A] transition-colors cursor-pointer"
                            >
                              <span>{expanded ? 'Collapse Review' : 'Read Full Review'}</span>
                              <motion.span
                                animate={{ rotate: expanded ? 180 : 0 }}
                                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                                className="inline-flex"
                              >
                                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </motion.span>
                            </button>
                          )}

                          <Link
                            to={`/games/${game.slug}`}
                            state={{ coverSource: 'card', from: '/journal' }}
                            className="group inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#8FA184] hover:text-[#F1EEE8] transition-colors"
                          >
                            <span>Open full page</span>
                            <ArrowUpRight
                              className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                              aria-hidden="true"
                            />
                          </Link>
                        </div>
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {expanded && hasExpandableBody && (
                        <motion.div
                          key={`review-body-${game.id}`}
                          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={{
                            duration: prefersReducedMotion ? 0.14 : 0.28,
                            ease: EASE_EDITORIAL,
                          }}
                          className="border-t border-[#373936] pt-8 space-y-8"
                        >
                          <SpoilerGuard
                            isSpoiler={game.spoilers.wholeReview}
                            label={`The full review for ${game.title} is marked as containing spoilers.`}
                          >
                            <div className="space-y-8">
                              {game.overallThoughts && (
                                <SpoilerGuard
                                  isSpoiler={game.spoilers.overallThoughts}
                                  label="Overall thoughts are marked as containing spoilers."
                                >
                                  <div className="space-y-3">
                                    <h3 className="editorial-kicker text-[#A7A29E]">
                                      Overall Thoughts
                                    </h3>
                                    <p
                                      className={`text-sm sm:text-base text-[#F1EEE8]/88 leading-[1.85] max-w-[68ch] whitespace-pre-line ${
                                        isLeadSpread && game.overallThoughts.length > 140
                                          ? 'editorial-dropcap'
                                          : ''
                                      }`}
                                    >
                                      {game.overallThoughts}
                                    </p>
                                  </div>
                                </SpoilerGuard>
                              )}

                              {(game.liked.length > 0 || game.disliked.length > 0) && (
                                <div className="grid grid-cols-1 gap-8 md:grid-cols-2 pt-1">
                                  {game.liked.length > 0 && (
                                    <SpoilerGuard
                                      isSpoiler={game.spoilers.liked}
                                      label="What I liked contains spoilers."
                                    >
                                      <div className="space-y-3 border-t border-[#8FA184]/55 pt-4">
                                        <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#8FA184]">
                                          What I Liked
                                        </h3>
                                        <ul className="space-y-2.5 text-sm text-[#F1EEE8]/85 leading-relaxed">
                                          {game.liked.map((point, idx) => (
                                            <li key={idx} className="flex items-start gap-2.5">
                                              <span
                                                aria-hidden="true"
                                                className="font-mono text-xs text-[#8FA184] pt-0.5 shrink-0"
                                              >
                                                +
                                              </span>
                                              <span>{point}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    </SpoilerGuard>
                                  )}

                                  {game.disliked.length > 0 && (
                                    <SpoilerGuard
                                      isSpoiler={game.spoilers.disliked}
                                      label="What I didn't like contains spoilers."
                                    >
                                      <div className="space-y-3 border-t border-[#373936] pt-4">
                                        <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#A7A29E]">
                                          What I Didn&apos;t Like
                                        </h3>
                                        <ul className="space-y-2.5 text-sm text-[#A7A29E] leading-relaxed">
                                          {game.disliked.map((point, idx) => (
                                            <li key={idx} className="flex items-start gap-2.5">
                                              <span
                                                aria-hidden="true"
                                                className="font-mono text-xs text-[#A7A29E] pt-0.5 shrink-0"
                                              >
                                                −
                                              </span>
                                              <span>{point}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    </SpoilerGuard>
                                  )}
                                </div>
                              )}

                              {game.favoriteMoment && (
                                <SpoilerGuard
                                  isSpoiler={game.spoilers.favoriteMoment}
                                  label="Memorable moment contains story spoilers."
                                >
                                  <div className="editorial-surface-pale-sage px-6 py-6 sm:px-8 sm:py-7 space-y-2.5">
                                    <div className="flex items-center gap-2.5">
                                      <span className="h-px w-6 bg-[#BDA36C]/60" aria-hidden="true" />
                                      <h3 className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8FA184]">
                                        Favourite Moment
                                      </h3>
                                    </div>
                                    <blockquote className="font-display text-lg sm:text-xl font-bold leading-[1.45] text-[#F1EEE8] max-w-[54ch]">
                                      &ldquo;{game.favoriteMoment}&rdquo;
                                    </blockquote>
                                  </div>
                                </SpoilerGuard>
                              )}

                              {game.personalTags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A7A29E]">
                                  <span className="text-[#8FA184]">Notes:</span>
                                  {game.personalTags.map((tag, i) => (
                                    <span key={tag} className="inline-flex items-center gap-2.5">
                                      <span>{tag}</span>
                                      {i < game.personalTags.length - 1 && (
                                        <span aria-hidden="true" className="text-[#373936]">
                                          /
                                        </span>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </SpoilerGuard>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
