import { describe, expect, it } from "vitest";
import { calculateDayProgress, calculatePercent, calculateWeekProgress } from "@/app/lib/progress";

// Created long before the tested week
const CREATED = "2026-12-01";

const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const MON_WED_FRI = { ...DAILY, tuesday: false, thursday: false, saturday: false, sunday: false };
const TUE_THU = {...DAILY, monday: false, wednesday: false, friday: false, saturday: false, sunday: false };

// Tested dates
const SUN = "2027-01-03"; 
const MON = "2027-01-04";
const TUE = "2027-01-05";
const WED = "2027-01-06";
const THU = "2027-01-07";

// Test cases (see #182)
describe("calculateDayProgress", () => {
    // 1. Multiple habits, one not due but checked
    it("counts only habits that are due today", () => {
        const habits = [
            { frequenz: DAILY, doneToday: false },
            { frequenz: MON_WED_FRI, doneToday: true },
            { frequenz: DAILY, doneToday: true },
        ];

        expect(calculateDayProgress(habits, THU)).toEqual({ due: 2, done: 1 });
    });

    // 2. No habits due
    it("marks no habits as due or done if no habits are due today", () => {
        const habits = [{ frequenz: MON_WED_FRI, doneToday: true }];

        expect(calculateDayProgress(habits, THU)).toEqual({ due: 0, done: 0 });
    });
});

describe("calculateWeekProgress", () => {
    // 3. Due habit not done so far
    it("counts today as due even if it is still open", () => {
        const checkIns = [ MON, TUE ];

        expect(calculateWeekProgress(checkIns, DAILY, CREATED, WED)).toEqual({ due: 3, done: 2 });
    });

    // 4. Due day missed in this week
    it("missed due days count as due but not done", () => {
        const checkIns = [ MON, WED ];
        
        expect(calculateWeekProgress(checkIns, DAILY, CREATED, WED)).toEqual({ due: 3, done: 2 });
    });

    // 5. Week change
    it("check-ins from the past week do not count this week", () => {
        const checkIns = [ SUN, MON ];

        expect(calculateWeekProgress(checkIns, DAILY, CREATED, MON)).toEqual({ due: 1, done: 1 });
    });

    // 6. Habit created during the week
    it("habits created during the week only count since creation", () => {
        const checkIns = [ WED ];

        expect(calculateWeekProgress(checkIns, DAILY, WED, THU)).toEqual({ due: 2, done: 1 });
    });

    // 7. selected weekdays, none due so far
    it("with selected weekdays, only due days count", () => {
        expect(calculateWeekProgress([], TUE_THU, CREATED, MON)).toEqual({ due: 0, done: 0 });
    });

    // 8. Double check-in
    it("double check-ins only count once", () => {
        const checkIns = [ MON, MON ];

        expect(calculateWeekProgress(checkIns, DAILY, CREATED, MON)).toEqual({ due: 1, done: 1 });
    });
});

describe("calculatePercent", () => {
    // 9. Multiple habits
    it("adds up all due days instead of averaging the habits", () => {
        const progresses = [{ due: 1, done: 1 }, { due: 4, done: 1 }];

        expect(calculatePercent(progresses)).toBe(40);
    });

    // 10. result is no whole number
    it("rounds the result to a whole percent", () => {
        expect(calculatePercent([{ due: 3, done: 1 }])).toBe(33);
        expect(calculatePercent([{ due: 3, done: 2 }])).toBe(67);
    });

    // 11. No due habits
    it("null if no habits are due", () => {
        expect(calculatePercent([{ due: 0, done: 0 }])).toBe(null);
    })
});