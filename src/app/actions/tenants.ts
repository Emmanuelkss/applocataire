"use server";

import { redirect } from "next/navigation";
import type { ActionState } from "@/components/form";
import { requireOwnerId } from "@/lib/owner";
import { toE164 } from "@/lib/sms/phone";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";
import { refreshAll, text, writeError } from "./result";

const NOT_FOUND = "PT404";
const ALREADY_SORTED = { error: "Ce message est déjà classé. Revenez à la liste." };
const PHONE_TAKEN = {
  "23505": { error: "Un autre locataire actif utilise déjà ce numéro.", field: "phone" },
};

function readTenant(data: FormData) {
  const full_name = text(data, "full_name");
  const phone = toE164(text(data, "phone"));
  const unit_id = text(data, "unit_id");
  const fail = (error: string, field: string) => ({ invalid: { error, field } });
  if (!full_name || full_name.length > 200) return fail("Écrivez le nom du locataire.", "full_name");
  if (!phone) return fail("Écrivez un numéro complet, comme 514 555-0101.", "phone");
  if (!isUuid(unit_id)) return fail("Choisissez un logement.", "unit_id");
  return { tenant: { full_name, phone, unit_id } };
}

/**
 * Crée un locataire. Avec un message « À classer », le rattache aussitôt.
 * `fromBuildings` ramène à la liste des immeubles, d'où le formulaire a été ouvert.
 */
export async function createTenant(
  messageId: string | null,
  fromBuildings: boolean,
  data: FormData,
): Promise<ActionState> {
  await requireOwnerId();
  const read = readTenant(data);
  if ("invalid" in read) return read.invalid;
  const { tenant } = read;

  const supabase = await createClient();
  const created = await supabase.from("tenants").insert(tenant).select("id").maybeSingle();
  const failure = writeError(created, PHONE_TAKEN);
  if (failure) return failure;
  refreshAll();
  if (!messageId) redirect(fromBuildings ? "/immeubles" : "/locataires");

  const { data: requestId, error } = await supabase.rpc("classify_message", {
    p_unclassified_id: messageId,
    p_tenant_id: created.data!.id,
  });
  // Le locataire existe déjà : la liste permet de lui rattacher le message.
  redirect(error ? "/a-classer" : `/demandes/${requestId}`);
}

export async function updateTenant(id: string, data: FormData): Promise<ActionState> {
  await requireOwnerId();
  const read = readTenant(data);
  if ("invalid" in read) return read.invalid;
  const { tenant } = read;
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("tenants").update(tenant).eq("id", id).select("id").maybeSingle(),
    PHONE_TAKEN,
  );
  if (failure) return failure;
  refreshAll();
  return { success: "Locataire enregistré." };
}

export async function setTenantActive(id: string, active: boolean): Promise<ActionState> {
  await requireOwnerId();
  const supabase = await createClient();
  const failure = writeError(
    await supabase.from("tenants").update({ active }).eq("id", id).select("id").maybeSingle(),
    { "23505": { error: "Son numéro appartient maintenant à un autre locataire actif." } },
  );
  if (failure) return failure;
  refreshAll();
}

export async function classifyMessage(messageId: string, data: FormData): Promise<ActionState> {
  await requireOwnerId();
  const tenantId = text(data, "tenant_id");
  const requestId = text(data, "request_id");
  if (!isUuid(tenantId)) return { error: "Choisissez d’abord un locataire.", field: "tenant_id" };

  const supabase = await createClient();
  const result = await supabase.rpc("classify_message", {
    p_unclassified_id: messageId,
    p_tenant_id: tenantId,
    ...(isUuid(requestId) && { p_request_id: requestId }),
  });
  const failure = writeError(result, { [NOT_FOUND]: ALREADY_SORTED });
  if (failure) return failure;
  refreshAll();
  redirect(`/demandes/${result.data}`);
}

export async function dismissMessage(messageId: string): Promise<ActionState> {
  await requireOwnerId();
  const supabase = await createClient();
  const { error } = await supabase.rpc("dismiss_message", { p_unclassified_id: messageId });
  const failure = writeError({ error }, { [NOT_FOUND]: ALREADY_SORTED });
  if (failure) return failure;
  refreshAll();
}
