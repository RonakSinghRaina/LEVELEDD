export const GAME_PLATFORMS = [
  'PC',
  'PlayStation',
  'Xbox',
  'Nintendo Switch',
  'Mobile',
  'Custom',
] as const;

export type GamePlatform = (typeof GAME_PLATFORMS)[number];

export const GAME_STATUSES = [
  'Completed',
  'Playing',
  'Dropped',
  'Replaying',
] as const;

export type GameStatus = (typeof GAME_STATUSES)[number];

export const REPLAY_VALUES = ['Low', 'Medium', 'High'] as const;
export type ReplayValue = (typeof REPLAY_VALUES)[number];

export interface CategoryRatings {
  story: number | null;
  gameplay: number | null;
  graphics: number | null;
  soundtrack: number | null;
  worldBuilding: number | null;
}

export interface SpoilerSettings {
  wholeReview: boolean;
  overallThoughts: boolean;
  liked: boolean;
  disliked: boolean;
  favoriteMoment: boolean;
}

export type UserRole = 'owner' | 'contributor' | 'visitor';

export type ContributorStatus = 'active' | 'revoked';

export interface ContributorRecord {
  email: string;
  displayName: string;
  status: ContributorStatus;
  uid: string;
  invitedByUid: string;
  invitedAt: string;
  joinedAt: string;
  updatedAt: string;
}

export type RevisionAction = 'update' | 'delete';

export interface ReviewRevisionSnapshot {
  title: string;
  slug: string;
  status: GameStatus;
  rating: number | null;
  hoursPlayed: number | null;
  platform: GamePlatform;
  customPlatform: string;
  overallThoughts: string;
  liked: string[];
  disliked: string[];
  favoriteMoment: string;
  isFavorite: boolean;
  authorDisplayName: string;
}

export interface ReviewRevision {
  id: string;
  reviewId: string;
  reviewTitle: string;
  reviewSlug: string;
  action: RevisionAction;
  editorUid: string;
  editorDisplayName: string;
  previousData: ReviewRevisionSnapshot;
  revisedAt: string;
}

export interface GameEntry {
  id: string;
  ownerId?: string;
  createdByUid?: string;
  authorDisplayName?: string;
  slug: string;
  title: string;
  coverUrl: string;
  bannerUrl: string;
  platform: GamePlatform;
  customPlatform: string;
  genres: string[];
  releaseYear: number;
  status: GameStatus;
  rating: number | null;
  hoursPlayed: number | null;
  dateStarted: string;
  dateFinished: string;
  liked: string[];
  disliked: string[];
  overallThoughts: string;
  isFavorite: boolean;
  developer: string;
  franchise: string;
  playthroughs: number | null;
  favoriteMoment: string;
  personalTags: string[];
  replayValue: ReplayValue | '';
  screenshots: string[];
  categoryRatings: CategoryRatings;
  spoilers: SpoilerSettings;
  isSample: boolean;
  createdAt: string; // ISO string normalized from Firestore Timestamp
  updatedAt: string; // ISO string normalized from Firestore Timestamp
}

export type GameFormValues = Omit<
  GameEntry,
  'id' | 'ownerId' | 'createdByUid' | 'authorDisplayName' | 'slug' | 'createdAt' | 'updatedAt'
> & {
  slug?: string;
};

export type SortOption =
  | 'rating-desc'
  | 'rating-asc'
  | 'finished-desc'
  | 'finished-asc'
  | 'title-asc'
  | 'title-desc';

export type CollectionViewMode = 'grid' | 'list';

export interface GameFilterState {
  search: string;
  platform: string;
  genre: string;
  status: string;
  author?: string;
  sortBy: SortOption;
}

export interface RankedGame {
  game: GameEntry;
  rank: number;
  isTied: boolean;
}

export interface NamedMetric {
  name: string;
  count: number;
  averageRating: number | null;
}

export interface YearMetric {
  year: string;
  count: number;
}

export interface RatingBucket {
  label: string;
  score: number;
  count: number;
}

export interface CollectionStats {
  totalGames: number;
  ratedCount: number;
  unratedCount: number;
  averageRating: number | null;
  totalHoursPlayed: number;
  completedCount: number;
  playingCount: number;
  droppedCount: number;
  replayingCount: number;
  highestRatedGames: GameEntry[];
  mostPlayedPlatform: NamedMetric | null;
  mostCommonGenre: NamedMetric | null;
  ratingDistribution: RatingBucket[];
  genreMetrics: NamedMetric[];
  platformMetrics: NamedMetric[];
  completedPerYear: YearMetric[];
}

export interface RawgSearchResult {
  rawgId: number;
  title: string;
  released: string;
  releaseYear: number | null;
  backgroundImage: string;
  genres: string[];
  platforms: string[];
  shortScreenshots: string[];
}

export interface ImportConflict {
  incoming: GameEntry;
  existing: GameEntry;
  reason: 'id' | 'slug' | 'title';
}

export interface ImportAnalysis {
  validGames: GameEntry[];
  invalidEntries: { index: number; reason: string }[];
  conflicts: ImportConflict[];
  newGames: GameEntry[];
}

/**
 * Verbatim validation constants synchronized with firebase-blueprint.json & firestore.rules
 */
export const BLUEPRINT_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  slugMaxLength: 120,
  slugPattern: /^[a-z0-9-]+$/,
  titleMaxLength: 160,
  authorDisplayNameMaxLength: 80,
  emailMaxLength: 128,
  urlMaxLength: 2000,
  customPlatformMaxLength: 60,
  developerMaxLength: 120,
  franchiseMaxLength: 120,
  dateMaxLength: 20,
  overallThoughtsMaxLength: 4000,
  favoriteMomentMaxLength: 2000,
  bulletMaxLength: 500,
  maxGenres: 10,
  maxLiked: 15,
  maxDisliked: 15,
  maxPersonalTags: 15,
  maxScreenshots: 5,
  minYear: 1970,
  maxYear: 2035,
  maxHours: 100000,
  maxPlaythroughs: 100,
} as const;

export const SUGGESTED_GENRES = [
  'Action-Adventure',
  'RPG',
  'Action RPG',
  'Metroidvania',
  'Open World',
  'Soulslike',
  'Indie',
  'Story-Driven',
  'Survival Horror',
  'Platformer',
  'Strategy',
  'FPS',
  'Stealth',
  'Puzzle',
  'Sci-Fi',
  'Fantasy',
  'Racing',
  'Simulation',
] as const;

export const SUGGESTED_PERSONAL_TAGS = [
  'Atmospheric',
  'Emotional',
  'Challenging',
  'Relaxing',
  'Story-driven',
  'Open World',
  'Replayable',
  'Masterpiece',
  'Unforgettable Soundtrack',
  'Slow Burn',
  'Cozy',
  'Visually Stunning',
] as const;
