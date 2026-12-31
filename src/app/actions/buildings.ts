"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import { refreshAll, text, writeError } from "./result";

const DUPLICATE_UNIT = {
  "23505": { error: "Ce logement existe déjà dans l’immeuble.", field: "label" },
};

export async function saveBuilding(id: string | null, data: FormData): Promise<ActionState> {
  await requireOwnerId();
  const name = text(data, "name");
  const address = text(data, "address");
  if (!name || name.length > 200) {
    return { error: "Donnez un nom à l’immeuble, par exemple son adresse.", field: "name" };
  }
  if (address.length > 500) return { error: "Cette adresse est trop longue.", field: "address" };

  const supabase = await createClient();
  const table = supabase.from("buildings");
  const query = id ? table.update({ name, address }).eq("id", id) : table.insert({ name, address });
  const result = await query.select("id").maybeSingle();
  const failure = writeError(result);
  if (failure) return failure;
  refreshAll();
  // Un nouvel immeuble a besoin de logements : ouvrir sa page pour les ajouter.
  if (!id) redirect(`/immeubles/${result.data!.id}`);
  return { success: "Immeuble enregistré." };
}

export async function deleteBuilding(id: string): Promise<ActionState> {
  await requireOwnerId();
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("buildings").delete().eq("id", id).select("id").maybeSingle(),
    { "23503": { error: "Cet immeuble contient des logements ou des reçus. Il ne peut pas être supprimé." } },
  );
  if (failure) return failure;
  refreshAll();
  redirect("/immeubles");
}

function readLabel(data: FormData) {
  const label = text(data, "label");
  const invalid: ActionState =
    !label || label.length > 100
      ? { error: "Écrivez le numéro ou le nom du logement.", field: "label" }
      : undefined;
  return { label, invalid };
}

export async function addUnit(buildingId: string, data: FormData): Promise<ActionState> {
  await requireOwnerId();
  const { label, invalid } = readLabel(data);
  if (invalid) return invalid;
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("units").insert({ building_id: buildingId, label }).select("id").maybeSingle(),
    DUPLICATE_UNIT,
  );
  if (failure) return failure;
  refreshAll();
  return { success: `Logement ${label} ajouté.` };
}

export async function renameUnit(id: string, data: FormData): Promise<ActionState> {
  await requireOwnerId();
  const { label, invalid } = readLabel(data);
  if (invalid) return invalid;
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("units").update({ label }).eq("id", id).select("id").maybeSingle(),
    DUPLICATE_UNIT,
  );
  if (failure) return failure;
  refreshAll();
  return { success: "Logement renommé." };
}

export async function deleteUnit(id: string): Promise<ActionState> {
  await requireOwnerId();
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("units").delete().eq("id", id).select("id").maybeSingle(),
    { "23503": { error: "Ce logement a un locataire ou des demandes. Il ne peut pas être supprimé." } },
  );
  if (failure) return failure;
  refreshAll();
}
