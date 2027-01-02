'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HomeHabit, HomeStats, HabitCategory, DayOfWeek, Progress, Streak, TrackingMethod } from './lib/types';
import { HomeHeader } from './components/home/HomeHeader';
import { TodayStatsRow } from './components/home/TodayStatsRow';
import { MomentumCard } from './components/home/MomentumCard';
import { TodayHabitList } from './components/home/TodayHabitList';
import { BottomNav } from './components/BottomNav';
import { HabitForm } from './habits/create/HabitForm';
import { checkHabit, getEntries, getHabits } from './backend/utils/habitservice'
import { getLocalDate, getWeekday } from '@/app/lib/date'
import { getLongestStreak, isStreakMilestone } from '@/app/lib/streak';
import { calculateDayProgress, calculatePercent } from '@/app/lib/progress';
import { calculateMomentum, calculatePotentialMomentum } from './lib/momentum';
import InfoModal from './components/InfoModal';

/**
 * Mainpage / Home.
 *
 * This file mainly COMPOSES and LAYOUTS the home screen. The actual UI blocks
 * live in app/components/home/*. Data responsibilities kept here:
 *  - load real habits from /api/habits (error message if unavailable,
 *    back to /login if the session has expired)
 *  - track which habits are checked today
 */

// Shape returned by /api/habits (raw DB row). Mapped into HomeHabit for the UI.
type HabitApiRow = {
  habitid: string;
  title: string;
  categories: HabitCategory[];
  frequenz: Record<DayOfWeek, boolean>;
  tracking_method: TrackingMethod;
  streak: Streak;
  week: Progress;
  recent: Progress;
};

export default function Home() {
  const [habits, setHabits] = useState<HomeHabit[]>([]);
  const [potentialMomentum, setPotentialMomentum] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [milestone, setMilestone] = useState<{ title: string; count: number } | null>(null);
  const router = useRouter();
  const loadedDate = useRef<string | null>(null); // day the shown habits belong to

  const fetchHabits = useCallback(async () => {
    try {
        const time_now = new Date();
        const date_today = getLocalDate(time_now);
        /*
        const res = await fetch('/api/habits');
        // 401 means the session has expired, so the user has to log in again
        if (res.status === 401) return router.replace('/login'); 
        if (!res.ok) throw new Error('Failed to fetch habits');
        */
        const res =  await getHabits(router, date_today);
        const rows = (await res.json()) as HabitApiRow[];
        //load checked habits
        /*
        const res_check = await fetch('/api/check'); // TODO refactor
        if (res_check.status === 401) return router.replace('/login');
        if (!res_check.ok) throw new Error('Failed to fetch checked habits');
        */
        const res_check = await getEntries(router, date_today);
        const checked = (await res_check.json()) as { habitid: string }[];
        const checkedIds = new Set(checked.map((c) => c.habitid));

        // Map DB rows to the home view model.
        const mapped: HomeHabit[] = rows.map((row) => ({
          habitid: row.habitid,
          title: row.title,
          categories: row.categories,
          frequenz: row.frequenz,
          tracking_method: row.tracking_method,
          streak: row.streak,
          week: row.week,
          recent: row.recent,
          doneToday: checkedIds.has(row.habitid),
        }));

        setHabits(mapped);

        // Checking habits does not change this value, so it is only calculated after loading
        setPotentialMomentum(calculatePotentialMomentum(mapped, date_today));

        setError(null);   // reset error message
        loadedDate.current = date_today;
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

  // After midnight other habits are due and streaks may be broken, so load again.
  // The timer covers an open app, the event covers an app that was in the background.
  useEffect(() => {
    const reloadOnNewDay = () => {
      if (loadedDate.current !== getLocalDate()) fetchHabits();
    };

    const timer = setInterval(reloadOnNewDay, 60_000);
    document.addEventListener('visibilitychange', reloadOnNewDay);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', reloadOnNewDay);
    };
  }, [fetchHabits]);

  // Toggle a habit's "done today" state.
  const toggleHabit = async (habitid: string) => {

    const habitToToggle = habits.find((h) => h.habitid === habitid);
    if (!habitToToggle) return;

    const newDoneState = !habitToToggle.doneToday;

    setHabits((prev) =>
      prev.map((h) => (h.habitid === habitid ? { ...h, doneToday: newDoneState } : h)),
    );

    const today = getLocalDate(); // YYYY-MM-DD

    try{ 
      const res = await checkHabit(habitid, today, newDoneState)

      if (res.status === 401) {
        router.replace('/login');
        return;
      }
      if (!res.ok) throw new Error('Failed to update habit check');

      const { streak, week, recent } = (await res.json()) as { 
        streak: Streak;
        week: Progress;
        recent: Progress;
      };
      setHabits((prev) =>
        prev.map((h) => (h.habitid === habitid ? { ...h, streak, week, recent } : h)),
      );

      // Only checking a habit can reach a milestone, not undoing or reloading
      if (newDoneState && isStreakMilestone(streak.count)) {
        setMilestone({ title: habitToToggle.title, count: streak.count });
      }

    } catch(err) {
      // If the API call fails, revert the local state change to keep UI consistent with backend.
      console.error("Server Error:", err);
      setHabits((prev) =>
        prev.map((h) => (h.habitid === habitid ? { ...h, doneToday: !newDoneState } : h)),
      );
    }
  };

  // The state holds all habits: the stats need every habit, the list only the ones due today.
  const today = getLocalDate();
  const todaysHabits = habits.filter((habit) => habit.frequenz[getWeekday(today)]);
  const stats: HomeStats | null = loading || error ? null : {
    dayStreak: getLongestStreak(habits.map((habit) => habit.streak)),
    today: calculateDayProgress(habits, today),
    weekPercent: calculatePercent(habits.map((habit) => habit.week)),
    momentum: calculateMomentum(habits),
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

        <TodayStatsRow stats={stats} />

        <MomentumCard
          today={stats?.today ?? null}
          momentumScore={stats?.momentum ?? null}
          potentialScore={stats ? potentialMomentum : null}
        />

        <TodayHabitList
          habits={todaysHabits}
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

      {milestone && (
        <InfoModal
          title={`🎉 ${milestone.count}-day streak!`}
          message={`Congratulations! You completed "${milestone.title}" ${milestone.count} times in a row.`}
          onClose={() => setMilestone(null)}
        />
      )}

      <BottomNav />
    </div>
  );
}
