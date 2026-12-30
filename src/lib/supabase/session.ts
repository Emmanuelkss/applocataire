import "server-only";
import { createClient } from "./server";

/** Identifiant du propriétaire connecté, vérifié auprès de Supabase Auth. */
export async function getOwnerId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
