import { supabase } from "../supabaseClient";
import { TEST_USER } from "./users";

export async function signInTestUser() {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: TEST_USER.email,
        password: TEST_USER.password
    });

    if (error) {
        throw new Error(`Error signing in test user: ${error.message}`);
    }

    return data.user;
}