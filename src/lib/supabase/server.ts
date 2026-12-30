import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

/**
 * Client Supabase pour les Server Components, Server Actions et Route Handlers.
 * Utilise la session du propriétaire connecté, donc soumis aux règles RLS.
 */
export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabaseEnv();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Un Server Component ne peut pas écrire de cookies. Le
          // rafraîchissement de session doit se faire dans src/proxy.ts,
          // à ajouter avec l'authentification.
        }
      },
    },
  });
}
