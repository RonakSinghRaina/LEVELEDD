import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Loader2, Plus, Search, X } from 'lucide-react';
import {
  GAME_PLATFORMS,
  SUGGESTED_GENRES,
  type GamePlatform,
  type RawgSearchResult,
} from '../types/game';
import {
  WISHLIST_LIMITS,
  WISHLIST_PRIORITIES,
  type WishlistFormValues,
  type WishlistPriority,
} from '../types/wishlist';
import { useWishlist } from '../context/WishlistContext';
import { searchRawgGames } from '../lib/rawg';
import { CoverArtwork } from './CoverArtwork';
import { EASE_EDITORIAL } from '../lib/motion';

function getEmptyWishlistForm(): WishlistFormValues {
  return {
    title: '',
    coverUrl: '',
    developer: '',
    genres: [],
    releaseYear: null,
    expectedReleaseDate: '',
    platform: '',
    customPlatform: '',
    priority: 'Medium',
    note: '',
    dateAdded: new Date().toISOString().slice(0, 10),
  };
}

function mapRawgPlatform(platforms: string[]): GamePlatform | '' {
  const joined = platforms.join(' ').toLowerCase();
  if (joined.includes('pc')) return 'PC';
  if (joined.includes('playstation')) return 'PlayStation';
  if (joined.includes('xbox')) return 'Xbox';
  if (joined.includes('switch') || joined.includes('nintendo')) return 'Nintendo Switch';
  if (joined.includes('ios') || joined.includes('android')) return 'Mobile';
  return '';
}

export function WishlistEditorModal() {
  const { editorState, closeWishlistEditor, saveWishlistItem } = useWishlist();
  const { open, mode, targetItem } = editorState;

  const [values, setValues] = useState<WishlistFormValues>(getEmptyWishlistForm);
  const [genreInput, setGenreInput] = useState('');
  const [rawgQuery, setRawgQuery] = useState('');
  const [rawgLoading, setRawgLoading] = useState(false);
  const [rawgResults, setRawgResults] = useState<RawgSearchResult[]>([]);
  const [rawgMessage, setRawgMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && targetItem) {
      setValues({
        title: targetItem.title,
        coverUrl: targetItem.coverUrl,
        developer: targetItem.developer,
        genres: [...targetItem.genres],
        releaseYear: targetItem.releaseYear,
        expectedReleaseDate: targetItem.expectedReleaseDate,
        platform: targetItem.platform,
        customPlatform: targetItem.customPlatform,
        priority: targetItem.priority,
        note: targetItem.note,
        dateAdded: targetItem.dateAdded,
      });
      setRawgQuery(targetItem.title);
    } else {
      setValues(getEmptyWishlistForm());
      setRawgQuery('');
    }
    setGenreInput('');
    setRawgResults([]);
    setRawgMessage(null);
    setError(null);
    setSaving(false);
  }, [open, mode, targetItem]);

  const handleRawgSearch = async () => {
    const q = (rawgQuery || values.title).trim();
    if (!q) return;
    setRawgLoading(true);
    setRawgMessage(null);
    try {
      const res = await searchRawgGames(q);
      setRawgResults(res.results);
      if (res.error) setRawgMessage(res.error);
      else if (res.results.length === 0) setRawgMessage('No matching titles found on RAWG.');
    } finally {
      setRawgLoading(false);
    }
  };

  const applyRawgResult = (result: RawgSearchResult) => {
    setValues((prev) => ({
      ...prev,
      title: result.title || prev.title,
      coverUrl: result.backgroundImage || prev.coverUrl,
      releaseYear: result.releaseYear ?? prev.releaseYear,
      expectedReleaseDate: result.released || prev.expectedReleaseDate,
      genres:
        result.genres.length > 0
          ? result.genres.slice(0, WISHLIST_LIMITS.maxGenres)
          : prev.genres,
      platform: prev.platform || mapRawgPlatform(result.platforms),
    }));
    setRawgResults([]);
    setRawgMessage(null);
  };

  const toggleGenre = (genre: string) => {
    setValues((prev) => {
      const exists = prev.genres.some((g) => g.toLowerCase() === genre.toLowerCase());
      if (exists) {
        return {
          ...prev,
          genres: prev.genres.filter((g) => g.toLowerCase() !== genre.toLowerCase()),
        };
      }
      if (prev.genres.length >= WISHLIST_LIMITS.maxGenres) return prev;
      return { ...prev, genres: [...prev.genres, genre] };
    });
  };

  const addCustomGenre = () => {
    const cleaned = genreInput.trim();
    if (!cleaned) return;
    toggleGenre(cleaned);
    setGenreInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.title.trim()) {
      setError('Game title is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveWishlistItem(
        values,
        mode === 'edit' && targetItem ? targetItem.id : undefined
      );
      closeWishlistEditor();
    } catch (err) {
      let message = 'Failed to save wishlist entry.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          const rawErr = parsed?.error || err.message;
          message = rawErr.toLowerCase().includes('insufficient permissions')
            ? 'Missing or insufficient permissions. Ensure your Google account is an Active contributor and try signing out and back in.'
            : rawErr;
        } catch {
          message = err.message;
        }
      }
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wishlist-editor-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) closeWishlistEditor();
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col border border-hairline bg-canvas shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
              <div>
                <p className="editorial-kicker text-accent">Want to Play</p>
                <h2
                  id="wishlist-editor-title"
                  className="mt-1 font-display text-2xl font-bold text-ink"
                >
                  {mode === 'edit' ? 'Edit Wishlist Entry' : 'Add to Wishlist'}
                </h2>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={closeWishlistEditor}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              {/* Optional Free RAWG Lookup */}
              <div className="border border-hairline bg-surface p-4 space-y-3">
                <p className="editorial-kicker text-ink-muted">Optional Artwork Lookup (RAWG)</p>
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
                    placeholder="Search title for artwork & metadata..."
                    className="min-h-[40px] flex-1 border border-hairline bg-canvas px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={rawgLoading}
                    onClick={() => void handleRawgSearch()}
                    className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 border border-hairline bg-canvas px-3.5 text-xs font-medium uppercase tracking-[0.14em] text-ink hover:border-accent hover:text-accent cursor-pointer disabled:opacity-50"
                  >
                    {rawgLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    <span>Lookup</span>
                  </button>
                </div>

                {rawgMessage && (
                  <p className="text-xs text-ink-muted leading-relaxed">{rawgMessage}</p>
                )}

                {rawgResults.length > 0 && (
                  <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto pt-1 sm:grid-cols-2">
                    {rawgResults.map((item) => (
                      <button
                        key={item.rawgId}
                        type="button"
                        onClick={() => applyRawgResult(item)}
                        className="flex items-center gap-2.5 border border-hairline bg-canvas p-2 text-left hover:border-accent cursor-pointer"
                      >
                        {item.backgroundImage && (
                          <img
                            src={item.backgroundImage}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="h-11 w-9 shrink-0 object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-ink">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {item.releaseYear || 'TBA'}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Title + Cover Preview */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-12">
                <div className="sm:col-span-8 space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="wl-title" className="block editorial-kicker text-ink-muted">
                      Game Title *
                    </label>
                    <input
                      id="wl-title"
                      type="text"
                      required
                      maxLength={WISHLIST_LIMITS.titleMaxLength}
                      value={values.title}
                      onChange={(e) => setValues((p) => ({ ...p, title: e.target.value }))}
                      placeholder="e.g. Ghost of Yotei"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-cover" className="block editorial-kicker text-ink-muted">
                      Portrait Cover Image URL
                    </label>
                    <input
                      id="wl-cover"
                      type="url"
                      maxLength={WISHLIST_LIMITS.urlMaxLength}
                      value={values.coverUrl}
                      onChange={(e) => setValues((p) => ({ ...p, coverUrl: e.target.value }))}
                      placeholder="https://... (3:4 portrait recommended)"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wl-dev" className="block editorial-kicker text-ink-muted">
                      Developer / Studio
                    </label>
                    <input
                      id="wl-dev"
                      type="text"
                      maxLength={WISHLIST_LIMITS.developerMaxLength}
                      value={values.developer}
                      onChange={(e) => setValues((p) => ({ ...p, developer: e.target.value }))}
                      placeholder="e.g. Sucker Punch Productions"
                      className="min-h-[42px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <p className="mb-1.5 editorial-kicker text-ink-muted">Cover Preview</p>
                  <div className="aspect-[3/4] w-full max-w-[160px] overflow-hidden border border-hairline bg-surface">
                    <CoverArtwork
                      src={values.coverUrl}
                      alt={values.title || 'Wishlist cover preview'}
                      title={values.title || 'Upcoming Title'}
                      subtitle={values.developer}
                      aspect="portrait"
                      className="h-full w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Priority + Target Platform */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block editorial-kicker text-ink-muted">Priority</span>
                  <div className="grid grid-cols-3 gap-2">
                    {WISHLIST_PRIORITIES.map((prio: WishlistPriority) => {
                      const active = values.priority === prio;
                      return (
                        <button
                          key={prio}
                          type="button"
                          onClick={() => setValues((p) => ({ ...p, priority: prio }))}
                          aria-pressed={active}
                          className={`min-h-[40px] border text-xs font-medium uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                            active
                              ? 'border-accent bg-accent text-on-accent'
                              : 'border-hairline bg-surface text-ink-muted hover:text-ink'
                          }`}
                        >
                          {prio}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wl-platform" className="block editorial-kicker text-ink-muted">
                    Target Platform
                  </label>
                  <select
                    id="wl-platform"
                    value={values.platform}
                    onChange={(e) =>
                      setValues((p) => ({
                        ...p,
                        platform: e.target.value as GamePlatform | '',
                      }))
                    }
                    className="min-h-[40px] w-full border border-hairline bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none cursor-pointer"
                  >
                    <option value="" className="bg-canvas text-ink">Undecided / Any</option>
                    {GAME_PLATFORMS.map((p) => (
                      <option key={p} value={p} className="bg-canvas text-ink">
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {values.platform === 'Custom' && (
                <div className="space-y-1.5">
                  <label htmlFor="wl-custom-platform" className="block editorial-kicker text-ink-muted">
                    Custom Platform Name
                  </label>
                  <input
                    id="wl-custom-platform"
                    type="text"
                    maxLength={WISHLIST_LIMITS.customPlatformMaxLength}
                    value={values.customPlatform}
                    onChange={(e) => setValues((p) => ({ ...p, customPlatform: e.target.value }))}
                    placeholder="e.g. Steam Deck"
                    className="min-h-[40px] w-full border border-hairline bg-surface px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                  />
                </div>
              )}

              {/* Year, Expected Release Date, Date Added */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor="wl-year" className="block editorial-kicker text-ink-muted">
                    Release Year
                  </label>
                  <input
                    id="wl-year"
                    type="number"
                    min={WISHLIST_LIMITS.minYear}
                    max={WISHLIST_LIMITS.maxYear}
                    value={values.releaseYear ?? ''}
                    onChange={(e) =>
                      setValues((p) => ({
                        ...p,
                        releaseYear: e.target.value ? Number(e.target.value) : null,
                      }))
                    }
                    placeholder="2026"
                    className="min-h-[40px] w-full border border-hairline bg-surface px-3 font-mono text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wl-expected" className="block editorial-kicker text-ink-muted">
                    Expected Release
                  </label>
                  <input
                    id="wl-expected"
                    type="text"
                    maxLength={WISHLIST_LIMITS.expectedReleaseDateMaxLength}
                    value={values.expectedReleaseDate}
                    onChange={(e) =>
                      setValues((p) => ({ ...p, expectedReleaseDate: e.target.value }))
                    }
                    placeholder="e.g. Fall 2026 or 2026-11-19"
                    className="min-h-[40px] w-full border border-hairline bg-surface px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wl-added" className="block editorial-kicker text-ink-muted">
                    Date Added
                  </label>
                  <input
                    id="wl-added"
                    type="date"
                    value={values.dateAdded}
                    onChange={(e) => setValues((p) => ({ ...p, dateAdded: e.target.value }))}
                    className="min-h-[40px] w-full border border-hairline bg-surface px-3 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              {/* Genres */}
              <div className="space-y-2.5">
                <span className="block editorial-kicker text-ink-muted">Genres</span>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_GENRES.slice(0, 12).map((genre) => {
                    const selected = values.genres.includes(genre);
                    return (
                      <button
                        key={genre}
                        type="button"
                        onClick={() => toggleGenre(genre)}
                        className={`border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-accent bg-accent/14 text-accent-soft'
                            : 'border-hairline text-ink-muted hover:border-accent/50 hover:text-ink'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={genreInput}
                    onChange={(e) => setGenreInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomGenre();
                      }
                    }}
                    placeholder="Add custom genre..."
                    className="min-h-[38px] flex-1 border border-hairline bg-surface px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomGenre}
                    className="inline-flex min-h-[38px] items-center gap-1 border border-hairline px-3 text-xs text-ink hover:border-accent cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Personal Note */}
              <div className="space-y-1.5">
                <label htmlFor="wl-note" className="block editorial-kicker text-ink-muted">
                  Why I Want to Play It
                </label>
                <textarea
                  id="wl-note"
                  rows={3}
                  maxLength={WISHLIST_LIMITS.noteMaxLength}
                  value={values.note}
                  onChange={(e) => setValues((p) => ({ ...p, note: e.target.value }))}
                  placeholder="A short note on what caught your eye—art direction, studio pedigree, combat system..."
                  className="w-full border border-hairline bg-surface p-3.5 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
                />
              </div>

              {error && (
                <p role="alert" className="border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
                  {error}
                </p>
              )}

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 border-t border-hairline pt-5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeWishlistEditor}
                  className="btn-tactile min-h-[42px] border border-hairline px-4 text-xs font-medium uppercase tracking-[0.14em] text-ink-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-tactile inline-flex min-h-[42px] items-center gap-2 bg-accent px-5 text-xs font-semibold uppercase tracking-[0.14em] text-on-accent hover:bg-accent-hover cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {saving
                      ? 'Saving...'
                      : mode === 'edit'
                        ? 'Save Changes'
                        : 'Add to Wishlist'}
                  </span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
