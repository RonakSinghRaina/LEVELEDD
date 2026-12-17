import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  History,
  Link2,
  Loader2,
  Scale,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { GameFormValues } from '../types/game';
import { useGames } from '../context/GamesContext';
import { useAuth } from '../context/AuthContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  EASE_EDITORIAL,
  EASE_SMOOTH,
  SPRING_FAVORITE,
  computeStaggerDelay,
} from '../lib/motion';
import {
  formatDateReadable,
  formatRating,
  getDisplayPlatform,
} from '../utils/gameCalculations';
import {
  estimateReadingMinutes,
  getAdjacentGames,
  getRatingTier,
} from '../utils/editorialHelpers';
import { formatFirestoreActionError, getGameAuthorLabel } from '../utils/contributorHelpers';
import { CoverArtwork } from '../components/CoverArtwork';
import { RatingRing } from '../components/RatingRing';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { Magnetic } from '../components/Magnetic';
import { MorphActionButton, type MorphButtonState } from '../components/MorphActionButton';
import { ScrambleText } from '../components/ScrambleText';
import { SpoilerGuard } from '../components/SpoilerGuard';
import { SpotlightPanel } from '../components/SpotlightPanel';
import { TiltGlareFrame } from '../components/TiltGlareFrame';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ReviewHistoryModal } from '../components/ReviewHistoryModal';
import { ScrollProgressBar } from '../components/ScrollProgressBar';
import { DrawingDivider, MaskedHeading } from '../components/ScrollReveal';

const CATEGORY_LABELS: { key: keyof import('../types/game').CategoryRatings; label: string }[] = [
  { key: 'story', label: 'Story' },
  { key: 'gameplay', label: 'Gameplay' },
  { key: 'graphics', label: 'Graphics & Visuals' },
  { key: 'soundtrack', label: 'Soundtrack' },
  { key: 'worldBuilding', label: 'World-Building' },
];

interface DetailRouteState {
  coverSource?: string;
  from?: string;
}

export function GameDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const bannerRef = useRef<HTMLDivElement>(null);
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const disableParallax = prefersReducedMotion || isTouchDevice;
  const {
    games,
    loading,
    featuredGame,
    isUsingPreviewSamples,
    openEditGame,
    openDuplicateGame,
    saveGame,
    removeGame,
    chooseFeaturedGame,
    canEditEntry,
    canDeleteEntry,
    showToast,
  } = useGames();
  const { user, isOwner, canContribute } = useAuth();

  const routeState = (location.state as DetailRouteState | null) ?? null;
  const backPath =
    routeState?.from === '/journal' ||
    routeState?.from === '/rankings' ||
    routeState?.from === '/stats' ||
    routeState?.from === '/compare'
      ? routeState.from
      : '/';
  const backLabel =
    backPath === '/journal'
      ? 'Back to Journal'
      : backPath === '/rankings'
      ? 'Back to Rankings'
      : backPath === '/stats'
      ? 'Back to Stats'
      : backPath === '/compare'
      ? 'Back to Compare'
      : 'Back to Collection';

  const { scrollYProgress: bannerScroll } = useScroll({
    target: bannerRef,
    offset: ['start start', 'end start'],
  });
  const bannerParallaxY = useTransform(bannerScroll, [0, 1], [0, 56]);
  const bannerParallaxScale = useTransform(bannerScroll, [0, 1], [1.01, 1.08]);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copyState, setCopyState] = useState<MorphButtonState>('idle');
  const [togglingFavorite, setTogglingFavorite] = useState(false);
  const [favoriteBurst, setFavoriteBurst] = useState(false);
  const [lightboxState, setLightboxState] = useState<{ index: number; direction: number } | null>(
    null
  );

  const game = useMemo(
    () => games.find((g) => g.slug === slug || g.id === slug) || null,
    [games, slug]
  );

  const adjacent = useMemo(
    () =>
      game ? getAdjacentGames(games, game.id) : { prev: null, next: null, position: 0, total: 0 },
    [games, game]
  );

  useEffect(() => {
    if (!game) {
      document.title = 'Entry Not Found — LEVELED';
      return;
    }
    const ratingSuffix = game.rating !== null ? ` (${formatRating(game.rating)}/10)` : '';
    document.title = `${game.title}${ratingSuffix} — LEVELED`;

    const descMeta = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (descMeta && game.overallThoughts) {
      descMeta.setAttribute('content', game.overallThoughts.slice(0, 160));
    }
    if (ogTitle) ogTitle.setAttribute('content', `${game.title}${ratingSuffix} — LEVELED`);
    if (ogDesc && game.overallThoughts) {
      ogDesc.setAttribute('content', game.overallThoughts.slice(0, 160));
    }
  }, [game]);

  useEffect(() => {
    if (lightboxState === null || !game) return;
    const total = game.screenshots.length;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxState(null);
      if (e.key === 'ArrowRight') {
        setLightboxState((prev) =>
          prev === null ? null : { index: (prev.index + 1) % total, direction: 1 }
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxState((prev) =>
          prev === null ? null : { index: (prev.index - 1 + total) % total, direction: -1 }
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxState, game]);

  const handleCopyShareLink = async () => {
    const url = window.location.href;
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopyState('success');
      showToast('Shareable link copied to clipboard.', 'success');
      window.setTimeout(() => setCopyState('idle'), 1800);
    } else {
      showToast('Could not copy link automatically. Copy the URL from your address bar.', 'error');
    }
  };

  const canEdit = game ? canEditEntry(game) : false;
  const canDelete = game ? canDeleteEntry(game) : false;

  const handleToggleFavorite = async () => {
    if (!game || !canEdit || isUsingPreviewSamples || togglingFavorite) return;
    setTogglingFavorite(true);
    try {
      const nextFav = !game.isFavorite;
      const values: GameFormValues = {
        slug: game.slug,
        title: game.title,
        coverUrl: game.coverUrl,
        bannerUrl: game.bannerUrl,
        platform: game.platform,
        customPlatform: game.customPlatform,
        releaseYear: game.releaseYear,
        genres: game.genres,
        developer: game.developer,
        franchise: game.franchise,
        status: game.status,
        rating: game.rating,
        isFavorite: nextFav,
        hoursPlayed: game.hoursPlayed,
        dateStarted: game.dateStarted,
        dateFinished: game.dateFinished,
        playthroughs: game.playthroughs,
        replayValue: game.replayValue,
        overallThoughts: game.overallThoughts,
        liked: game.liked,
        disliked: game.disliked,
        favoriteMoment: game.favoriteMoment,
        personalTags: game.personalTags,
        categoryRatings: game.categoryRatings,
        screenshots: game.screenshots,
        spoilers: game.spoilers,
        isSample: game.isSample,
      };
      await saveGame(values, game.id);
      if (nextFav && !prefersReducedMotion) {
        setFavoriteBurst(true);
        window.setTimeout(() => setFavoriteBurst(false), 520);
      }
    } catch (err) {
      showToast(
        formatFirestoreActionError(err, 'Failed to update favourite status.', user?.email),
        'error'
      );
    } finally {
      setTogglingFavorite(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!game) return;
    setDeleting(true);
    try {
      await removeGame(game);
      setDeleteConfirmOpen(false);
      navigate('/');
    } catch (err) {
      showToast(formatFirestoreActionError(err, 'Failed to delete game.', user?.email), 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
        <div className="skeleton-shimmer h-72 w-full border border-hairline" />
        <div className="skeleton-shimmer h-44 w-full border border-hairline" />
      </div>
    );
  }

  if (!game) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center space-y-5">
        <h1 className="font-display text-3xl font-bold uppercase text-ink">
          Game entry not found
        </h1>
        <p className="text-sm text-ink-muted">
          This entry may have been removed or the URL slug may have changed.
        </p>
        <Link
          to="/"
          className="btn-tactile inline-flex items-center gap-2 bg-accent px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Return to Collection</span>
        </Link>
      </div>
    );
  }

  const platformLabel = getDisplayPlatform(game);
  const authorLabel = getGameAuthorLabel(game);
  const ratingTier = getRatingTier(game.rating);
  const readingMinutes = estimateReadingMinutes(game);
  const useDropCap = game.overallThoughts.trim().length > 140;

  const facts: { label: string; value: string }[] = [
    { label: 'Reviewed By', value: authorLabel },
    { label: 'Platform', value: platformLabel },
    { label: 'Release Year', value: String(game.releaseYear) },
    { label: 'Genres', value: game.genres.join(', ') },
    { label: 'Developer', value: game.developer },
    { label: 'Franchise', value: game.franchise },
    {
      label: 'Hours Played',
      value: game.hoursPlayed !== null ? `${game.hoursPlayed} hours` : '',
    },
    { label: 'Date Started', value: formatDateReadable(game.dateStarted) },
    { label: 'Date Finished', value: formatDateReadable(game.dateFinished) },
    {
      label: 'Playthroughs',
      value:
        game.playthroughs !== null && game.playthroughs > 0
          ? `${game.playthroughs}${game.playthroughs === 1 ? 'st playthrough' : ' playthroughs'}`
          : '',
    },
    { label: 'Replay Value', value: game.replayValue },
  ].filter((f) => Boolean(f.value && f.value.trim()));

  const activeCategoryRatings = CATEGORY_LABELS.filter(
    (c) => game.categoryRatings[c.key] !== null
  );

  const isCurrentlyFeatured = featuredGame?.id === game.id;

  return (
    <article className="pb-24">
      <ScrollProgressBar label={`Reading progress for ${game.title}`} />

      {/* Wide Editorial Banner (Full Original Colour Artwork) */}
      <div
        ref={bannerRef}
        className="relative h-72 sm:h-[360px] lg:h-[440px] w-full overflow-hidden border-b border-hairline bg-canvas"
      >
        {(game.bannerUrl || game.coverUrl) && (
          <motion.img
            src={game.bannerUrl || game.coverUrl}
            alt=""
            aria-hidden="true"
            decoding="async"
            referrerPolicy="no-referrer"
            initial={prefersReducedMotion ? { opacity: 0.52 } : { opacity: 0, scale: 1.04 }}
            animate={{ opacity: 0.52, scale: 1 }}
            transition={{ duration: prefersReducedMotion ? 0.14 : 0.6, ease: EASE_EDITORIAL }}
            style={
              disableParallax
                ? undefined
                : { y: bannerParallaxY, scale: bannerParallaxScale }
            }
            className={`h-full w-full object-cover object-center ${
              disableParallax ? '' : 'will-change-transform'
            }`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/70 to-canvas/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-canvas/80 via-transparent to-canvas/45" />

        <div className="absolute top-6 right-0 left-0 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <Link
            to={backPath}
            className="btn-tactile group inline-flex items-center gap-2 bg-canvas/88 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink border border-hairline hover:border-accent hover:text-accent transition-colors whitespace-nowrap"
          >
            <ArrowLeft
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>{backLabel}</span>
          </Link>

          <div className="flex items-center gap-2">
            {adjacent.total > 0 && (
              <span className="hidden md:inline font-mono text-[11px] uppercase tracking-[0.14em] tabular-nums text-ink-muted bg-canvas/88 px-3 py-2 border border-hairline">
                Entry {String(adjacent.position).padStart(2, '0')} /{' '}
                {String(adjacent.total).padStart(2, '0')}
              </span>
            )}
            <Link
              to={`/compare?games=${game.slug}`}
              className="btn-tactile hidden sm:inline-flex items-center gap-1.5 bg-canvas/88 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink border border-hairline hover:border-accent hover:text-accent transition-colors whitespace-nowrap"
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Compare</span>
            </Link>
            <MorphActionButton
              state={copyState}
              idleLabel="Copy Link"
              successLabel="Copied!"
              idleIcon={<Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => void handleCopyShareLink()}
              className="bg-canvas/88 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink border border-hairline hover:border-accent hover:text-accent transition-colors cursor-pointer whitespace-nowrap"
            />
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="relative -mt-28 sm:-mt-36 grid grid-cols-1 gap-6 sm:grid-cols-[195px_1fr] md:grid-cols-[235px_1fr] sm:gap-10 items-end pb-10 border-b border-hairline">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.54, delay: 0.05, ease: EASE_SMOOTH }}
            className="w-40 sm:w-full"
          >
            <TiltGlareFrame maxDeg={3.8}>
              <div className="border-beam specular-card overflow-hidden border border-hairline bg-surface shadow-2xl dark:shadow-[0_28px_60px_-20px_rgba(0,0,0,0.9)]">
                <CoverArtwork
                  src={game.coverUrl}
                  alt={`${game.title} cover artwork`}
                  title={game.title}
                  subtitle={`${platformLabel} · ${game.releaseYear}`}
                  aspect="portrait"
                  priority
                  className="liquid-refract-hover"
                />
              </div>
            </TiltGlareFrame>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.54,
              delay: prefersReducedMotion ? 0 : 0.14,
              ease: EASE_SMOOTH,
            }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">
              <span className="font-semibold text-ink">{game.status}</span>
              <span aria-hidden="true" className="text-hairline">/</span>
              <span>{platformLabel}</span>
              <span aria-hidden="true" className="text-hairline">/</span>
              <span className="tabular-nums">{game.releaseYear}</span>
              <span aria-hidden="true" className="text-hairline">/</span>
              <span className="text-accent-soft">By {authorLabel}</span>
              {readingMinutes > 0 && (
                <>
                  <span aria-hidden="true" className="text-hairline hidden sm:inline">/</span>
                  <span className="hidden sm:inline">{readingMinutes} min read</span>
                </>
              )}
              {game.isFavorite && (
                <>
                  <span aria-hidden="true" className="text-hairline">/</span>
                  <span className="inline-flex items-center gap-1 text-gold font-semibold">
                    <Star className="h-3.5 w-3.5 fill-gold" aria-hidden="true" />
                    <span>Favourite</span>
                  </span>
                </>
              )}
              {game.isSample && (
                <>
                  <span aria-hidden="true" className="text-hairline">/</span>
                  <span className="text-accent">Sample Entry</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-1.5 min-w-0">
                {game.developer && (
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                    {game.developer}
                  </p>
                )}
                <MaskedHeading delay={0.14}>
                  <h1
                    className="font-display font-extrabold uppercase tracking-[-0.03em] text-ink leading-[0.98]"
                    style={{ fontSize: 'clamp(2rem, 4.6vw, 3.6rem)' }}
                  >
                    {game.title}
                  </h1>
                </MaskedHeading>
              </div>

              <div className="flex items-center gap-3.5 shrink-0">
                <RatingRing
                  rating={game.rating}
                  size="lg"
                  interactiveScale
                  tooltipAlign="left"
                  tooltipPosition="bottom"
                />
                <div className="text-xs leading-snug">
                  <p className="font-display text-sm font-bold uppercase tracking-[0.04em] text-accent">
                    {ratingTier.label}
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted mt-0.5">
                    {game.rating !== null ? 'Hover ring for scale' : 'Not yet rated'}
                  </p>
                </div>
              </div>
            </div>

            {(canEdit || canContribute || canDelete) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                {canEdit && (
                  <Magnetic strength={3}>
                    <button
                      type="button"
                      onClick={() => openEditGame(game)}
                      className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 bg-accent px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover transition-colors cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit Entry</span>
                    </button>
                  </Magnetic>
                )}

                {canEdit && !isUsingPreviewSamples && (
                  <button
                    type="button"
                    onClick={() => void handleToggleFavorite()}
                    disabled={togglingFavorite}
                    aria-pressed={game.isFavorite}
                    className={`btn-tactile relative inline-flex min-h-[38px] items-center gap-1.5 border px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors cursor-pointer disabled:opacity-60 ${
                      game.isFavorite
                        ? 'border-gold bg-gold/12 text-gold'
                        : 'border-hairline text-ink hover:border-gold hover:text-gold'
                    }`}
                  >
                    <span className="relative inline-flex items-center justify-center">
                      {togglingFavorite ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <motion.span
                          key={game.isFavorite ? 'fav-on' : 'fav-off'}
                          initial={prefersReducedMotion ? false : { scale: 0.75 }}
                          animate={{ scale: 1 }}
                          transition={SPRING_FAVORITE}
                          className="inline-flex"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              game.isFavorite ? 'fill-gold text-gold' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </motion.span>
                      )}
                      {favoriteBurst && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 0.7, opacity: 0.85 }}
                          animate={{ scale: 2.2, opacity: 0 }}
                          transition={{ duration: 0.45, ease: EASE_EDITORIAL }}
                          className="pointer-events-none absolute inset-0 rounded-full border border-gold"
                        />
                      )}
                    </span>
                    <span>{game.isFavorite ? 'Favourited' : 'Mark Favourite'}</span>
                  </button>
                )}

                {canContribute && (
                  <button
                    type="button"
                    onClick={() => openDuplicateGame(game)}
                    className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 border border-hairline px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink hover:border-accent hover:text-accent transition-colors cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Duplicate</span>
                  </button>
                )}

                {isOwner && game.isFavorite && !isUsingPreviewSamples && !isCurrentlyFeatured && (
                  <button
                    type="button"
                    onClick={() =>
                      void chooseFeaturedGame(game.id).catch((err) =>
                        showToast(
                          formatFirestoreActionError(err, 'Could not update featured game.', user?.email),
                          'error'
                        )
                      )
                    }
                    className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 border border-accent/60 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-accent hover:bg-accent hover:border-accent hover:text-on-accent transition-colors cursor-pointer"
                  >
                    <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Set as Home Featured</span>
                  </button>
                )}

                {canContribute && !isUsingPreviewSamples && (
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 border border-hairline px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted hover:border-accent hover:text-ink transition-colors cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>History</span>
                  </button>
                )}

                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 border border-rose-300 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-rose-700 hover:bg-rose-50 dark:border-rose-500/35 dark:text-rose-300 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </header>

        <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8 space-y-12">
            <SpoilerGuard
              isSpoiler={game.spoilers.wholeReview}
              label={`The entire review for ${game.title} is marked as containing spoilers.`}
            >
              <div className="space-y-12">
                {game.overallThoughts && (
                  <motion.section
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12, margin: '0px 0px -30px 0px' }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.56, ease: EASE_SMOOTH }}
                    className="space-y-4"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-4">
                        <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                          Overall Thoughts
                        </h2>
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">
                          <ScrambleText text="Personal Review" trigger="view" />
                        </span>
                      </div>
                      <DrawingDivider />
                    </div>
                    <SpoilerGuard
                      isSpoiler={game.spoilers.overallThoughts}
                      label="Overall thoughts contain story spoilers."
                    >
                      <p
                        className={`text-base sm:text-[17px] text-ink/88 leading-[1.85] max-w-[66ch] whitespace-pre-line ${
                          useDropCap ? 'editorial-dropcap' : ''
                        }`}
                      >
                        {game.overallThoughts}
                      </p>
                    </SpoilerGuard>
                  </motion.section>
                )}

                {(game.liked.length > 0 || game.disliked.length > 0) && (
                  <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {game.liked.length > 0 && (
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12, margin: '0px 0px -30px 0px' }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.56,
                          ease: EASE_SMOOTH,
                        }}
                      >
                        <SpotlightPanel className="editorial-panel h-full p-6 sm:p-7">
                          <div className="space-y-4">
                            <div className="flex items-baseline justify-between border-b border-accent/45 pb-3">
                              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-accent">
                                What I Liked
                              </h2>
                              <span className="font-mono text-[11px] tabular-nums text-accent">
                                {String(game.liked.length).padStart(2, '0')}
                              </span>
                            </div>
                            <SpoilerGuard
                              isSpoiler={game.spoilers.liked}
                              label="Highlights list contains spoilers."
                            >
                              <ul className="space-y-3 text-sm text-ink/85 leading-relaxed">
                                {game.liked.map((point, idx) => (
                                  <li key={idx} className="flex items-start gap-3">
                                    <span
                                      aria-hidden="true"
                                      className="font-mono text-xs text-accent pt-0.5 tabular-nums shrink-0"
                                    >
                                      +
                                    </span>
                                    <span>{point}</span>
                                  </li>
                                ))}
                              </ul>
                            </SpoilerGuard>
                          </div>
                        </SpotlightPanel>
                      </motion.div>
                    )}

                    {game.disliked.length > 0 && (
                      <motion.div
                        initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12, margin: '0px 0px -30px 0px' }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.56,
                          delay: prefersReducedMotion ? 0 : 0.1,
                          ease: EASE_SMOOTH,
                        }}
                      >
                        <SpotlightPanel className="editorial-panel h-full p-6 sm:p-7">
                          <div className="space-y-4">
                            <div className="flex items-baseline justify-between border-b border-hairline pb-3">
                              <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-ink-muted">
                                What I Didn&apos;t Like
                              </h2>
                              <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                                {String(game.disliked.length).padStart(2, '0')}
                              </span>
                            </div>
                            <SpoilerGuard
                              isSpoiler={game.spoilers.disliked}
                              label="Criticisms list contains spoilers."
                            >
                              <ul className="space-y-3 text-sm text-ink-muted leading-relaxed">
                                {game.disliked.map((point, idx) => (
                                  <li key={idx} className="flex items-start gap-3">
                                    <span
                                      aria-hidden="true"
                                      className="font-mono text-xs text-ink-muted pt-0.5 tabular-nums shrink-0"
                                    >
                                      −
                                    </span>
                                    <span>{point}</span>
                                  </li>
                                ))}
                              </ul>
                            </SpoilerGuard>
                          </div>
                        </SpotlightPanel>
                      </motion.div>
                    )}
                  </section>
                )}

                {game.favoriteMoment && (
                  <motion.section
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12, margin: '0px 0px -30px 0px' }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.58, ease: EASE_SMOOTH }}
                    className="editorial-surface-pale-sage p-7 sm:p-9 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-accent/30 pb-3">
                      <h2 className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                        Favourite Moment
                      </h2>
                      <span
                        aria-hidden="true"
                        className="font-display text-3xl leading-none text-accent/45 select-none"
                      >
                        &ldquo;
                      </span>
                    </div>
                    <SpoilerGuard
                      isSpoiler={game.spoilers.favoriteMoment}
                      label="This memorable scene contains spoilers."
                    >
                      <blockquote className="font-display text-xl sm:text-2xl font-bold text-ink leading-[1.45] max-w-[46ch]">
                        &ldquo;{game.favoriteMoment}&rdquo;
                      </blockquote>
                    </SpoilerGuard>
                  </motion.section>
                )}

                {activeCategoryRatings.length > 0 && (
                  <motion.section
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12, margin: '0px 0px -30px 0px' }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.56, ease: EASE_SMOOTH }}
                  >
                    <SpotlightPanel className="editorial-panel p-6 sm:p-8 space-y-6">
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h2 className="font-display text-xl font-bold uppercase tracking-[-0.02em] text-ink">
                            Category Breakdown
                          </h2>
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                            Independent of overall score
                          </span>
                        </div>
                        <DrawingDivider />
                      </div>
                      <div className="space-y-4 pt-6">
                        {activeCategoryRatings.map(({ key, label }, idx) => {
                          const score = game.categoryRatings[key] as number;
                          const fraction = Math.max(0, Math.min(1, score / 10));
                          const hasDecimals = !Number.isInteger(score);
                          return (
                            <div key={key} className="space-y-1.5">
                              <div className="flex items-center justify-between text-sm">
                                <span className="text-ink">{label}</span>
                                <span className="font-mono font-semibold tabular-nums text-accent">
                                  <AnimatedNumber
                                    value={score}
                                    decimals={hasDecimals ? 1 : 0}
                                    duration={0.55}
                                  />
                                  <span className="text-ink-muted"> / 10</span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden bg-hairline">
                                <motion.div
                                  initial={prefersReducedMotion ? { scaleX: fraction } : { scaleX: 0 }}
                                  whileInView={{ scaleX: fraction }}
                                  viewport={{ once: true, amount: 0.4 }}
                                  transition={{
                                    duration: prefersReducedMotion ? 0.01 : 0.62,
                                    delay: prefersReducedMotion ? 0 : computeStaggerDelay(idx, 0.055, 0.25),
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
                    </SpotlightPanel>
                  </motion.section>
                )}

                {game.personalTags.length > 0 && (
                  <section className="space-y-2 border-t border-hairline pt-6">
                    <h2 className="editorial-kicker text-ink-muted">Personal Notes &amp; Tags</h2>
                    <p className="font-mono text-xs uppercase tracking-[0.12em] text-ink/85">
                      {game.personalTags.join(' / ')}
                    </p>
                  </section>
                )}
              </div>
            </SpoilerGuard>
          </div>

          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12, margin: '0px 0px -30px 0px' }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.56,
                delay: prefersReducedMotion ? 0 : 0.1,
                ease: EASE_SMOOTH,
              }}
            >
              <SpotlightPanel className="editorial-panel p-6">
                <div className="space-y-4">
                  <div className="flex items-baseline justify-between border-b border-hairline pb-3.5">
                    <h2 className="font-display text-base font-bold uppercase tracking-[0.04em] text-ink">
                      Archival Facts
                    </h2>
                    <span className="font-mono text-[11px] tabular-nums text-accent">
                      {game.releaseYear}
                    </span>
                  </div>
                  <dl className="divide-y divide-hairline">
                    {facts.map((fact) => (
                      <div
                        key={fact.label}
                        className="flex items-baseline justify-between gap-4 py-3 text-xs sm:text-sm"
                      >
                        <dt className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-muted shrink-0">
                          {fact.label}
                        </dt>
                        <dd className="text-right font-medium text-ink break-words">
                          {fact.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </SpotlightPanel>
            </motion.div>
          </aside>
        </div>

        {game.screenshots.length > 0 && (
          <section aria-label="Screenshots gallery" className="mt-16 space-y-6">
            <DrawingDivider />
            <div className="flex items-baseline justify-between pt-2">
              <div className="space-y-1.5">
                <p className="editorial-kicker text-accent">
                  <ScrambleText text="Captured Frames" trigger="view" />
                </p>
                <MaskedHeading trigger="scroll">
                  <h2 className="font-display font-display-interactive text-2xl sm:text-3xl font-bold uppercase tracking-[-0.02em] text-ink">
                    Screenshots
                  </h2>
                </MaskedHeading>
              </div>
              <span className="font-mono text-xs uppercase tracking-[0.14em] text-ink-muted tabular-nums">
                {String(game.screenshots.length).padStart(2, '0')}{' '}
                {game.screenshots.length === 1 ? 'Frame' : 'Frames'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {game.screenshots.map((url, idx) => (
                <motion.button
                  key={`${url}-${idx}`}
                  type="button"
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{
                    duration: prefersReducedMotion ? 0.14 : 0.42,
                    delay: prefersReducedMotion ? 0 : computeStaggerDelay(idx, 0.06, 0.24),
                    ease: EASE_EDITORIAL,
                  }}
                  whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                  onClick={() => setLightboxState({ index: idx, direction: 0 })}
                  aria-label={`View screenshot ${idx + 1} of ${game.title} fullscreen`}
                  className="specular-card group overflow-hidden border border-hairline bg-surface text-left transition-all duration-300 hover:border-accent/80 hover:shadow-xl cursor-pointer"
                >
                  <CoverArtwork
                    src={url}
                    alt={`${game.title} screenshot ${idx + 1}`}
                    title={game.title}
                    aspect="screenshot"
                    className="liquid-refract-hover group-hover:[&_img]:scale-[1.045]"
                  />
                </motion.button>
              ))}
            </div>
          </section>
        )}

        <nav
          aria-label="Adjacent archive entries"
          className="mt-16 space-y-8"
        >
          <DrawingDivider />
          {adjacent.prev || adjacent.next ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {adjacent.prev ? (
                <Link
                  to={`/games/${adjacent.prev.slug}`}
                  state={{ coverSource: 'card', from: backPath }}
                  className="group editorial-panel flex items-center gap-4 p-4 sm:p-5 transition-colors hover:border-accent"
                >
                  <ArrowLeft
                    className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 group-hover:-translate-x-1 group-hover:text-accent"
                    aria-hidden="true"
                  />
                  <div className="w-12 shrink-0 aspect-[3/4] overflow-hidden border border-hairline">
                    <CoverArtwork
                      src={adjacent.prev.coverUrl}
                      alt={`${adjacent.prev.title} cover`}
                      title={adjacent.prev.title}
                      aspect="portrait"
                      compact
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                      Previous Entry
                    </p>
                    <p className="font-display text-sm sm:text-base font-bold uppercase tracking-[-0.01em] text-ink group-hover:text-accent transition-colors truncate">
                      {adjacent.prev.title}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {formatRating(adjacent.prev.rating)}
                      {adjacent.prev.rating !== null ? ' / 10' : ''}
                    </p>
                  </div>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}

              {adjacent.next ? (
                <Link
                  to={`/games/${adjacent.next.slug}`}
                  state={{ coverSource: 'card', from: backPath }}
                  className="group editorial-panel flex items-center justify-end gap-4 p-4 sm:p-5 text-right transition-colors hover:border-accent"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                      Next Entry
                    </p>
                    <p className="font-display text-sm sm:text-base font-bold uppercase tracking-[-0.01em] text-ink group-hover:text-accent transition-colors truncate">
                      {adjacent.next.title}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-ink-muted">
                      {formatRating(adjacent.next.rating)}
                      {adjacent.next.rating !== null ? ' / 10' : ''}
                    </p>
                  </div>
                  <div className="w-12 shrink-0 aspect-[3/4] overflow-hidden border border-hairline">
                    <CoverArtwork
                      src={adjacent.next.coverUrl}
                      alt={`${adjacent.next.title} cover`}
                      title={adjacent.next.title}
                      aspect="portrait"
                      compact
                    />
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-ink-muted">
              <p>End of entry — continue browsing the archive.</p>
              <div className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.14em]">
                <Link to="/" className="text-accent hover:text-ink transition-colors">
                  Home
                </Link>
                <Link to="/journal" className="hover:text-ink transition-colors">
                  Journal
                </Link>
                <Link to="/compare" className="hover:text-ink transition-colors">
                  Compare
                </Link>
                <Link to="/rankings" className="hover:text-ink transition-colors">
                  Rankings
                </Link>
              </div>
            </div>
          )}
        </nav>
      </div>

      {/* Screenshot Lightbox */}
      <AnimatePresence>
        {lightboxState !== null && game.screenshots[lightboxState.index] && (
          <motion.div
            key="screenshot-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Screenshot viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.12 : 0.22, ease: EASE_EDITORIAL }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/94 p-4 sm:p-8 backdrop-blur-sm"
            onClick={() => setLightboxState(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxState(null)}
              aria-label="Close screenshot viewer"
              className="btn-tactile fixed top-5 right-5 z-20 flex h-11 w-11 items-center justify-center border border-white/20 bg-black/75 text-white hover:border-accent hover:text-accent transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {game.screenshots.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxState((prev) =>
                      prev === null
                        ? null
                        : {
                            index:
                              (prev.index - 1 + game.screenshots.length) % game.screenshots.length,
                            direction: -1,
                          }
                    );
                  }}
                  aria-label="Previous screenshot"
                  className="btn-tactile fixed left-4 top-1/2 z-20 -translate-y-1/2 flex h-11 w-11 items-center justify-center border border-white/20 bg-black/75 text-white hover:border-accent hover:text-accent transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxState((prev) =>
                      prev === null
                        ? null
                        : {
                            index: (prev.index + 1) % game.screenshots.length,
                            direction: 1,
                          }
                    );
                  }}
                  aria-label="Next screenshot"
                  className="btn-tactile fixed right-4 top-1/2 z-20 -translate-y-1/2 flex h-11 w-11 items-center justify-center border border-white/20 bg-black/75 text-white hover:border-accent hover:text-accent transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div
              className="max-h-[86vh] max-w-5xl space-y-4 text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={lightboxState.index}
                  src={game.screenshots[lightboxState.index]}
                  alt={`${game.title} screenshot ${lightboxState.index + 1}`}
                  referrerPolicy="no-referrer"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          x: lightboxState.direction * 24,
                          scale: 0.985,
                          clipPath:
                            lightboxState.direction >= 0
                              ? 'inset(0 0 0 8%)'
                              : 'inset(0 8% 0 0)',
                        }
                  }
                  animate={{
                    opacity: 1,
                    x: 0,
                    scale: 1,
                    clipPath: 'inset(0 0 0 0%)',
                  }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          x: lightboxState.direction * -20,
                          scale: 0.99,
                        }
                  }
                  transition={{
                    duration: prefersReducedMotion ? 0.12 : 0.3,
                    ease: EASE_EDITORIAL,
                  }}
                  className="max-h-[76vh] w-auto max-w-full border border-white/20 object-contain mx-auto"
                />
              </AnimatePresence>

              <div className="flex flex-col items-center gap-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-white/75 tabular-nums">
                  {game.title} · {lightboxState.index + 1} / {game.screenshots.length}
                </p>
                {game.screenshots.length > 1 && (
                  <div className="flex items-center gap-1.5" aria-label="Select screenshot">
                    {game.screenshots.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Jump to screenshot ${idx + 1}`}
                        onClick={() =>
                          setLightboxState((prev) => ({
                            index: idx,
                            direction: prev && idx < prev.index ? -1 : 1,
                          }))
                        }
                        className={`h-1.5 transition-all duration-200 cursor-pointer ${
                          idx === lightboxState.index
                            ? 'w-6 bg-accent'
                            : 'w-2 bg-white/30 hover:bg-white/60'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={deleteConfirmOpen}
        title={`Delete "${game.title}"?`}
        description="This permanently removes the game entry, ratings, and written review from Firestore. An immutable snapshot of the previous version is recorded in revision history."
        confirmLabel="Delete Permanently"
        destructive
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteConfirmOpen(false)}
      />

      {canContribute && (
        <ReviewHistoryModal
          open={historyOpen}
          game={game}
          onClose={() => setHistoryOpen(false)}
        />
      )}
    </article>
  );
}
