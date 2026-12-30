import { handleInboundSms, processPendingWork } from "./inbound";
import type { SmsDeps } from "./ports";
import { isValidSignature, parseTwilioParams, toTwiml } from "./twilio";

export type WebhookContext = {
  authToken: string;
  deps: SmsDeps;
  /** Exécute une tâche après la réponse HTTP (`after` de Next.js). */
  defer: (task: () => Promise<void>) => void;
};

/** Logique du webhook, séparée de la route pour être testée sans Next.js. */
export async function handleTwilioWebhook(
  request: Request,
  { authToken, deps, defer }: WebhookContext,
): Promise<Response> {
  const params = Object.fromEntries(new URLSearchParams(await request.text()));

  // Derrière un proxy, request.url n'a pas l'hôte public que Twilio a signé.
  const { pathname, search } = new URL(request.url);
  const publicUrl = `${deps.baseUrl}${pathname}${search}`;
  if (!isValidSignature(authToken, request.headers.get("x-twilio-signature"), publicUrl, params)) {
    return new Response("Signature invalide", { status: 403 });
  }

  const sms = parseTwilioParams(params);
  if (!sms) return new Response("Paramètres manquants", { status: 400 });

  const { result, reply } = await handleInboundSms(sms, deps);
  if (result.outcome === "non_attribue") {
    console.error(`SMS reçu au numéro ${sms.to}, qui n'est attribué à aucun propriétaire`);
  }
  defer(() => processPendingWork(deps));

  return new Response(toTwiml(reply), { headers: { "content-type": "text/xml; charset=utf-8" } });
}
