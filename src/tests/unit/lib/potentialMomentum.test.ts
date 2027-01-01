import { describe, expect, it } from "vitest";
import { calculatePotentialMomentum } from "@/app/lib/momentum";
import type { StreakStatus } from "@/app/lib/types";

// Records for the frequency of a habit
const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const MON_WED_FRI = { ...DAILY, tuesday: false, thursday: false, saturday: false, sunday: false };

const THU = "2027-01-07";

// Builds a daily habit that is still open today
function openHabit(status: StreakStatus, done: number, due: number) {
    return { frequenz: DAILY, doneToday: false, streak: { count: 1, status }, recent: { due, done } };
}

// Test cases (see #198)
describe("calculatePotentialMomentum", () => {
    // 1. Examples from #186: morning values lead to the score after checking everything
    it.each([
        { situation: "all done", three: openHabit("active", 13, 13), fourth: openHabit("active", 13, 13), score: 100 },
        { situation: "one missed yesterday", three: openHabit("active", 13, 13), fourth: openHabit("broken", 12, 13), score: 99 },
        { situation: "one abandoned", three: openHabit("active", 13, 13), fourth: openHabit("broken", 0, 13), score: 84 },
        { situation: "one week pause", three: openHabit("broken", 6, 13), fourth: openHabit("broken", 6, 13), score: 65 },
    ])("$situation: $score", ({ three, fourth, score }) => {
        expect(calculatePotentialMomentum([three, three, three, fourth], THU)).toBe(score);
    });

    // 2. Already checked or not due today
    it("only adds habits that are due today and still open", () => {
        const checked = { ...openHabit("active", 14, 14), doneToday: true };
        const notDue = { ...openHabit("broken", 4, 6), frequenz: MON_WED_FRI };

        expect(calculatePotentialMomentum([checked, notDue], THU)).toBe(78);
    });

    // 3. New habit, nothing to evaluate yet
    it("is 100 for a new habit that is due today", () => {
        expect(calculatePotentialMomentum([openHabit("none", 0, 0)], THU)).toBe(100);
    });

    // 4. Nothing to reach today
    it("returns null if there is nothing to evaluate and nothing due", () => {
        const notDue = { ...openHabit("none", 0, 0), frequenz: MON_WED_FRI };

        expect(calculatePotentialMomentum([notDue], THU)).toBeNull();
    });
});