import { describe, expect, it } from "vitest";
import { filterByCategories, sortHabits, toggleCategory } from "@/app/lib/habitFilter";
import { HabitCategory, Streak } from "@/app/lib/types";

function habit(title: string, categories: HabitCategory[], streakCount = 0) {
    const streak: Streak = { count: streakCount, status: streakCount > 0 ? "active" : "none" };
    return { title, categories, streak };
}

const RUN = habit("Morning Run", ["sport"], 3);
const WATER = habit("drink water", ["health"], 10);
const YOGA = habit("Yoga", ["sport", "mental"], 3);
const JOURNAL = habit("Journal", ["personal"]);
const HABITS = [RUN, WATER, YOGA, JOURNAL];

const titles = (habits: { title: string }[]) => habits.map((h) => h.title);

// Test cases
describe("filterByCategories", () => {
    // 1. First visit: all categories are visible
    it("shows every habit when no category is selected", () => {
        expect(filterByCategories(HABITS, [])).toEqual(HABITS);
    });

    // 2. One category selected
    it("shows only habits of the selected category", () => {
        expect(titles(filterByCategories(HABITS, ["health"]))).toEqual(["drink water"]);
    });

    // 3. Several categories: one matching category is enough
    it("shows habits that have at least one of the selected categories", () => {
        expect(titles(filterByCategories(HABITS, ["health", "mental"]))).toEqual(["drink water", "Yoga"]);
    });

    // 4. A habit with several categories is found by each of them
    it("finds a habit with several categories by any of them", () => {
        expect(titles(filterByCategories(HABITS, ["sport"]))).toEqual(["Morning Run", "Yoga"]);
        expect(titles(filterByCategories(HABITS, ["mental"]))).toEqual(["Yoga"]);
    });

    // 5. No matches
    it("returns an empty list if no habit matches", () => {
        expect(filterByCategories([RUN, WATER], ["personal"])).toEqual([]);
    });
});

describe("sortHabits", () => {
    // 6. Default order, upper and lower case do not matter
    it("sorts A–Z and ignores upper and lower case", () => {
        expect(titles(sortHabits(HABITS, "title-asc"))).toEqual(["drink water", "Journal", "Morning Run", "Yoga"]);
    });

    // 7. Reverse order
    it("sorts Z–A", () => {
        expect(titles(sortHabits(HABITS, "title-desc"))).toEqual(["Yoga", "Morning Run", "Journal", "drink water"]);
    });

    // 8. Streak: longest first, equal streaks in A–Z order
    it("sorts by longest streak and keeps equal streaks in A–Z order", () => {
        expect(titles(sortHabits(HABITS, "streak"))).toEqual(["drink water", "Morning Run", "Yoga", "Journal"]);
    });

    // 9. Numbers in titles are sorted by value
    it("sorts numbers in titles by their value", () => {
        const habits = [habit("10 push-ups", ["sport"]), habit("2 push-ups", ["sport"])];
        expect(titles(sortHabits(habits, "title-asc"))).toEqual(["2 push-ups", "10 push-ups"]);
    });

    // 10. The list of the page must not change, React would not notice it
    it("does not change the given list", () => {
        const habits = [YOGA, RUN];
        sortHabits(habits, "title-asc");
        expect(habits).toEqual([YOGA, RUN]);
    });
});

describe("toggleCategory", () => {
    // 11. Selecting and deselecting a category
    it("adds a category that is not selected yet", () => {
        expect(toggleCategory(["sport"], "health")).toEqual(["sport", "health"]);
    });

    it("removes a category that is already selected", () => {
        expect(toggleCategory(["sport", "health"], "sport")).toEqual(["health"]);
    });
});
