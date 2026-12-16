import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  GAME_PLATFORMS,
  GAME_STATUSES,
  REPLAY_VALUES,
  SUGGESTED_GENRES,
  SUGGESTED_PERSONAL_TAGS,
  type CategoryRatings,
  type GameEntry,
  type GameFormValues,
  type GamePlatform,
  type GameStatus,
  type RawgSearchResult,
  type ReplayValue,
} from '../types/game';
import { useAuth } from '../context/AuthContext';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, SPRING_FAVORITE, SPRING_MODAL } from '../lib/motion';
import { searchRawgGames } from '../lib/rawg';
import { formatFirestoreActionError } from '../utils/contributorHelpers';
import { validateGameForm } from '../utils/gameCalculations';
import { GameCard } from './GameCard';
import { ConfirmDialog } from './ConfirmDialog';

const EMPTY_CATEGORY_RATINGS: CategoryRatings = {
  story: null,
  gameplay: null,
  graphics: null,
  soundtrack: null,
  worldBuilding: null,
};

const HALF_STEP_OPTIONS: number[] = Array.from({ length: 21 }, (_, i) => i * 0.5).reverse();

function buildInitialValues(mode: 'create' | 'edit' | 'duplicate', target: GameEntry | null): GameFormValues {
  if (!target || mode === 'create') {
    return {
      title: '',
      coverUrl: '',
      bannerUrl: '',
      platform: 'PC',
      customPlatform: '',
      genres: [],
      releaseYear: new Date().getFullYear(),
      status: 'Completed',
      rating: null,
      hoursPlayed: null,
      dateStarted: '',
      dateFinished: '',
      liked: [],
      disliked: [],
      overallThoughts: '',
      isFavorite: false,
      developer: '',
      franchise: '',
      playthroughs: 1,
      favoriteMoment: '',
      personalTags: [],
      replayValue: '',
      screenshots: [],
      categoryRatings: { ...EMPTY_CATEGORY_RATINGS },
      spoilers: {
        wholeReview: false,
        overallThoughts: false,
        liked: false,
        disliked: false,
        favoriteMoment: false,
      },
      isSample: false,
    };
  }

  return {
    slug: mode === 'edit' ? target.slug : undefined,
    title: mode === 'duplicate' ? `${target.title} (Copy)` : target.title,
    coverUrl: target.coverUrl,
    bannerUrl: target.bannerUrl,
    platform: target.platform,
    customPlatform: target.customPlatform,
    genres: [...target.genres],
    releaseYear: target.releaseYear,
    status: target.status,
    rating: target.rating,
    hoursPlayed: target.hoursPlayed,
    dateStarted: target.dateStarted,
    dateFinished: target.dateFinished,
    liked: [...target.liked],
    disliked: [...target.disliked],
    overallThoughts: target.overallThoughts,
    isFavorite: target.isFavorite,
    developer: target.developer,
    franchise: target.franchise,
    playthroughs: target.playthroughs,
    favoriteMoment: target.favoriteMoment,
    personalTags: [...target.personalTags],
    replayValue: target.replayValue,
    screenshots: [...target.screenshots],
    categoryRatings: { ...target.categoryRatings },
    spoilers: { ...target.spoilers },
    isSample: mode === 'edit' ? target.isSample : false,
  };
}

export function GameEditorModal() {
  const { user } = useAuth();
  const { editorState, closeEditor, saveGame, showToast } = useGames();
  const { prefersReducedMotion } = useMotionPreferences();
  const navigate = useNavigate();

  const [values, setValues] = useState<GameFormValues>(() =>
    buildInitialValues(editorState.mode, editorState.targetGame)
  );
  const [initialSnapshot, setInitialSnapshot] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  // Dynamic input helpers
  const [genreInput, setGenreInput] = useState('');
  const [likedInput, setLikedInput] = useState('');
  const [dislikedInput, setDislikedInput] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [screenshotInput, setScreenshotInput] = useState('');

  // Free personal-use RAWG lookup state
  const [rawgQuery, setRawgQuery] = useState('');
  const [rawgLoading, setRawgLoading] = useState(false);
  const [rawgResults, setRawgResults] = useState<RawgSearchResult[]>([]);
  const [rawgMessage, setRawgMessage] = useState<string | null>(null);

  useEffect(() => {
    if (editorState.open) {
      const next = buildInitialValues(editorState.mode, editorState.targetGame);
      setValues(next);
      setInitialSnapshot(JSON.stringify(next));
      setErrors({});
      setRawgResults([]);
      setRawgMessage(null);
      setRawgQuery(next.title);
      setGenreInput('');
      setLikedInput('');
      setDislikedInput('');
      setTagInput('');
      setScreenshotInput('');
    }
  }, [editorState.open, editorState.mode, editorState.targetGame]);

  const isDirty = useMemo(
    () => editorState.open && JSON.stringify(values) !== initialSnapshot,
    [editorState.open, values, initialSnapshot]
  );

  // Warn browser tab close if unsaved changes exist
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const attemptClose = () => {
    if (submitting) return;
    if (isDirty) {
      setDiscardDialogOpen(true);
    } else {
      closeEditor();
    }
  };

  useEffect(() => {
    if (!editorState.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !discardDialogOpen) {
        attemptClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const previewGame: GameEntry = {
    ...values,
    id: editorState.targetGame?.id || 'live-preview',
    slug: editorState.targetGame?.slug || 'live-preview',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const addGenre = (genre: string) => {
    const clean = genre.trim();
    if (!clean) return;
    if (values.genres.length >= BLUEPRINT_LIMITS.maxGenres) return;
    if (values.genres.some((g) => g.toLowerCase() === clean.toLowerCase())) return;
    setValues((prev) => ({ ...prev, genres: [...prev.genres, clean] }));
    setGenreInput('');
  };

  const addPersonalTag = (tag: string) => {
    const clean = tag.trim();
    if (!clean) return;
    if (values.personalTags.length >= BLUEPRINT_LIMITS.maxPersonalTags) return;
    if (values.personalTags.some((t) => t.toLowerCase() === clean.toLowerCase())) return;
    setValues((prev) => ({ ...prev, personalTags: [...prev.personalTags, clean] }));
    setTagInput('');
  };

  const addBullet = (field: 'liked' | 'disliked', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const max = field === 'liked' ? BLUEPRINT_LIMITS.maxLiked : BLUEPRINT_LIMITS.maxDisliked;
    if (values[field].length >= max) return;
    setValues((prev) => ({ ...prev, [field]: [...prev[field], clean] }));
    if (field === 'liked') setLikedInput('');
    else setDislikedInput('');
  };

  const addScreenshot = (url: string) => {
    const clean = url.trim();
    if (!clean || values.screenshots.length >= BLUEPRINT_LIMITS.maxScreenshots) return;
    if (values.screenshots.includes(clean)) return;
    setValues((prev) => ({ ...prev, screenshots: [...prev.screenshots, clean] }));
    setScreenshotInput('');
  };

  const handleRawgSearch = async () => {
    const q = (rawgQuery || values.title).trim();
    if (!q) {
      setRawgMessage('Enter a game title first to search RAWG artwork.');
      return;
    }
    setRawgLoading(true);
    setRawgMessage(null);
    const res = await searchRawgGames(q);
    setRawgLoading(false);
    setRawgResults(res.results);
    if (res.error) {
      setRawgMessage(res.error);
    } else if (res.results.length === 0) {
      setRawgMessage('No matching titles found on RAWG. You can paste image URLs manually below.');
    }
  };

  const applyRawgResult = (item: RawgSearchResult) => {
    setValues((prev) => ({
      ...prev,
      title: prev.title.trim() ? prev.title : item.title,
      coverUrl: item.backgroundImage || prev.coverUrl,
      bannerUrl: item.backgroundImage || prev.bannerUrl,
      releaseYear: item.releaseYear || prev.releaseYear,
      genres:
        prev.genres.length === 0 && item.genres.length > 0
          ? item.genres.slice(0, BLUEPRINT_LIMITS.maxGenres)
          : prev.genres,
      screenshots:
        prev.screenshots.length === 0 && item.shortScreenshots.length > 0
          ? item.shortScreenshots.slice(0, BLUEPRINT_LIMITS.maxScreenshots)
          : prev.screenshots,
    }));
    setRawgResults([]);
    showToast(`Applied artwork & metadata from RAWG for "${item.title}".`, 'success');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateGameForm(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      showToast('Please fix the highlighted fields before saving.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const saved = await saveGame(
        values,
        editorState.mode === 'edit' ? editorState.targetGame?.id : undefined
      );
      closeEditor();
      navigate(`/games/${saved.slug}`);
    } catch (err) {
      showToast(
        formatFirestoreActionError(err, 'Failed to save game to Firestore.', user?.email),
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    editorState.mode === 'edit'
      ? `Edit "${editorState.targetGame?.title}"`
      : editorState.mode === 'duplicate'
        ? 'Duplicate Game Entry'
        : 'Add a Game to Your Log';

  return (
    <>
      <AnimatePresence>
        {editorState.open && (
          <motion.div
            key="game-editor-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-editor-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.22, ease: EASE_EDITORIAL }}
            data-lenis-prevent
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 sm:p-6 backdrop-blur-sm"
            onClick={attemptClose}
          >
            <motion.div
              key="game-editor-panel"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.965, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.975, y: 10 }}
              transition={prefersReducedMotion ? { duration: 0.1 } : SPRING_MODAL}
              className="my-4 w-full max-w-5xl border border-hairline bg-canvas overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-4 sm:px-7">
                <div>
                  <h2
                    id="game-editor-title"
                    className="font-display text-xl sm:text-2xl font-medium text-ink"
                  >
                    {heading}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Optional fields are clearly labelled and hidden on the detail page when left blank.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={attemptClose}
                  aria-label="Close editor"
                  className="btn-tactile flex h-10 w-10 items-center justify-center border border-transparent text-ink-muted hover:border-hairline hover:bg-surface hover:text-ink transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-[1fr_270px]">
            {/* Left Scrollable 9-Section Form */}
            <div data-lenis-prevent className="max-h-[75vh] overflow-y-auto px-5 py-6 sm:px-7 space-y-9">
              {/* SECTION 1: BASIC INFORMATION */}
              <fieldset className="space-y-4">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  1. Basic Information
                </legend>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-8 space-y-1.5">
                    <label htmlFor="field-title" className="block text-xs font-medium text-ink">
                      Game Title <span className="text-accent">*</span>
                    </label>
                    <input
                      id="field-title"
                      type="text"
                      required
                      value={values.title}
                      onChange={(e) => setValues((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Red Dead Redemption 2"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.title && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.title}</p>}
                  </div>

                  <div className="sm:col-span-4 space-y-1.5">
                    <label htmlFor="field-year" className="block text-xs font-medium text-ink">
                      Release Year <span className="text-accent">*</span>
                    </label>
                    <input
                      id="field-year"
                      type="number"
                      min={BLUEPRINT_LIMITS.minYear}
                      max={BLUEPRINT_LIMITS.maxYear}
                      value={values.releaseYear}
                      onChange={(e) =>
                        setValues((p) => ({ ...p, releaseYear: Number(e.target.value) }))
                      }
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.releaseYear && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{errors.releaseYear}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={values.isFavorite}
                  onClick={() => setValues((p) => ({ ...p, isFavorite: !p.isFavorite }))}
                  className={`btn-tactile inline-flex items-center gap-2.5 border px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                    values.isFavorite
                      ? 'border-gold/55 bg-gold/10 text-ink'
                      : 'border-hairline bg-surface/60 text-ink-muted hover:border-gold/50 hover:text-ink'
                  }`}
                >
                  <motion.span
                    key={values.isFavorite ? 'star-on' : 'star-off'}
                    initial={prefersReducedMotion ? false : { scale: 0.72 }}
                    animate={{ scale: 1 }}
                    transition={SPRING_FAVORITE}
                    className="inline-flex"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        values.isFavorite ? 'fill-gold text-gold' : 'text-ink-muted'
                      }`}
                      aria-hidden="true"
                    />
                  </motion.span>
                  <span>
                    {values.isFavorite ? 'Marked as a personal favourite' : 'Mark as a personal favourite'}
                  </span>
                </button>
              </fieldset>

              {/* SECTION 2: COVER & BANNER ARTWORK (Free RAWG Lookup + Manual URLs — Spark Plan Only) */}
              <fieldset className="space-y-4 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  2. Cover &amp; Banner Artwork
                </legend>

                {/* Free Personal-Use RAWG Lookup Box */}
                <div className="border border-hairline bg-surface p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                      <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>Artwork Lookup (Free Personal-Use RAWG Tier)</span>
                    </span>
                    <a
                      href="https://rawg.io/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-accent"
                    >
                      <span>Powered by RAWG</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={rawgQuery}
                      onChange={(e) => setRawgQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleRawgSearch();
                        }
                      }}
                      placeholder="Search game title on RAWG..."
                      className="min-h-[40px] flex-1 border border-hairline bg-canvas px-3 text-xs text-ink focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={rawgLoading}
                      onClick={() => void handleRawgSearch()}
                      className="btn-tactile inline-flex items-center gap-1.5 border border-accent/50 bg-accent/15 px-3.5 text-xs font-medium text-accent-soft hover:bg-accent/25 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {rawgLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{rawgLoading ? 'Searching...' : 'Look Up'}</span>
                    </button>
                  </div>

                  <AnimatePresence>
                    {rawgMessage && (
                      <motion.p
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                        className="text-xs text-ink-muted leading-relaxed"
                      >
                        {rawgMessage}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <AnimatePresence>
                    {rawgResults.length > 0 && (
                      <motion.div
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                        transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                        data-lenis-prevent
                        className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto pt-1"
                      >
                        {rawgResults.map((item) => (
                          <button
                            key={item.rawgId}
                            type="button"
                            onClick={() => applyRawgResult(item)}
                            className="btn-tactile flex items-center gap-3 border border-hairline bg-canvas p-2 text-left hover:border-accent transition-colors cursor-pointer"
                          >
                            {item.backgroundImage ? (
                              <img
                                src={item.backgroundImage}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-12 w-16 shrink-0 object-cover"
                              />
                            ) : (
                              <div className="h-12 w-16 shrink-0 bg-surface" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-ink truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-ink-muted truncate">
                                {item.releaseYear || 'Year N/A'}
                                {item.genres[0] ? ` · ${item.genres[0]}` : ''}
                              </p>
                            </div>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Manual URL Inputs (Always available & overrideable) */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label htmlFor="field-cover" className="block text-xs font-medium text-ink">
                      Portrait Cover Image URL <span className="text-ink-muted font-normal">(recommended 3:4 vertical artwork)</span>
                    </label>
                    <input
                      id="field-cover"
                      type="text"
                      value={values.coverUrl}
                      onChange={(e) => setValues((p) => ({ ...p, coverUrl: e.target.value }))}
                      placeholder="https://... (paste any direct portrait cover image URL)"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.coverUrl && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.coverUrl}</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="field-banner" className="block text-xs font-medium text-ink">
                      Wide Banner Image URL <span className="text-ink-muted font-normal">(Optional — 16:9 for hero &amp; detail page)</span>
                    </label>
                    <input
                      id="field-banner"
                      type="text"
                      value={values.bannerUrl}
                      onChange={(e) => setValues((p) => ({ ...p, bannerUrl: e.target.value }))}
                      placeholder="https://... (optional widescreen key art)"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.bannerUrl && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.bannerUrl}</p>}
                  </div>
                </div>
              </fieldset>

              {/* SECTION 3: PLATFORM & GENRE */}
              <fieldset className="space-y-4 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  3. Platform &amp; Genres
                </legend>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="field-platform" className="block text-xs font-medium text-ink">
                      Platform <span className="text-accent">*</span>
                    </label>
                    <select
                      id="field-platform"
                      value={values.platform}
                      onChange={(e) =>
                        setValues((p) => ({ ...p, platform: e.target.value as GamePlatform }))
                      }
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      {GAME_PLATFORMS.map((plat) => (
                        <option key={plat} value={plat} className="bg-canvas text-ink">
                          {plat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {values.platform === 'Custom' && (
                    <div className="space-y-1.5">
                      <label htmlFor="field-custom-plat" className="block text-xs font-medium text-ink">
                        Custom Platform Name <span className="text-accent">*</span>
                      </label>
                      <input
                        id="field-custom-plat"
                        type="text"
                        value={values.customPlatform}
                        onChange={(e) =>
                          setValues((p) => ({ ...p, customPlatform: e.target.value }))
                        }
                        placeholder="e.g. Steam Deck, PS3, Game Boy"
                        className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
                      />
                      {errors.customPlatform && (
                        <p className="text-xs text-rose-600 dark:text-rose-400">{errors.customPlatform}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Multi-Genre Tag Editor */}
                <div className="space-y-2">
                  <label htmlFor="field-genre-input" className="block text-xs font-medium text-ink">
                    Genres ({values.genres.length}/{BLUEPRINT_LIMITS.maxGenres})
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="field-genre-input"
                      type="text"
                      value={genreInput}
                      onChange={(e) => setGenreInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addGenre(genreInput);
                        }
                      }}
                      placeholder="Type a genre and press Enter..."
                      className="min-h-[40px] flex-1 border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addGenre(genreInput)}
                      className="inline-flex items-center gap-1 border border-hairline px-3 text-xs font-medium text-ink hover:border-accent cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                  {errors.genres && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.genres}</p>}

                  {values.genres.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <AnimatePresence initial={false}>
                        {values.genres.map((g) => (
                          <motion.button
                            key={g}
                            layout={prefersReducedMotion ? false : 'position'}
                            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
                            type="button"
                            onClick={() =>
                              setValues((p) => ({
                                ...p,
                                genres: p.genres.filter((item) => item !== g),
                              }))
                            }
                            className="inline-flex items-center gap-1.5 border border-accent/45 bg-accent/12 px-2.5 py-1 text-xs text-accent-soft hover:bg-rose-500/15 hover:border-rose-500/50 hover:text-rose-700 dark:hover:text-rose-200 transition-colors cursor-pointer"
                          >
                            <span>{g}</span>
                            <X className="h-3 w-3" />
                          </motion.button>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {SUGGESTED_GENRES.filter((sg) => !values.genres.includes(sg))
                      .slice(0, 10)
                      .map((sg) => (
                        <button
                          key={sg}
                          type="button"
                          onClick={() => addGenre(sg)}
                          className="border border-hairline px-2 py-1 text-[11px] text-ink-muted hover:border-accent/60 hover:text-ink cursor-pointer"
                        >
                          + {sg}
                        </button>
                      ))}
                  </div>
                </div>
              </fieldset>

              {/* SECTION 4: PLAYING INFORMATION */}
              <fieldset className="space-y-4 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  4. Playing Information
                </legend>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label htmlFor="field-status" className="block text-xs font-medium text-ink">
                      Status <span className="text-accent">*</span>
                    </label>
                    <select
                      id="field-status"
                      value={values.status}
                      onChange={(e) =>
                        setValues((p) => ({ ...p, status: e.target.value as GameStatus }))
                      }
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      {GAME_STATUSES.map((s) => (
                        <option key={s} value={s} className="bg-canvas text-ink">
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="field-hours" className="block text-xs font-medium text-ink">
                      Hours Played <span className="text-ink-muted font-normal">(Optional)</span>
                    </label>
                    <input
                      id="field-hours"
                      type="number"
                      step="0.5"
                      min={0}
                      value={values.hoursPlayed ?? ''}
                      onChange={(e) =>
                        setValues((p) => ({
                          ...p,
                          hoursPlayed: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                      placeholder="e.g. 64"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.hoursPlayed && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{errors.hoursPlayed}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="field-playthroughs" className="block text-xs font-medium text-ink">
                      Playthroughs <span className="text-ink-muted font-normal">(Optional)</span>
                    </label>
                    <input
                      id="field-playthroughs"
                      type="number"
                      min={0}
                      max={100}
                      value={values.playthroughs ?? ''}
                      onChange={(e) =>
                        setValues((p) => ({
                          ...p,
                          playthroughs: e.target.value === '' ? null : Number(e.target.value),
                        }))
                      }
                      placeholder="1"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.playthroughs && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{errors.playthroughs}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label htmlFor="field-started" className="block text-xs font-medium text-ink">
                      Date Started <span className="text-ink-muted font-normal">(Optional)</span>
                    </label>
                    <input
                      id="field-started"
                      type="date"
                      value={values.dateStarted}
                      onChange={(e) => setValues((p) => ({ ...p, dateStarted: e.target.value }))}
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="field-finished" className="block text-xs font-medium text-ink">
                      Date Finished <span className="text-ink-muted font-normal">(Optional)</span>
                    </label>
                    <input
                      id="field-finished"
                      type="date"
                      value={values.dateFinished}
                      onChange={(e) => setValues((p) => ({ ...p, dateFinished: e.target.value }))}
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="field-replay" className="block text-xs font-medium text-ink">
                      Replay Value <span className="text-ink-muted font-normal">(Optional)</span>
                    </label>
                    <select
                      id="field-replay"
                      value={values.replayValue}
                      onChange={(e) =>
                        setValues((p) => ({ ...p, replayValue: e.target.value as ReplayValue | '' }))
                      }
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    >
                      <option value="" className="bg-canvas text-ink">Not specified</option>
                      {REPLAY_VALUES.map((rv) => (
                        <option key={rv} value={rv} className="bg-canvas text-ink">
                          {rv}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </fieldset>

              {/* SECTION 5: RATINGS */}
              <fieldset className="space-y-4 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  5. Ratings
                </legend>
                <div className="space-y-1.5 max-w-xs">
                  <label htmlFor="field-rating" className="block text-xs font-medium text-ink">
                    Overall Rating (0–10, 0.5 steps){' '}
                    <span className="text-ink-muted font-normal">(Leave empty if still playing)</span>
                  </label>
                  <select
                    id="field-rating"
                    value={values.rating === null ? '' : String(values.rating)}
                    onChange={(e) =>
                      setValues((p) => ({
                        ...p,
                        rating: e.target.value === '' ? null : Number(e.target.value),
                      }))
                    }
                    className="min-h-[42px] w-full border border-hairline bg-surface px-3 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="" className="bg-canvas text-ink">Unrated</option>
                    {HALF_STEP_OPTIONS.map((score) => (
                      <option key={score} value={score} className="bg-canvas text-ink">
                        {score.toFixed(1)} / 10
                      </option>
                    ))}
                  </select>
                  {errors.rating && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.rating}</p>}
                </div>

                {/* Optional Category Ratings */}
                <div className="space-y-3 border border-hairline bg-surface/80 p-4">
                  <div>
                    <p className="text-xs font-medium text-ink">
                      Optional Category Ratings
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      These never overwrite or auto-calculate your manual overall score.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {(
                      [
                        ['story', 'Story'],
                        ['gameplay', 'Gameplay'],
                        ['graphics', 'Graphics'],
                        ['soundtrack', 'Soundtrack'],
                        ['worldBuilding', 'World'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key} className="space-y-1">
                        <label
                          htmlFor={`cat-${key}`}
                          className="block text-[11px] text-ink-muted"
                        >
                          {label}
                        </label>
                        <select
                          id={`cat-${key}`}
                          value={
                            values.categoryRatings[key] === null
                              ? ''
                              : String(values.categoryRatings[key])
                          }
                          onChange={(e) =>
                            setValues((p) => ({
                              ...p,
                              categoryRatings: {
                                ...p.categoryRatings,
                                [key]: e.target.value === '' ? null : Number(e.target.value),
                              },
                            }))
                          }
                          className="min-h-[38px] w-full border border-hairline bg-canvas px-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                        >
                          <option value="" className="bg-canvas text-ink">—</option>
                          {HALF_STEP_OPTIONS.map((score) => (
                            <option key={score} value={score} className="bg-canvas text-ink">
                              {score.toFixed(1)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              </fieldset>

              {/* SECTION 6: REVIEW & SPOILER PROTECTION */}
              <fieldset className="space-y-5 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  6. Personal Review &amp; Spoiler Settings
                </legend>

                <div className="space-y-1.5">
                  <label htmlFor="field-thoughts" className="block text-xs font-medium text-ink">
                    Overall Thoughts
                  </label>
                  <textarea
                    id="field-thoughts"
                    rows={4}
                    value={values.overallThoughts}
                    onChange={(e) =>
                      setValues((p) => ({ ...p, overallThoughts: e.target.value }))
                    }
                    placeholder="Write your honest personal takeaway..."
                    className="w-full border border-hairline bg-surface p-3.5 text-sm text-ink leading-relaxed focus:border-accent focus:outline-none"
                  />
                  {errors.overallThoughts && (
                    <p className="text-xs text-rose-600 dark:text-rose-400">{errors.overallThoughts}</p>
                  )}
                </div>

                {/* Liked & Disliked Multi-Bullet Builders */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {/* Liked */}
                  <div className="space-y-2">
                    <label htmlFor="field-liked" className="block text-xs font-medium text-accent">
                      What I Liked ({values.liked.length}/{BLUEPRINT_LIMITS.maxLiked})
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="field-liked"
                        type="text"
                        value={likedInput}
                        onChange={(e) => setLikedInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addBullet('liked', likedInput);
                          }
                        }}
                        placeholder="Add a highlight..."
                        className="min-h-[38px] flex-1 border border-hairline bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => addBullet('liked', likedInput)}
                        className="border border-hairline px-2.5 text-xs text-ink hover:border-accent cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <ul className="space-y-1.5">
                      {values.liked.map((pt, idx) => (
                        <li
                          key={idx}
                          className="flex items-start justify-between gap-2 border border-hairline bg-surface px-3 py-2 text-xs text-ink"
                        >
                          <span>{pt}</span>
                          <button
                            type="button"
                            aria-label="Remove liked point"
                            onClick={() =>
                              setValues((p) => ({
                                ...p,
                                liked: p.liked.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Disliked */}
                  <div className="space-y-2">
                    <label htmlFor="field-disliked" className="block text-xs font-medium text-ink-muted">
                      What I Didn&apos;t Like ({values.disliked.length}/{BLUEPRINT_LIMITS.maxDisliked})
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="field-disliked"
                        type="text"
                        value={dislikedInput}
                        onChange={(e) => setDislikedInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addBullet('disliked', dislikedInput);
                          }
                        }}
                        placeholder="Add a criticism..."
                        className="min-h-[38px] flex-1 border border-hairline bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => addBullet('disliked', dislikedInput)}
                        className="border border-hairline px-2.5 text-xs text-ink hover:border-accent cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <ul className="space-y-1.5">
                      {values.disliked.map((pt, idx) => (
                        <li
                          key={idx}
                          className="flex items-start justify-between gap-2 border border-hairline bg-surface px-3 py-2 text-xs text-accent-soft"
                        >
                          <span>{pt}</span>
                          <button
                            type="button"
                            aria-label="Remove disliked point"
                            onClick={() =>
                              setValues((p) => ({
                                ...p,
                                disliked: p.disliked.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Granular Spoiler Settings */}
                <div className="border border-hairline bg-surface/80 p-4 space-y-2.5">
                  <p className="text-xs font-medium text-ink">Spoiler Protection</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-muted">
                    {(
                      [
                        ['wholeReview', 'Hide entire review'],
                        ['overallThoughts', 'Overall thoughts'],
                        ['liked', 'What I liked'],
                        ['disliked', "What I didn't like"],
                        ['favoriteMoment', 'Favourite moment'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={values.spoilers[key]}
                          onChange={(e) =>
                            setValues((p) => ({
                              ...p,
                              spoilers: { ...p.spoilers, [key]: e.target.checked },
                            }))
                          }
                          className="h-3.5 w-3.5 accent-accent"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </fieldset>

              {/* SECTION 7: FAVOURITE MOMENT */}
              <fieldset className="space-y-3 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  7. Favourite Moment <span className="text-ink-muted normal-case">(Optional)</span>
                </legend>
                <textarea
                  rows={3}
                  value={values.favoriteMoment}
                  onChange={(e) => setValues((p) => ({ ...p, favoriteMoment: e.target.value }))}
                  placeholder="Preserve a memorable scene, mission, boss encounter, or quiet character moment..."
                  className="w-full border border-hairline bg-surface p-3.5 text-sm text-ink leading-relaxed focus:border-accent focus:outline-none"
                />
                {errors.favoriteMoment && (
                  <p className="text-xs text-rose-600 dark:text-rose-400">{errors.favoriteMoment}</p>
                )}
              </fieldset>

              {/* SECTION 8: SCREENSHOTS */}
              <fieldset className="space-y-3 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  8. Screenshots Gallery <span className="text-ink-muted normal-case">(Optional, up to {BLUEPRINT_LIMITS.maxScreenshots} image URLs)</span>
                </legend>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={screenshotInput}
                    onChange={(e) => setScreenshotInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addScreenshot(screenshotInput);
                      }
                    }}
                    placeholder="https://... paste screenshot image URL"
                    className="min-h-[40px] flex-1 border border-hairline bg-surface px-3 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => addScreenshot(screenshotInput)}
                    disabled={values.screenshots.length >= BLUEPRINT_LIMITS.maxScreenshots}
                    className="inline-flex items-center gap-1 border border-hairline px-3 text-xs text-ink hover:border-accent cursor-pointer disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
                {errors.screenshots && <p className="text-xs text-rose-600 dark:text-rose-400">{errors.screenshots}</p>}
                {values.screenshots.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 pt-1">
                    {values.screenshots.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative overflow-hidden border border-hairline bg-surface"
                      >
                        <img
                          src={url}
                          alt={`Screenshot ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="aspect-[16/10] w-full object-cover"
                        />
                        <button
                          type="button"
                          aria-label={`Remove screenshot ${idx + 1}`}
                          onClick={() =>
                            setValues((p) => ({
                              ...p,
                              screenshots: p.screenshots.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center bg-black/75 text-[#F1EEE8] hover:bg-rose-600 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </fieldset>

              {/* SECTION 9: ADDITIONAL DETAILS */}
              <fieldset className="space-y-4 border-t border-hairline pt-7">
                <legend className="text-xs font-medium tracking-[0.16em] text-accent uppercase">
                  9. Additional Details <span className="text-ink-muted normal-case">(Optional)</span>
                </legend>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="field-dev" className="block text-xs font-medium text-ink">
                      Developer / Studio
                    </label>
                    <input
                      id="field-dev"
                      type="text"
                      value={values.developer}
                      onChange={(e) => setValues((p) => ({ ...p, developer: e.target.value }))}
                      placeholder="e.g. FromSoftware"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.developer && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{errors.developer}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="field-franchise" className="block text-xs font-medium text-ink">
                      Franchise / Series
                    </label>
                    <input
                      id="field-franchise"
                      type="text"
                      value={values.franchise}
                      onChange={(e) => setValues((p) => ({ ...p, franchise: e.target.value }))}
                      placeholder="e.g. The Witcher"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    {errors.franchise && (
                      <p className="text-xs text-rose-600 dark:text-rose-400">{errors.franchise}</p>
                    )}
                  </div>
                </div>

                {/* Personal Tags */}
                <div className="space-y-2">
                  <label htmlFor="field-tag-input" className="block text-xs font-medium text-ink">
                    Personal Tags ({values.personalTags.length}/{BLUEPRINT_LIMITS.maxPersonalTags})
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="field-tag-input"
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addPersonalTag(tagInput);
                        }
                      }}
                      placeholder="e.g. Atmospheric, Slow Burn..."
                      className="min-h-[40px] flex-1 border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => addPersonalTag(tagInput)}
                      className="inline-flex items-center gap-1 border border-hairline px-3 text-xs text-ink hover:border-accent cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>

                  {values.personalTags.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {values.personalTags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() =>
                            setValues((p) => ({
                              ...p,
                              personalTags: p.personalTags.filter((item) => item !== t),
                            }))
                          }
                          className="inline-flex items-center gap-1.5 border border-hairline bg-surface px-2.5 py-1 text-xs text-ink hover:border-rose-500/50 hover:text-rose-700 dark:hover:text-rose-200 cursor-pointer"
                        >
                          <span>{t}</span>
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {SUGGESTED_PERSONAL_TAGS.filter((st) => !values.personalTags.includes(st)).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => addPersonalTag(st)}
                          className="border border-hairline px-2 py-1 text-[11px] text-ink-muted hover:border-accent/60 hover:text-ink cursor-pointer"
                        >
                          + {st}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </fieldset>
            </div>

            {/* Right Live Card Preview Column */}
            <aside className="hidden lg:flex flex-col justify-between border-l border-hairline bg-canvas p-6">
              <div className="space-y-4">
                <p className="font-mono text-[11px] tracking-[0.16em] text-ink-muted uppercase">
                  Live Card Preview
                </p>
                <motion.div
                  key={values.coverUrl || 'no-cover'}
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0.72, scale: 0.99 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                  className="max-w-[210px] mx-auto"
                >
                  <GameCard game={previewGame} previewOnly />
                </motion.div>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  Cover art stays sharp without overlays. Ratings animate as you select a score.
                </p>
              </div>
            </aside>

            {/* Footer Action Bar */}
            <div className="lg:col-span-2 flex items-center justify-between gap-4 border-t border-hairline bg-canvas px-5 py-4 sm:px-7">
              <span className="text-xs text-ink-muted">
                {isDirty ? 'Unsaved changes' : 'Ready'}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={attemptClose}
                  disabled={submitting}
                  className="btn-tactile min-h-[42px] border border-hairline px-4 py-2 text-xs font-medium text-ink hover:border-accent hover:bg-surface transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-tactile inline-flex min-h-[42px] items-center justify-center gap-2 bg-accent px-5 py-2 text-xs font-semibold text-on-accent hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                  <span>
                    {submitting
                      ? 'Saving to Firestore...'
                      : editorState.mode === 'edit'
                        ? 'Save Changes'
                        : 'Publish Entry'}
                  </span>
                </button>
              </div>
            </div>
          </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unsaved Changes Confirmation */}
      <ConfirmDialog
        open={discardDialogOpen}
        title="Discard unsaved changes?"
        description="You have unsaved edits in this game form. Leaving now will lose your changes."
        confirmLabel="Discard Changes"
        cancelLabel="Keep Editing"
        destructive
        onConfirm={() => {
          setDiscardDialogOpen(false);
          closeEditor();
        }}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </>
  );
}
