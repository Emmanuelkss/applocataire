import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const ROOT = join(import.meta.dirname, "..");
const MIGRATIONS = join(ROOT, "supabase/migrations");

export const OWNER_A = "00000000-0000-4000-8000-00000000000a";
export const OWNER_B = "00000000-0000-4000-8000-00000000000b";
/** Numéros fictifs (555-01xx). */
export const PHONE = {
  smsA: "+15145550100",
  smsB: "+15145550101",
  ownerA: "+15145550110",
  tenantA: "+15145550120",
  tenantB: "+15145550121",
  unknown: "+15145550199",
};

/** PostgreSQL embarqué avec les vraies migrations du dépôt, ou une partie. */
export async function createDatabase(isIncluded: (file: string) => boolean = () => true): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(ROOT, "tests/supabase-stub.sql"), "utf8"));
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith(".sql")).sort()) {
    if (isIncluded(file)) await applyMigration(db, file);
  }
  return db;
}

export async function applyMigration(db: PGlite, file: string): Promise<void> {
  await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
}

export type Seed = Record<"A" | "B", { building: string; unit: string; tenant: string }>;

/** Remet la base à deux propriétaires ayant chacun un logement et un locataire. */
export async function seed(db: PGlite): Promise<Seed> {
  await db.exec("truncate auth.users, public.inbound_sms_log cascade; delete from storage.objects;");
  const result = {} as Seed;
  for (const [key, owner, sms, personal, tenantPhone] of [
    ["A", OWNER_A, PHONE.smsA, PHONE.ownerA, PHONE.tenantA],
    ["B", OWNER_B, PHONE.smsB, null, PHONE.tenantB],
  ] as const) {
    // La ligne owners est créée par le déclencheur d'inscription.
    await db.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [
      owner,
      { full_name: `Propriétaire ${key}` },
    ]);
    await db.query("update owners set sms_number = $2, notification_phone = $3 where id = $1", [
      owner,
      sms,
      personal,
    ]);
    const building = await insertId(
      db,
      "insert into buildings (owner_id, name) values ($1, 'Immeuble') returning id",
      [owner],
    );
    const unit = await insertId(
      db,
      "insert into units (owner_id, building_id, label) values ($1, $2, '101') returning id",
      [owner, building],
    );
    const tenant = await insertId(
      db,
      "insert into tenants (owner_id, unit_id, full_name, phone) values ($1, $2, 'Locataire', $3) returning id",
      [owner, unit, tenantPhone],
    );
    result[key] = { building, unit, tenant };
  }
  return result;
}

async function insertId(db: PGlite, sql: string, params: unknown[]): Promise<string> {
  return (await db.query<{ id: string }>(sql, params)).rows[0].id;
}

/** Exécute une requête avec le rôle et l'identité que PostgREST utiliserait. */
export async function queryAs<T>(
  db: PGlite,
  role: "anon" | "authenticated" | "service_role",
  userId: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [
      userId ? JSON.stringify({ sub: userId }) : "",
    ]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
