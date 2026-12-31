"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { isDay, parseAmount } from "@/lib/format";
import { isCategory } from "@/lib/labels";
import { requireOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import { refreshAll, text, writeError } from "./result";

/**
 * Crée ou modifie un reçu. Le navigateur a déjà téléversé le fichier; `path` est
 * son chemin, que la base refuse hors du dossier du propriétaire.
 */
export async function saveReceipt(
  id: string | null,
  path: string | null,
  stay: boolean,
  data: FormData,
): Promise<ActionState> {
  await requireOwnerId();
  const amount = parseAmount(text(data, "amount"));
  if (!amount) return { error: "Écrivez un montant, par exemple 94,00.", field: "amount" };
  const spentOn = text(data, "spent_on");
  if (!isDay(spentOn)) return { error: "Choisissez la date de la dépense.", field: "spent_on" };
  const category = text(data, "category");
  if (!isCategory(category)) return { error: "Choisissez une catégorie.", field: "category" };
  const description = text(data, "description");
  if (description.length > 1000) {
    return { error: "La description est limitée à 1 000 caractères.", field: "description" };
  }

  const supabase = await createClient();
  const requestId = isUuid(text(data, "request_id")) ? text(data, "request_id") : null;
  let buildingId = text(data, "building_id");
  if (requestId) {
    const { data: request } = await supabase
      .from("requests")
      .select("units(building_id)")
      .eq("id", requestId)
      .maybeSingle();
    if (!request) return { error: "Cette réparation n’existe plus.", field: "request_id" };
    buildingId = request.units.building_id;
  }
  if (!isUuid(buildingId)) return { error: "Choisissez un immeuble.", field: "building_id" };

  const values = {
    amount_cents: amount,
    spent_on: spentOn,
    category,
    description,
    request_id: requestId,
    building_id: buildingId,
    ...(path && { storage_path: path }),
  };

  let previousPath: string | null = null;
  if (id && path) {
    const { data: previous } = await supabase
      .from("receipts")
      .select("storage_path")
      .eq("id", id)
      .maybeSingle();
    previousPath = previous?.storage_path ?? null;
  }
  const table = supabase.from("receipts");
  const query = id ? table.update(values).eq("id", id) : table.insert(values);
  const failure = writeError(await query.select("id").maybeSingle());
  if (failure) return failure;
  if (previousPath) await supabase.storage.from("receipts").remove([previousPath]);

  refreshAll();
  if (stay) return { success: "Reçu enregistré." };
  redirect("/recus");
}

export async function deleteReceipt(id: string): Promise<ActionState> {
  await requireOwnerId();
  const supabase = await createClient();
  const result = await supabase
    .from("receipts")
    .delete()
    .eq("id", id)
    .select("storage_path")
    .maybeSingle();
  const failure = writeError(result);
  if (failure) return failure;
  if (result.data?.storage_path) {
    await supabase.storage.from("receipts").remove([result.data.storage_path]);
  }
  refreshAll();
  redirect("/recus");
}
