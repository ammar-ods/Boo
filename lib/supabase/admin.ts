import { createClient } from "@supabase/supabase-js";
import {
  isSupabaseConfigured,
  supabaseServiceKey,
  supabaseUrl,
  supabaseAnonKey,
} from "./env";

export function createAdminClient(options?: { storefront?: boolean }) {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured");
  }

  const key = supabaseServiceKey() || supabaseAnonKey();
  return createClient(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (url, init) => {
        if (!options?.storefront) return fetch(url, { ...init, cache: "no-store" });
        const nextInit = { ...(init ?? {}) };
        delete nextInit.cache;
        return fetch(url, { ...nextInit, next: { revalidate: 60, tags: ["storefront"] } });
      },
    },
  });
}
