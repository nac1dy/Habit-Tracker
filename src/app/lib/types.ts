// Defines valid habit categories
export const HABIT_CATEGORIES = ['sport', 'health', 'mental', 'personal'] as const;
export type HabitCategory = (typeof HABIT_CATEGORIES)[number];

export function isHabitCategoryList(value: unknown): value is HabitCategory[] {
    return Array.isArray(value)
    && value.length > 0
    && new Set(value).size === value.length
    && value.every((category) => HABIT_CATEGORIES.some((allowed) => allowed === category));
}

// Days of week for habit scheduling
export type DayOfWeek = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';

export const TRACKING_METHODS = ['yesno', 'count', 'duration'] as const;
export type TrackingMethod = typeof TRACKING_METHODS[number];

export const TRACKING_METHOD_LABELS: Record<TrackingMethod, string> = {
    yesno: 'Yes / No',
    count: 'Count',
    duration: 'Duration',
};

export function isTrackingMethod(value: unknown): value is TrackingMethod {
    return TRACKING_METHODS.some((method) => method === value);
}

// Main Habit interface - will be extended with backend fields (userId, checkmarks, etc.)
export interface Habit {
    habitid: string; // UUID from Supabase
    title: string;
    categories: HabitCategory[];
    frequenz: Record<DayOfWeek, boolean>;
    created_at: string; // ISO timestamp from Supabase
    tracking_method: TrackingMethod;
    streak?: Streak;    // only included when the request contains ?date=YYYY-MM-DD
    week?: Progress;    // progress since Monday, included together with streak
    recent?: Progress;  // progress of the last 14 days, included together with streak
}

// --- Home view models -------------------------------------------------------
// These are UI shapes for the Mainpage, not the raw DB shape (Habit above).
// They bundle the few extra fields the home screen shows.

// A single habit row as shown in the "Today" list on the home page.
export interface HomeHabit {
    habitid: string;
    title: string;
    categories: HabitCategory[];
    frequenz: Record<DayOfWeek, boolean>;
    tracking_method: TrackingMethod;
    streak: Streak;
    doneToday: boolean;
    week: Progress;
    recent: Progress;
}

// Top-of-page summary stats (3 small cards).
export interface HomeStats {
    dayStreak: number;          // longest streak that is currently running
    today: Progress;
    weekPercent: number | null; // null if nothing was due yet
    momentum: number | null;    // 0-100, null if there is nothing to evaluate yet
}

// Momentum block: a score plus today's vs. previous progress (0-100 widths).
export interface MomentumData {
    score: number;      // 0-100
    prevPercent: number; // yesterday's progress bar width
    fillPercent: number; // today's progress bar width
}

// A habit row as shown on the Habits management screen (/habits).
export interface ManagedHabit {
    habitid: string;
    title: string;
    categories: HabitCategory[];
    // Human-readable frequency, e.g. "Daily" or "3× week".
    // Derived from the habit's `frequenz` field (see /habits page).
    freqLabel: string;
    tracking_method: TrackingMethod;
}

// --- STREAK ---
// none = never checked in, active = streak is running, broken = a due day was missed
export type StreakStatus = 'none' | 'active' | 'broken';

export interface Streak {
    count: number;
    status: StreakStatus;
}

// --- Progress ---
// How many check-ins were due in a period and how many of them are done
export interface Progress {
    due: number;
    done: number;
}
