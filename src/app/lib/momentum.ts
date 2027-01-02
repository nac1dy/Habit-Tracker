import { getPreviousDay, getWeekday } from './date';
import { DayOfWeek, Progress, Streak } from './types';

// Formula from issue #186
// both weights together must be 100
const MOMENTUM_DAYS = 14;
const COMPLETION_WEIGHT = 70;
const STREAK_WEIGHT = 30;

/** Counts the due days of one habit in the last 14 days, including today. */
export function calculateRecentProgress(
  checkInDates: string[],
  frequenz: Record<DayOfWeek, boolean>,
  createdAt: string,
  today: string,
): Progress {
  const checkedDays = new Set(checkInDates.map((date) => date.slice(0, 10)));
  const createdOn = createdAt.slice(0, 10);
  const progress: Progress = { due: 0, done: 0 };

  let day = today;
  for (let i = 0; i < MOMENTUM_DAYS; i++) {
    const isDone = checkedDays.has(day);
    // Today is not over yet and days before the habit was created were not missed
    const isMissed = !isDone && day !== today && day >= createdOn;

    if (frequenz[getWeekday(day)] && (isDone || isMissed)) {
      progress.due++;
      if (isDone) progress.done++;
    }

    day = getPreviousDay(day);
  }

  return progress;
}

/** Momentum score from 0 to 100. Null if there is nothing to evaluate yet. */
export function calculateMomentum(habits: { streak: Streak; recent: Progress }[]): number | null {
  const due = habits.reduce((sum, habit) => sum + habit.recent.due, 0);
  const done = habits.reduce((sum, habit) => sum + habit.recent.done, 0);
  if (due === 0) return null;

  const startedHabits = habits.filter((habit) => habit.streak.status !== 'none');
  const activeHabits = startedHabits.filter((habit) => habit.streak.status === 'active');
  const activeShare = startedHabits.length === 0 ? 0 : activeHabits.length / startedHabits.length;

  return Math.round(COMPLETION_WEIGHT * (done / due) + STREAK_WEIGHT * activeShare);
}

/** Highest score that can still be reached today, if every due habit gets checked. */
export function calculatePotentialMomentum(
  habits: { frequenz: Record<DayOfWeek, boolean>; doneToday: boolean; streak: Streak; recent: Progress }[],
  today: string,
): number | null {
  return calculateMomentum(
    habits.map((habit) => {
      const isOpen = habit.frequenz[getWeekday(today)] && !habit.doneToday;
      if (!isOpen) return habit;

      // Values of the habit after today's check-in
      return {
        streak: { count: habit.streak.count + 1, status: 'active' },
        recent: { due: habit.recent.due + 1, done: habit.recent.done + 1 },
      };
    }),
  );
}
