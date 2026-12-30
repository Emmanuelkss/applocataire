import type { InboundResult, NotificationKind } from "./ports";

const EMERGENCY =
  "URGENCE : si vous êtes en danger, quittez les lieux et appelez le 911 maintenant. AppLocataire ne remplace pas les services d'urgence.";

export const OPT_OUT_CONFIRMATION =
  "Vous êtes désinscrit et ne recevrez plus de textos. Répondez START pour vous réinscrire.";

/** Accusé de réception automatique, ou null s'il ne faut rien envoyer. */
export function buildReply(result: InboundResult, isEmergency: boolean): string | null {
  switch (result.outcome) {
    case "doublon":
    case "desinscription":
    case "reinscription":
      return null;
    case "non_attribue":
      return isEmergency ? EMERGENCY : null;
  }
  if (result.opted_out) return null;
  if (isEmergency) return `${EMERGENCY} Votre message a été transmis au propriétaire.`;

  switch (result.outcome) {
    case "a_classer":
      // Une seule réponse par 24 h, pour ne pas dialoguer avec un robot.
      return result.first_contact
        ? "Votre numéro n'est pas reconnu. Votre message a été transmis au propriétaire. Répondez ARRET pour ne plus recevoir de textos."
        : null;
    case "nouvelle_demande":
      return `Demande reçue : « ${result.request_title} ». Votre propriétaire est avisé. Répondez ARRET pour ne plus recevoir de textos.`;
    case "message_ajoute":
      return `Message ajouté à la demande « ${result.request_title} ». Votre propriétaire est avisé.`;
    case "precision_demandee": {
      const options = (result.options ?? []).map((title, i) => `${i + 1} : ${title}`);
      return [
        "Votre message concerne-t-il un problème déjà signalé? Répondez par un chiffre.",
        ...options,
        "0 : Nouveau problème",
      ].join("\n");
    }
    default:
      return null;
  }
}

export function buildNotification(
  kind: NotificationKind,
  requestTitle: string | null,
  requestId: string | null,
  baseUrl: string,
): string {
  const link = `${baseUrl}${requestId ? `/demandes/${requestId}` : "/a-classer"}`;
  const title = requestTitle ? ` : ${requestTitle}` : "";
  const label: Record<NotificationKind, string> = {
    nouvelle_demande: `Nouvelle demande${title}`,
    nouveau_message: `Nouveau message${title}`,
    a_preciser: "Un locataire a écrit sans préciser le problème concerné",
    a_classer: "Message d'un numéro inconnu à classer",
    urgence: `URGENCE possible${title || ", numéro inconnu"}`,
  };
  return `AppLocataire. ${label[kind]}\n${link}`;
}
