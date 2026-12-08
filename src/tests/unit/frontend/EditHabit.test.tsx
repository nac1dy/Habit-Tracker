// @vitest-environment jsdom

import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Suspense } from "react";

import EditHabit from "../../../app/habits/[id]/edit/page.js";

// ---- Mocks für Next.js -----------------------------------------------------
const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));
let currentField: string | null = null;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
  useSearchParams: () => ({ get: (key: string) => (key === "field" ? currentField : null) }),
  usePathname: () => "/habits/abc",
}));

vi.mock("@/app/components/BottomNav", () => ({
  BottomNav: () => null,
}));

// ---- Testdaten --------------------------------------------------------------
const baseHabit = {
  habitid: "abc",
  title: "Morning Run",
  categories: ["sport"], // Liste statt einzelner Wert
  frequenz: {
    monday: true, tuesday: false, wednesday: true, thursday: false,
    friday: true, saturday: false, sunday: false,
  },
  tracking_method: "yesno",
  created_at: "2026-01-01T10:00:00.000Z",
};

// Fake-fetch: GET liefert den Habit, PATCH wird aufgezeichnet
function mockFetch() {
  const fetchMock = vi.fn(async (_url: string, options?: RequestInit) => {
    if (options?.method === "PATCH") {
      return { ok: true, json: async () => baseHabit } as Response;
    }
    return { ok: true, json: async () => baseHabit } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function renderEdit() {
  const params = Promise.resolve({ id: "abc" });
  await act(async () => {
    render(
      <Suspense fallback={null}>
        <EditHabit params={params} />
      </Suspense>
    );
  });
}

function getPatchBody(fetchMock: ReturnType<typeof mockFetch>) {
  const call = fetchMock.mock.calls.find(([, opts]) => opts?.method === "PATCH");
  return call ? JSON.parse(call[1]!.body as string) : undefined;
}

let fetchMock: ReturnType<typeof mockFetch>;

beforeEach(() => {
  currentField = null;
  pushMock.mockClear();
  fetchMock = mockFetch();
});

// ---- Allgemein --------------------------------------------------------------
describe("EditHabit", () => {
  it("shows all fields when no field is selected", async () => {
    await renderEdit();

    expect(await screen.findByDisplayValue("Morning Run")).toBeInTheDocument();
    expect(screen.getByText("Frequency")).toBeInTheDocument();
    expect(screen.getByText("Tracking method")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Edit habit" })).toBeInTheDocument();
  });

  it("shows only the name field when field=name", async () => {
    currentField = "name";
    await renderEdit();

    expect(await screen.findByDisplayValue("Morning Run")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Change name" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: /sport/i })).not.toBeInTheDocument();
  });
});

// ---- Kategorien (Mehrfachauswahl) ---------------------------------------------
describe("EditHabit categories", () => {
  beforeEach(() => {
    currentField = "category";
  });

  it("shows all four categories and marks the habit's category as checked", async () => {
    await renderEdit();

    const sport = await screen.findByRole("checkbox", { name: /sport/i });
    expect(sport).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /health/i })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /mental/i })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /personal/i })).not.toBeChecked();
  });

  it("allows selecting several categories at the same time", async () => {
    const user = userEvent.setup();
    await renderEdit();

    await user.click(await screen.findByRole("checkbox", { name: /health/i }));
    await user.click(screen.getByRole("checkbox", { name: /mental/i }));

    expect(screen.getByRole("checkbox", { name: /sport/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /health/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /mental/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /personal/i })).not.toBeChecked();
  });

  it("allows deselecting a category again", async () => {
    const user = userEvent.setup();
    await renderEdit();

    await user.click(await screen.findByRole("checkbox", { name: /health/i }));
    await user.click(screen.getByRole("checkbox", { name: /health/i }));

    expect(screen.getByRole("checkbox", { name: /health/i })).not.toBeChecked();
  });

  it("sends all selected categories in the PATCH request", async () => {
    const user = userEvent.setup();
    await renderEdit();

    await user.click(await screen.findByRole("checkbox", { name: /health/i }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      const body = getPatchBody(fetchMock);
      expect(body).toBeDefined();
      expect(body.categories).toHaveLength(2);
      expect(body.categories).toEqual(expect.arrayContaining(["sport", "health"]));
    });
    expect(pushMock).toHaveBeenCalledWith("/habits/abc");
  });
});