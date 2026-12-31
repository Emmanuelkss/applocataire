import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SmsStore } from "../src/lib/sms/ports";

vi.mock("server-only", () => ({}));

import { createSmsDeps } from "../src/lib/sms";

const store = {} as SmsStore;

beforeEach(() => {
  vi.stubEnv("APP_BASE_URL", "http://localhost:3000");
  vi.stubEnv("TWILIO_ACCOUNT_SID", "");
  vi.stubEnv("TWILIO_AUTH_TOKEN", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createSmsDeps sans clés Twilio", () => {
  it("permet de répondre à un locataire en simulation", async () => {
    vi.stubEnv("SMS_MODE", "simulation");
    const { sender } = createSmsDeps({ store });
    expect(await sender.send({ from: "+15145550100", to: "+15145550105", body: "Bonjour" })).toEqual({
      ok: true,
      sid: expect.stringMatching(/^SIM/),
    });
  });

  it("refuse de télécharger une photo de Twilio", async () => {
    vi.stubEnv("SMS_MODE", "simulation");
    const { media } = createSmsDeps({ store });
    await expect(media.fetch("https://api.twilio.com/photo")).rejects.toThrow("TWILIO_ACCOUNT_SID");
  });

  it("échoue tout de suite hors simulation", () => {
    vi.stubEnv("SMS_MODE", "");
    expect(() => createSmsDeps({ store })).toThrow("TWILIO_ACCOUNT_SID");
  });
});
