import "server-only";
import { revalidatePath } from "next/cache";

type DbError = { code?: string; message: string } | null;

export const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === "string" ? value.trim() : "";
};

/** Vide le cache de navigation : une donnée apparaît souvent sur plusieurs écrans. */
export const refreshAll = () => revalidatePath("/", "layout");

/**
 * Traduit le résultat d'une écriture. `byCode` associe un code PostgreSQL à un
 * message précis. RLS rend invisible la ligne d'un autre propriétaire : aucune
 * ligne modifiée signifie qu'elle n'existe pas pour lui.
 */
export function writeError(
  { data, error }: { data?: unknown; error: DbError },
  byCode: Record<string, { error: string; field?: string }> = {},
): { error: string; field?: string } | undefined {
  if (error) {
    const known = error.code ? byCode[error.code] : undefined;
    if (known) return known;
    console.error("Écriture Supabase :", error.code, error.message);
    return { error: "L’enregistrement a échoué. Réessayez dans un instant." };
  }
  if (data === null) return { error: "Cet élément n’existe plus. Revenez à la liste." };
}
