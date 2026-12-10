import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv, publicEnv } from "@/lib/env";

/**
 * Server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Never import this helper into Client Components.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseAdminClient() must only run on the server.");
  }

  const { supabaseServiceRoleKey } = getServerEnv();
  if (!publicEnv.supabaseUrl || !supabaseServiceRoleKey) {
    return null;
  }

  return createClient(publicEnv.supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
