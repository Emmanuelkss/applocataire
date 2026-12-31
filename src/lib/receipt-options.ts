import "server-only";
import { formatDate } from "./format";
import { fetchAll, unwrap } from "./owner";
import type { createClient } from "./supabase/server";

/** Immeubles et réparations proposés dans le formulaire de reçu. */
export async function readReceiptOptions(supabase: Awaited<ReturnType<typeof createClient>>) {
  const [buildings, requests] = await Promise.all([
    supabase.from("buildings").select("id, name").order("name"),
    fetchAll((from, to) =>
      supabase
        .from("requests")
        .select("id, title, created_at, units(label, buildings(name))")
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  return {
    buildings: unwrap(buildings).map(({ id, name }) => ({ id, label: name })),
    requests: requests.map(({ id, title, created_at, units }) => ({
      id,
      label: `${title} (${units.buildings.name}, logement ${units.label}, ${formatDate(created_at)})`,
    })),
  };
}
