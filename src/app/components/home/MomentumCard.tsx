import { Progress } from '@/app/lib/types';
import { calculatePercent } from '@/app/lib/progress';

/**
 * MomentumCard — "Today's Habits": day counter, progress bar and momentum score.
 * `today` is null while the habits are loading or could not be loaded.
 * `momentumScore` is null as long as there is no score to show.
 */
interface MomentumCardProps {
  today: Progress | null;
  momentumScore: number | null;
}

export function MomentumCard({ today, momentumScore }: MomentumCardProps) {
  const nothingDue = today?.due === 0;
  const percent = today ? calculatePercent([today]) ?? 0 : 0;

  return (
    <section
      className="my-1 rounded-[var(--radius)] border border-[var(--glass-border)] bg-[var(--glass)] p-4"
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[var(--teal-900)]">Today&apos;s Habits</h2>
        <span className="text-lg font-extrabold text-[var(--text)]">
          {today && !nothingDue ? `${today.done}/${today.due}` : '–'}
        </span>
      </div>

      {nothingDue ? (
        <p className="mt-2 text-sm text-[var(--text-2)]">No habits due today. Enjoy your day!</p>
      ) : (
        <div
          role="progressbar"
          aria-label="Today's progress"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--teal-100)]"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{ width: `${percent}%`, background: 'linear-gradient(90deg, #f59f5b, #35b8aa)' }}
          />
        </div>
      )}

      <p className="mt-3 text-xs text-[var(--text-2)]">
        Momentum: <b className="text-[var(--text)]">{momentumScore === null ? '—' : `${momentumScore}/100`}</b>
      </p>
    </section>
  );
}