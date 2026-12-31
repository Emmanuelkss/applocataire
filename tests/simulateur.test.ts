import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { SmsDeps } from "../src/lib/sms/ports";
import { createDatabase } from "./database";
import { createPgliteStore } from "./pglite-store";

// Remplace la vraie base Supabase et l'envoi des SMS. Le reste est le vrai code.
const faux = vi.hoisted(() => ({ deps: {} as Partial<SmsDeps> }));
vi.mock("@/lib/sms", () => ({
  createSmsDeps: (choix: Partial<SmsDeps>) => ({ ...faux.deps, ...choix }),
}));
vi.mock("@/lib/sms/inbound", () => import("../src/lib/sms/inbound"));
vi.mock("@/lib/sms/phone", () => import("../src/lib/sms/phone"));

import { envoyerSms } from "../src/app/simulateur/actions";
import { numeroProprietaire, scenarios } from "../src/app/simulateur/scenarios";

const KARIM = "+1 514-555-0105";

let db: PGlite;
let store: ReturnType<typeof createPgliteStore>;

beforeAll(async () => {
  db = await createDatabase();
});

// Avant chaque test : base vidée, puis données fictives rechargées.
beforeEach(async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SMS_MODE", "simulation");
  await db.exec("truncate auth.users, public.inbound_sms_log cascade");
  await db.exec(
    "insert into auth.users (id, email) values (gen_random_uuid(), 'demo@example.com')",
  );
  await db.exec(readFileSync("supabase/seed.sql", "utf8"));

  store = createPgliteStore(db);
  faux.deps = {
    store,
    sender: { send: async () => ({ ok: true, sid: "SIMtest" }) },
    baseUrl: "http://localhost:3000",
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const lignes = async <T>(sql: string) => (await db.query<T>(sql)).rows;

/** Envoie le message d'un bouton du simulateur. */
function cliquer(nom: string, photo?: File) {
  const scenario = scenarios.find((element) => element.nom === nom);
  if (!scenario) throw new Error(`Bouton introuvable : ${nom}`);
  return envoyerSms(
    scenario.locataire,
    numeroProprietaire,
    scenario.texte,
    photo,
  );
}

describe("simulateur", () => {
  it("crée une demande pour un locataire qui n'en a pas", async () => {
    const resultat = await envoyerSms(
      KARIM,
      numeroProprietaire,
      "La porte grince",
    );

    expect(resultat).toEqual({
      reponse: expect.stringContaining("Demande reçue"),
    });
    expect(
      await lignes(
        "select t.full_name, r.title from requests r join tenants t on t.id = r.tenant_id where t.full_name = 'Karim Benali'",
      ),
    ).toEqual([{ full_name: "Karim Benali", title: "La porte grince" }]);
  });

  it("ajoute le message à la demande déjà ouverte", async () => {
    expect(await cliquer("Fuite d'eau")).toEqual({
      reponse: expect.stringContaining("Robinet de la cuisine qui coule"),
    });
    expect(await lignes("select id from requests")).toHaveLength(4);
  });

  it("rappelle le 911 et crée une demande urgente", async () => {
    expect(await cliquer("Urgence")).toEqual({
      reponse: expect.stringContaining("911"),
    });
    expect(
      await lignes(
        "select id from requests where urgency = 'urgente' and title like '%gaz%'",
      ),
    ).toHaveLength(1);
  });

  it("classe à part un numéro inconnu et répond une seule fois", async () => {
    expect(await cliquer("Numéro inconnu")).toEqual({
      reponse: expect.stringContaining("n'est pas reconnu"),
    });
    expect(await cliquer("Numéro inconnu")).toEqual({ reponse: null });
    expect(await lignes("select id from unclassified_messages")).toHaveLength(
      2,
    );
    expect(await lignes("select id from messages")).toHaveLength(0);
  });

  it("ne répond plus après STOP, puis répond de nouveau après START", async () => {
    const [yann] = scenarios;

    expect(await cliquer("STOP")).toEqual({ reponse: null });
    expect(await cliquer("Fuite d'eau")).toEqual({ reponse: null });

    await envoyerSms(yann.locataire, numeroProprietaire, "START");
    expect(await cliquer("Fuite d'eau")).toEqual({
      reponse: expect.stringContaining("Message ajouté"),
    });
  });

  it("enregistre la photo envoyée", async () => {
    const photo = new File([new Uint8Array([1, 2, 3])], "photo.jpg", {
      type: "image/jpeg",
    });
    await cliquer("Fuite d'eau", photo);

    expect(await lignes("select status from attachments")).toEqual([
      { status: "stocke" },
    ]);
    expect([...store.files.values()]).toEqual([new Uint8Array([1, 2, 3])]);
  });

  it("refuse un numéro invalide sans rien enregistrer", async () => {
    expect(
      await envoyerSms("12", numeroProprietaire, "Bonjour"),
    ).toHaveProperty("erreur");
    expect(await lignes("select * from inbound_sms_log")).toHaveLength(0);
  });

  it.each([
    ["SMS_MODE", ""],
    ["NODE_ENV", "production"],
  ])("est désactivé si %s vaut « %s »", async (nom, valeur) => {
    vi.stubEnv(nom, valeur);
    expect(await cliquer("Fuite d'eau")).toHaveProperty("erreur");
    expect(await lignes("select * from inbound_sms_log")).toHaveLength(0);
  });
});

describe("données fictives", () => {
  it("donne les totaux de reçus attendus, même relancées", async () => {
    await db.exec(readFileSync("supabase/seed.sql", "utf8"));

    expect(
      await lignes(
        "select extract(year from spent_on)::int as annee, sum(amount_cents)::int as cents from receipts group by 1 order by 1",
      ),
    ).toEqual([
      { annee: 2025, cents: 124050 },
      { annee: 2026, cents: 91600 },
    ]);
  });
});
