import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/app/backend/auth/currentUser';
import { isTrackingMethod, isHabitCategoryList } from '@/app/lib/types';
import { isDateString } from '@/app/lib/date';
import { getCheckInDates } from '@/app/backend/utils/streakService';
import { calculateStreak } from '@/app/lib/streak';
import { calculateWeekProgress } from '@/app/lib/progress';
import { calculateRecentProgress } from '@/app/lib/momentum';

export const dynamic = 'force-dynamic';

/**
 * GET /api/habits
 * Fetches all habits of the logged in user
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    // Local date of the user. Without it the response contains no streak.
    const date = request.nextUrl.searchParams.get('date');
    if (date !== null && !isDateString(date)) {
      return NextResponse.json({ error: 'Invalid date. Expected YYYY-MM-DD' }, { status: 400 });
    }

    const { data, error } = await user.supabase
      .from('habit')
      .select('*')
      .eq('userid', user.userId)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    if (!date) return NextResponse.json(data, { status: 200 });

    const datesByHabit = await getCheckInDates(user.supabase, user.userId);
    const habits = data.map((habit) => {
    const checkInDates = datesByHabit.get(habit.habitid) ?? [];
      return {
        ...habit,
        streak: calculateStreak(checkInDates, habit.frequenz, date),
        week: calculateWeekProgress(checkInDates, habit.frequenz, habit.created_at, date),
        recent: calculateRecentProgress(checkInDates, habit.frequenz, habit.created_at, date),
      };
    });

    return NextResponse.json(habits, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch habit' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/habits
 * Creates a new habit owned by the logged in user
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = await request.json();
    const { title, categories, frequenz, tracking_method } = body;

    // Validation
    if (!title || !frequenz || !isHabitCategoryList(categories)) {
      return NextResponse.json(
        { error: 'Enter a title, frequency and at least one valid category' },
        { status: 400 },
      );
    }

    if (!isTrackingMethod(tracking_method)) {
      return NextResponse.json(
        { error: 'Invalid tracking_method. Expected yes/no, count, or duration' },
        { status: 400 }
      );
    }

    // The owner is set by the database through default auth.uid()
    const { data, error } = await user.supabase
      .from('habit')
      .insert([
        {
          title,
          categories,
          frequenz,
          created_at: new Date().toISOString(),
          tracking_method,
        },
      ])
      .select();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json(data[0], { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create habit' },
      { status: 500 }
    );
  }
}
