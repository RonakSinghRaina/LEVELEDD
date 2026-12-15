import type { GameEntry } from '../types/game';

/**
 * Curated game entries added to the LEVELED archive with full reviews,
 * realistic playthrough statistics, category breakdowns, and custom artwork.
 * When signed in as owner, these can be persisted directly into Firestore
 * in one click (or automatically when edited).
 */
export const CURATED_GAMES: GameEntry[] = [
  {
    id: 'game-the-last-of-us',
    slug: 'the-last-of-us',
    title: 'The Last of Us',
    coverUrl: '/src/assets/images/cover_last_of_us_1797312719607.jpg',
    bannerUrl: '/src/assets/images/banner_last_of_us_1797312721543.jpg',
    platform: 'PlayStation',
    customPlatform: '',
    genres: ['Action-Adventure', 'Survival Horror', 'Story-Driven'],
    releaseYear: 2013,
    status: 'Completed',
    rating: 9.5,
    hoursPlayed: 34,
    dateStarted: '2025-01-19',
    dateFinished: '2025-02-14',
    liked: [
      'Joel and Ellie’s bond evolves through quiet environmental banter rather than heavy-handed exposition.',
      'Scavenging scarce ammo and crafting mid-encounter makes every skirmish tense, desperate, and grounded.',
      'Gustavo Santaolalla’s sparse acoustic guitar score turns sunlit ruins into deeply haunting spaces.',
    ],
    disliked: [
      'Occasional wooden pallet and ladder traversal puzzles repeat a little too predictably between set pieces.',
      'Friendly AI companions sometimes break stealth immersion by sprinting straight past patrolling enemies.',
    ],
    overallThoughts:
      'A devastatingly human road story disguised as a survival thriller. Every rusted highway overpass and overgrown hotel lobby feels haunted by ordinary lives cut short, while the combat never lets you feel like an untouchable action hero. Its ending remains one of the boldest, most morally unforgettable choices in games.',
    isFavorite: true,
    developer: 'Naughty Dog',
    franchise: 'The Last of Us',
    playthroughs: 2,
    favoriteMoment:
      'Stepping out onto the sunlit terrace in Salt Lake City and watching Ellie fall completely silent as a herd of giraffes grazes peacefully among the ruined downtown towers.',
    personalTags: ['Emotional', 'Atmospheric', 'Story-driven', 'Unforgettable Soundtrack', 'Masterpiece'],
    replayValue: 'High',
    screenshots: [
      '/src/assets/images/scene_last_of_us_1797322352747.jpg',
      '/src/assets/images/banner_last_of_us_1797312721543.jpg',
      '/src/assets/images/cover_last_of_us_1797312719607.jpg',
    ],
    categoryRatings: {
      story: 10,
      gameplay: 8.5,
      graphics: 9.5,
      soundtrack: 10,
      worldBuilding: 9.5,
    },
    spoilers: {
      wholeReview: false,
      overallThoughts: false,
      liked: false,
      disliked: false,
      favoriteMoment: true,
    },
    isSample: false,
    createdAt: '2025-02-15T14:20:00.000Z',
    updatedAt: '2025-02-15T14:20:00.000Z',
  },
  {
    id: 'game-horizon-zero-dawn',
    slug: 'horizon-zero-dawn',
    title: 'Horizon Zero Dawn',
    coverUrl: '/src/assets/images/cover_horizon_zero_dawn_1797312721943.jpg',
    bannerUrl: '/src/assets/images/banner_horizon_zero_dawn_1797312721232.jpg',
    platform: 'PC',
    customPlatform: '',
    genres: ['Action RPG', 'Open World', 'Sci-Fi'],
    releaseYear: 2017,
    status: 'Completed',
    rating: 9,
    hoursPlayed: 72,
    dateStarted: '2025-03-08',
    dateFinished: '2025-05-03',
    liked: [
      'Tactical bow-and-trap hunting against massive machines—stripping armor plates and exploiting elemental canisters never gets old.',
      'One of the sharpest sci-fi mystery reveals of the last decade, slowly pieced together through ancient audio logs.',
      'Breathtaking biome transitions from alpine snowfields and red-rock canyons to neon-lit subterranean Cauldrons.',
    ],
    disliked: [
      'Human-versus-human melee and camp encounters feel flat compared to the electric choreography of machine hunts.',
      'Inventory crafting pouch limits lead to frequent menu tidying during long exploration stretches.',
    ],
    overallThoughts:
      'Few open worlds marry spectacle and curiosity this effortlessly. Stalking a Thunderjaw across a misty canyon armed with tearblast arrows, tripwires, and ropecasters feels like solving a high-speed mechanical puzzle—and uncovering the truth behind Project Zero Dawn elevates the entire world from pulp sci-fi into tragedy.',
    isFavorite: true,
    developer: 'Guerrilla Games',
    franchise: 'Horizon',
    playthroughs: 1,
    favoriteMoment:
      'Climbing my first towering Tallneck as it strode across the valley floor at sunset, then rappelling off its dish while the entire surrounding map lit up below.',
    personalTags: ['Open World', 'Visually Stunning', 'Story-driven', 'Atmospheric'],
    replayValue: 'Medium',
    screenshots: [
      '/src/assets/images/scene_horizon_zero_dawn_1797322353351.jpg',
      '/src/assets/images/banner_horizon_zero_dawn_1797312721232.jpg',
      '/src/assets/images/cover_horizon_zero_dawn_1797312721943.jpg',
    ],
    categoryRatings: {
      story: 9,
      gameplay: 9.5,
      graphics: 9.5,
      soundtrack: 8.5,
      worldBuilding: 9.5,
    },
    spoilers: {
      wholeReview: false,
      overallThoughts: false,
      liked: false,
      disliked: false,
      favoriteMoment: false,
    },
    isSample: false,
    createdAt: '2025-05-04T18:10:00.000Z',
    updatedAt: '2025-05-04T18:10:00.000Z',
  },
  {
    id: 'game-call-of-duty-4-modern-warfare',
    slug: 'call-of-duty-4-modern-warfare',
    title: 'Call of Duty 4: Modern Warfare',
    coverUrl: '/src/assets/images/cover_cod_mw4_1797312722481.jpg',
    bannerUrl: '/src/assets/images/banner_cod_mw4_1797312723437.jpg',
    platform: 'PC',
    customPlatform: '',
    genres: ['FPS', 'Action-Adventure', 'Story-Driven'],
    releaseYear: 2007,
    status: 'Replaying',
    rating: 8.5,
    hoursPlayed: 48,
    dateStarted: '2025-07-04',
    dateFinished: '2025-08-11',
    liked: [
      'Unrelenting, razor-tight campaign pacing with zero wasted chapters—every mission introduces a distinct tactical rhythm.',
      'Crisp, responsive gunplay and punchy sound design that set the blueprint for an entire generation of shooters.',
      'Captain Price, Gaz, and MacMillan deliver brisk military camaraderie without bogging the tempo down.',
    ],
    disliked: [
      'Veteran difficulty relies heavily on grenade spam and endless enemy respawns until you cross invisible trigger lines.',
      'The main campaign wraps up quickly if you play straight through without chasing arcade or intel runs.',
    ],
    overallThoughts:
      'A landmark shooter that still plays with remarkable sharpness nearly two decades later. Jumping between rain-lashed ship raids, silent sniper infiltrations, and frantic urban firefights gives the campaign the momentum of a great geopolitical thriller—lean, tense, and endlessly replayable.',
    isFavorite: false,
    developer: 'Infinity Ward',
    franchise: 'Call of Duty',
    playthroughs: 3,
    favoriteMoment:
      'Crawling motionless in ghillie suits through the tall grass of Pripyat in "All Ghillied Up" as an entire armored column rolls inches past our position under a gray, silent sky.',
    personalTags: ['Replayable', 'Atmospheric', 'Challenging', 'Story-driven'],
    replayValue: 'High',
    screenshots: [
      '/src/assets/images/scene_cod_mw4_1797322355835.jpg',
      '/src/assets/images/banner_cod_mw4_1797312723437.jpg',
      '/src/assets/images/cover_cod_mw4_1797312722481.jpg',
    ],
    categoryRatings: {
      story: 9,
      gameplay: 9,
      graphics: 8,
      soundtrack: 8.5,
      worldBuilding: 8.5,
    },
    spoilers: {
      wholeReview: false,
      overallThoughts: false,
      liked: false,
      disliked: false,
      favoriteMoment: false,
    },
    isSample: false,
    createdAt: '2025-08-12T09:45:00.000Z',
    updatedAt: '2025-08-12T09:45:00.000Z',
  },
];

export function getUnsyncedCuratedGames(
  firestoreGames: GameEntry[],
  curatedGames: GameEntry[],
  dismissedSlugs: readonly string[]
): GameEntry[] {
  const existingSlugs = new Set(firestoreGames.map((g) => g.slug.toLowerCase()));
  const existingIds = new Set(firestoreGames.map((g) => g.id));
  const dismissed = new Set(dismissedSlugs.map((s) => s.toLowerCase()));

  return curatedGames.filter(
    (entry) =>
      !existingSlugs.has(entry.slug.toLowerCase()) &&
      !existingIds.has(entry.id) &&
      !dismissed.has(entry.slug.toLowerCase())
  );
}

export function mergeArchiveGames(
  firestoreGames: GameEntry[],
  curatedGames: GameEntry[],
  dismissedSlugs: readonly string[]
): GameEntry[] {
  const additions = getUnsyncedCuratedGames(firestoreGames, curatedGames, dismissedSlugs);
  return [...firestoreGames, ...additions];
}
