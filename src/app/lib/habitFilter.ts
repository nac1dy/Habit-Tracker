import { HabitCategory, Streak } from './types';

export const HABIT_SORTS = ['title-asc', 'title-desc', 'streak'] as const;
export type HabitSort = (typeof HABIT_SORTS)[number];

export const HABIT_SORT_LABELS: Record<HabitSort, string> = {
  'title-asc': 'A–Z',
  'title-desc': 'Z–A',
  streak: 'Streak',
};

type FilterableHabit = { title: string; categories: HabitCategory[]; streak: Streak };

/**
 * Keeps the habits that have at least one of the selected categories.
 * Without a selection every habit is shown. An exact match (all selected
 * categories) would be possible later, see #142.
 */
export function filterByCategories<T extends FilterableHabit>(habits: T[], selected: HabitCategory[]): T[] {
  if (selected.length === 0) return habits;
  return habits.filter((habit) => habit.categories.some((category) => selected.includes(category)));
}

// Ignores upper and lower case and sorts numbers naturally, so "2 km" comes before "10 km"
function compareTitles(a: FilterableHabit, b: FilterableHabit): number {
  return a.title.localeCompare(b.title, 'en', { sensitivity: 'base', numeric: true });
}

/** Returns a sorted copy, the given list stays unchanged. */
export function sortHabits<T extends FilterableHabit>(habits: T[], sort: HabitSort): T[] {
  const sorted = [...habits];
  switch (sort) {
    case 'title-asc':
      return sorted.sort(compareTitles);
    case 'title-desc':
      return sorted.sort((a, b) => compareTitles(b, a));
    case 'streak':
      // Longest streak first, equal streaks stay in A–Z order
      return sorted.sort((a, b) => b.streak.count - a.streak.count || compareTitles(a, b));
  }
}

/** Adds the category to the selection or removes it if it is already selected. */
export function toggleCategory(selected: HabitCategory[], category: HabitCategory): HabitCategory[] {
  return selected.includes(category)
    ? selected.filter((selectedCategory) => selectedCategory !== category)
    : [...selected, category];
}
