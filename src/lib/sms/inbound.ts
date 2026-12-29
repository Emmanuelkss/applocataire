import type { InboundResult, InboundSms, SmsDeps } from "./ports";
import { buildNotification, buildReply, OPT_OUT_CONFIRMATION } from "./replies";
import { isEmergency, parseChoice, parseKeyword } from "./text";

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const MAX_ATTEMPTS = 3;

/**
 * Point d'entrée commun au webhook Twilio et au simulateur. Enregistre le SMS et
 * retourne la réponse à envoyer au locataire. Appeler ensuite
 * `processPendingWork` pour copier les photos et aviser le propriétaire.
 */
export async function handleInboundSms(
  sms: InboundSms,
  { store }: Pick<SmsDeps, "store">,
): Promise<{ result: InboundResult; reply: string | null }> {
  const keyword = parseKeyword(sms.body, sms.optOutType);
  const emergency = keyword.kind === "message" && isEmergency(sms.body);

  const result = await store.processInbound({
    p_message_sid: sms.messageSid,
    p_from: sms.from,
    p_to: sms.to,
    p_body: sms.body,
    p_media: sms.media,
    p_kind: keyword.kind,
    p_is_emergency: emergency,
    p_choice: sms.media.length === 0 ? parseChoice(sms.body) : null,
  });

  if (result.outcome === "desinscription") {
    const confirm = keyword.kind === "opt_out" && !keyword.handledByTwilio;
    return { result, reply: confirm ? OPT_OUT_CONFIRMATION : null };
  }

  const reply = buildReply(result, emergency);
  if (reply && result.tenant_id) {
    try {
      await store.recordAutoReply(result, reply);
    } catch (error) {
      // Le locataire doit recevoir sa réponse même si l'historique échoue.
      console.error("Réponse automatique non enregistrée", error);
    }
  }
  return { result, reply };
}

/**
 * Traite les photos et notifications en attente, y compris celles laissées par
 * un appel précédent interrompu.
 */
export async function processPendingWork(deps: SmsDeps): Promise<void> {
  const results = await Promise.allSettled([sendNotifications(deps), storeAttachments(deps)]);
  for (const result of results) {
    if (result.status === "rejected") console.error("Traitement SMS différé échoué", result.reason);
  }
}

async function storeAttachments({ store, media }: SmsDeps): Promise<void> {
  for (const attachment of await store.listPendingAttachments(20)) {
    try {
      const file = await media.fetch(attachment.source_url);
      const extension = EXTENSIONS[file.contentType];
      if (!extension || file.data.byteLength > MAX_MEDIA_BYTES) {
        await store.failAttachment(attachment, "refuse");
        continue;
      }
      const path = `${attachment.owner_id}/${attachment.id}.${extension}`;
      await store.saveAttachment(attachment, path, file);
    } catch (error) {
      console.error(`Pièce jointe ${attachment.id} non copiée`, error);
      const lastAttempt = attachment.attempts + 1 >= MAX_ATTEMPTS;
      await store.failAttachment(attachment, lastAttempt ? "echec" : "en_attente");
    }
  }
}

async function sendNotifications({ store, sender, baseUrl }: SmsDeps): Promise<void> {
  for (const notification of await store.claimNotifications(20)) {
    if (!notification.route) {
      await store.finishNotification(notification.id, "ignore");
      continue;
    }
    const body = buildNotification(
      notification.kind,
      notification.request_title,
      notification.request_id,
      baseUrl,
    );
    const sent = await sender.send({ ...notification.route, body });
    await store.finishNotification(
      notification.id,
      sent.ok ? "envoye" : "echec",
      sent.ok ? undefined : sent.errorCode,
    );
  }
}
