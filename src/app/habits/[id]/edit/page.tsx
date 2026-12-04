'use client';

import { Suspense, use, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  DayOfWeek,
  Habit,
  HabitCategory,
  TrackingMethod,
  TRACKING_METHODS,
  TRACKING_METHOD_LABELS,
} from '@/app/lib/types';
import { CATEGORY_COLOR } from '@/app/lib/categoryColors';
import { BottomNav } from '@/app/components/BottomNav';
import { editHabit } from '@/app/backend/utils/habitservice';

const DAYS: DayOfWeek[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: 'Mon', tuesday: 'Tue', wednesday: 'Wed', thursday: 'Thu',
  friday: 'Fri', saturday: 'Sat', sunday: 'Sun',
};

// Echte Kategorien: die Schlüssel aus categoryColors.ts
const CATEGORIES = Object.keys(CATEGORY_COLOR) as HabitCategory[];

// Überschrift je nach gewählter Änderung
const TITLES: Record<string, string> = {
  name: 'Change name',
  category: 'Change categories',
  frequency: 'Change frequency',
  tracking: 'Change tracking method',
};

const inputClass =
  'w-full rounded-lg border border-[var(--border-mid)] bg-transparent px-3 py-2 text-[var(--text)] outline-none focus:border-[#35b8aa]';

function EditHabitForm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();

  const searchParams = useSearchParams();
  const field = searchParams.get('field'); // 'name' | 'category' | 'frequency' | 'tracking' | null
  const show = (f: string) => !field || field === f;

  const [habit, setHabit] = useState<Habit | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [editedCategories, setEditedCategories] = useState<HabitCategory[]>();

  useEffect(() => {
    fetch(`/api/habits/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setHabit(data);
        setEditedCategories(undefined);   // leert temporäre Auswahl im Formular
      });
  }, [id]);

  // Speichert die Änderungen per PATCH im Backend
  const save = async () => {
    if (!habit) return;
    setSaving(true);
    setSaveError(null);
    try {

      const res = await editHabit(id, habit.title, editedCategories, habit.frequenz, habit.tracking_method)
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || 'Failed to save habit');
      }
      router.push(`/habits/${id}`);
      router.refresh();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  if (!habit) {
    return (
      <div className="flex min-h-full flex-1 flex-col">
        <main className="mx-auto w-full max-w-md flex-1 px-4 pt-4">
          <p className="py-6 text-center text-[var(--text-2)]">Loading…</p>
        </main>
        <BottomNav />
      </div>
    );
  }

  const categories = editedCategories ?? habit.categories;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* Header */}
      <div
        className="sticky top-0 z-30 w-full bg-[var(--app-bg)]"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="mx-auto flex w-full max-w-md items-center justify-between px-4 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <Link href={`/habits/${id}`} aria-label="Cancel" className="text-xl text-[var(--teal-700)]">
              ←
            </Link>
            <h1 className="truncate text-[20px] font-extrabold tracking-tight text-[var(--teal-900)]">
              {field && TITLES[field] ? TITLES[field] : 'Edit habit'}
            </h1>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-4">
        <div
          className="space-y-5 rounded-[var(--radius)] border border-[var(--glass-border)] bg-[var(--glass)] p-5 backdrop-blur-[12px]"
          style={{ boxShadow: 'var(--shadow)' }}
        >
          {/* Name */}
          {show('name') && (
            <div>
              <label className="mb-1 block text-xs text-[var(--text-2)]">Name</label>
              <input
                value={habit.title}
                onChange={(e) => setHabit({ ...habit, title: e.target.value })}
                className={inputClass}
              />
            </div>
          )}

          {/* Kategorie */}
          {show('category') && (
            <fieldset className="space-y-2">
              <legend className="mb-1 text-xs text-[var(--text-2)]">Categories</legend>
              {CATEGORIES.map((category) => (
                <label key={category} className="flex items-center gap-2 capitalize">
                  <input
                    type="checkbox"
                    checked={categories.includes(category)}
                    onChange={(event) => {
                      setEditedCategories(
                        event.currentTarget.checked
                          ? [...categories, category]
                          : categories.filter((selected) => selected !== category),
                      );
                    }}
                  />
                  {category}
                </label>
              ))}
            </fieldset>
          )}

          {/* Häufigkeit */}
          {show('frequency') && (
            <div>
              <label className="mb-2 block text-xs text-[var(--text-2)]">Frequency</label>
              <div className="grid grid-cols-7 gap-1.5">
                {DAYS.map((day) => {
                  const selected = habit.frequenz[day];
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setHabit({ ...habit, frequenz: { ...habit.frequenz, [day]: !selected } })
                      }
                      className={`rounded-lg border py-1.5 text-xs font-semibold transition active:scale-95 ${
                        selected
                          ? 'border-[#35b8aa] bg-[#35b8aa] text-white'
                          : 'border-[var(--border-mid)] text-[var(--text-3)]'
                      }`}
                    >
                      {DAY_LABELS[day]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tracking-Methode: gleiche Segment-Optik wie im Create-Formular */}
          {show('tracking') && (
            <div>
              <label className="mb-2 block text-xs text-[var(--text-2)]">Tracking method</label>
              <div className="flex rounded-[10px] p-[3px]" style={{ background: 'rgba(0,0,0,0.06)' }}>
                {TRACKING_METHODS.map((m: TrackingMethod) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setHabit({ ...habit, tracking_method: m })}
                    className="flex-1 rounded-[8px] py-2 text-[13px] transition"
                    style={
                      habit.tracking_method === m
                        ? { background: 'var(--app-bg)', color: '#35b8aa', fontWeight: 700, boxShadow: '0 2px 8px rgba(30,90,84,0.12)' }
                        : { color: 'var(--text-2)', fontWeight: 500 }
                    }
                  >
                    {TRACKING_METHOD_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {saveError && <p className="text-sm text-[var(--danger)]">{saveError}</p>}

          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="w-full rounded-lg px-4 py-2.5 font-semibold text-white transition active:scale-[0.98]"
            style={{
              background: 'linear-gradient(135deg, #35b8aa, #1e8f84)',
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}

// useSearchParams braucht beim Build eine Suspense-Grenze
export default function EditHabit(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <EditHabitForm {...props} />
    </Suspense>
  );
}