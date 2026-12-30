import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/check/route";
import { getCurrentUser } from "@/app/backend/auth/currentUser";
import { HabitListItem } from "@/app/components/home/HabitListItem";
import type { HomeHabit } from "@/app/lib/types";
import { signInTestUser } from "../fixtures/auth";
import { TEST_USER } from "../fixtures/users";
import { supabase } from "../supabaseClient";

// Replaces the login, everything else is real
vi.mock("@/app/backend/auth/currentUser", () => ({
    getCurrentUser: vi.fn(),
}));

const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const TUE = "2027-01-05";
const WED = "2027-01-06";

describe("check-in to streak display", () => {
    let userId: string;
    let habit: HomeHabit;

    // Sign in and make sure the test user has a profile
    beforeAll(async () => {
        userId = (await signInTestUser()).id;

        const admin = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.SUPABASE_SECRET_KEY!,
            { auth: { autoRefreshToken: false, persistSession: false } },
        );
        const { error } = await admin.from("users").upsert({
            userid: userId,
            email: TEST_USER.email,
            name: "Integration test user",
        });
        if (error) throw error;
    });

    // Every test starts with a new daily habit
    beforeEach(async () => {
        vi.mocked(getCurrentUser).mockResolvedValue({ supabase, userId });

        const { data, error } = await supabase
            .from("habit")
            .insert({ title: "Streak test habit", categories: ["health"], frequenz: DAILY, tracking_method: "yesno" })
            .select()
            .single();
        if (error) throw error;
        habit = data;
    });

    // Deleting the habit also deletes its check-ins (cascading)
    afterEach(async () => {
        const { error } = await supabase.from("habit").delete().eq("habitid", habit.habitid);
        if (error) throw error;
    });

    afterAll(async () => {
        await supabase.auth.signOut({ scope: "local" });
    });

    it("shows the new streak after a check-in is saved", async () => {
        // Arrange: yesterday's check-in
        const { error } = await supabase
            .from("entry")
            .insert({ habitid: habit.habitid, userid: userId, date: TUE });
        expect(error).toBeNull();

        // Act: check the habit today
        const response = await POST(new NextRequest("http://localhost/api/check", {
            method: "POST",
            body: JSON.stringify({ habitID: habit.habitid, date: WED, done: true }),
        }));
        const body = await response.json();

        // Assert: response
        expect(response.status, JSON.stringify(body)).toBe(200);
        expect(body.streak).toEqual({ count: 2, status: "active" });

        // Assert: display
        const html = renderToStaticMarkup(
            <HabitListItem habit={{ ...habit, streak: body.streak, doneToday: true }} onToggle={vi.fn()} />,
        );
        expect(html).toContain("🔥 2 days");
    });
});