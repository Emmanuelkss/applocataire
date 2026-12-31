import { expect, it } from "vitest";
import { applyMigration, createDatabase, OWNER_A, OWNER_B, PHONE, seed } from "./database";

const MIGRATION = "20261231020000_sms_sans_question.sql";

it("rattache les messages restés sans réponse à la question", async () => {
  const db = await createDatabase((file) => file < MIGRATION);
  await seed(db);
  let sid = 0;
  const receive = (from: string, to: string, body: string) =>
    db.query("select process_inbound_sms($1, $2, $3, $4)", [`SM${++sid}`, from, to, body]);

  for (const [from, to] of [[PHONE.tenantA, PHONE.smsA], [PHONE.tenantB, PHONE.smsB]]) {
    await receive(from, to, "Le robinet coule");
    await receive(from, to, "La porte ne ferme plus");
    await receive(from, to, "Allo?");
  }
  // Le locataire B n'a plus de demande ouverte.
  await db.query("update requests set status = 'regle' where owner_id = $1", [OWNER_B]);
  expect((await db.query("select 1 from messages where request_id is null")).rows).toHaveLength(4);

  await applyMigration(db, MIGRATION);

  const conversations = await db.query(
    `select r.owner_id, r.title, array_agg(m.body order by m.created_at) as bodies
     from requests r join messages m on m.request_id = r.id
     group by r.id order by r.owner_id, r.created_at`,
  );
  expect(conversations.rows).toEqual([
    {
      owner_id: OWNER_A,
      title: "Le robinet coule",
      bodies: ["Le robinet coule", "La porte ne ferme plus", "Allo?"],
    },
    { owner_id: OWNER_B, title: "Le robinet coule", bodies: ["Le robinet coule"] },
    { owner_id: OWNER_B, title: "La porte ne ferme plus", bodies: ["La porte ne ferme plus", "Allo?"] },
  ]);
  expect((await db.query("select 1 from messages where request_id is null")).rows).toHaveLength(0);

  const notifications = await db.query(
    `select n.kind, r.title from owner_notifications n join requests r on r.id = n.request_id
     where n.status = 'en_attente' and r.owner_id = $1 order by n.created_at desc limit 1`,
    [OWNER_B],
  );
  expect(notifications.rows).toEqual([{ kind: "nouvelle_demande", title: "La porte ne ferme plus" }]);
  expect(
    (await db.query("select distinct status from owner_notifications where kind = 'a_preciser'")).rows,
  ).toEqual([{ status: "ignore" }]);
});
