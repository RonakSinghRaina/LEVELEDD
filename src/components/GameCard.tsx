import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Star } from 'lucide-react';
import type { GameEntry } from '../types/game';
import { getDisplayPlatform } from '../utils/gameCalculations';
import { getGameAuthorLabel } from '../utils/contributorHelpers';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  computeStaggerDelay,
  EASE_EDITORIAL,
  getCoverLayoutId,
  SPRING_SHARED_COVER,
} from '../lib/motion';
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
  const coverLayoutId = getCoverLayoutId(
    game.id,
    'card',
    !previewOnly && !prefersReducedMotion
  );
  const staggerDelay = previewOnly ? 0 : computeStaggerDelay(index, 0.04, 0.24);

  const cardInner = (
    <motion.article
      layout={!prefersReducedMotion && !previewOnly ? 'position' : false}
      initial={
        previewOnly || prefersReducedMotion
          ? false
          : { opacity: 0, y: 12 }
      }
      animate={{ opacity: 1, y: 0 }}
      exit={
        previewOnly || prefersReducedMotion
          ? { opacity: 0 }
          : { opacity: 0, transition: { duration: 0.16 } }
      }
      transition={{
        opacity: { duration: 0.34, delay: staggerDelay, ease: EASE_EDITORIAL },
        y: { duration: 0.4, delay: staggerDelay, ease: EASE_EDITORIAL },
        layout: { duration: 0.26, ease: EASE_EDITORIAL },
      }}
      whileHover={previewOnly || prefersReducedMotion ? undefined : { y: -3 }}
      whileTap={previewOnly || prefersReducedMotion ? undefined : { scale: 0.99 }}
      className="group relative flex flex-col gap-3.5 focus-within:ring-1 focus-within:ring-[#A6B49A] focus-within:ring-offset-4 focus-within:ring-offset-[#171717]"
    >
      {/* Crisp 3:4 Portrait Cover Frame — Full Original Colour Artwork */}
      <motion.div
        layoutId={coverLayoutId}
        transition={SPRING_SHARED_COVER}
        className="relative aspect-[3/4] overflow-hidden border border-[#373936] bg-[#222222] transition-colors duration-300 group-hover:border-[#A6B49A]"
      >
        <CoverArtwork
          src={game.coverUrl}
          alt={`${game.title} cover artwork`}
          title={game.title}
          subtitle={`${platformLabel} · ${game.releaseYear}`}
          aspect="portrait"
          priority={index < 4}
          className="h-full w-full group-hover:[&_img]:scale-[1.03]"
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
      </motion.div>

      {/* Clean Editorial Metadata */}
      <div className="space-y-1.5 border-t border-[#373936] pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-[15px] font-bold uppercase tracking-[-0.01em] leading-snug text-[#F1EEE8] transition-colors duration-200 group-hover:text-[#A6B49A] line-clamp-1">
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
