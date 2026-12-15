import type { GamePlatform } from './game';

export const WISHLIST_PRIORITIES = ['High', 'Medium', 'Low'] as const;
export type WishlistPriority = (typeof WISHLIST_PRIORITIES)[number];

export interface WishlistItem {
  id: string;
  ownerId?: string;
  title: string;
  coverUrl: string;
  developer: string;
  genres: string[];
  releaseYear: number | null;
  expectedReleaseDate: string;
  platform: GamePlatform | '';
  customPlatform: string;
  priority: WishlistPriority;
  note: string;
  dateAdded: string; // YYYY-MM-DD
  order: number;
  createdAt: string; // ISO string normalized from Firestore Timestamp
  updatedAt: string; // ISO string normalized from Firestore Timestamp
}

export type WishlistFormValues = Omit<
  WishlistItem,
  'id' | 'ownerId' | 'order' | 'createdAt' | 'updatedAt'
> & {
  order?: number;
};

export type WishlistViewMode = 'grid' | 'list';

export const WISHLIST_LIMITS = {
  idMaxLength: 128,
  titleMaxLength: 160,
  urlMaxLength: 1000,
  developerMaxLength: 120,
  expectedReleaseDateMaxLength: 32,
  customPlatformMaxLength: 60,
  noteMaxLength: 1000,
  dateMaxLength: 20,
  maxGenres: 10,
  genreMaxLength: 500,
  minYear: 1970,
  maxYear: 2035,
  maxOrder: 10000,
} as const;
