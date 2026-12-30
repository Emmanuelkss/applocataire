import type { PGlite } from "@electric-sql/pglite";
import twilio from "twilio";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { sendOwnerReply } from "../src/lib/sms/outbound";
import type { SendResult, SmsDeps } from "../src/lib/sms/ports";
import { handleTwilioWebhook } from "../src/lib/sms/webhook";
import { createDatabase, OWNER_A, OWNER_B, PHONE, queryAs, seed, type Seed } from "./database";
import { createPgliteStore } from "./pglite-store";

const AUTH_TOKEN = "jeton-de-test";
const BASE_URL = "https://app.example.test";
const PATH = "/api/twilio/sms";

let db: PGlite;
let data: Seed;
let store: ReturnType<typeof createPgliteStore>;
const send = vi.fn<(sms: { from: string; to: string; body: string }) => Promise<SendResult>>();
const fetchMedia = vi.fn<SmsDeps["media"]["fetch"]>();
let deps: SmsDeps;
let sid = 0;

beforeAll(async () => {
  db = await createDatabase();
});
beforeEach(async () => {
  data = await seed(db);
  store = createPgliteStore(db);
  send.mockReset().mockImplementation(async () => ({ ok: true, sid: `SMout${++sid}` }));
  fetchMedia
    .mockReset()
    .mockResolvedValue({ data: new Uint8Array([1, 2, 3]), contentType: "image/jpeg" });
  deps = { store, sender: { send }, media: { fetch: fetchMedia }, baseUrl: BASE_URL };
});

async function receive(overrides: Record<string, string> = {}, signature?: string) {
  const params: Record<string, string> = {
    MessageSid: `SMin${++sid}`,
    From: PHONE.tenantA,
    To: PHONE.smsA,
    Body: "Le robinet coule",
    NumMedia: "0",
    ...overrides,
  };
  const tasks: Array<() => Promise<void>> = [];
  const response = await handleTwilioWebhook(
    // Hôte interne différent de l'hôte public, comme derrière un proxy.
    new Request(`http://localhost:3000${PATH}`, {
      method: "POST",
      headers: {
        "x-twilio-signature":
          signature ?? twilio.getExpectedTwilioSignature(AUTH_TOKEN, BASE_URL + PATH, params),
      },
      body: new URLSearchParams(params),
    }),
    { authToken: AUTH_TOKEN, deps, defer: (task) => tasks.push(task) },
  );
  for (const task of tasks) await task();
  const xml = await response.text();
  return { status: response.status, reply: /<Message>([\s\S]*)<\/Message>/.exec(xml)?.[1] ?? null };
}

const rows = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql)).rows;

describe("signature", () => {
  it("refuse une signature invalide ou absente sans rien enregistrer", async () => {
    expect((await receive({}, "mauvaise")).status).toBe(403);
    expect((await receive({}, "")).status).toBe(403);
    expect(await rows("select * from inbound_sms_log")).toHaveLength(0);
  });
});

describe("locataire reconnu", () => {
  it("crée une demande, répond et avise le propriétaire", async () => {
    const { status, reply } = await receive();
    expect(status).toBe(200);
    expect(reply).toContain("Demande reçue : « Le robinet coule »");

    const [request] = await rows("select * from requests");
    expect(request).toMatchObject({
      owner_id: OWNER_A,
      tenant_id: data.A.tenant,
      unit_id: data.A.unit,
      status: "nouveau",
      urgency: "normale",
    });
    expect(request.created_at).toBeInstanceOf(Date);
    expect(await rows("select author, request_id from messages order by created_at")).toEqual([
      { author: "locataire", request_id: request.id },
      { author: "systeme", request_id: request.id },
    ]);
    expect(send).toHaveBeenCalledExactlyOnceWith({
      from: PHONE.smsA,
      to: PHONE.ownerA,
      body: expect.stringContaining(`${BASE_URL}/demandes/${request.id}`),
    });
  });

  it("ignore un doublon", async () => {
    await receive({ MessageSid: "SMdouble" });
    const second = await receive({ MessageSid: "SMdouble" });
    expect(second).toEqual({ status: 200, reply: null });
    expect(await rows("select * from requests")).toHaveLength(1);
    expect(await rows("select * from messages where direction = 'entrant'")).toHaveLength(1);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("photos", () => {
  const photo = {
    Body: "",
    NumMedia: "1",
    MediaUrl0: "https://api.twilio.com/media/1",
    MediaContentType0: "image/jpeg",
  };

  it("copie la photo dans le dossier du propriétaire", async () => {
    await receive(photo);
    const [attachment] = await rows<{ status: string; storage_path: string }>("select * from attachments");
    expect(attachment.status).toBe("stocke");
    expect(attachment.storage_path).toMatch(new RegExp(`^${OWNER_A}/.+\\.jpg$`));
    expect(store.files.has(attachment.storage_path)).toBe(true);
    expect(await rows("select title from requests")).toEqual([{ title: "Photo sans texte" }]);
  });

  it("réessaie un téléchargement échoué au message suivant, puis abandonne", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMedia.mockRejectedValue(new Error("réseau"));
    await receive(photo);
    expect(await rows("select status, attempts from attachments")).toEqual([
      { status: "en_attente", attempts: 1 },
    ]);
    await receive();
    await receive();
    expect(await rows("select status, attempts from attachments")).toEqual([
      { status: "echec", attempts: 3 },
    ]);
    log.mockRestore();
  });

  it("refuse un fichier qui n'est pas une image", async () => {
    fetchMedia.mockResolvedValue({ data: new Uint8Array([1]), contentType: "text/html" });
    await receive(photo);
    expect(await rows("select status from attachments")).toEqual([{ status: "refuse" }]);
  });
});

describe("demande déjà ouverte", () => {
  beforeEach(async () => {
    await receive();
  });

  it("demande de préciser, puis ajoute au problème existant", async () => {
    const question = await receive({ Body: "C'est pire ce matin" });
    expect(question.reply).toContain("1 : Le robinet coule");
    expect(question.reply).toContain("0 : Nouveau problème");
    expect(await rows("select * from messages where request_id is null")).toHaveLength(2);

    const answer = await receive({ Body: "1" });
    expect(answer.reply).toContain("Message ajouté");
    expect(await rows("select * from requests")).toHaveLength(1);
    expect(await rows("select * from messages where request_id is null")).toHaveLength(0);
  });

  it("crée une demande à partir du message en attente", async () => {
    await receive({ Body: "La porte ne ferme plus" });
    const answer = await receive({ Body: "Nouveau" });
    expect(answer.reply).toContain("« La porte ne ferme plus »");
    expect(await rows("select title from requests order by created_at")).toEqual([
      { title: "Le robinet coule" },
      { title: "La porte ne ferme plus" },
    ]);
  });

  it("repose la question si le choix n'existe pas", async () => {
    await receive({ Body: "La porte ne ferme plus" });
    expect((await receive({ Body: "7" })).reply).toContain("Répondez par un chiffre");
    expect(await rows("select * from requests")).toHaveLength(1);
  });

  it("crée directement une demande si la précédente est réglée", async () => {
    await db.exec("update requests set status = 'regle'");
    expect((await receive({ Body: "La porte ne ferme plus" })).reply).toContain("Demande reçue");
  });

  it("laisse le propriétaire trancher si le locataire ne répond pas", async () => {
    await receive({ Body: "La porte ne ferme plus" });
    const sql = "select assign_pending_messages($1) as id";
    await expect(queryAs(db, "authenticated", OWNER_B, sql, [data.A.tenant])).rejects.toThrow();
    await queryAs(db, "authenticated", OWNER_A, sql, [data.A.tenant]);
    expect(await rows("select * from requests")).toHaveLength(2);
    expect(await rows("select * from tenant_dialogs")).toHaveLength(0);
  });
});

describe("numéro inconnu", () => {
  it("va dans « À classer » et ne reçoit qu'une réponse par jour", async () => {
    expect((await receive({ From: PHONE.unknown })).reply).toContain("pas reconnu");
    expect((await receive({ From: PHONE.unknown })).reply).toBeNull();
    expect(await rows("select owner_id, status from unclassified_messages")).toEqual([
      { owner_id: OWNER_A, status: "a_classer" },
      { owner_id: OWNER_A, status: "a_classer" },
    ]);
    expect(await rows("select * from requests")).toHaveLength(0);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("ne reconnaît pas le locataire d'un autre propriétaire", async () => {
    await receive({ From: PHONE.tenantB });
    expect(await rows("select owner_id from unclassified_messages")).toEqual([{ owner_id: OWNER_A }]);
  });

  it("se classe vers un locataire, avec sa photo", async () => {
    await receive({
      From: PHONE.unknown,
      NumMedia: "1",
      MediaUrl0: "https://api.twilio.com/media/1",
      MediaContentType0: "image/jpeg",
    });
    const [{ id }] = await rows<{ id: string }>("select id from unclassified_messages");
    const sql = "select classify_message($1, $2) as id";
    await expect(queryAs(db, "authenticated", OWNER_B, sql, [id, data.B.tenant])).rejects.toThrow();
    await expect(queryAs(db, "authenticated", OWNER_A, sql, [id, data.B.tenant])).rejects.toThrow();
    await queryAs(db, "authenticated", OWNER_A, sql, [id, data.A.tenant]);
    expect(
      await rows(`select r.title, a.status from requests r
        join messages m on m.request_id = r.id join attachments a on a.message_id = m.id`),
    ).toEqual([{ title: "Le robinet coule", status: "stocke" }]);
    expect(await rows("select status from unclassified_messages")).toEqual([{ status: "classe" }]);
  });

  it("conserve un SMS reçu à un numéro non attribué", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await receive({ To: "+15145550188" })).toEqual({ status: 200, reply: null });
    expect(await rows("select owner_id from unclassified_messages")).toEqual([{ owner_id: null }]);
    log.mockRestore();
  });
});

describe("désinscription", () => {
  it("STOP : laisse Twilio répondre; ARRET : confirme une fois", async () => {
    expect((await receive({ Body: "STOP" })).reply).toBeNull();
    expect((await receive({ Body: "ARRÊT" })).reply).toContain("désinscrit");
    expect(await rows("select * from sms_opt_outs")).toHaveLength(1);
    expect(await rows("select * from requests")).toHaveLength(0);
  });

  it("bloque les textos ultérieurs, mais enregistre les demandes", async () => {
    await receive({ Body: "ARRET" });
    expect((await receive()).reply).toBeNull();
    expect((await receive({ Body: "Il y a le feu" })).reply).toBeNull();
    const [{ id }] = await rows<{ id: string }>("select id from requests limit 1");

    send.mockClear();
    const result = await sendOwnerReply({ ownerId: OWNER_A, requestId: id, body: "Bonjour" }, deps);
    expect(result).toEqual({ ok: false, code: "locataire_desinscrit" });
    expect(send).not.toHaveBeenCalled();

    await receive({ Body: "START" });
    expect((await sendOwnerReply({ ownerId: OWNER_A, requestId: id, body: "Bonjour" }, deps)).ok).toBe(true);
  });

  it("n'avise plus un propriétaire qui s'est désinscrit", async () => {
    await receive({ From: PHONE.ownerA, Body: "ARRET" });
    await receive();
    expect(send).not.toHaveBeenCalled();
    expect(await rows("select status from owner_notifications")).toEqual([{ status: "ignore" }]);
  });
});

describe("urgence", () => {
  it("renvoie au 911 et crée une demande urgente, même avec une demande ouverte", async () => {
    await receive();
    const { reply } = await receive({ Body: "Ça sent le gaz!" });
    expect(reply).toContain("911");
    expect(reply).toContain("ne remplace pas les services d'urgence");
    expect(await rows("select title from requests where urgency = 'urgente'")).toEqual([
      { title: "Ça sent le gaz!" },
    ]);
    expect(send.mock.lastCall![0].body).toContain("URGENCE");

    await receive({ Body: "Le gaz est encore plus fort" });
    expect(await rows("select * from requests where urgency = 'urgente'")).toHaveLength(1);
  });

  it("renvoie au 911 un numéro inconnu", async () => {
    expect((await receive({ From: PHONE.unknown, Body: "Au feu" })).reply).toContain("911");
    expect(await rows("select urgency from unclassified_messages")).toEqual([{ urgency: "urgente" }]);
  });
});

describe("réponse du propriétaire", () => {
  let requestId: string;
  beforeEach(async () => {
    await receive();
    [{ id: requestId }] = await rows<{ id: string }>("select id from requests");
    send.mockClear();
  });

  it("envoie le SMS et l'ajoute à la conversation", async () => {
    const result = await sendOwnerReply({ ownerId: OWNER_A, requestId, body: " Je passe demain " }, deps);
    expect(result).toMatchObject({ ok: true, message: { status: "envoye", body: "Je passe demain" } });
    expect(send).toHaveBeenCalledExactlyOnceWith({
      from: PHONE.smsA,
      to: PHONE.tenantA,
      body: "Je passe demain",
    });
  });

  it("refuse la demande d'un autre propriétaire", async () => {
    const result = await sendOwnerReply({ ownerId: OWNER_B, requestId, body: "Bonjour" }, deps);
    expect(result).toEqual({ ok: false, code: "demande_introuvable" });
  });

  it("conserve un envoi échoué, et la désinscription signalée par Twilio", async () => {
    send.mockResolvedValueOnce({ ok: false, errorCode: "30003" });
    expect(await sendOwnerReply({ ownerId: OWNER_A, requestId, body: "Allo" }, deps)).toMatchObject({
      code: "envoi_echoue",
      message: { status: "echec", error_code: "30003" },
    });
    send.mockResolvedValueOnce({ ok: false, errorCode: "21610" });
    expect(await sendOwnerReply({ ownerId: OWNER_A, requestId, body: "Allo" }, deps)).toEqual({
      ok: false,
      code: "locataire_desinscrit",
    });
    expect(await rows("select phone from sms_opt_outs")).toEqual([{ phone: PHONE.tenantA }]);
  });
});
