import dotenv from "dotenv";

dotenv.config({ path: ".env.test", override: true });

if ( process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ) {
    throw new Error("integration tests must use the local Supabase instance");
}
