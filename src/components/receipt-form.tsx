"use client";

import { useState } from "react";
import { saveReceipt } from "@/app/actions/receipts";
import { parseAmount, toDecimal } from "@/lib/format";
import { CATEGORIES } from "@/lib/labels";
import { createClient } from "@/lib/supabase/client";
import { newUuid } from "@/lib/uuid";
import { Field, Form, Select, type ActionState } from "./form";

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  pdf: "application/pdf",
};

export type ReceiptValues = {
  id: string;
  amount_cents: number;
  spent_on: string;
  category: string;
  description: string;
  building_id: string;
  request_id: string | null;
  storage_path: string | null;
};
type Option = { id: string; label: string };

/** Formulaire de reçu. `requestId` l'attache d'office à une demande. */
export function ReceiptForm({
  ownerId,
  today,
  requestId,
  receipt,
  buildings = [],
  requests = [],
}: {
  ownerId: string;
  today: string;
  requestId?: string;
  receipt?: ReceiptValues;
  buildings?: Option[];
  requests?: Option[];
}) {
  const [linked, setLinked] = useState(receipt?.request_id ?? "");

  async function save(data: FormData): Promise<ActionState> {
    const file = data.get("photo");
    data.delete("photo");
    // Vérifié avant le téléversement pour ne pas envoyer un fichier pour rien.
    if (!parseAmount(String(data.get("amount") ?? ""))) {
      return { error: "Écrivez un montant, par exemple 94,00.", field: "amount" };
    }

    let path: string | null = null;
    const storage = createClient().storage.from("receipts");
    if (file instanceof File && file.size > 0) {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      const contentType = TYPES[extension];
      if (!contentType) return { error: "Choisissez une photo ou un PDF.", field: "photo" };
      if (file.size > MAX_BYTES) return { error: "Ce fichier dépasse 10 Mo.", field: "photo" };
      path = `${ownerId}/${newUuid()}.${extension}`;
      const { error } = await storage.upload(path, file, { contentType });
      if (error) return { error: "Le fichier n’a pas pu être envoyé. Réessayez.", field: "photo" };
    }

    const result = await saveReceipt(receipt?.id ?? null, path, Boolean(requestId), data);
    if (result?.error && path) await storage.remove([path]);
    return result;
  }

  return (
    <Form action={save} submit="Enregistrer le reçu" resetOnSuccess={!receipt}>
      <Field
        label={receipt?.storage_path ? "Remplacer le fichier" : "Photo ou PDF du reçu"}
        hint="Facultatif, 10 Mo au maximum."
        name="photo"
        type="file"
        accept={Object.keys(TYPES).map((extension) => `.${extension}`).join(",")}
      />
      <div className="flex flex-col gap-4 min-[400px]:flex-row">
        <Field
          label="Montant ($)"
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          placeholder="94,00"
          defaultValue={receipt && toDecimal(receipt.amount_cents)}
        />
        <Field label="Date" name="spent_on" type="date" defaultValue={receipt?.spent_on ?? today} />
      </div>
      <Select label="Catégorie" name="category" defaultValue={receipt?.category ?? ""}>
        <option value="">Choisir</option>
        {Object.entries(CATEGORIES).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>
      {requestId ? (
        <input type="hidden" name="request_id" value={requestId} />
      ) : (
        <>
          <Select
            label="Réparation associée"
            hint="Elle indique aussi le logement concerné."
            name="request_id"
            value={linked}
            onChange={(event) => setLinked(event.target.value)}
          >
            <option value="">Aucune</option>
            {requests.map((request) => (
              <option key={request.id} value={request.id}>
                {request.label}
              </option>
            ))}
          </Select>
          {!linked && (
            <Select label="Immeuble" name="building_id" defaultValue={receipt?.building_id ?? ""}>
              <option value="">Choisir</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.label}
                </option>
              ))}
            </Select>
          )}
        </>
      )}
      <Field
        label="Description"
        hint="Facultatif."
        name="description"
        maxLength={1000}
        defaultValue={receipt?.description}
      />
    </Form>
  );
}
