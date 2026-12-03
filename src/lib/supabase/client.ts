import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isDemoMode } from "../config";

let client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (isDemoMode || !SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  if (!client) {
    client = createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}
