import { HomeHabit, HomeStats, MomentumData, ManagedHabit } from './types';

/**
 * MOCK DATA for the Mainpage.
 *
 * The current backend (/api/habits + the Supabase `habit` table) only stores
 * title / categories / frequenz. The home screen also shows streaks, today's
 * check-in status and a momentum score — none of which exist in the DB yet.
 * Those values are mocked here, clearly separated from the real habit data,
 * so the page renders fully even before the backend is extended.
 *
 * Each block below is an API INTEGRATION POINT: replace the mock with a real
 * fetch once the corresponding backend endpoint/field exists.
 */

// API INTEGRATION POINT: summary stats -> later from a stats endpoint.
export const MOCK_STATS: HomeStats = {
  dayStreak: 12,
  weekPercent: 87,
};

// API INTEGRATION POINT: momentum -> later computed from real check-in history.
export const MOCK_MOMENTUM: MomentumData = {
  score: 45,
  prevPercent: 70,
  fillPercent: 45,
};

/**
 * Fallback habit list, used only when the real API is unavailable
 * (e.g. no .env.local with Supabase keys). Lets the page work as a demo.
 */
export const MOCK_HABITS: HomeHabit[] = [
  {
    habitid: 'mock-run', title: 'Morning Run', categories: ['sport'], tracking_method: 'yesno', streakDays: 8, doneToday: false,
    frequenz: {'monday': true, 'tuesday': true, 'wednesday': true, 'thursday': true,'friday': true, 'saturday': true, 'sunday': true}
  },
  {
    habitid: 'mock-read', title: 'Read 20 Pages', categories: ['personal'], tracking_method: 'yesno', streakDays: 15, doneToday: false,
    frequenz: {'monday': true, 'tuesday': false, 'wednesday': true, 'thursday': true,'friday': true, 'saturday': false, 'sunday': true}
  },
  {
    habitid: 'mock-alcohol', title: 'No Alcohol', categories: ['health'], tracking_method: 'yesno', streakDays: 22, doneToday: false,
    frequenz: {'monday': true, 'tuesday': true, 'wednesday':  false, 'thursday': true,'friday': true, 'saturday': false, 'sunday': true}
  },
  {
    habitid: 'mock-meditate', title: 'Meditate', categories: ['mental'], tracking_method: 'yesno', streakDays: 5, doneToday: false,
    frequenz: {'monday': false, 'tuesday': true, 'wednesday': false, 'thursday': true,'friday': false, 'saturday': false, 'sunday': true}
  },
];

// API INTEGRATION POINT: per-habit streak -> later a real field on the habit.
// Used as a placeholder streak for real habits coming from /api/habits.
export const MOCK_DEFAULT_STREAK = 0;

/**
 * Fallback list for the Habits management screen (/habits), used only when the
 * real API is unavailable (e.g. no .env.local). Lets the screen render as a demo.
 */
export const MOCK_MANAGED_HABITS: ManagedHabit[] = [
  { habitid: 'mock-run', title: 'Morning Run', categories: ['sport'], freqLabel: 'Daily', tracking_method: 'yesno' },
  { habitid: 'mock-read', title: 'Read 20 Pages', categories: ['personal'], freqLabel: 'Daily', tracking_method: 'yesno' },
  { habitid: 'mock-alcohol', title: 'No Alcohol', categories: ['health'], freqLabel: 'Daily', tracking_method: 'yesno' },
  { habitid: 'mock-meditate', title: 'Meditate', categories: ['mental'], freqLabel: 'Daily', tracking_method: 'yesno' },
  { habitid: 'mock-plants', title: 'Water Plants', categories: ['personal'], freqLabel: '2× week', tracking_method: 'yesno' },
];
