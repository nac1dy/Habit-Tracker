import { createClient } from "@supabase/supabase-js";


const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;



if (url !== "http://127.0.0.1:54321") {
    throw new Error("Integration test only works with local Supabase instance")
}

if (!key) {
    throw new Error("Supabase publishable key is required")
}

export const supabase = createClient(url, key, {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
    }
});
