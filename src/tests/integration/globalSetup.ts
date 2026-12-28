import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import { TEST_USER } from "./fixtures/users";

export default async function setup() {
    dotenv.config({ 
        path: ".env.test",
        override: true
    });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const sec_key = process.env.SUPABASE_SECRET_KEY;

    if (url !== "http://127.0.0.1:54321") {
        throw new Error("Supabase URL is not set to the local test instance.");
    }

    if (!sec_key) {
        throw new Error("Supabase secret key is not set.");
    }

    const supabase = createClient(url, sec_key, {
        auth: {
            persistSession: false,
            autoRefreshToken: false
        }
    });

    const { data: user, error } = 
        await supabase.auth.admin.listUsers();

    if (error) {
        throw new Error(`Error listing users: ${error.message}`);
    }

    const existingUser = user.users.find(
        u => u.email?.toLowerCase() === TEST_USER.email.toLowerCase()
    );

    if (!existingUser) {
        const { error: createError } = await supabase.auth.admin.createUser({
            email: TEST_USER.email,
            password: TEST_USER.password,
            email_confirm: true
        });

        if (createError) {
            throw new Error(`Error creating test user: ${createError.message}`);
        }
    }

    console.log("Test user setup completed.");
}