import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, OWNER_A, OWNER_B, PHONE, queryAs, seed, type Seed } from "./database";

let db: PGlite;
let data: Seed;

beforeAll(async () => {
  db = await createDatabase();
});
beforeEach(async () => {
  data = await seed(db);
  for (const [sid, from, to] of [
    ["SM1", PHONE.tenantA, PHONE.smsA],
    ["SM2", PHONE.unknown, PHONE.smsA],
    ["SM3", PHONE.tenantB, PHONE.smsB],
    ["SM4", PHONE.unknown, PHONE.smsB],
  ]) {
    await db.query("select process_inbound_sms($1, $2, $3, 'Fuite', $4)", [
      sid,
      from,
      to,
      JSON.stringify([{ url: "https://api.twilio.com/m", contentType: "image/png" }]),
    ]);
  }
  await db.exec(`
    insert into receipts (owner_id, building_id, amount_cents, spent_on, category)
      select owner_id, id, 5000, '2026-03-01', 'plomberie' from buildings;
    insert into sms_opt_outs select id, '${PHONE.unknown}' from owners;
    insert into storage.objects (bucket_id, name)
      select b, id || '/photo.jpg' from owners, unnest(array['attachments', 'receipts']) b;
  `);
});

const asA = <T = Record<string, unknown>>(sql: string, params?: unknown[]) =>
  queryAs<T>(db, "authenticated", OWNER_A, sql, params);

const OWNED_TABLES = [
  "buildings", "units", "tenants", "requests", "messages", "unclassified_messages", "attachments",
  "receipts", "request_events", "sms_opt_outs", "owner_notifications",
];

describe("isolation entre propriétaires", () => {
  it("couvre toutes les tables publiques", async () => {
    const { rows } = await db.query<{ name: string; secured: boolean }>(
      "select relname as name, relrowsecurity as secured from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'",
    );
    expect(rows.every((row) => row.secured)).toBe(true);
    expect(rows.map((row) => row.name).sort()).toEqual(
      [...OWNED_TABLES, "owners", "inbound_sms_log", "tenant_dialogs"].sort(),
    );
  });

  it.each(OWNED_TABLES)("%s : chacun lit seulement ses lignes", async (table) => {
    const mine = await asA<{ owner_id: string }>(`select owner_id from ${table}`);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((row) => row.owner_id === OWNER_A)).toBe(true);
    await expect(queryAs(db, "anon", null, `select * from ${table}`)).rejects.toThrow("permission denied");
  });

  it("owners : lit seulement son profil", async () => {
    expect(await asA("select id from owners")).toEqual([{ id: OWNER_A }]);
  });

  it.each(["inbound_sms_log", "tenant_dialogs"])("%s : réservée au serveur", async (table) => {
    await expect(asA(`select * from ${table}`)).rejects.toThrow("permission denied");
  });

  it("ne modifie ni ne supprime les lignes d'un autre", async () => {
    expect(await asA("update buildings set name = 'x' where id = $1 returning id", [data.B.building])).toEqual([]);
    expect(await asA("update requests set status = 'regle' where owner_id = $1 returning id", [OWNER_B])).toEqual([]);
    expect(await asA("delete from receipts where owner_id = $1 returning id", [OWNER_B])).toEqual([]);
  });

  it("ne crée rien au nom d'un autre et ne se relie pas à ses données", async () => {
    await expect(asA("insert into buildings (owner_id, name) values ($1, 'x')", [OWNER_B])).rejects.toThrow(
      "row-level security",
    );
    await expect(asA("update buildings set owner_id = $1", [OWNER_B])).rejects.toThrow("row-level security");
    await expect(
      asA("insert into units (building_id, label) values ($1, 'x')", [data.B.building]),
    ).rejects.toThrow("foreign key");
    await expect(
      asA("insert into receipts (building_id, amount_cents, spent_on, category) values ($1, 1, now(), 'autre')", [
        data.B.building,
      ]),
    ).rejects.toThrow("foreign key");
  });
});

describe("droits du propriétaire", () => {
  it("ne s'attribue pas un numéro Twilio", async () => {
    await asA("update owners set full_name = 'Nouveau nom'");
    await expect(asA("update owners set sms_number = '+15145550177'")).rejects.toThrow("permission denied");
  });

  it("n'écrit pas dans les conversations", async () => {
    await expect(asA("update messages set body = 'x'")).rejects.toThrow("permission denied");
    await expect(asA("delete from sms_opt_outs")).rejects.toThrow("permission denied");
  });

  it("n'appelle pas la fonction du webhook", async () => {
    const sql = "select process_inbound_sms('SM9', '+15145550120', '+15145550100', 'x')";
    await expect(asA(sql)).rejects.toThrow("permission denied");
    await expect(queryAs(db, "anon", null, sql)).rejects.toThrow("permission denied");
  });

  it("ne voit que ses fichiers", async () => {
    expect(await asA("select bucket_id, name from storage.objects order by bucket_id")).toEqual([
      { bucket_id: "attachments", name: `${OWNER_A}/photo.jpg` },
      { bucket_id: "receipts", name: `${OWNER_A}/photo.jpg` },
    ]);
    const insert = "insert into storage.objects (bucket_id, name) values ($1, $2)";
    await asA(insert, ["receipts", `${OWNER_A}/recu.pdf`]);
    await expect(asA(insert, ["receipts", `${OWNER_B}/recu.pdf`])).rejects.toThrow("row-level security");
    await expect(asA(insert, ["attachments", `${OWNER_A}/x.jpg`])).rejects.toThrow("row-level security");
    expect((await db.query("select id from storage.buckets where public")).rows).toEqual([]);
  });
});

describe("suivi d'une demande", () => {
  it("date l'historique et relie le reçu au bon immeuble", async () => {
    const [{ id }] = await asA<{ id: string }>("select id from requests");
    await asA("update requests set status = 'regle' where id = $1", [id]);
    const [receipt] = await asA(
      "insert into receipts (request_id, amount_cents, spent_on, category) values ($1, 12550, '2026-12-29', 'plomberie') returning building_id",
      [id],
    );
    expect(receipt.building_id).toBe(data.A.building);
    expect((await asA("select resolved_at from requests"))[0].resolved_at).toBeInstanceOf(Date);
    expect(await asA("select kind, old_value, new_value from request_events order by created_at")).toEqual([
      { kind: "creation", old_value: null, new_value: "nouveau" },
      { kind: "statut", old_value: "nouveau", new_value: "regle" },
      { kind: "recu", old_value: null, new_value: "12550" },
    ]);
  });

  it("refuse un reçu lié à la demande d'un autre", async () => {
    const { rows } = await db.query<{ id: string }>("select id from requests where owner_id = $1", [OWNER_B]);
    await expect(
      asA("insert into receipts (request_id, amount_cents, spent_on, category) values ($1, 1, now(), 'autre')", [
        rows[0].id,
      ]),
    ).rejects.toThrow();
  });

  it("supprime toutes les données avec le compte", async () => {
    await db.query("delete from auth.users where id = $1", [OWNER_A]);
    for (const table of OWNED_TABLES) {
      const { rows } = await db.query(`select 1 from ${table} where owner_id = $1`, [OWNER_A]);
      expect(rows, table).toEqual([]);
    }
  });
});
