import {
  BLUEPRINT_LIMITS,
  type ContributorStatus,
  type GameEntry,
  type ReviewRevisionSnapshot,
  type UserRole,
} from '../types/game';

export const DEFAULT_OWNER_EMAIL = 'ronaksingh3024@gmail.com';
export const DEFAULT_OWNER_DISPLAY_NAME = 'Ronak';

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export function normalizeEmail(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function isValidEmailAddress(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  return (
    normalized.length >= 5 &&
    normalized.length <= 128 &&
    EMAIL_PATTERN.test(normalized)
  );
}

/**
 * Ensures public-facing author names never accidentally expose an email address.
 */
export function sanitizePublicDisplayName(
  raw: string | null | undefined,
  fallback: string = DEFAULT_OWNER_DISPLAY_NAME
): string {
  const cleaned = (raw || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  if (cleaned.includes('@')) {
    const localPart = cleaned.split('@')[0]?.replace(/[._-]+/g, ' ').trim();
    if (!localPart) return fallback;
    const titled = localPart
      .split(/\s+/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
    return titled.slice(0, 80) || fallback;
  }
  return cleaned.slice(0, 80);
}

export function resolveUserRole(params: {
  email: string | null | undefined;
  emailVerified: boolean;
  ownerEmail: string;
  contributorStatus: ContributorStatus | null;
}): UserRole {
  const normalizedEmail = normalizeEmail(params.email);
  const normalizedOwner = normalizeEmail(params.ownerEmail || DEFAULT_OWNER_EMAIL);
  if (!normalizedEmail || !params.emailVerified) {
    return 'visitor';
  }
  if (normalizedEmail === normalizedOwner) {
    return 'owner';
  }
  if (params.contributorStatus === 'active') {
    return 'contributor';
  }
  return 'visitor';
}

export function getGameOwnerUid(game: Pick<GameEntry, 'createdByUid' | 'ownerId'>): string {
  return (game.createdByUid || game.ownerId || '').trim();
}

export function getGameAuthorLabel(
  game: Pick<GameEntry, 'authorDisplayName' | 'createdByUid' | 'ownerId'>,
  ownerDisplayName: string = DEFAULT_OWNER_DISPLAY_NAME
): string {
  if (game.authorDisplayName && game.authorDisplayName.trim()) {
    return sanitizePublicDisplayName(game.authorDisplayName, ownerDisplayName);
  }
  return sanitizePublicDisplayName(ownerDisplayName, DEFAULT_OWNER_DISPLAY_NAME);
}

export function canEditGame(
  role: UserRole,
  userUid: string | null | undefined,
  game: Pick<GameEntry, 'createdByUid' | 'ownerId'>
): boolean {
  if (role === 'owner') return true;
  if (role === 'contributor' && userUid) {
    const ownerUid = getGameOwnerUid(game);
    return Boolean(ownerUid && ownerUid === userUid);
  }
  return false;
}

export function canDeleteGame(
  role: UserRole,
  userUid: string | null | undefined,
  game: Pick<GameEntry, 'createdByUid' | 'ownerId'>
): boolean {
  return canEditGame(role, userUid, game);
}

export function getWishlistOwnerUid(item: { ownerId?: string }): string {
  return (item.ownerId || '').trim();
}

export function canEditWishlistItem(
  role: UserRole,
  userUid: string | null | undefined,
  item: { ownerId?: string }
): boolean {
  if (role === 'owner') return true;
  if (role === 'contributor' && userUid) {
    const ownerUid = getWishlistOwnerUid(item);
    return Boolean(ownerUid && ownerUid === userUid);
  }
  return false;
}

export function canDeleteWishlistItem(
  role: UserRole,
  userUid: string | null | undefined,
  item: { ownerId?: string }
): boolean {
  return canEditWishlistItem(role, userUid, item);
}

export interface NavbarAuthControlState {
  showAddReview: boolean;
  showSignOut: boolean;
  showSignIn: boolean;
}

export function resolveNavbarAuthControls(params: {
  isSignedIn: boolean;
  canContribute: boolean;
}): NavbarAuthControlState {
  return {
    showAddReview: params.isSignedIn && params.canContribute,
    showSignOut: params.isSignedIn,
    showSignIn: !params.isSignedIn,
  };
}

export interface AuthorFilterOption {
  value: string;
  label: string;
  count: number;
}

export function getAuthorFilterOptions(
  games: GameEntry[],
  ownerDisplayName: string = DEFAULT_OWNER_DISPLAY_NAME
): AuthorFilterOption[] {
  const counts = new Map<string, { label: string; count: number }>();
  for (const game of games) {
    const label = getGameAuthorLabel(game, ownerDisplayName);
    const key = label.toLowerCase();
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { label, count: 1 });
    }
  }

  return Array.from(counts.values())
    .map((entry) => ({
      value: entry.label,
      label: entry.label,
      count: entry.count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function filterGamesByAuthor(
  games: GameEntry[],
  authorFilter: string | undefined,
  ownerDisplayName: string = DEFAULT_OWNER_DISPLAY_NAME
): GameEntry[] {
  if (!authorFilter || authorFilter === 'All') return games;
  const target = authorFilter.trim().toLowerCase();
  return games.filter(
    (game) => getGameAuthorLabel(game, ownerDisplayName).toLowerCase() === target
  );
}

export function sanitizeSlugForRules(rawSlug: string | undefined, fallbackTitle: string): string {
  const candidate = (rawSlug || '').trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.slugMaxLength);
  if (candidate && BLUEPRINT_LIMITS.slugPattern.test(candidate)) {
    return candidate;
  }
  const derived = fallbackTitle
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLUEPRINT_LIMITS.slugMaxLength);
  return derived || 'game';
}

export function buildRevisionSnapshot(
  game: GameEntry,
  ownerDisplayName: string = DEFAULT_OWNER_DISPLAY_NAME
): ReviewRevisionSnapshot {
  const rawRating =
    typeof game.rating === 'number' && Number.isFinite(game.rating)
      ? Math.min(10, Math.max(0, Math.round(game.rating * 2) / 2))
      : null;
  const rawHours =
    typeof game.hoursPlayed === 'number' && Number.isFinite(game.hoursPlayed)
      ? Math.min(BLUEPRINT_LIMITS.maxHours, Math.max(0, game.hoursPlayed))
      : null;

  return {
    title: game.title.trim().slice(0, BLUEPRINT_LIMITS.titleMaxLength) || 'Untitled Game',
    slug: sanitizeSlugForRules(game.slug, game.title),
    status: game.status,
    rating: rawRating,
    hoursPlayed: rawHours,
    platform: game.platform,
    customPlatform: game.customPlatform.trim().slice(0, BLUEPRINT_LIMITS.customPlatformMaxLength),
    overallThoughts: game.overallThoughts.trim().slice(0, BLUEPRINT_LIMITS.overallThoughtsMaxLength),
    liked: game.liked
      .slice(0, BLUEPRINT_LIMITS.maxLiked)
      .map((s) => s.trim().slice(0, BLUEPRINT_LIMITS.bulletMaxLength))
      .filter(Boolean),
    disliked: game.disliked
      .slice(0, BLUEPRINT_LIMITS.maxDisliked)
      .map((s) => s.trim().slice(0, BLUEPRINT_LIMITS.bulletMaxLength))
      .filter(Boolean),
    favoriteMoment: game.favoriteMoment.trim().slice(0, BLUEPRINT_LIMITS.favoriteMomentMaxLength),
    isFavorite: Boolean(game.isFavorite),
    authorDisplayName: getGameAuthorLabel(game, ownerDisplayName),
  };
}

export function summarizeRevisionChanges(
  previous: ReviewRevisionSnapshot,
  current: GameEntry | null
): string[] {
  if (!current) {
    return ['Entry was deleted from the archive'];
  }
  const changes: string[] = [];
  if (previous.title !== current.title) {
    changes.push(`Title: "${previous.title}" → "${current.title}"`);
  }
  if (previous.rating !== current.rating) {
    changes.push(
      `Rating: ${previous.rating !== null ? previous.rating : 'Unrated'} → ${current.rating !== null ? current.rating : 'Unrated'}`
    );
  }
  if (previous.status !== current.status) {
    changes.push(`Status: ${previous.status} → ${current.status}`);
  }
  if (previous.hoursPlayed !== current.hoursPlayed) {
    changes.push(
      `Hours: ${previous.hoursPlayed ?? '—'} → ${current.hoursPlayed ?? '—'}`
    );
  }
  if (previous.overallThoughts !== current.overallThoughts) {
    changes.push('Updated overall thoughts');
  }
  if (previous.liked.join('|') !== current.liked.join('|')) {
    changes.push('Updated highlights');
  }
  if (previous.disliked.join('|') !== current.disliked.join('|')) {
    changes.push('Updated criticisms');
  }
  if (previous.favoriteMoment !== current.favoriteMoment) {
    changes.push('Updated favourite moment');
  }
  if (previous.isFavorite !== current.isFavorite) {
    changes.push(current.isFavorite ? 'Marked as favourite' : 'Removed favourite mark');
  }
  return changes.length > 0 ? changes : ['Updated metadata or artwork'];
}

export function generateRevisionId(reviewId: string): string {
  const safeBase = reviewId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'review';
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `rev-${safeBase}-${stamp}-${rand}`.slice(0, BLUEPRINT_LIMITS.idMaxLength);
}

interface ParsedFirestoreErr {
  error?: unknown;
  operationType?: unknown;
  path?: unknown;
  authInfo?: {
    email?: unknown;
    emailVerified?: unknown;
  };
}

/**
 * Formats Firestore SDK & handleFirestoreError JSON messages into actionable plain-English errors
 * that preserve which operation/collection failed and which signed-in email was used.
 */
export function formatFirestoreActionError(
  err: unknown,
  fallback: string,
  currentUserEmail?: string | null
): string {
  if (!(err instanceof Error)) {
    return typeof err === 'string' && err.trim() ? err.trim() : fallback;
  }

  let rawMessage = err.message || fallback;
  let operationType = '';
  let collectionName = '';
  let email = normalizeEmail(currentUserEmail);
  let emailVerified: boolean | null = null;

  try {
    const parsed = JSON.parse(err.message) as ParsedFirestoreErr;
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        rawMessage = parsed.error.trim();
      }
      if (typeof parsed.operationType === 'string') {
        operationType = parsed.operationType.trim().toLowerCase();
      }
      if (typeof parsed.path === 'string' && parsed.path.trim()) {
        collectionName = parsed.path.trim().split('/')[0] || '';
      }
      if (parsed.authInfo && typeof parsed.authInfo === 'object') {
        if (typeof parsed.authInfo.email === 'string' && parsed.authInfo.email.trim()) {
          email = normalizeEmail(parsed.authInfo.email);
        }
        if (typeof parsed.authInfo.emailVerified === 'boolean') {
          emailVerified = parsed.authInfo.emailVerified;
        }
      }
    }
  } catch {
    // err.message is plain text
  }

  const lower = rawMessage.toLowerCase();
  const isPermissionError =
    lower.includes('insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission_denied');

  if (isPermissionError) {
    if (emailVerified === false) {
      return 'Your Google account email is not verified. Please verify your email and sign in again.';
    }
    const opLabel = operationType || 'save';
    const targetLabel = collectionName ? ` in "${collectionName}"` : '';
    const accountLabel = email ? ` as ${email}` : '';
    return `Permission denied while trying to ${opLabel}${targetLabel}${accountLabel}. Confirm this email is Active in Manage Contributors and push/deploy the latest code and Firestore rules.`;
  }

  return rawMessage || fallback;
}
