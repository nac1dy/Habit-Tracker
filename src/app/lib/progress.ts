import { getPreviousDay, getWeekday } from './date';
import { DayOfWeek, Progress } from './types';

/** Counts the habits that are due today and how many of them are done. */
export function calculateDayProgress(
  habits: { frequenz: Record<DayOfWeek, boolean>; doneToday: boolean }[],
  today: string,
): Progress {
  const dueHabits = habits.filter((habit) => habit.frequenz[getWeekday(today)]);
  return { due: dueHabits.length, done: dueHabits.filter((habit) => habit.doneToday).length };
}

/** Counts the due days of one habit from Monday up to and including today. */
export function calculateWeekProgress(
  checkInDates: string[],
  frequenz: Record<DayOfWeek, boolean>,
  createdAt: string,
  today: string,
): Progress {
  const checkedDays = new Set(checkInDates.map((date) => date.slice(0, 10)));
  const createdOn = createdAt.slice(0, 10);
  const progress: Progress = { due: 0, done: 0 };

  // Walk back from today to Monday
  for (let day = today; ; day = getPreviousDay(day)) {
    const weekday = getWeekday(day);
    const isDone = checkedDays.has(day);

    // Days before the habit was created were not missed
    if (frequenz[weekday] && (isDone || day >= createdOn)) {
      progress.due++;
      if (isDone) progress.done++;
    }

    if (weekday === 'monday') return progress;
  }
}

/** Combines several progresses into one percentage. Null if nothing was due. */
export function calculatePercent(progresses: Progress[]): number | null {
  const due = progresses.reduce((sum, progress) => sum + progress.due, 0);
  const done = progresses.reduce((sum, progress) => sum + progress.done, 0);
  return due === 0 ? null : Math.round((done / due) * 100);
}