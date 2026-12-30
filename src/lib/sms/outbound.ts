import type { SentMessage, SmsDeps } from "./ports";

export const MAX_REPLY_LENGTH = 1600;
/** Code Twilio : le destinataire a répondu STOP. */
const TWILIO_UNSUBSCRIBED = "21610";

export type OwnerReplyResult =
  | { ok: true; message: SentMessage }
  | {
      ok: false;
      code: "message_invalide" | "demande_introuvable" | "numero_non_configure" | "locataire_desinscrit";
    }
  | { ok: false; code: "envoi_echoue"; message: SentMessage };

/** Envoie la réponse du propriétaire et l'ajoute à la conversation. */
export async function sendOwnerReply(
  input: { ownerId: string; requestId: string; body: string },
  { store, sender }: Pick<SmsDeps, "store" | "sender">,
): Promise<OwnerReplyResult> {
  const body = input.body.trim();
  if (!body || body.length > MAX_REPLY_LENGTH) return { ok: false, code: "message_invalide" };

  const target = await store.getReplyTarget(input.ownerId, input.requestId);
  if (!target) return { ok: false, code: "demande_introuvable" };
  if (target.opted_out) return { ok: false, code: "locataire_desinscrit" };
  if (!target.from) return { ok: false, code: "numero_non_configure" };

  const id = await store.createOwnerMessage(target, body);
  const sent = await sender.send({ from: target.from, to: target.to, body });
  if (sent.ok) {
    return { ok: true, message: await store.finishOwnerMessage(id, { status: "envoye", sid: sent.sid }) };
  }

  const message = await store.finishOwnerMessage(id, { status: "echec", errorCode: sent.errorCode });
  if (sent.errorCode === TWILIO_UNSUBSCRIBED) {
    await store.recordOptOut(target.owner_id, target.to);
    return { ok: false, code: "locataire_desinscrit" };
  }
  return { ok: false, code: "envoi_echoue", message };
}
