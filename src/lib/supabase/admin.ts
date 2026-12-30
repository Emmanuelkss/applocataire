import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Client serveur qui CONTOURNE RLS. Réservé au traitement des SMS : toute autre
 * lecture ou écriture doit passer par `createClient` de ./server.
 */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) throw new Error("Configuration manquante : SUPABASE_SECRET_KEY");
  return createClient<Database>(getSupabaseEnv().url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = ReturnType<typeof createAdminClient>;
