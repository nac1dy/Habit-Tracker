'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { HabitCategory, DayOfWeek, HomeHabit, Progress, Streak, TrackingMethod } from '@/app/lib/types';
import { BottomNav } from '@/app/components/BottomNav';
import { SettingsMenu } from '@/app/components/SettingsMenu';
import { HabitListItem } from '@/app/components/home/HabitListItem';
import { CategoryFilter } from '@/app/components/habits/CategoryFilter';
import { SortMenu } from '@/app/components/habits/SortMenu';
import { HabitForm } from './create/HabitForm';
import { checkHabit, getEntries, getHabits } from '@/app/backend/utils/habitservice';
import { getLocalDate } from '@/app/lib/date';
import { HabitSort, filterByCategories, sortHabits, toggleCategory } from '@/app/lib/habitFilter';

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

async function loadHabitData(router: ReturnType<typeof useRouter>) {
  const today = getLocalDate();
  const [habitsResponse, entriesResponse] = await Promise.all([
    getHabits(router, today),
    getEntries(router, today),
  ]);
  const rows = (await habitsResponse.json()) as HabitApiRow[];
  const checked = (await entriesResponse.json()) as { habitid: string }[];
  const checkedIds = new Set(checked.map((entry) => entry.habitid));

  return {
    date: today,
    habits: rows.map((row): HomeHabit => ({
      habitid: row.habitid,
      title: row.title,
      categories: row.categories,
      frequenz: row.frequenz,
      tracking_method: row.tracking_method,
      streak: row.streak,
      week: row.week,
      recent: row.recent,
      doneToday: checkedIds.has(row.habitid),
    })),
  };
}

export default function HabitsPage() {
  const [habits, setHabits] = useState<HomeHabit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<HabitCategory[]>([]);
  const [sort, setSort] = useState<HabitSort>('title-asc');
  const router = useRouter();
  const loadedDate = useRef<string | null>(null);

  // Filtered on the client: all habits are loaded once anyway (variant A of the
  // design analysis). A new habit shows up here as soon as it matches the filter.
  const visibleHabits = useMemo(
    () => sortHabits(filterByCategories(habits, selectedCategories), sort),
    [habits, selectedCategories, sort],
  );
  const resetFilters = () => setSelectedCategories([]);

  const fetchHabits = useCallback(async () => {
    try {
      const result = await loadHabitData(router);
      setHabits(result.habits);
      setError(null);
      loadedDate.current = result.date;
    } catch {
      setError('Could not load your habits. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, [router]);

  const reloadHabits = useCallback(async () => {
    setLoading(true);
    await fetchHabits();
  }, [fetchHabits]);

  useEffect(() => {
    let active = true;
    const loadInitially = async () => {
      try {
        const result = await loadHabitData(router);
        if (!active) return;
        setHabits(result.habits);
        setError(null);
        loadedDate.current = result.date;
      } catch {
        if (active) setError('Could not load your habits. Please try again later.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitially();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    const reloadOnNewDay = () => {
      if (loadedDate.current !== getLocalDate()) void reloadHabits();
    };
    const timer = setInterval(reloadOnNewDay, 60_000);
    document.addEventListener('visibilitychange', reloadOnNewDay);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', reloadOnNewDay);
    };
  }, [reloadHabits]);

  const toggleHabit = async (habitid: string) => {
    const habitToToggle = habits.find((habit) => habit.habitid === habitid);
    if (!habitToToggle) return;

    const newDoneState = !habitToToggle.doneToday;
    setHabits((current) =>
      current.map((habit) => habit.habitid === habitid ? { ...habit, doneToday: newDoneState } : habit),
    );

    try {
      const response = await checkHabit(habitid, getLocalDate(), newDoneState);
      if (response.status === 401) {
        router.replace('/login');
        return;
      }
      if (!response.ok) throw new Error('Failed to update habit check');

      const { streak, week, recent } = await response.json() as {
        streak: Streak;
        week: Progress;
        recent: Progress;
      };
      setHabits((current) =>
        current.map((habit) => habit.habitid === habitid ? { ...habit, streak, week, recent } : habit),
      );
    } catch (toggleError) {
      console.error('Server Error:', toggleError);
      setHabits((current) =>
        current.map((habit) => habit.habitid === habitid ? { ...habit, doneToday: !newDoneState } : habit),
      );
    }
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="sticky top-0 z-30 w-full bg-[var(--app-bg)]" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 py-2">
          <h1 className="text-[26px] font-extrabold text-[var(--teal-900)]">My Habits</h1>
          <SettingsMenu />
        </div>
      </div>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-4 pt-4">
        {!loading && !error && habits.length > 0 && (
          <CategoryFilter
            selected={selectedCategories}
            onToggle={(category) => setSelectedCategories((current) => toggleCategory(current, category))}
            onReset={resetFilters}
          />
        )}

        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold tracking-tight text-[var(--teal-900)]">
                {selectedCategories.length === 0 ? 'All Habits' : 'Filtered Habits'}
              </h2>
              {!loading && !error && habits.length > 0 && (
                <span className="rounded-full bg-[var(--teal-100)] px-2.5 py-0.5 text-xs font-semibold text-[var(--teal-700)]">
                  {visibleHabits.length}
                </span>
              )}
            </div>
            {!loading && !error && habits.length > 0 && <SortMenu value={sort} onChange={setSort} />}
          </div>

          {loading ? (
            <p className="py-6 text-center text-[var(--text-2)]">Loading habits…</p>
          ) : error ? (
            <div className="py-6 text-center" role="alert">
              <p className="text-[var(--danger)]">{error}</p>
              <button
                type="button"
                onClick={() => void reloadHabits()}
                className="mt-3 rounded-full border border-[var(--border-mid)] px-4 py-2 text-sm font-semibold text-[var(--teal-700)]"
              >
                Try again
              </button>
            </div>
          ) : habits.length === 0 ? (
            <div className="py-6 text-center">
              <p className="mb-1 text-[var(--text-2)]">No habits yet.</p>
              <p className="text-sm text-[var(--text-3)]">Create your first habit to get started.</p>
            </div>
          ) : visibleHabits.length === 0 ? (
            <div className="py-6 text-center">
              <p className="mb-1 text-[var(--text-2)]">No habits match your filter.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 rounded-full border border-[var(--border-mid)] px-4 py-2 text-sm font-semibold text-[var(--teal-700)]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            visibleHabits.map((habit) => (
              <HabitListItem key={habit.habitid} habit={habit} onToggle={toggleHabit} />
            ))
          )}
        </section>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="mt-4 flex w-full items-center justify-center gap-1 rounded-[var(--radius)] px-4 py-3 text-sm font-bold text-white transition active:scale-[0.98]"
          style={{ background: 'linear-gradient(135deg, #35b8aa, #1b6f68)' }}
        >
          + New Habit
        </button>
      </main>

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
              onCreated={reloadHabits}
            />
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
