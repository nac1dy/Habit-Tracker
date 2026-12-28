import { HomeStats, MomentumData, ManagedHabit } from './types';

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
