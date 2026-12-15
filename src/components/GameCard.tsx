import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Star } from 'lucide-react';
import type { GameEntry } from '../types/game';
import { getDisplayPlatform } from '../utils/gameCalculations';
import { getGameAuthorLabel } from '../utils/contributorHelpers';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_SMOOTH } from '../lib/motion';
import { CoverArtwork } from './CoverArtwork';
import { RatingRing } from './RatingRing';

interface GameCardProps {
  game: GameEntry;
  index?: number;
  previewOnly?: boolean;
  fromPath?: string;
}

export function GameCard({
  game,
  index = 0,
  previewOnly = false,
  fromPath = '/',
}: GameCardProps) {
  const { prefersReducedMotion } = useMotionPreferences();

  const platformLabel = getDisplayPlatform(game);
  const authorLabel = getGameAuthorLabel(game);
  // Stagger strictly across the visible row columns (0..3) so lower rows reveal cleanly as you scroll
  const staggerDelay = previewOnly ? 0 : (index % 4) * 0.055;

  const cardInner = (
    <motion.article
      initial={previewOnly || prefersReducedMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08, margin: '0px 0px -24px 0px' }}
      transition={{
        duration: 0.52,
        delay: staggerDelay,
        ease: EASE_SMOOTH,
      }}
      whileHover={previewOnly || prefersReducedMotion ? undefined : { y: -3 }}
      whileTap={previewOnly || prefersReducedMotion ? undefined : { scale: 0.99 }}
      className="group relative flex flex-col gap-3.5 focus-within:ring-1 focus-within:ring-[#8FA184] focus-within:ring-offset-4 focus-within:ring-offset-[#171717]"
    >
      {/* Crisp 3:4 Portrait Cover Frame — Full Original Colour Artwork */}
      <div className="relative aspect-[3/4] overflow-hidden border border-[#373936] bg-[#20211F] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:border-[#8FA184]/80 group-hover:shadow-[0_18px_36px_-18px_rgba(0,0,0,0.85)]">
        <CoverArtwork
          src={game.coverUrl}
          alt={`${game.title} cover artwork`}
          title={game.title}
          subtitle={`${platformLabel} · ${game.releaseYear}`}
          aspect="portrait"
          priority={index < 4}
          className="h-full w-full group-hover:[&_img]:scale-[1.045]"
        />

        {/* Corner Rating Ring */}
        <div className="absolute right-2.5 bottom-2.5">
          <RatingRing rating={game.rating} size="sm" />
        </div>

        {/* Subtle Antique Gold Favourite Indicator */}
        {game.isFavorite && (
          <div
            className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center border border-[#BDA36C]/60 bg-[#171717]/90 text-[#BDA36C]"
            title="Favourite game"
          >
            <Star className="h-3.5 w-3.5 fill-[#BDA36C]" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Clean Editorial Metadata */}
      <div className="space-y-1.5 border-t border-[#373936] pt-3 transition-colors duration-300 group-hover:border-[#8FA184]/40">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-[15px] font-bold uppercase tracking-[-0.01em] leading-snug text-[#F1EEE8] transition-colors duration-200 group-hover:text-[#A4B59A] line-clamp-1">
            {game.title || 'Untitled Game'}
          </h3>
          {game.releaseYear > 0 && (
            <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#A7A29E]">
              {game.releaseYear}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#A7A29E] truncate">
          <span className="truncate">{game.status}</span>
          <span aria-hidden="true" className="text-[#373936]">
            /
          </span>
          <span className="truncate">{platformLabel}</span>
          {game.isSample && (
            <>
              <span aria-hidden="true" className="text-[#373936]">
                /
              </span>
              <span className="text-[#BDA36C]">Sample</span>
            </>
          )}
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7E7B76] truncate">
          By {authorLabel}
        </p>
      </div>
    </motion.article>
  );

  if (previewOnly) {
    return cardInner;
  }

  return (
    <Link
      to={`/games/${game.slug}`}
      state={{ coverSource: 'card', from: fromPath }}
      className="block outline-none"
      aria-label={`Open ${game.title}${game.rating !== null ? `, rated ${game.rating} out of 10` : ''}`}
    >
      {cardInner}
    </Link>
  );
}
