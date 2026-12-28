import type { SupabaseClient } from "@supabase/supabase-js";

// Supabase returns at most 1000 rows per request, so longer histories are read in pages.
const PAGE_SIZE = 1000;

/**
 * Loads the check-in dates of a user, grouped by habit id.
 * With `habitId` only the check-ins of this habit are loaded.
 */
export async function getCheckInDates(
    supabase: SupabaseClient,
    userId: string,
    habitId?: string,
): Promise<Map<string, string[]>> {
    const datesByHabit = new Map<string, string[]>();

    for (let from = 0; ; from += PAGE_SIZE) {
        let query = supabase.from('entry').select('habitid, date').eq('userid', userId);
        if (habitId) query = query.eq('habitid', habitId);

        // A fixed order is needed, otherwise pages could overlap or skip rows
        const { data, error } = await query
            .order('date', { ascending: false })
            .order('entryid')
            .range(from, from + PAGE_SIZE - 1);

        if (error) throw error;

        for (const entry of data) {
            const dates = datesByHabit.get(entry.habitid) ?? [];
            dates.push(entry.date);
            datesByHabit.set(entry.habitid, dates);
        }

        if (data.length < PAGE_SIZE) return datesByHabit;
    }
}
