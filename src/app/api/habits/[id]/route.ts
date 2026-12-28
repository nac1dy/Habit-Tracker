import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/app/backend/auth/currentUser';
import { isTrackingMethod, isHabitCategoryList } from '@/app/lib/types';
import { isDateString } from '@/app/lib/date';
import { getCheckInDates } from '@/app/backend/utils/streakService';
import { calculateStreak } from '@/app/lib/streak';

/**
 * GET /api/habits/:id
 * Fetches a single habit of the logged in user
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await params;

    // Local date of the user. Without it the response contains no streak.
    const date = request.nextUrl.searchParams.get('date');
    if (date !== null && !isDateString(date)) {
      return NextResponse.json({ error: 'Invalid date. Expected YYYY-MM-DD' }, { status: 400 });
    }

    const { data, error } = await user.supabase
      .from('habit')
      .select('*')
      .eq('habitid', id)
      .eq('userid', user.userId)
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 404 }
      );
    }

    if (!date) return NextResponse.json(data, { status: 200 });

    const datesByHabit = await getCheckInDates(user.supabase, user.userId, id);
    const streak = calculateStreak(datesByHabit.get(id) ?? [], data.frequenz, date);

    return NextResponse.json({ ...data, streak }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch habit' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/habits/:id
//Updates title, categories, frequenz and/or tracking_method of a habit of the logged in user
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    // Only copy the fields that may be changed, never the whole body
    const update: Record<string, unknown> = {};

    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim()) {
        return NextResponse.json({ error: 'Title must not be empty' }, { status: 400 });
      }
      update.title = body.title.trim();
    }

    if (body.categories !== undefined) {
      if (!isHabitCategoryList(body.categories)) {
        return NextResponse.json(
          { error: 'Pick at least one valid category' }, 
          { status: 400 }
        );
      }

      update.categories = body.categories;
    }

    if (body.frequenz !== undefined) {
      update.frequenz = body.frequenz;
    }

    if (body.tracking_method !== undefined) {
      if (!isTrackingMethod(body.tracking_method)) {
        return NextResponse.json(
          { error: 'Invalid tracking_method. Expected yesno, count, or duration' },
          { status: 400 }
        );
      }
      update.tracking_method = body.tracking_method;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });
    }

    const { data, error } = await user.supabase
      .from('habit')
      .update(update)
      .eq('habitid', id)
      .eq('userid', user.userId)
      .select()
      .single();

    if (error) {
      // .single() fails when no row matched: habit missing or owned by someone else
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to update habit' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/habits/:id
 * Deletes a habit of the logged in user
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { id } = await params;

    const { data, error } = await user.supabase
      .from('habit')
      .delete()
      .eq('habitid', id)
      .eq('userid', user.userId)
      .select('habitid');

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    // No deleted row means the habit does not exist or belongs to someone else
    if (data.length === 0) {
      return NextResponse.json({ error: 'Habit not found' }, { status: 404 });
    }

    return NextResponse.json(
      { message: 'Habit deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to delete habit' },
      { status: 500 }
    );
  }
}