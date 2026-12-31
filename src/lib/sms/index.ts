import "server-only";
import { randomUUID } from "node:crypto";
import { createAdminClient } from "../supabase/admin";
import type { SmsDeps, SmsSender } from "./ports";
import { createSupabaseStore } from "./supabase-store";
import { createTwilioMediaFetcher, createTwilioSender } from "./twilio";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Configuration manquante : ${name}`);
  return value;
}

/** N'envoie rien. Les messages sont enregistrés comme envoyés. */
const simulatedSender: SmsSender = {
  async send() {
    return { ok: true, sid: `SIM${randomUUID()}` };
  },
};

/**
 * Dépendances réelles du traitement des SMS. SMS_MODE=simulation remplace
 * l'envoi Twilio. Le simulateur fournit aussi son propre `media`.
 */
export function createSmsDeps(overrides: Partial<SmsDeps> = {}): SmsDeps {
  const simulation = process.env.SMS_MODE === "simulation";
  const twilioCredentials = () =>
    [requireEnv("TWILIO_ACCOUNT_SID"), requireEnv("TWILIO_AUTH_TOKEN")] as const;

  return {
    store: overrides.store ?? createSupabaseStore(createAdminClient()),
    sender:
      overrides.sender ??
      (simulation ? simulatedSender : createTwilioSender(...twilioCredentials())),
    // Clés lues au téléchargement seulement : répondre à un locataire en
    // simulation ne demande pas de compte Twilio.
    media: overrides.media ?? {
      fetch: async (url) => createTwilioMediaFetcher(...twilioCredentials()).fetch(url),
    },
    baseUrl: overrides.baseUrl ?? requireEnv("APP_BASE_URL").replace(/\/+$/, ""),
  };
}
