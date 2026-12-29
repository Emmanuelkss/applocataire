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

const EMERGENCY =
  /\b(feu|feux|incendies?|flammes?|fumee|gaz|dangers?|dangereu(x|se|ses)|explosions?|explose|monoxyde|electrocut\w*|fire|smoke|gas|dangerous|carbon monoxide)\b/;
/** Expressions courantes qui contiennent « feu » sans évoquer un incendie. */
const NOT_EMERGENCY = /\b(couvre feu|feu vert)\b/g;

/**
 * Volontairement large : un faux positif envoie un rappel du 911, un faux
 * négatif peut coûter beaucoup plus cher.
 */
export function isEmergency(body: string): boolean {
  return EMERGENCY.test(normalizeText(body).replace(NOT_EMERGENCY, " "));
}

/** 0 = nouveau problème, 1..n = demande proposée, -1 = « existant ». */
export function parseChoice(body: string): number | null {
  const text = normalizeText(body);
  if (/^\d$/.test(text)) return Number(text);
  if (/^(un )?nouveau( probleme)?$/.test(text)) return 0;
  if (/^(probleme )?existant$/.test(text)) return -1;
  return null;
}
