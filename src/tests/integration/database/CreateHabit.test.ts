import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/habits/route";
import { getCurrentUser } from "@/app/backend/auth/currentUser";
import { signInTestUser } from "../fixtures/auth";
import { TEST_USER } from "../fixtures/users";
import { supabase } from "../supabaseClient";

// create a mock for getCurrentUser to simulate an authenticated user
vi.mock("@/app/backend/auth/currentUser", () => ({
    getCurrentUser: vi.fn(),
}));

// Define a valid habit object to use in tests
const validHabit = {
    title: "Integration test habit",
    categories: ["health"],
    frequenz: {
        monday: true,
        tuesday: false,
        wednesday: true,
        thursday: false,
        friday: true,
        saturday: false,
        sunday: false,
    },
    tracking_method: "yesno",
};

// Helper function to create a NextRequest with the given body
function createRequest(body: unknown) {
    return new NextRequest("http://localhost/api/habits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });
}

// Integration tests for the habit creation API endpoint
describe("POST /api/habits", () => {
    let userId: string;
    let createdTitles: string[] = [];

    // Before all tests, sign in the test user and prepare the database
    beforeAll(async () => {
        const user = await signInTestUser();
        userId = user.id;

        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const secretKey = process.env.SUPABASE_SECRET_KEY;
        if (!url || !secretKey) {
            throw new Error("Supabase URL and secret key are required for integration tests");
        }

        // Use an admin Supabase client to ensure the test user has a profile in the "users" table
        const adminSupabase = createClient(url, secretKey, {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        });
        // Upsert the test user profile in the "users" table
        const { error } = await adminSupabase.from("users").upsert({
            userid: userId,
            email: TEST_USER.email,
            name: "Integration test user",
        });

        if (error) {
            throw new Error(`Failed to prepare test user profile: ${error.message}`);
        }
    });

    // Before each test, mock the getCurrentUser function to return the authenticated user
    beforeEach(() => {
        vi.mocked(getCurrentUser).mockResolvedValue({ supabase, userId });
        createdTitles = [];
    });

    // After each test, clean up any habits created during the test
    afterEach(async () => {
        if (createdTitles.length === 0) {
            return;
        }

        const { error } = await supabase
            .from("habit")
            .delete()
            .eq("userid", userId)
            .in("title", createdTitles);

        if (error) {
            throw new Error(`Failed to clean up test habits: ${error.message}`);
        }
    });

    // After all tests, sign out the test user
    afterAll(async () => {
        await supabase.auth.signOut({ scope: "local" });
    });

    it("creates a habit for the authenticated user", async () => {
        const title = `${validHabit.title} ${randomUUID()}`;
        createdTitles.push(title);

        const response = await POST(createRequest({ ...validHabit, title }));
        const habit = await response.json();

        expect(response.status, JSON.stringify(habit)).toBe(201);
        expect(habit).toMatchObject({
            title,
            categories: validHabit.categories,
            frequenz: validHabit.frequenz,
            tracking_method: validHabit.tracking_method,
            userid: userId,
        });
        expect(habit.habitid).toEqual(expect.any(String));
        expect(habit.created_at).toEqual(expect.any(String));
    });

    it("rejects a habit missing required fields", async () => {
        const response = await POST(createRequest({
            ...validHabit,
            title: "",
        }));

        expect(response.status).toBe(400);
        await expect(response.json()).resolves.toEqual({
            error: "Enter a title, frequency and at least one valid category",
        });
    });

    it("rejects an unsupported tracking method", async () => {
        const response = await POST(createRequest({
            ...validHabit,
            tracking_method: "unsupported",
        }));

        expect(response.status).toBe(400);
        await expect(response.json()).resolves.toEqual({
            error: "Invalid tracking_method. Expected yes/no, count, or duration",
        });
    });

    it("rejects unauthenticated requests", async () => {
        vi.mocked(getCurrentUser).mockResolvedValue(null);

        const response = await POST(createRequest(validHabit));

        expect(response.status).toBe(401);
        await expect(response.json()).resolves.toEqual({
            error: "Not authenticated",
        });
    });
});