'use client';

import { useEffect, useState } from 'react';
import { HABIT_SORTS, HABIT_SORT_LABELS, HabitSort } from '@/app/lib/habitFilter';

interface SortMenuProps {
  value: HabitSort;
  onChange: (sort: HabitSort) => void;
}

/**
 * Sort button with a small dropdown, styled like the SettingsMenu.
 * A native select is not used on purpose: the browser draws its open list
 * itself, with its own font and colors that do not follow the dark mode.
 */
export function SortMenu({ value, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);

  // Escape closes the list, like with a native select
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  const choose = (sort: HabitSort) => {
    onChange(sort);
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Sort habits, currently ${HABIT_SORT_LABELS[value]}`}
        className="flex items-center gap-1 rounded-full border border-[var(--border-mid)] px-3 py-1 text-xs font-semibold text-[var(--teal-700)] transition hover:bg-[var(--card)] active:scale-95"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 6h18M6 12h12M10 18h4" />
        </svg>
        {HABIT_SORT_LABELS[value]}
      </button>

      {open && (
        <>
          {/* Invisible layer: a click anywhere else closes the list */}
          <button
            type="button"
            aria-label="Close sort options"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            role="listbox"
            aria-label="Sort habits"
            className="absolute right-0 top-9 z-50 w-40 rounded-2xl border border-[var(--border)] bg-[var(--glass)] p-1.5 backdrop-blur-[22px]"
            style={{ boxShadow: 'var(--shadow)' }}
          >
            {HABIT_SORTS.map((sort) => {
              const selected = sort === value;
              return (
                <button
                  key={sort}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => choose(sort)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[var(--card)] ${
                    selected ? 'font-semibold text-[var(--teal-700)]' : 'text-[var(--text)]'
                  }`}
                >
                  {HABIT_SORT_LABELS[sort]}
                  {selected && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="20,6 9,17 4,12" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
