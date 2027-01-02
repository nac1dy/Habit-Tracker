import { describe, expect, it } from "vitest";
import { calculateMomentum, calculateRecentProgress } from "@/app/lib/momentum";
import type { StreakStatus } from "@/app/lib/types";

// Records for the frequency of a habit
const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const MON_WED_FRI = { ...DAILY, tuesday: false, thursday: false, saturday: false, sunday: false };

// Created long before the tested days
const CREATED = "2026-12-01";

// Tested dates
const SUN = "2027-01-03";
const MON = "2027-01-04";
const TUE = "2027-01-05";
const WED = "2027-01-06";
const THU = "2027-01-07";
const DAY_14 = "2027-01-17"; // 14th day if Monday is the 1st

// Test cases (see #188)
describe("calculateRecentProgress", () => {
    // 1. New habit, never checked
    it("has nothing to evaluate for a new habit", () => {
        expect(calculateRecentProgress([], DAILY, MON, MON)).toEqual({ due: 0, done: 0 });
    });

    // 2. Check-in today and undo
    it("counts today only while it is checked", () => {
        const open = calculateRecentProgress([MON, TUE], DAILY, MON, WED);
        const checked = calculateRecentProgress([MON, TUE, WED], DAILY, MON, WED);

        expect(open).toEqual({ due: 2, done: 2 });
        expect(checked).toEqual({ due: 3, done: 3 });
    });

    // 3. Missed due day
    it("counts a missed day as due but not done", () => {
        expect(calculateRecentProgress([MON], DAILY, MON, WED)).toEqual({ due: 2, done: 1 });
    });

    // 4. Selected weekdays
    it("ignores days that are not due", () => {
        expect(calculateRecentProgress([MON], MON_WED_FRI, MON, THU)).toEqual({ due: 2, done: 1 });
    });

    // 5. Limit of 14 days
    it("evaluates exactly the last 14 days including today", () => {
        const checkIns = [SUN, MON];

        expect(calculateRecentProgress(checkIns, DAILY, CREATED, DAY_14)).toEqual({ due: 13, done: 1 });
    });
});

// Builds the values of one habit that the score needs
function habit(status: StreakStatus, done: number, due: number) {
    return { streak: { count: 1, status }, recent: { due, done } };
}

describe("calculateMomentum", () => {
    // 6. Nothing to evaluate
    it("returns null if there is nothing to evaluate yet", () => {
        expect(calculateMomentum([habit("none", 0, 0)])).toBeNull();
    });

    // 7. Everything missed
    it("returns 0 if everything was missed", () => {
        expect(calculateMomentum([habit("broken", 0, 13)])).toBe(0);
    });

    // 8. Habit that was never checked
    it("leaves habits that were never checked out of the streak share", () => {
        expect(calculateMomentum([habit("active", 10, 10), habit("none", 0, 10)])).toBe(65);
    });

    // 9. Examples from #186: three equal habits and a fourth one
    it.each([
        { situation: "all done, morning", three: habit("active", 13, 13), fourth: habit("active", 13, 13), score: 100 },
        { situation: "all done, checked", three: habit("active", 14, 14), fourth: habit("active", 14, 14), score: 100 },
        { situation: "one missed yesterday, morning", three: habit("active", 13, 13), fourth: habit("broken", 12, 13), score: 91 },
        { situation: "one missed yesterday, checked", three: habit("active", 14, 14), fourth: habit("active", 13, 14), score: 99 },
        { situation: "one abandoned, morning", three: habit("active", 13, 13), fourth: habit("broken", 0, 13), score: 75 },
        { situation: "one abandoned, checked", three: habit("active", 14, 14), fourth: habit("active", 1, 14), score: 84 },
        { situation: "one week pause, morning", three: habit("broken", 6, 13), fourth: habit("broken", 6, 13), score: 32 },
        { situation: "one week pause, checked", three: habit("active", 7, 14), fourth: habit("active", 7, 14), score: 65 },
    ])("$situation: $score", ({ three, fourth, score }) => {
        expect(calculateMomentum([three, three, three, fourth])).toBe(score);
    });
});