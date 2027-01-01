// @vitest-environment jsdom

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import type { Progress, Streak } from "@/app/lib/types";

// Replaces the Next.js navigation, which does not exist in a test
vi.mock("next/navigation", () => {
    const router = { replace: vi.fn(), refresh: vi.fn() };
    return { useRouter: () => router, usePathname: () => "/" };
});

// Leaves out the header with the settings menu, it is not part of the dashboard
vi.mock("@/app/components/home/HomeHeader", () => ({ HomeHeader: () => null }));

const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const NEVER = {
    monday: false, tuesday: false, wednesday: false, thursday: false,
    friday: false, saturday: false, sunday: false,
};

type Values = { streak: Streak; week: Progress; recent: Progress };
type TestHabit = {
    title: string;
    frequenz: typeof DAILY;
    doneToday: boolean;
    open: Values;    // values of the server while today is open
    checked: Values; // values of the server after today's check-in
};

// Daily habit: first day missed, the next two done, today is the fourth day
const RUN: TestHabit = {
    title: "Run",
    frequenz: DAILY,
    doneToday: false,
    open: { streak: { count: 2, status: "active" }, week: { due: 4, done: 2 }, recent: { due: 3, done: 2 } },
    checked: { streak: { count: 3, status: "active" }, week: { due: 4, done: 3 }, recent: { due: 4, done: 3 } },
};

// Daily habit: created and checked today
const READ: TestHabit = {
    title: "Read",
    frequenz: DAILY,
    doneToday: true,
    open: { streak: { count: 0, status: "none" }, week: { due: 1, done: 0 }, recent: { due: 0, done: 0 } },
    checked: { streak: { count: 1, status: "active" }, week: { due: 1, done: 1 }, recent: { due: 1, done: 1 } },
};

// Simulates the server: answers every request of the page with the values above
function startServer(habits: TestHabit[]) {
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
        // Check or undo a habit
        if (init?.method === "POST") {
            const { habitID, done } = JSON.parse(String(init.body));
            const habit = habits.find(({ title }) => title === habitID)!;
            return Response.json(done ? habit.checked : habit.open);
        }

        // Load all habits
        if (url.startsWith("/api/habits")) {
            return Response.json(habits.map(({ title, frequenz, doneToday, open, checked }) => ({
                habitid: title, title, frequenz, categories: ["health"], tracking_method: "yesno",
                ...(doneToday ? checked : open),
            })));
        }

        // Load today's check-ins
        return Response.json(habits.filter((habit) => habit.doneToday).map(({ title }) => ({ habitid: title })));
    });
}

// Finds the card or line that belongs to a label
const card = (label: string) => screen.getByText(label).parentElement;
const momentum = () => screen.getByText(/Momentum:/);

afterEach(() => {
    vi.unstubAllGlobals();
});


// Test cases (see #183 and #188)
describe("home page dashboard", () => {
    // 1. Check a habit
    it("updates all values after a check-in", async () => {
        const user = userEvent.setup();
        startServer([RUN, READ]);
        render(<Home />);

        const button = await screen.findByRole("button", { name: "Mark Run done" });
        expect(card("Day streak")).toHaveTextContent("🔥 2");
        expect(card("Today done")).toHaveTextContent("1/2");
        expect(card("This week")).toHaveTextContent("60%");
        expect(momentum()).toHaveTextContent("Momentum: 83/100");

        await user.click(button);

        await waitFor(() => expect(card("Day streak")).toHaveTextContent("🔥 3"));
        expect(card("Today done")).toHaveTextContent("2/2");
        expect(card("This week")).toHaveTextContent("80%");
        expect(momentum()).toHaveTextContent("Momentum: 86/100");
    });

    // 2. Undo a check-in
    it("updates all values after undoing a check-in", async () => {
        const user = userEvent.setup();
        startServer([{ ...RUN, doneToday: true }, READ]);
        render(<Home />);

        const button = await screen.findByRole("button", { name: "Mark Run not done" });
        expect(card("Day streak")).toHaveTextContent("🔥 3");

        await user.click(button);

        await waitFor(() => expect(card("Day streak")).toHaveTextContent("🔥 2"));
        expect(card("Today done")).toHaveTextContent("1/2");
        expect(card("This week")).toHaveTextContent("60%");
        expect(momentum()).toHaveTextContent("Momentum: 83/100");
    });

    // 3. Nothing to evaluate yet
    it("shows a dash as momentum for a new habit", async () => {
        startServer([{ ...READ, doneToday: false }]);
        render(<Home />);

        await screen.findByRole("button", { name: "Mark Read done" });
        expect(momentum()).toHaveTextContent("Momentum: —");
    });

    // 4. Everything missed
    it("shows 0/100 as momentum if everything was missed", async () => {
        const missed: Values = {
            streak: { count: 0, status: "broken" }, week: { due: 4, done: 0 }, recent: { due: 13, done: 0 },
        };
        startServer([{ ...RUN, open: missed }]);
        render(<Home />);

        await screen.findByRole("button", { name: "Mark Run done" });
        expect(momentum()).toHaveTextContent("Momentum: 0/100");
    });

    // 5. Nothing due today
    it("shows a hint if no habit is due today", async () => {
        startServer([{ ...RUN, frequenz: NEVER }]);
        render(<Home />);

        expect(await screen.findByText("No habits due today. Enjoy your day!")).toBeInTheDocument();
        expect(card("Nothing due")).toHaveTextContent("–");
    });
});