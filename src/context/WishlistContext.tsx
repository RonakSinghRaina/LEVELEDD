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
  canDeleteWishlistItem,
  canEditWishlistItem,
} from '../utils/contributorHelpers';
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
  canEditWishlistEntry: (item: WishlistItem) => boolean;
  canDeleteWishlistEntry: (item: WishlistItem) => boolean;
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
  const { user, role, isOwner, canContribute } = useAuth();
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
    if (!canContribute) {
      setEditorState((prev) => (prev.open ? { ...prev, open: false, targetItem: null } : prev));
      setTransferTarget(null);
    }
  }, [canContribute]);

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

  const canEditWishlistEntry = useCallback(
    (item: WishlistItem) => canEditWishlistItem(role, user?.uid, item),
    [role, user?.uid]
  );

  const canDeleteWishlistEntry = useCallback(
    (item: WishlistItem) => canDeleteWishlistItem(role, user?.uid, item),
    [role, user?.uid]
  );

  const openAddWishlist = useCallback(() => {
    if (!canContribute) return;
    setEditorState({ open: true, mode: 'create', targetItem: null });
  }, [canContribute]);

  const openEditWishlist = useCallback(
    (item: WishlistItem) => {
      if (!canEditWishlistItem(role, user?.uid, item)) return;
      setEditorState({ open: true, mode: 'edit', targetItem: item });
    },
    [role, user?.uid]
  );

  const closeWishlistEditor = useCallback(() => {
    setEditorState((prev) => ({ ...prev, open: false }));
  }, []);

  const openTransferModal = useCallback(
    (item: WishlistItem) => {
      if (!canDeleteWishlistItem(role, user?.uid, item)) return;
      setTransferTarget(item);
    },
    [role, user?.uid]
  );

  const closeTransferModal = useCallback(() => {
    setTransferTarget(null);
  }, []);

  const saveWishlistItem = useCallback(
    async (values: WishlistFormValues, existingId?: string) => {
      if (!canContribute || !user?.uid) {
        throw new Error('Please sign in with an approved account to edit Want to Play.');
      }
      if (existingId) {
        const existing = rawItems.find((i) => i.id === existingId);
        if (existing && !canEditWishlistItem(role, user.uid, existing)) {
          throw new Error('You can only edit Want to Play entries that you added.');
        }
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
    [canContribute, role, user?.uid, rawItems, showToast]
  );

  const removeWishlistItem = useCallback(
    async (item: WishlistItem) => {
      if (!canDeleteWishlistItem(role, user?.uid, item)) {
        throw new Error('You can only remove Want to Play entries that you added.');
      }
      await deleteWishlistDoc(item.id);
      showToast(`Removed "${item.title}" from Want to Play`, 'neutral');
    },
    [role, user?.uid, showToast]
  );

  const changeWishlistPriority = useCallback(
    async (item: WishlistItem, priority: WishlistPriority) => {
      if (!canEditWishlistItem(role, user?.uid, item) || item.priority === priority) return;
      await updateWishlistDoc(item.id, { ...item, priority }, item.order);
      showToast(`Priority for "${item.title}" set to ${priority}`, 'success');
    },
    [role, user?.uid, showToast]
  );

  const moveWishlistOrder = useCallback(
    async (itemId: string, direction: 'up' | 'down') => {
      if (!canContribute || !user?.uid) return;
      const ordered = [...items];
      const idx = ordered.findIndex((i) => i.id === itemId);
      if (idx < 0) return;
      const target = ordered[idx];
      if (!canEditWishlistItem(role, user.uid, target)) return;

      if (isOwner) {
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
        return;
      }

      // Contributors can only reorder among their own wishlist entries so no cross-owner
      // documents are touched in the Firestore batch write.
      let swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      while (swapIdx >= 0 && swapIdx < ordered.length) {
        if (canEditWishlistItem(role, user.uid, ordered[swapIdx])) {
          break;
        }
        swapIdx += direction === 'up' ? -1 : 1;
      }
      if (swapIdx < 0 || swapIdx >= ordered.length) return;

      const partner = ordered[swapIdx];
      let nextTargetOrder = partner.order;
      let nextPartnerOrder = target.order;
      if (nextTargetOrder === nextPartnerOrder) {
        if (direction === 'up') {
          nextTargetOrder = Math.max(0, partner.order);
          nextPartnerOrder = partner.order + 1;
        } else {
          nextPartnerOrder = Math.max(0, target.order);
          nextTargetOrder = target.order + 1;
        }
      }

      await reorderWishlistDocs([
        { id: target.id, order: nextTargetOrder },
        { id: partner.id, order: nextPartnerOrder },
      ]);
    },
    [canContribute, isOwner, role, user?.uid, items]
  );

  const transferToCollection = useCallback(
    async (
      item: WishlistItem,
      status: GameStatus,
      overrideDuplicate = false
    ): Promise<{ transferred: boolean; duplicateGame?: GameEntry; createdGame?: GameEntry }> => {
      if (!canDeleteWishlistItem(role, user?.uid, item)) {
        throw new Error('You can only transfer Want to Play entries that you added.');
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
    [role, user?.uid, games, saveGame, showToast]
  );

  const value = useMemo<WishlistContextValue>(
    () => ({
      items,
      loading,
      dbError,
      editorState,
      transferTarget,
      canEditWishlistEntry,
      canDeleteWishlistEntry,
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
    }),
    [
      items,
      loading,
      dbError,
      editorState,
      transferTarget,
      canEditWishlistEntry,
      canDeleteWishlistEntry,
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
    ]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used inside WishlistProvider');
  }
  return ctx;
}
