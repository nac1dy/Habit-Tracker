import { describe, expect, it } from "vitest";
import { calculateStreak } from "@/app/lib/streak";

// Records for calling calculateStreak()
const DAILY = {
    monday: true, tuesday: true, wednesday: true, thursday: true,
    friday: true, saturday: true, sunday: true,
};
const MON_WED_FRI = { ...DAILY, tuesday: false, thursday: false, saturday: false, sunday: false };

// Tested dates
const MON = "2027-01-04";
const TUE = "2027-01-05";
const WED = "2027-01-06";
const THU = "2027-01-07";

// Test cases (see #174)
describe("calculateStreak", () => {
    // 1. New habit, first check-in
    // 7. New habit, never checked
    it("starts the streak at 1 with the first check-in", () => {
        const before = calculateStreak([], DAILY, MON);
        const after = calculateStreak([MON], DAILY, MON);

        expect(before).toEqual({ count: 0, status: "none" });
        expect(after).toEqual({ count: 1, status: "active" });
    });

    // 2. Active habit streak, consecutive check-in
    it("increases the streak by 1 with the next check-in", () => {
        const before = calculateStreak([MON], DAILY, TUE);
        const after = calculateStreak([MON, TUE], DAILY, TUE);

        expect(before).toEqual({ count: 1, status: "active" });
        expect(after).toEqual({ count: 2, status: "active" });
    });

    // 3. Active habit streak, missed check-in
    it("breaks the streak after a missed due day", () => {
        const streak = calculateStreak([MON], DAILY, WED);
        expect(streak).toEqual({ count: 0, status: "broken" });
    });

    // 4. Active habit streak, check-in still open for today
    it("keeps the streak while today is still open", () => {
        const streak = calculateStreak([MON], DAILY, TUE);
        expect(streak).toEqual({ count: 1, status: "active" });
    });

    // 5. Active habit streak, selected weekdays
    it("ignores days on which the habit is not due", () => {
        const streak = calculateStreak([MON, WED], MON_WED_FRI, THU);
        expect(streak).toEqual({ count: 2, status: "active" });
    });

    // 6. Active habit streak, reverted today's check-in
    it("decreases the streak by 1 when today's check-in is undone", () => {
        const before = calculateStreak([MON, TUE], DAILY, TUE);
        const after = calculateStreak([MON], DAILY, TUE);
        
        expect(before).toEqual({ count: 2, status: "active" });
        expect(after).toEqual({ count: 1, status: "active" });
    });

    // 8. Active habit streak, double check-in
    it("counts a day with two check-ins only once", () => {
        const doubleCheckIn = calculateStreak([MON, MON], DAILY, MON);
        expect(doubleCheckIn).toEqual({ count: 1, status: "active" });
    });

    // 9. Active habit streaks, weekdays changed later
    it("keeps counting check-ins on days that are no longer due", () => {
        const before = calculateStreak([MON, TUE, WED], DAILY, WED);
        const after = calculateStreak([MON, TUE, WED], MON_WED_FRI, WED);

        expect(before).toEqual({ count: 3, status: "active" });
        expect(after).toEqual({ count: 3, status: "active" });
    });
});