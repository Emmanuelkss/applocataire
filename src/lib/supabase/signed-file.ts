import "server-only";
import { isUuid } from "../uuid";
import { createClient } from "./server";

const EXPIRES_IN_SECONDS = 600;

/**
 * Redirige vers une URL signée temporaire. Le client de session est soumis à
 * RLS : le fichier d'un autre propriétaire donne la même réponse 404 qu'un
 * fichier absent.
 */
export async function redirectToFile(table: "attachments" | "receipts", id: string) {
  const notFound = Response.json({ error: "fichier_introuvable" }, { status: 404 });
  if (!isUuid(id)) return notFound;

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from(table)
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  // Une session absente n'a aucun droit sur la table et produit une erreur ici.
  if (error || !row?.storage_path) return notFound;

  const { data } = await supabase.storage
    .from(table)
    .createSignedUrl(row.storage_path, EXPIRES_IN_SECONDS);
  if (!data) return notFound;

  return new Response(null, {
    status: 302,
    headers: { location: data.signedUrl, "cache-control": "private, no-store" },
  });
}
