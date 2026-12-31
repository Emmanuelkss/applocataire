"use client";

import { useRouter } from "next/navigation";
import { Form, TextArea, type ActionState } from "@/components/form";

const MAX_LENGTH = 1600;
const ERRORS: Record<string, string> = {
  message_invalide: `Écrivez un message de 1 à ${MAX_LENGTH} caractères.`,
  non_connecte: "Votre session a expiré. Reconnectez-vous, puis réessayez.",
  demande_introuvable: "Cette demande n’existe plus.",
  locataire_desinscrit: "Ce locataire refuse maintenant les SMS. Appelez-le plutôt.",
  numero_non_configure: "Aucun numéro SMS n’est attribué à votre compte.",
  envoi_echoue: "Le SMS n’a pas pu être envoyé. Il reste marqué « Non envoyé » dans la conversation.",
};

/** Réponse au locataire par POST /api/requests/{id}/messages (docs/contrats.md). */
export function ReplyForm({ requestId, tenantName }: { requestId: string; tenantName: string }) {
  const router = useRouter();

  async function send(data: FormData): Promise<ActionState> {
    const body = String(data.get("body") ?? "").trim();
    if (!body || body.length > MAX_LENGTH) return { error: ERRORS.message_invalide, field: "body" };

    const response = await fetch(`/api/requests/${requestId}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body }),
    });
    // Un envoi refusé par Twilio est aussi ajouté à la conversation.
    router.refresh();
    if (response.ok) return { success: "Réponse envoyée." };
    const payload: { error?: string } | null = await response.json().catch(() => null);
    return { error: ERRORS[payload?.error ?? ""] ?? "Le SMS n’a pas pu être envoyé. Réessayez." };
  }

  return (
    <Form action={send} submit="Envoyer le SMS" resetOnSuccess>
      <TextArea label={`Répondre à ${tenantName} par SMS`} name="body" rows={3} maxLength={MAX_LENGTH} />
    </Form>
  );
}
