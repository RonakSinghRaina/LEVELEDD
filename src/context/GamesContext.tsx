import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { GameEntry, GameFormValues } from '../types/game';
import {
  batchImportGames,
  createGameDoc,
  deleteAllSampleGameDocs,
  deleteGameDocWithRevision,
  saveFeaturedGameId,
  seedSampleGamesToFirestore,
  subscribeFeaturedSetting,
  subscribeGames,
  updateGameDocWithRevision,
} from '../lib/gamesService';
import {
  CURATED_GAMES,
  getUnsyncedCuratedGames,
  mergeArchiveGames,
} from '../lib/curatedGames';
import { SAMPLE_GAMES } from '../lib/sampleGames';
import { generateGameId, slugifyTitle } from '../utils/gameCalculations';
import {
  DEFAULT_OWNER_DISPLAY_NAME,
  canDeleteGame,
  canEditGame,
} from '../utils/contributorHelpers';
import { useAuth } from './AuthContext';
import { useToasts, type ToastMessage } from './ToastContext';

export type { ToastMessage };

interface EditorModalState {
  open: boolean;
  mode: 'create' | 'edit' | 'duplicate';
  targetGame: GameEntry | null;
}

interface GamesContextValue {
  /** Active games displayed across the site (live Firestore docs, or clearly marked preview samples if DB is brand new) */
  games: GameEntry[];
  /** Raw documents currently stored in Firestore */
  firestoreGames: GameEntry[];
  /** True when Firestore has 0 documents and the site is showing removable preview sample entries */
  isUsingPreviewSamples: boolean;
  loading: boolean;
  dbError: string | null;
  featuredGame: GameEntry | null;
  featuredGameId: string;
  hasSampleEntries: boolean;
  unsyncedCuratedCount: number;
  showToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // Permission helpers
  canEditEntry: (game: GameEntry) => boolean;
  canDeleteEntry: (game: GameEntry) => boolean;

  // Editor & studio modal state
  editorState: EditorModalState;
  openAddGame: () => void;
  openEditGame: (game: GameEntry) => void;
  openDuplicateGame: (game: GameEntry) => void;
  closeEditor: () => void;
  importExportOpen: boolean;
  setImportExportOpen: (open: boolean) => void;
  manageContributorsOpen: boolean;
  manageContributorsInitialTab: 'contributors' | 'activity';
  openManageContributors: (tab?: 'contributors' | 'activity') => void;
  closeManageContributors: () => void;

  // CRUD operations (enforced in both UI and Firestore rules)
  saveGame: (values: GameFormValues, existingId?: string) => Promise<GameEntry>;
  removeGame: (game: GameEntry) => Promise<void>;
  removeAllSamples: () => Promise<void>;
  seedSamplesToDb: () => Promise<void>;
  syncCuratedGamesToDb: () => Promise<void>;
  chooseFeaturedGame: (gameId: string) => Promise<void>;
  importGamesBatch: (
    items: { id: string; slug: string; values: GameFormValues; mode: 'create' | 'update' }[]
  ) => Promise<void>;
}

const PREVIEW_DISMISSED_KEY = 'leveled_samples_cleared';
const DISMISSED_CURATED_KEY = 'leveled_dismissed_curated_slugs';
const ARCHIVE_CACHE_KEY = 'leveled_archive_cache_v1';
const FEATURED_CACHE_KEY = 'leveled_featured_cache_v1';

function readCachedArchive(): GameEntry[] | null {
  try {
    const raw = localStorage.getItem(ARCHIVE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed as GameEntry[];
  } catch {
    return null;
  }
}

const GamesContext = createContext<GamesContextValue | null>(null);

export function GamesProvider({ children }: { children: React.ReactNode }) {
  const { user, role, isOwner, canContribute, authorDisplayName } = useAuth();
  const { showToast, dismissToast } = useToasts();
  const initialCache = useMemo(() => readCachedArchive(), []);
  const [firestoreGames, setFirestoreGames] = useState<GameEntry[]>(() => initialCache ?? []);
  const [featuredGameId, setFeaturedGameId] = useState<string>(() => {
    try {
      return localStorage.getItem(FEATURED_CACHE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [loading, setLoading] = useState<boolean>(() => initialCache === null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [previewDismissed, setPreviewDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PREVIEW_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [dismissedCuratedSlugs, setDismissedCuratedSlugs] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(DISMISSED_CURATED_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
    } catch {
      return [];
    }
  });
  const [editorState, setEditorState] = useState<EditorModalState>({
    open: false,
    mode: 'create',
    targetGame: null,
  });
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [manageContributorsOpen, setManageContributorsOpen] = useState(false);
  const [manageContributorsInitialTab, setManageContributorsInitialTab] = useState<
    'contributors' | 'activity'
  >('contributors');

  useEffect(() => {
    if (!canContribute) {
      setEditorState((prev) => (prev.open ? { ...prev, open: false, targetGame: null } : prev));
      setImportExportOpen(false);
      setManageContributorsOpen(false);
    }
  }, [canContribute]);

  useEffect(() => {
    const unsubGames = subscribeGames(
      (items) => {
        setFirestoreGames(items);
        setLoading(false);
        setDbError(null);
        try {
          localStorage.setItem(ARCHIVE_CACHE_KEY, JSON.stringify(items));
        } catch {
          // ignore storage quota errors
        }
      },
      (err) => {
        setLoading(false);
        setDbError(
          err.message.includes('offline')
            ? 'Unable to reach Cloud Firestore right now. Check your internet connection or Firebase configuration.'
            : 'Could not load the game collection from Firestore. Please refresh or check Firestore rules.'
        );
      }
    );

    const unsubFeatured = subscribeFeaturedSetting((id) => {
      setFeaturedGameId(id);
      try {
        localStorage.setItem(FEATURED_CACHE_KEY, id);
      } catch {
        // ignore storage quota errors
      }
    });

    return () => {
      unsubGames();
      unsubFeatured();
    };
  }, []);

  const isUsingPreviewSamples = !loading && !dbError && firestoreGames.length === 0 && !previewDismissed;

  const unsyncedCuratedGames = useMemo(() => {
    if (loading || dbError) return [];
    return getUnsyncedCuratedGames(firestoreGames, CURATED_GAMES, dismissedCuratedSlugs);
  }, [loading, dbError, firestoreGames, dismissedCuratedSlugs]);

  const games = useMemo(() => {
    const base = isUsingPreviewSamples ? SAMPLE_GAMES : firestoreGames;
    return mergeArchiveGames(base, CURATED_GAMES, dismissedCuratedSlugs);
  }, [isUsingPreviewSamples, firestoreGames, dismissedCuratedSlugs]);

  const hasSampleEntries = useMemo(() => {
    return games.some((g) => g.isSample);
  }, [games]);

  const featuredGame = useMemo(() => {
    if (games.length === 0) return null;
    if (featuredGameId) {
      const explicit = games.find((g) => g.id === featuredGameId);
      if (explicit) return explicit;
    }
    const favourites = games
      .filter((g) => g.isFavorite)
      .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.title.localeCompare(b.title));
    if (favourites.length > 0) return favourites[0];

    const rated = [...games].sort(
      (a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.createdAt.localeCompare(a.createdAt)
    );
    return rated[0] || null;
  }, [games, featuredGameId]);

  const canEditEntry = useCallback(
    (game: GameEntry) => canEditGame(role, user?.uid, game),
    [role, user?.uid]
  );

  const canDeleteEntry = useCallback(
    (game: GameEntry) => canDeleteGame(role, user?.uid, game),
    [role, user?.uid]
  );

  const openAddGame = useCallback(() => {
    if (!canContribute) return;
    setEditorState({ open: true, mode: 'create', targetGame: null });
  }, [canContribute]);

  const openEditGame = useCallback(
    (game: GameEntry) => {
      if (!canEditGame(role, user?.uid, game)) return;
      setEditorState({ open: true, mode: 'edit', targetGame: game });
    },
    [role, user?.uid]
  );

  const openDuplicateGame = useCallback(
    (game: GameEntry) => {
      if (!canContribute) return;
      setEditorState({ open: true, mode: 'duplicate', targetGame: game });
    },
    [canContribute]
  );

  const closeEditor = useCallback(() => {
    setEditorState((prev) => ({ ...prev, open: false }));
  }, []);

  const openManageContributors = useCallback(
    (tab: 'contributors' | 'activity' = 'contributors') => {
      if (!canContribute) return;
      const safeTab = isOwner ? tab : 'activity';
      setManageContributorsInitialTab(safeTab);
      setManageContributorsOpen(true);
    },
    [canContribute, isOwner]
  );

  const closeManageContributors = useCallback(() => {
    setManageContributorsOpen(false);
  }, []);

  const saveGame = useCallback(
    async (values: GameFormValues, existingId?: string): Promise<GameEntry> => {
      if (!canContribute || !user?.uid) {
        throw new Error('Please sign in with an approved account to save reviews.');
      }

      const existingInDb = existingId ? firestoreGames.find((g) => g.id === existingId) : undefined;

      // Include slugs from all visible games (Firestore + curated) so multiple contributors
      // reviewing the exact same title ALWAYS receive distinct slugs & IDs without collisions.
      const otherSlugs = games
        .filter((g) => g.id !== existingId)
        .map((g) => g.slug);

      if (existingInDb) {
        if (!canEditGame(role, user.uid, existingInDb)) {
          throw new Error('You can only edit reviews that you created.');
        }
        const nextSlug =
          values.slug && values.slug === existingInDb.slug
            ? existingInDb.slug
            : slugifyTitle(values.title, otherSlugs);

        await updateGameDocWithRevision(existingInDb, nextSlug, values, {
          editorDisplayName: authorDisplayName || DEFAULT_OWNER_DISPLAY_NAME,
          role,
        });
        showToast(`Updated "${values.title}"`, 'success');
        return {
          ...existingInDb,
          ...values,
          slug: nextSlug,
          updatedAt: new Date().toISOString(),
        };
      }

      // Only the owner editing an unsynced curated baseline reuses its curated ID/slug;
      // contributors and new reviews always create a fresh document.
      const matchingCurated =
        isOwner && existingId
          ? CURATED_GAMES.find((g) => g.id === existingId)
          : undefined;

      const slug = matchingCurated
        ? values.slug && values.slug === matchingCurated.slug
          ? matchingCurated.slug
          : slugifyTitle(values.title, otherSlugs)
        : slugifyTitle(values.title, otherSlugs);
      const id = matchingCurated ? matchingCurated.id : generateGameId(slug);
      const resolvedAuthor = authorDisplayName || DEFAULT_OWNER_DISPLAY_NAME;

      await createGameDoc(
        id,
        slug,
        { ...values, isSample: false },
        { authorDisplayName: resolvedAuthor, role }
      );
      try {
        localStorage.setItem(PREVIEW_DISMISSED_KEY, 'true');
      } catch {
        // ignore storage restrictions
      }
      setPreviewDismissed(true);
      showToast(
        matchingCurated ? `Saved "${values.title}" to Firestore` : `Published "${values.title}"`,
        'success'
      );
      return {
        ...values,
        id,
        ownerId: user.uid,
        createdByUid: user.uid,
        authorDisplayName: resolvedAuthor,
        slug,
        isSample: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    },
    [canContribute, isOwner, role, user?.uid, authorDisplayName, firestoreGames, games, showToast]
  );

  const removeGame = useCallback(
    async (game: GameEntry) => {
      if (!canDeleteGame(role, user?.uid, game)) {
        throw new Error('You do not have permission to delete this review.');
      }

      const isCuratedEntry = CURATED_GAMES.some(
        (c) => c.id === game.id || c.slug.toLowerCase() === game.slug.toLowerCase()
      );
      if (isOwner && isCuratedEntry) {
        setDismissedCuratedSlugs((prev) => {
          const next = Array.from(new Set([...prev, game.slug.toLowerCase()]));
          try {
            localStorage.setItem(DISMISSED_CURATED_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      const inDb = firestoreGames.some((g) => g.id === game.id);
      if (inDb) {
        await deleteGameDocWithRevision(game, {
          editorDisplayName: authorDisplayName || DEFAULT_OWNER_DISPLAY_NAME,
        });
        if (isOwner && featuredGameId === game.id) {
          await saveFeaturedGameId('');
        }
        showToast(`Deleted "${game.title}"`, 'success');
      } else if (isOwner && isCuratedEntry) {
        showToast(`Removed "${game.title}"`, 'neutral');
      } else if (isOwner) {
        try {
          localStorage.setItem(PREVIEW_DISMISSED_KEY, 'true');
        } catch {
          // ignore
        }
        setPreviewDismissed(true);
        showToast('Removed sample preview entries.', 'neutral');
      }
    },
    [role, isOwner, user?.uid, authorDisplayName, firestoreGames, featuredGameId, showToast]
  );

  const removeAllSamples = useCallback(async () => {
    if (!isOwner) return;
    const sampleIds = firestoreGames.filter((g) => g.isSample).map((g) => g.id);
    if (sampleIds.length > 0) {
      await deleteAllSampleGameDocs(sampleIds);
      if (sampleIds.includes(featuredGameId)) {
        await saveFeaturedGameId('');
      }
    }
    try {
      localStorage.setItem(PREVIEW_DISMISSED_KEY, 'true');
    } catch {
      // ignore
    }
    setPreviewDismissed(true);
    showToast('All sample entries removed.', 'success');
  }, [isOwner, firestoreGames, featuredGameId, showToast]);

  const seedSamplesToDb = useCallback(async () => {
    if (!isOwner) return;
    await seedSampleGamesToFirestore(authorDisplayName || DEFAULT_OWNER_DISPLAY_NAME);
    try {
      localStorage.removeItem(PREVIEW_DISMISSED_KEY);
    } catch {
      // ignore
    }
    setPreviewDismissed(false);
    showToast('Saved 3 clearly marked sample games to Firestore.', 'success');
  }, [isOwner, authorDisplayName, showToast]);

  const syncCuratedGamesToDb = useCallback(async () => {
    if (!isOwner || unsyncedCuratedGames.length === 0) return;
    await batchImportGames(
      unsyncedCuratedGames.map((entry) => ({
        id: entry.id,
        slug: entry.slug,
        values: { ...entry, isSample: false },
        mode: 'create',
      })),
      authorDisplayName || DEFAULT_OWNER_DISPLAY_NAME
    );
    showToast(
      `Saved ${unsyncedCuratedGames.length} ${unsyncedCuratedGames.length === 1 ? 'game' : 'games'} to Firestore.`,
      'success'
    );
  }, [isOwner, unsyncedCuratedGames, authorDisplayName, showToast]);

  const chooseFeaturedGame = useCallback(
    async (gameId: string) => {
      if (!isOwner) return;
      await saveFeaturedGameId(gameId);
      showToast('Updated featured favourite game.', 'success');
    },
    [isOwner, showToast]
  );

  const importGamesBatch = useCallback(
    async (
      items: { id: string; slug: string; values: GameFormValues; mode: 'create' | 'update' }[]
    ) => {
      if (!canContribute) return;
      const safeItems = isOwner
        ? items
        : items.filter((item) => {
            if (item.mode === 'create') return true;
            const target = firestoreGames.find((g) => g.id === item.id);
            return Boolean(target && canEditGame(role, user?.uid, target));
          });
      if (safeItems.length === 0) {
        showToast('No permitted entries to import.', 'neutral');
        return;
      }
      await batchImportGames(safeItems, authorDisplayName || DEFAULT_OWNER_DISPLAY_NAME, role);
      try {
        localStorage.setItem(PREVIEW_DISMISSED_KEY, 'true');
      } catch {
        // ignore
      }
      setPreviewDismissed(true);
      showToast(
        `Imported ${safeItems.length} ${safeItems.length === 1 ? 'game' : 'games'} successfully.`,
        'success'
      );
    },
    [canContribute, isOwner, role, user?.uid, firestoreGames, authorDisplayName, showToast]
  );

  const value = useMemo<GamesContextValue>(
    () => ({
      games,
      firestoreGames,
      isUsingPreviewSamples,
      loading,
      dbError,
      featuredGame,
      featuredGameId,
      hasSampleEntries,
      unsyncedCuratedCount: unsyncedCuratedGames.length,
      showToast,
      dismissToast,
      canEditEntry,
      canDeleteEntry,
      editorState,
      openAddGame,
      openEditGame,
      openDuplicateGame,
      closeEditor,
      importExportOpen,
      setImportExportOpen,
      manageContributorsOpen,
      manageContributorsInitialTab,
      openManageContributors,
      closeManageContributors,
      saveGame,
      removeGame,
      removeAllSamples,
      seedSamplesToDb,
      syncCuratedGamesToDb,
      chooseFeaturedGame,
      importGamesBatch,
    }),
    [
      games,
      firestoreGames,
      isUsingPreviewSamples,
      loading,
      dbError,
      featuredGame,
      featuredGameId,
      hasSampleEntries,
      unsyncedCuratedGames.length,
      showToast,
      dismissToast,
      canEditEntry,
      canDeleteEntry,
      editorState,
      openAddGame,
      openEditGame,
      openDuplicateGame,
      closeEditor,
      importExportOpen,
      manageContributorsOpen,
      manageContributorsInitialTab,
      openManageContributors,
      closeManageContributors,
      saveGame,
      removeGame,
      removeAllSamples,
      seedSamplesToDb,
      syncCuratedGamesToDb,
      chooseFeaturedGame,
      importGamesBatch,
    ]
  );

  return <GamesContext.Provider value={value}>{children}</GamesContext.Provider>;
}

export function useGames(): GamesContextValue {
  const ctx = useContext(GamesContext);
  if (!ctx) {
    throw new Error('useGames must be used inside GamesProvider');
  }
  return ctx;
}
