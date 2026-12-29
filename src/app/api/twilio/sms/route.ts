import { after } from "next/server";
import { createSmsDeps, requireEnv } from "@/lib/sms";
import { handleTwilioWebhook } from "@/lib/sms/webhook";

/** Webhook « A message comes in » de Twilio. Contrat : docs/contrats.md. */
export async function POST(request: Request) {
  return handleTwilioWebhook(request, {
    authToken: requireEnv("TWILIO_AUTH_TOKEN"),
    deps: createSmsDeps(),
    defer: after,
  });
}
