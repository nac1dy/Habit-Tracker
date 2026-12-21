


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."clear_login_attempts"("p_ip" "text") RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  delete from public.login_attempt
  where email = lower((select auth.jwt() ->> 'email'))
    and ip = p_ip;
$$;


ALTER FUNCTION "public"."clear_login_attempts"("p_ip" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.users (userid, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', '')
  );
  return new;
end;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_login_blocked"("p_email" "text", "p_ip" "text") RETURNS boolean
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select count(*) >= 5
  from public.login_attempt
  where email = lower(p_email)
    and ip = p_ip
    and attempted_at > now() - interval '15 minutes';
$$;


ALTER FUNCTION "public"."is_login_blocked"("p_email" "text", "p_ip" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."record_failed_login"("p_email" "text", "p_ip" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.login_attempt (email, ip) values (lower(p_email), p_ip);
  delete from public.login_attempt where attempted_at < now() - interval '1 day';
end;
$$;


ALTER FUNCTION "public"."record_failed_login"("p_email" "text", "p_ip" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."entry" (
    "entryid" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "habitid" "uuid" NOT NULL,
    "userid" "uuid" NOT NULL,
    "date" timestamp without time zone NOT NULL
);


ALTER TABLE "public"."entry" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."habit" (
    "habitid" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "frequenz" "jsonb" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"(),
    "userid" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "tracking_method" "text",
    "categories" "text"[] DEFAULT '{}'::"text"[] NOT NULL
);


ALTER TABLE "public"."habit" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."habitnote" (
    "noteid" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "habitid" "uuid" NOT NULL,
    "userid" "uuid" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "public"."habitnote" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."login_attempt" (
    "id" bigint NOT NULL,
    "email" "text" NOT NULL,
    "ip" "text" NOT NULL,
    "attempted_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."login_attempt" OWNER TO "postgres";


ALTER TABLE "public"."login_attempt" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."login_attempt_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."pet" (
    "petid" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "userid" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "xp" integer NOT NULL
);


ALTER TABLE "public"."pet" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."statistics" (
    "habitid" "uuid" NOT NULL,
    "counter" integer NOT NULL,
    "title" "text" NOT NULL,
    "category" "text" NOT NULL,
    "frequenz" "jsonb" NOT NULL,
    "created_at" timestamp without time zone DEFAULT "now"()
);


ALTER TABLE "public"."statistics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."users" (
    "userid" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "name" "text" NOT NULL
);


ALTER TABLE "public"."users" OWNER TO "postgres";


ALTER TABLE ONLY "public"."entry"
    ADD CONSTRAINT "entry_pkey" PRIMARY KEY ("entryid");



ALTER TABLE ONLY "public"."habit"
    ADD CONSTRAINT "habit_pkey" PRIMARY KEY ("habitid");



ALTER TABLE ONLY "public"."habitnote"
    ADD CONSTRAINT "habitnote_pkey" PRIMARY KEY ("noteid");



ALTER TABLE ONLY "public"."login_attempt"
    ADD CONSTRAINT "login_attempt_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pet"
    ADD CONSTRAINT "pet_pkey" PRIMARY KEY ("petid");



ALTER TABLE ONLY "public"."statistics"
    ADD CONSTRAINT "statistics_pkey" PRIMARY KEY ("habitid");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_pkey" PRIMARY KEY ("userid");



CREATE INDEX "entry_habitid_idx" ON "public"."entry" USING "btree" ("habitid");



CREATE INDEX "entry_userid_idx" ON "public"."entry" USING "btree" ("userid");



CREATE INDEX "habit_userid_idx" ON "public"."habit" USING "btree" ("userid");



CREATE INDEX "habitnote_habitid_idx" ON "public"."habitnote" USING "btree" ("habitid");



CREATE INDEX "habitnote_userid_idx" ON "public"."habitnote" USING "btree" ("userid");



CREATE INDEX "login_attempt_lookup" ON "public"."login_attempt" USING "btree" ("email", "ip", "attempted_at");



CREATE INDEX "pet_userid_idx" ON "public"."pet" USING "btree" ("userid");



ALTER TABLE ONLY "public"."entry"
    ADD CONSTRAINT "entry_habitid_fkey" FOREIGN KEY ("habitid") REFERENCES "public"."habit"("habitid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."entry"
    ADD CONSTRAINT "entry_userid_fkey" FOREIGN KEY ("userid") REFERENCES "public"."users"("userid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."habit"
    ADD CONSTRAINT "habit_userid_fkey" FOREIGN KEY ("userid") REFERENCES "public"."users"("userid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."habitnote"
    ADD CONSTRAINT "habitnote_habitid_fkey" FOREIGN KEY ("habitid") REFERENCES "public"."habit"("habitid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."habitnote"
    ADD CONSTRAINT "habitnote_userid_fkey" FOREIGN KEY ("userid") REFERENCES "public"."users"("userid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pet"
    ADD CONSTRAINT "pet_userid_fkey" FOREIGN KEY ("userid") REFERENCES "public"."users"("userid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."statistics"
    ADD CONSTRAINT "statistics_habitid_fkey" FOREIGN KEY ("habitid") REFERENCES "public"."habit"("habitid") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."users"
    ADD CONSTRAINT "users_userid_fkey" FOREIGN KEY ("userid") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE "public"."entry" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "entry_own_rows" ON "public"."entry" TO "authenticated" USING (("userid" = ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK ((("userid" = ( SELECT "auth"."uid"() AS "uid")) AND (EXISTS ( SELECT 1
   FROM "public"."habit" "h"
  WHERE (("h"."habitid" = "entry"."habitid") AND ("h"."userid" = ( SELECT "auth"."uid"() AS "uid")))))));



ALTER TABLE "public"."habit" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "habit_own_rows" ON "public"."habit" TO "authenticated" USING (("userid" = ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK (("userid" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."habitnote" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."login_attempt" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pet" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."statistics" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































REVOKE ALL ON FUNCTION "public"."clear_login_attempts"("p_ip" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."clear_login_attempts"("p_ip" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."is_login_blocked"("p_email" "text", "p_ip" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_login_blocked"("p_email" "text", "p_ip" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."is_login_blocked"("p_email" "text", "p_ip" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."record_failed_login"("p_email" "text", "p_ip" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."record_failed_login"("p_email" "text", "p_ip" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."record_failed_login"("p_email" "text", "p_ip" "text") TO "authenticated";


















GRANT ALL ON TABLE "public"."entry" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."entry" TO "service_role";



GRANT ALL ON TABLE "public"."habit" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."habit" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."habitnote" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."habitnote" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."habitnote" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."login_attempt" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."pet" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."pet" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."pet" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."statistics" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."statistics" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."statistics" TO "service_role";



GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."users" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."users" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."users" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";



































