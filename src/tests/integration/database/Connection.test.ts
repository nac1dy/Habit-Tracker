import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { supabase } from "../supabaseClient"
import { signInTestUser } from "../fixtures/auth";

describe("Supabase Connection", () => {

    beforeAll(async () => {
        await signInTestUser();
    });

    it("should reject invalid login credentials", async () => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: "test@example.com",
            password: "password"
        });

        expect(error).toMatchObject({
            message: "Invalid login credentials",
            code: "invalid_credentials",
        });
    });


    it("should allow valid login credentials", async () => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: "AuthorizedUser@example.de",
            password: "12345678"
        });

        expect(error).toBeNull();
        expect(data).toBeDefined();
    });

    afterAll(async () => {
        await supabase.auth.signOut({ scope: "local" });
    });
});