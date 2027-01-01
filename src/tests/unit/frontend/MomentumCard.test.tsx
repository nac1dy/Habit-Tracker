// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MomentumCard } from "@/app/components/home/MomentumCard";

const getBar = () => screen.getByRole("progressbar", { name: "Momentum score" });
const getPotential = () => getBar().children[0]; // gray part
const getScore = () => getBar().children[1];     // colored part

// Test cases (see #198)
describe("MomentumCard", () => {
    // 1. Score and today's progress are different
    it("shows the momentum score in the bar, not today's progress", () => {
        render(<MomentumCard today={{ due: 4, done: 1 }} momentumScore={83} potentialScore={91} />);

        expect(getBar()).toHaveAttribute("aria-valuenow", "83");
        expect(getScore()).toHaveStyle({ width: "83%" });
    });

    // 2. No score yet
    it("shows an empty bar without a value if there is no score yet", () => {
        render(<MomentumCard today={{ due: 1, done: 0 }} momentumScore={null} potentialScore={100} />);

        expect(getBar()).not.toHaveAttribute("aria-valuenow");
        expect(getScore()).toHaveStyle({ width: "0%" });
    });

    // 3. Nothing due today
    it("shows the bar even if no habit is due today", () => {
        render(<MomentumCard today={{ due: 0, done: 0 }} momentumScore={83} potentialScore={83} />);

        expect(screen.getByText("No habits due today. Enjoy your day!")).toBeInTheDocument();
        expect(getBar()).toHaveAttribute("aria-valuenow", "83");
    });

    // 4. Highest score of today
    it("shows the highest possible score behind the current score", () => {
        render(<MomentumCard today={{ due: 4, done: 1 }} momentumScore={83} potentialScore={91} />);

        expect(getPotential()).toHaveStyle({ width: "91%" });
        expect(getScore()).toHaveStyle({ width: "83%" });
    });
});