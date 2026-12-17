import { memo } from 'react';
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
import { SpotlightPanel } from './SpotlightPanel';
import { TiltGlareFrame } from './TiltGlareFrame';

interface GameCardProps {
  game: GameEntry;
  index?: number;
  previewOnly?: boolean;
  fromPath?: string;
}

export const GameCard = memo(function GameCard({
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
      className={`group relative flex flex-col gap-3.5 focus-within:ring-1 focus-within:ring-accent focus-within:ring-offset-4 focus-within:ring-offset-canvas ${
        previewOnly || prefersReducedMotion
          ? ''
          : 'transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-[3px] active:scale-[0.99]'
      }`}
    >
      {/* Crisp 3:4 Portrait Cover Frame with 3D Perspective Tilt & Moving Specular Glare */}
      <TiltGlareFrame maxDeg={previewOnly ? 0 : 4.2}>
        <SpotlightPanel
          interactive={!previewOnly}
          className="specular-card relative aspect-[3/4] overflow-hidden border border-hairline bg-surface transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:border-accent/80 group-hover:shadow-xl"
        >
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
          <div className="absolute right-2.5 bottom-2.5 z-10">
            <RatingRing rating={game.rating} size="sm" />
          </div>

          {/* Subtle Antique Gold / Bronze Favourite Indicator */}
          {game.isFavorite && (
            <div
              className="absolute top-2.5 right-2.5 z-10 flex h-7 w-7 items-center justify-center border border-gold/60 bg-canvas/90 text-gold"
              title="Favourite game"
            >
              <Star className="h-3.5 w-3.5 fill-gold" aria-hidden="true" />
            </div>
          )}
        </SpotlightPanel>
      </TiltGlareFrame>

      {/* Clean Editorial Metadata */}
      <div className="space-y-1.5 border-t border-hairline pt-3 transition-colors duration-300 group-hover:border-accent/45">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display font-display-interactive text-[15px] font-bold uppercase tracking-[-0.01em] leading-snug text-ink transition-colors duration-200 group-hover:text-accent line-clamp-1">
            {game.title || 'Untitled Game'}
          </h3>
          {game.releaseYear > 0 && (
            <span className="shrink-0 font-mono text-[10px] tabular-nums text-ink-muted">
              {game.releaseYear}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted truncate">
          <span className="truncate">{game.status}</span>
          <span aria-hidden="true" className="text-hairline">
            /
          </span>
          <span className="truncate">{platformLabel}</span>
          {game.isSample && (
            <>
              <span aria-hidden="true" className="text-hairline">
                /
              </span>
              <span className="text-accent">Sample</span>
            </>
          )}
        </div>
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-subtle truncate">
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
});
