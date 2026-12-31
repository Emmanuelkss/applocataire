import "server-only";
import type { ExpenseRow } from "./csv";
import { today } from "./format";
import { fetchAll } from "./owner";
import type { createClient } from "./supabase/server";
import { isUuid } from "./uuid";

type Filters = { year: number; buildingId?: string };

/** Lit ?annee= et ?immeuble=. L'année en cours remplace une valeur invalide. */
export function readExpenseFilters(year: unknown, building: unknown): Filters {
  return {
    year: Number(typeof year === "string" && /^20\d{2}$/.test(year) ? year : today().slice(0, 4)),
    buildingId: typeof building === "string" && isUuid(building) ? building : undefined,
  };
}

/** Dépenses de la plus récente à la plus ancienne, pour l'écran et l'export CSV. */
export async function readExpenses(
  supabase: Awaited<ReturnType<typeof createClient>>,
  { year, buildingId }: Filters,
): Promise<(ExpenseRow & { id: string; hasFile: boolean })[]> {
  const rows = await fetchAll((from, to) => {
    let query = supabase
      .from("receipts")
      .select(
        "id, spent_on, amount_cents, category, vendor, description, storage_path, buildings(name), requests(title, units(label))",
      )
      .gte("spent_on", `${year}-01-01`)
      .lte("spent_on", `${year}-12-31`);
    if (buildingId) query = query.eq("building_id", buildingId);
    return query.order("spent_on", { ascending: false }).order("id").range(from, to);
  });
  return rows.map(({ buildings, requests, storage_path, ...row }) => ({
    ...row,
    building: buildings.name,
    unit: requests?.units.label ?? "",
    request: requests?.title ?? "",
    hasFile: storage_path !== null,
  }));
}
