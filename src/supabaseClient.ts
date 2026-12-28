// Supabase client. The anon (publishable) key is safe to ship in the
// browser bundle: row-level security in the database decides what it
// can do. The service-role key must NEVER appear here or anywhere in
// this repository — it belongs only in GitHub Actions secrets.
//
// Configuration, in order of preference:
//   1. Build-time env vars VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
//      (set as GitHub Actions variables for the Pages build).
//   2. The fallback constants below — replace the placeholder anon key
//      with the project's anon key (Supabase dashboard > Settings > API).
// While the placeholder is in place the app runs local-only and shows
// a banner; nothing breaks.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const FALLBACK_URL = "https://fytgehgzacvozexcojkf.supabase.co";
// TODO(Edgars): paste the anon public key here, or set the
// VITE_SUPABASE_ANON_KEY GitHub Actions variable instead.
const FALLBACK_ANON_KEY = "sb_publishable_EUvFdLs8UtE3p28N4ZGHJA_KiSb0tE_";

const url = import.meta.env.VITE_SUPABASE_URL || FALLBACK_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || FALLBACK_ANON_KEY;

// Exported for the connectivity ping (src/connectivity.ts); the anon
// key is public by design, see above.
export const supabaseUrl = url;
export const supabaseAnonKey = anonKey;

export const supabaseConfigured = anonKey !== "REPLACE_WITH_ANON_KEY" && anonKey.length > 20;

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;

export type Role = "admin" | "interviewer" | "researcher";
