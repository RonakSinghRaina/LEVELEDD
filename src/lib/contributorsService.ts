import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  BLUEPRINT_LIMITS,
  GAME_PLATFORMS,
  GAME_STATUSES,
  type ContributorRecord,
  type ContributorStatus,
  type GamePlatform,
  type GameStatus,
  type ReviewRevision,
  type ReviewRevisionSnapshot,
  type RevisionAction,
} from '../types/game';
import {
  DEFAULT_OWNER_DISPLAY_NAME,
  isValidEmailAddress,
  normalizeEmail,
  sanitizePublicDisplayName,
} from '../utils/contributorHelpers';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

const CONTRIBUTORS_COLLECTION = 'contributors';
const REVISIONS_COLLECTION = 'gameRevisions';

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
  return '';
}

export function deserializeContributor(docId: string, data: DocumentData): ContributorRecord {
  const status: ContributorStatus = data.status === 'revoked' ? 'revoked' : 'active';
  const email = typeof data.email === 'string' && data.email ? normalizeEmail(data.email) : normalizeEmail(docId);
  return {
    email,
    displayName: sanitizePublicDisplayName(
      typeof data.displayName === 'string' ? data.displayName : '',
      'Contributor'
    ),
    status,
    uid: typeof data.uid === 'string' ? data.uid : '',
    invitedByUid: typeof data.invitedByUid === 'string' ? data.invitedByUid : '',
    invitedAt: normalizeTimestamp(data.invitedAt) || new Date().toISOString(),
    joinedAt: normalizeTimestamp(data.joinedAt),
    updatedAt: normalizeTimestamp(data.updatedAt) || new Date().toISOString(),
  };
}

function deserializeRevisionSnapshot(raw: unknown): ReviewRevisionSnapshot {
  const s = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const platform: GamePlatform = GAME_PLATFORMS.includes(s.platform as GamePlatform)
    ? (s.platform as GamePlatform)
    : 'PC';
  const status: GameStatus = GAME_STATUSES.includes(s.status as GameStatus)
    ? (s.status as GameStatus)
    : 'Completed';
  return {
    title: typeof s.title === 'string' ? s.title : 'Untitled Game',
    slug: typeof s.slug === 'string' ? s.slug : 'game',
    status,
    rating: typeof s.rating === 'number' && Number.isFinite(s.rating) ? s.rating : null,
    hoursPlayed: typeof s.hoursPlayed === 'number' && Number.isFinite(s.hoursPlayed) ? s.hoursPlayed : null,
    platform,
    customPlatform: typeof s.customPlatform === 'string' ? s.customPlatform : '',
    overallThoughts: typeof s.overallThoughts === 'string' ? s.overallThoughts : '',
    liked: Array.isArray(s.liked) ? s.liked.filter((x): x is string => typeof x === 'string') : [],
    disliked: Array.isArray(s.disliked) ? s.disliked.filter((x): x is string => typeof x === 'string') : [],
    favoriteMoment: typeof s.favoriteMoment === 'string' ? s.favoriteMoment : '',
    isFavorite: Boolean(s.isFavorite),
    authorDisplayName: sanitizePublicDisplayName(
      typeof s.authorDisplayName === 'string' ? s.authorDisplayName : '',
      DEFAULT_OWNER_DISPLAY_NAME
    ),
  };
}

export function deserializeRevision(docId: string, data: DocumentData): ReviewRevision {
  const action: RevisionAction = data.action === 'delete' ? 'delete' : 'update';
  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    reviewId: typeof data.reviewId === 'string' ? data.reviewId : '',
    reviewTitle: typeof data.reviewTitle === 'string' ? data.reviewTitle : 'Untitled Game',
    reviewSlug: typeof data.reviewSlug === 'string' ? data.reviewSlug : 'game',
    action,
    editorUid: typeof data.editorUid === 'string' ? data.editorUid : '',
    editorDisplayName: sanitizePublicDisplayName(
      typeof data.editorDisplayName === 'string' ? data.editorDisplayName : '',
      DEFAULT_OWNER_DISPLAY_NAME
    ),
    previousData: deserializeRevisionSnapshot(data.previousData),
    revisedAt: normalizeTimestamp(data.revisedAt) || new Date().toISOString(),
  };
}

export async function fetchContributorByEmail(email: string): Promise<ContributorRecord | null> {
  const emailKey = normalizeEmail(email);
  if (!isValidEmailAddress(emailKey)) return null;
  const path = `${CONTRIBUTORS_COLLECTION}/${emailKey}`;
  try {
    const snap = await getDoc(doc(db, CONTRIBUTORS_COLLECTION, emailKey));
    if (!snap.exists()) return null;
    return deserializeContributor(snap.id, snap.data());
  } catch (error) {
    // Missing permission or non-existent record safely resolves to non-contributor
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeContributorByEmail(
  email: string,
  onData: (record: ContributorRecord | null) => void,
  onError: (error: Error) => void
): () => void {
  const emailKey = normalizeEmail(email);
  if (!isValidEmailAddress(emailKey)) {
    onData(null);
    return () => {};
  }
  const ref = doc(db, CONTRIBUTORS_COLLECTION, emailKey);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(deserializeContributor(snap.id, snap.data()));
    },
    (error) => {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: string }).code)
          : '';
      const msg = error instanceof Error ? error.message : String(error);
      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('insufficient permissions') ||
        msg.includes('PERMISSION_DENIED')
      ) {
        onData(null);
        return;
      }
      onError(error instanceof Error ? error : new Error(String(error)));
    }
  );
}

export async function claimContributorJoin(email: string, uid: string): Promise<void> {
  const emailKey = normalizeEmail(email);
  if (!isValidEmailAddress(emailKey) || !uid) return;
  try {
    await updateDoc(doc(db, CONTRIBUTORS_COLLECTION, emailKey), {
      uid: uid.slice(0, BLUEPRINT_LIMITS.idMaxLength),
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-fatal: contributor can still contribute even if join metadata claim already occurred
    console.warn('Could not record contributor first join timestamp:', error);
  }
}

export function subscribeContributors(
  onData: (contributors: ContributorRecord[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(collection(db, CONTRIBUTORS_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs
        .map((d) => deserializeContributor(d.id, d.data()))
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
          return b.invitedAt.localeCompare(a.invitedAt);
        });
      onData(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CONTRIBUTORS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function inviteContributor(
  rawEmail: string,
  rawDisplayName: string
): Promise<{ email: string; restored: boolean }> {
  const emailKey = normalizeEmail(rawEmail);
  if (!isValidEmailAddress(emailKey)) {
    throw new Error('Please enter a valid Google email address.');
  }
  const ownerUid = auth.currentUser?.uid;
  if (!ownerUid) {
    throw new Error('You must be signed in as the archive owner to invite contributors.');
  }
  const cleanName = sanitizePublicDisplayName(
    rawDisplayName,
    sanitizePublicDisplayName(emailKey, 'Contributor')
  ).slice(0, BLUEPRINT_LIMITS.authorDisplayNameMaxLength);

  const ref = doc(db, CONTRIBUTORS_COLLECTION, emailKey);
  const path = `${CONTRIBUTORS_COLLECTION}/${emailKey}`;

  try {
    await auth.currentUser?.getIdToken();
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: cleanName,
        status: 'active',
        updatedAt: serverTimestamp(),
      });
      return { email: emailKey, restored: true };
    }

    await setDoc(ref, {
      email: emailKey,
      displayName: cleanName,
      status: 'active',
      uid: '',
      invitedByUid: ownerUid,
      invitedAt: serverTimestamp(),
      joinedAt: null,
      updatedAt: serverTimestamp(),
    });
    return { email: emailKey, restored: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setContributorStatus(
  rawEmail: string,
  status: ContributorStatus
): Promise<void> {
  const emailKey = normalizeEmail(rawEmail);
  if (!isValidEmailAddress(emailKey)) {
    throw new Error('Invalid contributor email address.');
  }
  const path = `${CONTRIBUTORS_COLLECTION}/${emailKey}`;
  try {
    await auth.currentUser?.getIdToken();
    await updateDoc(doc(db, CONTRIBUTORS_COLLECTION, emailKey), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateContributorDisplayName(
  rawEmail: string,
  rawDisplayName: string
): Promise<void> {
  const emailKey = normalizeEmail(rawEmail);
  if (!isValidEmailAddress(emailKey)) {
    throw new Error('Invalid contributor email address.');
  }
  const cleanName = sanitizePublicDisplayName(rawDisplayName, '').trim();
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  const path = `${CONTRIBUTORS_COLLECTION}/${emailKey}`;
  try {
    await auth.currentUser?.getIdToken();
    await updateDoc(doc(db, CONTRIBUTORS_COLLECTION, emailKey), {
      displayName: cleanName.slice(0, BLUEPRINT_LIMITS.authorDisplayNameMaxLength),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeContributorRecord(rawEmail: string): Promise<void> {
  const emailKey = normalizeEmail(rawEmail);
  if (!isValidEmailAddress(emailKey)) {
    throw new Error('Invalid contributor email address.');
  }
  const path = `${CONTRIBUTORS_COLLECTION}/${emailKey}`;
  try {
    await auth.currentUser?.getIdToken();
    await deleteDoc(doc(db, CONTRIBUTORS_COLLECTION, emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeRecentRevisions(
  onData: (revisions: ReviewRevision[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(
    collection(db, REVISIONS_COLLECTION),
    orderBy('revisedAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => deserializeRevision(d.id, d.data()));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, REVISIONS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchRevisionsForReview(reviewId: string): Promise<ReviewRevision[]> {
  const path = REVISIONS_COLLECTION;
  try {
    const q = query(
      collection(db, REVISIONS_COLLECTION),
      where('reviewId', '==', reviewId),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => deserializeRevision(d.id, d.data()))
      .sort((a, b) => b.revisedAt.localeCompare(a.revisedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
