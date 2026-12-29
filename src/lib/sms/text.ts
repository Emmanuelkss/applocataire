/** Analyse du texte des SMS. Aucun accès réseau ni base de données ici. */

/** Minuscules, sans accents ni ponctuation : « ARRÊT! » devient « arret ». */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Mots traités par Twilio, qui bloque le numéro et répond lui-même. */
const TWILIO_OPT_OUT = new Set([
  "stop",
  "stopall",
  "unsubscribe",
  "end",
  "quit",
  "revoke",
  "optout",
  "cancel",
]);
/** Mots que Twilio ne connaît pas : l'application bloque et confirme. */
const APP_OPT_OUT = new Set(["arret", "arreter", "desabonner", "desabonnement"]);
const OPT_IN = new Set(["start", "unstop"]);

export type Keyword =
  | { kind: "message" }
  | { kind: "opt_in" }
  | { kind: "opt_out"; handledByTwilio: boolean };

/**
 * Le message entier doit être le mot-clé : « stop » désinscrit, mais « l'eau ne
 * stoppe pas » reste une demande.
 */
export function parseKeyword(body: string, optOutType?: string): Keyword {
  // Présent seulement avec Advanced Opt-Out : Twilio a déjà répondu.
  if (optOutType === "STOP") return { kind: "opt_out", handledByTwilio: true };
  if (optOutType === "START") return { kind: "opt_in" };

  const text = normalizeText(body);
  if (TWILIO_OPT_OUT.has(text)) return { kind: "opt_out", handledByTwilio: true };
  if (APP_OPT_OUT.has(text)) return { kind: "opt_out", handledByTwilio: false };
  if (OPT_IN.has(text)) return { kind: "opt_in" };
  return { kind: "message" };
}
