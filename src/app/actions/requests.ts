"use server";

import type { ActionState } from "@/components/form";
import { isStatus } from "@/lib/labels";
import { requireOwnerId } from "@/lib/owner";
import { createClient } from "@/lib/supabase/server";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { refreshAll, text, writeError } from "./result";

async function updateRequest(id: string, values: TablesUpdate<"requests">): Promise<ActionState> {
  await requireOwnerId();
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("requests").update(values).eq("id", id).select("id").maybeSingle(),
  );
  if (failure) return failure;
  refreshAll();
}

export async function setStatus(id: string, status: string): Promise<ActionState> {
  if (!isStatus(status)) return { error: "Ce statut n’existe pas." };
  return updateRequest(id, { status });
}

export async function setUrgent(id: string, urgent: boolean): Promise<ActionState> {
  return updateRequest(id, { urgency: urgent ? "urgente" : "normale" });
}

export async function saveNotes(id: string, data: FormData): Promise<ActionState> {
  const notes = text(data, "notes");
  if (notes.length > 10000) {
    return { error: "Les notes sont limitées à 10 000 caractères.", field: "notes" };
  }
  return (await updateRequest(id, { notes })) ?? { success: "Notes enregistrées." };
}
