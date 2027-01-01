// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { createClient } from "@supabase/supabase-js";
import { cleanup, configure, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getEntries, POST as checkHabit } from "@/app/api/check/route";
import { GET as getHabits } from "@/app/api/habits/route";
import { getCurrentUser } from "@/app/backend/auth/currentUser";
import { getLocalDate, getPreviousDay } from "@/app/lib/date";
import Home from "@/app/page";
import { signInTestUser } from "../fixtures/auth";
import { TEST_USER } from "../fixtures/users";
import { supabase } from "../supabaseClient";

// Replaces the login
vi.mock("@/app/backend/auth/currentUser", () => ({
    getCurrentUser: vi.fn(),
}));

// Replaces the Next.js navigation, which does not exist in a test
vi.mock("next/navigation", () => {
    const router = { replace: vi.fn(), refresh: vi.fn() };
    return { useRouter: () => router, usePathname: () => "/" };
});

// Leaves out the header with the settings menu, it is not part of this test
vi.mock("@/app/components/home/HomeHeader", () => ({ HomeHeader: () => null }));

// The real database may need longer than the default of one second
configure({ asyncUtilTimeout: 5000 });

const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const TITLE = "Milestone test habit";

// Passes the requests of the page to the real API routes, as Next.js would do.
// All other requests (to the database) stay unchanged.
const realFetch = globalThis.fetch;
function connectPageToApi() {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (!url.startsWith("/api/")) return realFetch(input, init);

        const request = new NextRequest(`http://localhost${url}`, {
            method: init?.method,
            body: init?.body,
        });
        if (url.startsWith("/api/habits")) return getHabits(request);
        return init?.method === "POST" ? checkHabit(request) : getEntries(request);
    });
}

describe("streak milestone message", () => {
    let userId: string;
    let habitId: string;

    // Saves check-ins for the last days, with or without today
    async function saveCheckIns(count: number, { today }: { today: boolean }) {
        const entries = [];
        let date = today ? getLocalDate() : getPreviousDay(getLocalDate());
        for (let i = 0; i < count; i++) {
            entries.push({ habitid: habitId, userid: userId, date });
            date = getPreviousDay(date);
        }
        const { error } = await supabase.from("entry").insert(entries);
        if (error) throw error;
    }

    // Waits until the page shows the new streak of the test habit
    const findStreak = (count: number) =>
        screen.findByRole("link", { name: new RegExp(`${TITLE}.*🔥 ${count} days`) });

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
        connectPageToApi();

        const { data, error } = await supabase
            .from("habit")
            .insert({ title: TITLE, categories: ["health"], frequenz: DAILY, tracking_method: "yesno" })
            .select()
            .single();
        if (error) throw error;
        habitId = data.habitid;
    });

    // Deleting the habit also deletes its check-ins (cascading)
    afterEach(async () => {
        cleanup();
        vi.unstubAllGlobals();
        const { error } = await supabase.from("habit").delete().eq("habitid", habitId);
        if (error) throw error;
    });

    afterAll(async () => {
        await supabase.auth.signOut({ scope: "local" });
    });

    // 1. Check-in reaches a milestone
    it.each([7, 30, 90])("congratulates when a check-in reaches %i days", async (milestone) => {
        const user = userEvent.setup();
        await saveCheckIns(milestone - 1, { today: false });
        render(<Home />);

        await user.click(await screen.findByRole("button", { name: `Mark ${TITLE} done` }));

        await findStreak(milestone);
        expect(screen.getByRole("dialog")).toHaveTextContent(`🎉 ${milestone}-day streak!`);
        expect(screen.getByRole("dialog")).toHaveTextContent(TITLE);
    });

    // 2. Check-in right before or after a milestone
    // analysis of boundary values of milestones
    it.each([6, 8, 29, 31, 89, 91])("shows no message when a check-in reaches %i days", async (streak) => {
        const user = userEvent.setup();
        await saveCheckIns(streak - 1, { today: false });
        render(<Home />);

        await user.click(await screen.findByRole("button", { name: `Mark ${TITLE} done` }));

        await findStreak(streak);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // 3. Undo goes back to a milestone
    it.each([7, 30, 90])("shows no message when undoing goes back to %i days", async (milestone) => {
        const user = userEvent.setup();
        await saveCheckIns(milestone + 1, { today: true });
        render(<Home />);

        await user.click(await screen.findByRole("button", { name: `Mark ${TITLE} not done` }));

        await findStreak(milestone);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});