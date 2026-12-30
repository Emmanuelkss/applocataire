import twilio from "twilio";
import type { InboundSms, MediaFetcher, SmsSender } from "./ports";

/** Vérifie X-Twilio-Signature pour l'URL publique exacte appelée par Twilio. */
export function isValidSignature(
  authToken: string,
  signature: string | null,
  url: string,
  params: Record<string, string>,
): boolean {
  return signature !== null && twilio.validateRequest(authToken, signature, url, params);
}

/** Retourne null si un champ obligatoire manque. */
export function parseTwilioParams(params: Record<string, string>): InboundSms | null {
  const { MessageSid, From, To, Body = "", NumMedia = "0", OptOutType } = params;
  if (!MessageSid || !From || !To) return null;

  const media = [];
  for (let i = 0; i < Number(NumMedia); i++) {
    const url = params[`MediaUrl${i}`];
    if (url) {
      media.push({ url, contentType: params[`MediaContentType${i}`] ?? "application/octet-stream" });
    }
  }
  return { messageSid: MessageSid, from: From, to: To, body: Body, media, optOutType: OptOutType };
}

export function toTwiml(reply: string | null): string {
  const response = new twilio.twiml.MessagingResponse();
  if (reply) response.message(reply);
  return response.toString();
}

export function createTwilioSender(accountSid: string, authToken: string): SmsSender {
  const client = twilio(accountSid, authToken, { timeout: 10_000 });
  return {
    async send({ from, to, body }) {
      try {
        const message = await client.messages.create({ from, to, body });
        return { ok: true, sid: message.sid };
      } catch (error) {
        console.error("Envoi Twilio échoué", error);
        const code = (error as { code?: unknown }).code;
        return { ok: false, errorCode: code === undefined ? "inconnu" : String(code) };
      }
    },
  };
}

export function createTwilioMediaFetcher(accountSid: string, authToken: string): MediaFetcher {
  const authorization = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
  return {
    async fetch(url) {
      // Les identifiants ne doivent partir que vers Twilio. fetch retire
      // l'en-tête Authorization à la redirection vers le CDN.
      const { protocol, hostname } = new URL(url);
      if (protocol !== "https:" || hostname !== "api.twilio.com") {
        throw new Error(`Hôte de média inattendu : ${hostname}`);
      }
      const response = await fetch(url, {
        headers: { authorization },
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`Téléchargement du média : HTTP ${response.status}`);
      return {
        data: new Uint8Array(await response.arrayBuffer()),
        contentType: (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase(),
      };
    },
  };
}
