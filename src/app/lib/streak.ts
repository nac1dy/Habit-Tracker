import { DayOfWeek, Streak } from "./types";

const WEEKDAYS: DayOfWeek[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday',
    'friday', 'saturday'];

// Dates are plain calendar days (YYYY-MM-DD) and calculating in UTC keeps every day
// exactly 24 hours long, so daylight saving time cannot skip or repeat a day.
function getWeekday(date: string): DayOfWeek {
    return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
}

function getPreviousDay(date: string): string {
    const day = new Date(`${date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - 1);
    return day.toISOString().slice(0, 10);  // YYYY-MM-DD
}

/**
 * Calculates the current streak of a habit.
 * `today` is the local date of the user, because the server runs in another time zone.
 */
export function calculateStreak(
    checkInDates: string[],
    frequency: Record<DayOfWeek, boolean>,
    today: string,
): Streak {
    // The database returns timestamps (YYYY-MM-DDT00:00:00). The Set counts each day once.
    const checkedDays = new Set(
        checkInDates.map((date) => date.slice(0, 10)).filter((date) => date <= today),
    );

    if (checkedDays.size === 0) return { count: 0, status: 'none' };

    const firstCheckIn = [...checkedDays].sort()[0];
    let count = 0;

    // Walk back day by day until a due day was missed.
    for (let day = today; day >= firstCheckIn; day = getPreviousDay(day)) {
        if (checkedDays.has(day)) {
            count++;
        } else if (day !== today && frequency[getWeekday(day)]) {
            // A due day in the past was missed, so the streak ends here.
            // Today is excluded above: it is not over yet and can still be checked.
            break;
        }
    }

    return { count, status: count > 0 ? 'active' : 'broken' };
}

/** Short text for the UI. Empty if the habit was never checked in. */
export function getStreakLabel({ count, status }: Streak): string {
    if (status === 'none') return '';
    if (status === 'broken') return 'Streak broken';
    return `🔥 ${count} ${count === 1 ? 'day' : 'days'}`;
}

const STREAK_MILESTONES = [7, 30, 90];

export function isStreakMilestone(count: number): boolean {
    return STREAK_MILESTONES.includes(count);
}
