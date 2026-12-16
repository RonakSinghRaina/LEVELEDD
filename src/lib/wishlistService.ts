import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { GAME_PLATFORMS, type GamePlatform } from '../types/game';
import {
  WISHLIST_LIMITS,
  WISHLIST_PRIORITIES,
  type WishlistFormValues,
  type WishlistItem,
  type WishlistPriority,
} from '../types/wishlist';
import { buildWishlistFirestorePayload } from '../utils/firestorePayloads';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const WISHLIST_COLLECTION = 'wishlist';

function normalizeTimestamp(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (
    val &&
    typeof val === 'object' &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function deserializeWishlistItem(docId: string, data: DocumentData): WishlistItem {
  const platform: GamePlatform | '' =
    typeof data.platform === 'string' && GAME_PLATFORMS.includes(data.platform as GamePlatform)
      ? (data.platform as GamePlatform)
      : '';
  const priority: WishlistPriority = WISHLIST_PRIORITIES.includes(data.priority)
    ? data.priority
    : 'Medium';

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    ownerId: typeof data.ownerId === 'string' && data.ownerId ? data.ownerId : undefined,
    title: typeof data.title === 'string' ? data.title : 'Untitled Game',
    coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : '',
    developer: typeof data.developer === 'string' ? data.developer : '',
    genres: Array.isArray(data.genres)
      ? data.genres.filter((g): g is string => typeof g === 'string')
      : [],
    releaseYear:
      typeof data.releaseYear === 'number' && Number.isFinite(data.releaseYear)
        ? data.releaseYear
        : null,
    expectedReleaseDate:
      typeof data.expectedReleaseDate === 'string' ? data.expectedReleaseDate : '',
    platform,
    customPlatform: typeof data.customPlatform === 'string' ? data.customPlatform : '',
    priority,
    note: typeof data.note === 'string' ? data.note : '',
    dateAdded:
      typeof data.dateAdded === 'string' && data.dateAdded
        ? data.dateAdded
        : new Date().toISOString().slice(0, 10),
    order:
      typeof data.order === 'number' && Number.isFinite(data.order) ? data.order : 0,
    createdAt: normalizeTimestamp(data.createdAt),
    updatedAt: normalizeTimestamp(data.updatedAt),
  };
}

function buildWishlistPayload(
  id: string,
  values: WishlistFormValues,
  order: number,
  isCreate: boolean
): Record<string, unknown> {
  return buildWishlistFirestorePayload(id, values, order, isCreate, {
    actorUid: auth.currentUser?.uid || '',
    serverTimestampValue: serverTimestamp(),
  });
}

export function generateWishlistId(title: string): string {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'wish';
  const rand = Math.random().toString(36).slice(2, 8);
  return `wish-${base}-${rand}`;
}

export function subscribeWishlist(
  onData: (items: WishlistItem[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(collection(db, WISHLIST_COLLECTION), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => deserializeWishlistItem(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, WISHLIST_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

async function commitWishlistWithTokenRetry<T>(operation: () => Promise<T>): Promise<T> {
  if (auth.currentUser) {
    await auth.currentUser.getIdToken();
  }
  try {
    return await operation();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code: string }).code)
        : '';
    const msg = error instanceof Error ? error.message : String(error);
    const isPermissionDenied =
      code === 'permission-denied' ||
      msg.toLowerCase().includes('insufficient permissions') ||
      msg.includes('PERMISSION_DENIED');

    if (isPermissionDenied && auth.currentUser) {
      await auth.currentUser.getIdToken(true);
      return await operation();
    }
    throw error;
  }
}

export async function createWishlistDoc(
  id: string,
  values: WishlistFormValues,
  order: number
): Promise<void> {
  const path = `${WISHLIST_COLLECTION}/${id}`;
  const payload = buildWishlistPayload(id, values, order, true);
  try {
    await commitWishlistWithTokenRetry(() => setDoc(doc(db, WISHLIST_COLLECTION, id), payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWishlistDoc(
  id: string,
  values: WishlistFormValues,
  order: number
): Promise<void> {
  const path = `${WISHLIST_COLLECTION}/${id}`;
  const payload = buildWishlistPayload(id, values, order, false);
  try {
    await commitWishlistWithTokenRetry(() => updateDoc(doc(db, WISHLIST_COLLECTION, id), payload));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWishlistDoc(id: string): Promise<void> {
  const path = `${WISHLIST_COLLECTION}/${id}`;
  try {
    await commitWishlistWithTokenRetry(() => deleteDoc(doc(db, WISHLIST_COLLECTION, id)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reorderWishlistDocs(orderedIds: { id: string; order: number }[]): Promise<void> {
  if (orderedIds.length === 0) return;
  try {
    await commitWishlistWithTokenRetry(async () => {
      const batch = writeBatch(db);
      for (const entry of orderedIds) {
        batch.update(doc(db, WISHLIST_COLLECTION, entry.id), {
          order: Math.min(WISHLIST_LIMITS.maxOrder, Math.max(0, Math.round(entry.order))),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, WISHLIST_COLLECTION);
  }
}
