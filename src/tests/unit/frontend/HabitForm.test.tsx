// @vitest-environment jsdom

import { describe, it, expect, vi } from "vitest";
import { HabitForm } from "../../../app/habits/create/HabitForm.js";
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";


vi.mock("next/navigation", () => ({
    useRouter: () => ({
        refresh: vi.fn(),
    }),
}));

describe("HabitForm", () => {

    it("should display the correct title", () => {
        render(<HabitForm onClose={vi.fn()} />);

        expect(
            screen.getByText("New Habit")
        ).toBeInTheDocument();

        expect(
            screen.getByPlaceholderText("e.g. Morning Run")
        ).toBeInTheDocument();

        expect(
            screen.getByRole("button", { name: "Add Habit" })
        ).toBeInTheDocument();
    });

    it("should show an error when habit title is empty", async () => {
        const user = userEvent.setup();
        render(<HabitForm onClose={vi.fn()} />);

        await user.click(
            screen.getByRole("button", { name: "Sport" }));


        await user.click(
            screen.getByRole("button", { name: "Add Habit" })
        );

        expect(
            screen.getByRole("alert")
        ).toHaveTextContent("Enter a habit name and pick at least one category.");
    });
});