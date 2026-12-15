import type { CategoryRatings, GameEntry } from '../types/game';

export type ComparisonCategoryKey = keyof CategoryRatings;

export const COMPARISON_CATEGORIES: { key: ComparisonCategoryKey; label: string; shortLabel: string }[] = [
  { key: 'story', label: 'Story', shortLabel: 'Story' },
  { key: 'gameplay', label: 'Gameplay', shortLabel: 'Gameplay' },
  { key: 'graphics', label: 'Visuals', shortLabel: 'Visuals' },
  { key: 'soundtrack', label: 'Soundtrack', shortLabel: 'Audio' },
  { key: 'worldBuilding', label: 'World-Building', shortLabel: 'World' },
];

export interface ScoreComparisonCell {
  gameId: string;
  value: number | null;
  isHighest: boolean;
  deltaFromLeader: number | null;
}

export interface ScoreComparisonRow {
  key: 'overall' | ComparisonCategoryKey;
  label: string;
  comparableCount: number;
  maxScore: number | null;
  minScore: number | null;
  spread: number | null;
  cells: ScoreComparisonCell[];
}

export interface RadarDatum {
  category: string;
  [gameId: string]: string | number;
}

/**
 * Pure helper: evaluates a numeric row across selected games.
 * Highlights the highest score ONLY when >= 2 games have real non-null ratings
 * and there is an actual difference (or clear shared top among rated games).
 * Never fabricates missing ratings or declares an overall winner.
 */
export function buildScoreComparisonRow(
  games: GameEntry[],
  key: 'overall' | ComparisonCategoryKey,
  label: string
): ScoreComparisonRow {
  const rawValues = games.map((game) =>
    key === 'overall' ? game.rating : game.categoryRatings?.[key] ?? null
  );

  const numericValues = rawValues.filter((v): v is number => v !== null && Number.isFinite(v));
  const comparableCount = numericValues.length;
  const maxScore = comparableCount > 0 ? Math.max(...numericValues) : null;
  const minScore = comparableCount > 0 ? Math.min(...numericValues) : null;
  const spread =
    maxScore !== null && minScore !== null
      ? Number((maxScore - minScore).toFixed(1))
      : null;

  // Highlight higher score only when actual comparable scores exist (>= 2 rated) and not all tied
  const hasDistinctLeader =
    comparableCount >= 2 && maxScore !== null && minScore !== null && maxScore > minScore;

  const cells: ScoreComparisonCell[] = games.map((game, idx) => {
    const value = rawValues[idx];
    const isHighest = hasDistinctLeader && value !== null && value === maxScore;
    const deltaFromLeader =
      hasDistinctLeader && value !== null && maxScore !== null
        ? Number((value - maxScore).toFixed(1))
        : null;
    return {
      gameId: game.id,
      value,
      isHighest,
      deltaFromLeader,
    };
  });

  return {
    key,
    label,
    comparableCount,
    maxScore,
    minScore,
    spread,
    cells,
  };
}

export function buildAllScoreComparisonRows(games: GameEntry[]): ScoreComparisonRow[] {
  return [
    buildScoreComparisonRow(games, 'overall', 'Overall Rating'),
    ...COMPARISON_CATEGORIES.map((cat) =>
      buildScoreComparisonRow(games, cat.key, cat.label)
    ),
  ];
}

/**
 * Returns radar chart data ONLY for categories where EVERY selected game
 * has an actual rating (never fabricates 0s for unrated categories).
 * Requires at least 3 shared rated categories and at least 2 selected games.
 */
export function buildRadarComparisonData(games: GameEntry[]): RadarDatum[] {
  if (games.length < 2) return [];

  const sharedCategories = COMPARISON_CATEGORIES.filter((cat) =>
    games.every((g) => {
      const val = g.categoryRatings?.[cat.key];
      return typeof val === 'number' && Number.isFinite(val);
    })
  );

  if (sharedCategories.length < 3) return [];

  return sharedCategories.map((cat) => {
    const datum: RadarDatum = { category: cat.shortLabel };
    for (const game of games) {
      datum[game.id] = game.categoryRatings[cat.key] as number;
    }
    return datum;
  });
}

export function formatComparisonScore(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Not rated';
  return Number.isInteger(value) ? `${value}.0` : value.toFixed(1);
}
