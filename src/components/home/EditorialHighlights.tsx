import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, ArrowUpRight, Bookmark, Columns3, Star } from 'lucide-react';
import type { CollectionStats, GameEntry } from '../../types/game';
import type { WishlistItem } from '../../types/wishlist';
import type { CollectionProgress } from '../../utils/editorialHelpers';
import { CoverArtwork } from '../CoverArtwork';
import { AnimatedNumber } from '../AnimatedNumber';
import { DrawingDivider, MaskedHeading, ScrollReveal } from '../ScrollReveal';
import { useMotionPreferences } from '../../hooks/useMotionPreferences';
import { EASE_SMOOTH } from '../../lib/motion';
import { formatDateReadable, formatRating, getDisplayPlatform } from '../../utils/gameCalculations';
import { getDisplayWishlistPlatform } from '../../utils/wishlistHelpers';

interface EditorialHighlightsProps {
  stats: CollectionStats;
  progress: CollectionProgress;
  recentGames: GameEntry[];
  topGames: GameEntry[];
  wishlistItems: WishlistItem[];
  featuredGameId?: string;
}

export function EditorialHighlights({
  stats,
  progress,
  recentGames,
  topGames,
  wishlistItems,
  featuredGameId,
}: EditorialHighlightsProps) {
  const { prefersReducedMotion } = useMotionPreferences();

  const recentPool =
    recentGames.length >= 2
      ? recentGames.filter((g) => g.id !== featuredGameId || recentGames.length <= 2).slice(0, 3)
      : [];
  const leadRecent = recentPool[0];
  const supportingRecent = recentPool.slice(1);
  const comparePreview = topGames.slice(0, 2);

  return (
    <div id="archive-overview" className="space-y-24">
      {/* Chapter 01 — The Archive Statement & Live Numbers */}
      <section
        aria-label="Archive overview"
        className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-10 pb-14 lg:grid-cols-12 lg:items-end">
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18, margin: '0px 0px -36px 0px' }}
            transition={{ duration: 0.58, ease: EASE_SMOOTH }}
            className="lg:col-span-6 space-y-4"
          >
            <p className="editorial-kicker text-[#8FA184]">01 · The Archive</p>
            <MaskedHeading trigger="scroll">
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.06] tracking-tight text-[#F1EEE8]">
                Every game leaves something behind.
              </h2>
            </MaskedHeading>
            <p className="max-w-lg text-sm sm:text-[15px] leading-relaxed text-[#A7A29E]">
              A disciplined personal record of worlds explored, ratings earned, and the quiet
              moments that linger long after the credits roll.
            </p>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.18, margin: '0px 0px -36px 0px' }}
            transition={{ duration: 0.58, delay: 0.1, ease: EASE_SMOOTH }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="grid grid-cols-3 gap-5 border-t border-[#373936] pt-6">
              <div>
                <p className="editorial-kicker text-[#A7A29E]">Played</p>
                <p className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tabular-nums text-[#F1EEE8]">
                  <AnimatedNumber value={stats.totalGames} decimals={0} />
                </p>
              </div>
              <div>
                <p className="editorial-kicker text-[#A7A29E]">Average</p>
                <p className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tabular-nums text-[#8FA184]">
                  {stats.averageRating !== null ? (
                    <AnimatedNumber value={stats.averageRating} decimals={1} />
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              <div>
                <p className="editorial-kicker text-[#A7A29E]">Hours</p>
                <p className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tabular-nums text-[#F1EEE8]">
                  <AnimatedNumber value={Math.round(stats.totalHoursPlayed)} decimals={0} />
                  <span className="ml-0.5 text-lg font-medium text-[#A7A29E]">h</span>
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="uppercase tracking-[0.14em] text-[#A7A29E]">
                  Completion Progress
                </span>
                <span className="font-mono text-[#F1EEE8] tabular-nums">
                  {progress.completed} / {progress.total} ({progress.completionRate}%)
                </span>
              </div>
              <div className="h-[3px] w-full overflow-hidden bg-[#373936]">
                <motion.div
                  initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true, amount: 0.5 }}
                  transition={{ duration: 0.78, delay: 0.12, ease: EASE_SMOOTH }}
                  style={{
                    width: `${progress.completionRate}%`,
                    transformOrigin: '0% 50%',
                  }}
                  className="h-full bg-[#8FA184]"
                />
              </div>
            </div>
          </motion.div>
        </div>
        <DrawingDivider />
      </section>

      {/* Chapter 02 — Asymmetrical Recent Entries Spread (Full Original Colour Artwork) */}
      {leadRecent && (
        <section
          aria-label="Recent entries"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8"
        >
          <ScrollReveal y={18} duration={0.54}>
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="editorial-kicker text-[#8FA184]">02 · Recent Entries</p>
                  <MaskedHeading trigger="scroll">
                    <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F1EEE8]">
                      Latest Notes from the Log
                    </h2>
                  </MaskedHeading>
                </div>
                <Link
                  to="/journal"
                  className="group inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em] text-[#8FA184] hover:text-[#C8D0C1] transition-colors"
                >
                  <span>Open Full Journal</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
              <DrawingDivider />
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Lead Recent Asymmetric Panel */}
            <ScrollReveal className="lg:col-span-7" y={24} duration={0.6}>
              <Link
                to={`/games/${leadRecent.slug}`}
                state={{ coverSource: 'recent', from: '/' }}
                className="group block h-full border border-[#373936] bg-[#20211F] transition-all duration-300 hover:border-[#8FA184]/75 hover:shadow-[0_18px_40px_-24px_rgba(143,161,132,0.28)]"
              >
                <div className="overflow-hidden bg-[#171717]">
                  <CoverArtwork
                    src={leadRecent.bannerUrl || leadRecent.coverUrl}
                    alt={`${leadRecent.title} artwork`}
                    title={leadRecent.title}
                    aspect="banner"
                    className="w-full group-hover:[&_img]:scale-[1.045]"
                  />
                </div>
                <div className="p-6 sm:p-7 space-y-3">
                  <div className="flex items-center justify-between gap-3 text-[11px] uppercase tracking-[0.18em] text-[#A7A29E]">
                    <span>
                      {leadRecent.dateFinished
                        ? `Finished ${formatDateReadable(leadRecent.dateFinished)}`
                        : leadRecent.status}
                    </span>
                    <span className="font-mono text-[#8FA184] tabular-nums">
                      {leadRecent.rating !== null ? `${formatRating(leadRecent.rating)} / 10` : 'Unrated'}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F1EEE8] group-hover:text-[#A4B59A] transition-colors">
                    {leadRecent.title}
                  </h3>
                  {leadRecent.overallThoughts &&
                    !leadRecent.spoilers.wholeReview &&
                    !leadRecent.spoilers.overallThoughts && (
                      <p className="text-sm leading-relaxed text-[#A7A29E] line-clamp-2">
                        {leadRecent.overallThoughts}
                      </p>
                    )}
                </div>
              </Link>
            </ScrollReveal>

            {/* Stacked Editorial List on Right */}
            <ScrollReveal
              className="lg:col-span-5 flex flex-col divide-y divide-[#373936] border-t border-b border-[#373936]"
              y={24}
              delay={0.1}
              duration={0.6}
            >
              {supportingRecent.map((game) => (
                <Link
                  key={game.id}
                  to={`/games/${game.slug}`}
                  state={{ coverSource: 'recent', from: '/' }}
                  className="group flex flex-1 items-center gap-4 py-5 transition-colors hover:bg-[#1E201D] px-3"
                >
                  <div className="aspect-[3/4] w-16 sm:w-20 shrink-0 overflow-hidden border border-[#373936] bg-[#171717] transition-colors duration-300 group-hover:border-[#8FA184]/70">
                    <CoverArtwork
                      src={game.coverUrl}
                      alt={`${game.title} cover artwork`}
                      title={game.title}
                      aspect="portrait"
                      className="h-full w-full group-hover:[&_img]:scale-[1.045]"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-display text-lg font-bold text-[#F1EEE8] group-hover:text-[#A4B59A] transition-colors truncate">
                        {game.title}
                      </h3>
                      {game.isFavorite && (
                        <Star
                          className="h-3.5 w-3.5 shrink-0 fill-[#BDA36C] text-[#BDA36C]"
                          aria-label="Favourite"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#A7A29E]">
                      {getDisplayPlatform(game)} · {game.status}
                    </p>
                    <p className="font-mono text-xs text-[#8FA184] tabular-nums">
                      {game.rating !== null ? `${formatRating(game.rating)} / 10` : 'Not rated'}
                    </p>
                  </div>
                </Link>
              ))}
            </ScrollReveal>
          </div>
        </section>
      )}

      {/* Chapter 03 — Contrasting Editorial Split: Compare (Smoked Charcoal-Olive) + Want to Play (Charcoal) */}
      <section
        aria-label="Compare and Want to Play highlights"
        className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Smoked Charcoal-Olive Block: Game Comparison */}
          <ScrollReveal className="lg:col-span-7" y={24} duration={0.6}>
            <div className="editorial-surface-pale-sage relative h-full overflow-hidden p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="editorial-kicker text-[#8FA184] inline-flex items-center gap-2">
                    <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Side-by-Side Study
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7A29E]">
                    2–4 Titles
                  </span>
                </div>

                <MaskedHeading trigger="scroll">
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-[1.06] tracking-tight text-[#F1EEE8]">
                    Compare Two Worlds Directly.
                  </h2>
                </MaskedHeading>

                <p className="max-w-md text-sm leading-relaxed text-[#A7A29E]">
                  Place two to four entries from your played archive side by side to weigh story,
                  gameplay, soundtrack, playtime, and personal critiques without forcing a winner.
                </p>
              </div>

              <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                {comparePreview.length >= 2 && (
                  <div className="flex items-center">
                    {comparePreview.map((g, idx) => (
                      <div
                        key={g.id}
                        className={`aspect-[3/4] w-16 sm:w-20 overflow-hidden bg-[#171717] shadow-[0_14px_28px_-10px_rgba(0,0,0,0.65)] ${
                          idx > 0 ? '-ml-4 border-2 border-[#1D1F1C]' : 'border border-[#373936]'
                        }`}
                      >
                        <CoverArtwork
                          src={g.coverUrl}
                          alt={`${g.title} cover`}
                          title={g.title}
                          aspect="portrait"
                          className="h-full w-full"
                        />
                      </div>
                    ))}
                    <span className="ml-4 font-mono text-[11px] uppercase tracking-[0.16em] text-[#C8D0C1]">
                      {comparePreview[0].title.split(' ')[0]} vs {comparePreview[1].title.split(' ')[0]}
                    </span>
                  </div>
                )}

                <Link
                  to="/compare"
                  className="btn-tactile group inline-flex min-h-[44px] self-start items-center gap-2 bg-[#8FA184] px-5 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A]"
                >
                  <span>Open Compare</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </ScrollReveal>

          {/* Charcoal Hairline Block: Want to Play / Wishlist */}
          <ScrollReveal className="lg:col-span-5" y={24} delay={0.1} duration={0.6}>
            <div className="h-full border border-[#373936] bg-[#20211F] p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="editorial-kicker text-[#8FA184] inline-flex items-center gap-2">
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    Want to Play
                  </span>
                  <span className="font-mono text-xs text-[#A7A29E] tabular-nums">
                    {wishlistItems.length} queued
                  </span>
                </div>

                <MaskedHeading trigger="scroll">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight text-[#F1EEE8]">
                    On the Horizon
                  </h2>
                </MaskedHeading>

                {wishlistItems.length > 0 ? (
                  <ul className="divide-y divide-[#373936] border-t border-[#373936] pt-2">
                    {wishlistItems.slice(0, 3).map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-[#F1EEE8]">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#A7A29E]">
                            {[
                              item.developer,
                              getDisplayWishlistPlatform(item),
                              item.expectedReleaseDate || (item.releaseYear ? String(item.releaseYear) : ''),
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Upcoming'}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8FA184]">
                          {item.priority}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm leading-relaxed text-[#A7A29E]">
                    A separate shelf for upcoming releases and planned playthroughs—kept strictly
                    isolated from your played stats until you start playing.
                  </p>
                )}
              </div>

              <Link
                to="/want-to-play"
                className="btn-tactile group inline-flex min-h-[44px] self-start items-center gap-2 border border-[#373936] px-5 text-xs font-medium uppercase tracking-[0.14em] text-[#F1EEE8] hover:border-[#8FA184] hover:text-[#A4B59A]"
              >
                <span>View Want to Play</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
