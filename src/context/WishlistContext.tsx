import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { GameEntry, GameStatus } from '../types/game';
import type { WishlistFormValues, WishlistItem, WishlistPriority } from '../types/wishlist';
import {
  createWishlistDoc,
  deleteWishlistDoc,
  generateWishlistId,
  reorderWishlistDocs,
  subscribeWishlist,
  updateWishlistDoc,
} from '../lib/wishlistService';
import {
  buildGameValuesFromWishlistItem,
  findDuplicateInCollection,
  sortWishlistItems,
} from '../utils/wishlistHelpers';
import { useAuth } from './AuthContext';
import { useGames } from './GamesContext';

interface WishlistEditorState {
  open: boolean;
  mode: 'create' | 'edit';
  targetItem: WishlistItem | null;
}

interface WishlistContextValue {
  items: WishlistItem[];
  loading: boolean;
  dbError: string | null;
  editorState: WishlistEditorState;
  transferTarget: WishlistItem | null;
  openAddWishlist: () => void;
  openEditWishlist: (item: WishlistItem) => void;
  closeWishlistEditor: () => void;
  openTransferModal: (item: WishlistItem) => void;
  closeTransferModal: () => void;
  saveWishlistItem: (values: WishlistFormValues, existingId?: string) => Promise<void>;
  removeWishlistItem: (item: WishlistItem) => Promise<void>;
  changeWishlistPriority: (item: WishlistItem, priority: WishlistPriority) => Promise<void>;
  moveWishlistOrder: (itemId: string, direction: 'up' | 'down') => Promise<void>;
  transferToCollection: (
    item: WishlistItem,
    status: GameStatus,
    overrideDuplicate?: boolean
  ) => Promise<{ transferred: boolean; duplicateGame?: GameEntry; createdGame?: GameEntry }>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { canContribute } = useAuth();
  const { games, saveGame, showToast } = useGames();

  const [rawItems, setRawItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<WishlistEditorState>({
    open: false,
    mode: 'create',
    targetItem: null,
  });
  const [transferTarget, setTransferTarget] = useState<WishlistItem | null>(null);

  useEffect(() => {
    setLoading(true);
    const unsub = subscribeWishlist(
      (docs) => {
        setRawItems(docs);
        setLoading(false);
        setDbError(null);
      },
      (err) => {
        setLoading(false);
        setDbError(
          err.message.includes('offline')
            ? 'Unable to reach Cloud Firestore right now.'
            : 'Could not load Want to Play list from Firestore.'
        );
      }
    );
    return () => unsub();
  }, []);

  const items = useMemo(() => sortWishlistItems(rawItems, 'manual'), [rawItems]);

  const openAddWishlist = useCallback(() => {
    if (!canContribute) return;
    setEditorState({ open: true, mode: 'create', targetItem: null });
  }, [canContribute]);

  const openEditWishlist = useCallback(
    (item: WishlistItem) => {
      if (!canContribute) return;
      setEditorState({ open: true, mode: 'edit', targetItem: item });
    },
    [canContribute]
  );

  const closeWishlistEditor = useCallback(() => {
    setEditorState((prev) => ({ ...prev, open: false }));
  }, []);

  const openTransferModal = useCallback(
    (item: WishlistItem) => {
      if (!canContribute) return;
      setTransferTarget(item);
    },
    [canContribute]
  );

  const closeTransferModal = useCallback(() => {
    setTransferTarget(null);
  }, []);

  const saveWishlistItem = useCallback(
    async (values: WishlistFormValues, existingId?: string) => {
      if (!canContribute) {
        throw new Error('Please sign in with an approved account to edit Want to Play.');
      }
      if (existingId) {
        const existing = rawItems.find((i) => i.id === existingId);
        const order = existing?.order ?? 0;
        await updateWishlistDoc(existingId, values, order);
        showToast(`Updated "${values.title}" in Want to Play`, 'success');
        return;
      }
      const nextOrder =
        rawItems.length > 0 ? Math.max(...rawItems.map((i) => i.order)) + 1 : 0;
      const id = generateWishlistId(values.title);
      await createWishlistDoc(id, values, nextOrder);
      showToast(`Added "${values.title}" to Want to Play`, 'success');
    },
    [canContribute, rawItems, showToast]
  );

  const removeWishlistItem = useCallback(
    async (item: WishlistItem) => {
      if (!canContribute) {
        throw new Error('Please sign in with an approved account to remove Want to Play items.');
      }
      await deleteWishlistDoc(item.id);
      showToast(`Removed "${item.title}" from Want to Play`, 'neutral');
    },
    [canContribute, showToast]
  );

  const changeWishlistPriority = useCallback(
    async (item: WishlistItem, priority: WishlistPriority) => {
      if (!canContribute || item.priority === priority) return;
      await updateWishlistDoc(item.id, { ...item, priority }, item.order);
      showToast(`Priority for "${item.title}" set to ${priority}`, 'success');
    },
    [canContribute, showToast]
  );

  const moveWishlistOrder = useCallback(
    async (itemId: string, direction: 'up' | 'down') => {
      if (!canContribute) return;
      const ordered = [...items];
      const idx = ordered.findIndex((i) => i.id === itemId);
      if (idx < 0) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= ordered.length) return;

      const copy = [...ordered];
      const [moved] = copy.splice(idx, 1);
      copy.splice(swapIdx, 0, moved);

      const updates = copy
        .map((entry, newOrder) => ({ id: entry.id, order: newOrder, prevOrder: entry.order }))
        .filter((u) => u.order !== u.prevOrder)
        .map(({ id, order }) => ({ id, order }));

      if (updates.length > 0) {
        await reorderWishlistDocs(updates);
      }
    },
    [canContribute, items]
  );

  const transferToCollection = useCallback(
    async (
      item: WishlistItem,
      status: GameStatus,
      overrideDuplicate = false
    ): Promise<{ transferred: boolean; duplicateGame?: GameEntry; createdGame?: GameEntry }> => {
      if (!canContribute) {
        throw new Error('Please sign in with an approved account to move games into the collection.');
      }

      const duplicate = findDuplicateInCollection(item, games);
      if (duplicate && !overrideDuplicate) {
        return { transferred: false, duplicateGame: duplicate };
      }

      if (duplicate && overrideDuplicate) {
        // Already exists in collection; remove from wishlist cleanly without creating duplicate
        await deleteWishlistDoc(item.id);
        showToast(`"${item.title}" is already in the collection — removed from Want to Play.`, 'neutral');
        return { transferred: true, duplicateGame: duplicate };
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const gameValues = buildGameValuesFromWishlistItem(item, status, todayIso);

      // Step 1: Create in main played collection first
      const createdGame = await saveGame(gameValues);

      // Step 2: Only after successful creation, remove from Want to Play
      await deleteWishlistDoc(item.id);
      showToast(`Moved "${item.title}" into the collection (${status})`, 'success');
      return { transferred: true, createdGame };
    },
    [canContribute, games, saveGame, showToast]
  );

  return (
    <WishlistContext.Provider
      value={{
        items,
        loading,
        dbError,
        editorState,
        transferTarget,
        openAddWishlist,
        openEditWishlist,
        closeWishlistEditor,
        openTransferModal,
        closeTransferModal,
        saveWishlistItem,
        removeWishlistItem,
        changeWishlistPriority,
        moveWishlistOrder,
        transferToCollection,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used inside WishlistProvider');
  }
  return ctx;
}
