import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getOwnerId } from "./supabase/session";

/**
 * Identifiant du propriétaire connecté; redirige vers la connexion sinon.
 * `io()` garde la suite de la page hors du prérendu : elle lit la date du jour.
 */
export const requireOwnerId = cache(async (): Promise<string> => {
  await io();
  const id = await getOwnerId();
  if (!id) redirect("/connexion");
  return id;
});

type Result<T> = { data: T; error: { message: string } | null };

/** Données d'une requête Supabase. Une erreur affiche error.tsx. */
export function unwrap<T>({ data, error }: Result<T>): NonNullable<T> {
  if (error || data === null || data === undefined) {
    throw new Error(`Lecture impossible : ${error?.message ?? "aucune donnée"}`);
  }
  return data;
}

const PAGE_SIZE = 1000;

/** Lit toutes les lignes : Supabase en retourne 1000 au maximum par requête. */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<Result<T[] | null>>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const next = unwrap(await page(rows.length, rows.length + PAGE_SIZE - 1));
    rows.push(...next);
    if (next.length < PAGE_SIZE) return rows;
  }
}
