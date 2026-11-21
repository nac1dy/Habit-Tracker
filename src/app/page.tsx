'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HomeHabit, HabitCategory, DayOfWeek, TrackingMethod } from './lib/types';
import { MOCK_DEFAULT_STREAK } from './lib/mockHome';
import { HomeHeader } from './components/home/HomeHeader';
import { TodayStatsRow } from './components/home/TodayStatsRow';
import { MomentumCard } from './components/home/MomentumCard';
import { TodayHabitList } from './components/home/TodayHabitList';
import { BottomNav } from './components/BottomNav';
import { HabitForm } from './habits/create/HabitForm';
import { checkHabit, createHabit, getCheckedHabits, getHabits, deleteHabit} from './backend/utils/habitservice'

/**
 * Mainpage / Home.
 *
 * This file mainly COMPOSES and LAYOUTS the home screen. The actual UI blocks
 * live in app/components/home/*. Data responsibilities kept here:
 *  - load real habits from /api/habits (error message if unavailable,
 *    back to /login if the session has expired)
 *  - track which habits are checked today (local only for now)
 *
 * Mock vs. real: the habit list is real (Supabase via /api/habits). Streaks,
 * stats and momentum are mock — see app/lib/mockHome.ts for the integration
 * points where real backend values plug in later.
 */

// Shape returned by /api/habits (raw DB row). Mapped into HomeHabit for the UI.
type HabitApiRow = {
  habitid: string;
  title: string;
  category: HabitCategory;
  frequenz: Record<DayOfWeek, boolean>;
  tracking_method: TrackingMethod;
};

// Returns the current day of week as a DayOfWeek string.
function getToday(): DayOfWeek {
  const days: DayOfWeek[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  return days[new Date().getDay()];
}

export default function Home() {
  const [habits, setHabits] = useState<HomeHabit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const router = useRouter();

  const fetchHabits = useCallback(async () => {
    try {
        /*
        const res = await fetch('/api/habits');
        // 401 means the session has expired, so the user has to log in again
        if (res.status === 401) return router.replace('/login'); 
        if (!res.ok) throw new Error('Failed to fetch habits');
        */
        const res =  await getHabits(router);
        const rows = (await res.json()) as HabitApiRow[];
        //load checked habits
        /*
        const res_check = await fetch('/api/check'); // TODO refactor
        if (res_check.status === 401) return router.replace('/login');
        if (!res_check.ok) throw new Error('Failed to fetch checked habits');
        */
        const res_check = await getCheckedHabits(router);
        const checked = (await res_check.json()) as { habitid: string }[];
        const checkedIds = new Set(checked.map((c) => c.habitid));

        // Map DB rows to the home view model. streakDays/doneToday are not in
        // the DB yet, so they start as placeholders.
        // API INTEGRATION POINT: real streak/check-in status go here.
        const mapped: HomeHabit[] = rows.map((row) => ({
          habitid: row.habitid,
          title: row.title,
          category: row.category,
          frequenz: row.frequenz,
          tracking_method: row.tracking_method,
          streakDays: MOCK_DEFAULT_STREAK,
          doneToday: checkedIds.has(row.habitid),
        }));

        const today = getToday();
        const todaysHabits = mapped.filter(
          (habit) => habit.frequenz[today],
        );
        // A new user has no habits yet and gets an empty list, never example data.
        setHabits(todaysHabits);
    } catch {
      // Show the problem instead of example data, so nobody mistakes it for real habits.
      setError('Could not load your habits. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  // Load habits once on mount.
  useEffect(() => {
    fetchHabits();
  }, [fetchHabits]);

  // Toggle a habit's "done today" state.
  // FEATURE ENTRY POINT: currently local-only; later this POSTs a check-in.
  const toggleHabit = async (habitid: string) => {

    const habitToToggle = habits.find((h) => h.habitid === habitid);
    if (!habitToToggle) return;

    const newDoneState = !habitToToggle.doneToday;

    setHabits((prev) =>
      prev.map((h) => (h.habitid === habitid ? { ...h, doneToday: newDoneState } : h)),
    );

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    try{ // TODO refactor
      /*
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ habitID: habitid, date: today, done: newDoneState }),
      });
      */
      const res = await checkHabit(habitid, today, newDoneState)

      if (res.status === 401) {
        router.replace('/login');
        return;
      }
      if (!res.ok) throw new Error('Failed to update habit check');

    } catch(err) {
      // If the API call fails, revert the local state change to keep UI consistent with backend.
      console.error("Server Error:", err);
      setHabits((prev) =>
        prev.map((h) => (h.habitid === habitid ? { ...h, doneToday: !newDoneState } : h)),
      );
    }
  };

  return (
    // Full-width column; the content is constrained to a phone width and
    // centered, while the bottom nav background stretches edge to edge.
    <div className="flex min-h-full flex-1 flex-col">
      {/* Sticky header — stays visible while content scrolls */}
      <div className="sticky top-0 z-30 w-full bg-[var(--app-bg)]" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="mx-auto w-full max-w-md px-4 py-2">
          <HomeHeader />
        </div>
      </div>

      {/* Scrollable content (phone-width, centered) */}
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-4 pt-4">

        <TodayStatsRow />

        <MomentumCard />

        <TodayHabitList
          habits={habits}
          loading={loading}
          error={error}
          onToggle={toggleHabit}
        />

        {/* Create habit CTA — opens bottom sheet overlay (home page stays visible) */}
        <button
          onClick={() => setShowCreate(true)}
          className="mt-4 flex w-full items-center justify-center gap-1 rounded-[var(--radius)] px-4 py-3 text-sm font-bold text-white transition active:scale-[0.98]"
          style={{ background: 'linear-gradient(135deg, #35b8aa, #1b6f68)' }}
        >
          + New Habit
        </button>

        {/* Stats teaser -> existing /stats page */}
        <Link
          href="/stats"
          className="mt-3.5 block rounded-[var(--radius-lg)] border border-[rgba(53,184,170,0.25)] p-4 text-center text-sm font-semibold text-[var(--teal-700)] transition active:scale-[0.985]"
          style={{ background: 'linear-gradient(135deg, rgba(53,184,170,0.12), rgba(27,111,104,0.07))' }}
        >
          View full statistics →
        </Link>
      </main>

      {/* Create habit bottom sheet — same pattern as habits/@modal/(.)create */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0"
            style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }}
            onClick={() => setShowCreate(false)}
            aria-label="Close"
          />
          <div
            className="relative z-10 mx-auto w-full max-w-md overflow-y-auto rounded-t-[28px] px-5 pb-10"
            style={{ background: 'var(--app-bg)', maxHeight: '88svh', animation: 'sheet-up 0.34s cubic-bezier(0.32,0.72,0,1) both' }}
          >
            <HabitForm
              onClose={() => setShowCreate(false)}
              onCreated={fetchHabits}
            />
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
