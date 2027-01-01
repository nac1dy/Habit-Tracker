'use client';

import type { ReactNode } from 'react';
import { HabitCategory } from '@/app/lib/types';
import { CATEGORY_OPTIONS } from '@/app/lib/categoryOptions';

// Literal dark teal instead of var(--text): that one turns light in dark mode
// and the white label of the active "All" tile would disappear.
const ALL_ACTIVE_COLOR = '#1b6f68';

const ALL_ICON = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
);

interface CategoryFilterProps {
  selected: HabitCategory[];
  onToggle: (category: HabitCategory) => void;
  onReset: () => void;
}

/**
 * Row of category tiles above the habit list, as in the wireflow.
 * Several categories can be active at once, "All" clears the selection.
 */
export function CategoryFilter({ selected, onToggle, onReset }: CategoryFilterProps) {
  return (
    <div role="group" aria-label="Filter by category" className="mb-4 flex gap-1.5">
      <FilterTile label="All" icon={ALL_ICON} active={selected.length === 0} activeColor={ALL_ACTIVE_COLOR} onClick={onReset} />
      {CATEGORY_OPTIONS.map(({ key, label, color, icon }) => (
        <FilterTile
          key={key}
          label={label}
          icon={icon}
          active={selected.includes(key)}
          activeColor={color}
          onClick={() => onToggle(key)}
        />
      ))}
    </div>
  );
}

interface FilterTileProps {
  label: string;
  icon: ReactNode;
  active: boolean;
  activeColor: string;
  onClick: () => void;
}

// An active tile is filled with its category color, so the selection is visible at a glance
function FilterTile({ label, icon, active, activeColor, onClick }: FilterTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-[13px] border-[1.5px] px-1 py-2 transition active:scale-95"
      style={
        active
          ? { background: activeColor, borderColor: activeColor, color: '#fff' }
          : { background: 'var(--glass)', borderColor: 'var(--border)', color: 'var(--text-2)' }
      }
    >
      <span aria-hidden="true">{icon}</span>
      <span className="text-[10px] font-semibold whitespace-nowrap">{label}</span>
    </button>
  );
}
