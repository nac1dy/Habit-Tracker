import { HomeStats } from '@/app/lib/types';

/**
 * TodayStatsRow — three summary cards under the greeting.
 * `stats` is null while the habits are loading or could not be loaded.
 */
interface TodayStatsRowProps {
  stats: HomeStats | null;
}

export function TodayStatsRow({ stats }: TodayStatsRowProps) {
  const nothingDue = stats?.today.due === 0;

  return (
    <div className="my-3.5 flex gap-2">
      <StatCard value={stats ? `🔥 ${stats.dayStreak}` : '–'} label="Day streak" />
      <StatCard
        value={stats && !nothingDue ? `${stats.today.done}/${stats.today.due}` : '–'}
        label={nothingDue ? 'Nothing due' : 'Today done'}
      />
      <StatCard
        value={stats && stats.weekPercent !== null ? `${stats.weekPercent}%` : '–'}
        label="This week"
      />
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div
      className="flex-1 rounded-[var(--radius)] border border-[var(--glass-border)] bg-[var(--glass)] p-3.5 text-center backdrop-blur-[16px]"
      style={{ boxShadow: 'var(--shadow)' }}
    >
      <p className="text-lg font-extrabold text-[var(--teal-900)]">{value}</p>
      <p className="mt-0.5 text-xs text-[var(--text-2)]">{label}</p>
    </div>
  );
}