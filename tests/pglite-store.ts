import type { PGlite } from "@electric-sql/pglite";
import type {
  ClaimedNotification,
  InboundResult,
  PendingAttachment,
  ReplyTarget,
  SentMessage,
  SmsStore,
} from "../src/lib/sms/ports";
import { queryAs } from "./database";

/** SmsStore en SQL direct, avec les droits du serveur (service_role). */
export function createPgliteStore(db: PGlite): SmsStore & { files: Map<string, Uint8Array> } {
  const query = <T>(sql: string, params: unknown[] = []) =>
    queryAs<T>(db, "service_role", null, sql, params);
  const files = new Map<string, Uint8Array>();

  return {
    files,
    async processInbound(a) {
      const [row] = await query<{ result: InboundResult }>(
        "select process_inbound_sms($1, $2, $3, $4, $5, $6, $7, $8) as result",
        [a.p_message_sid, a.p_from, a.p_to, a.p_body, JSON.stringify(a.p_media), a.p_kind, a.p_is_emergency, a.p_choice],
      );
      return row.result;
    },
    async recordAutoReply(result, body) {
      await query(
        `insert into messages (owner_id, tenant_id, request_id, direction, author, body, status)
         values ($1, $2, $3, 'sortant', 'systeme', $4, 'envoye')`,
        [result.owner_id, result.tenant_id, result.request_id, body],
      );
    },
    listPendingAttachments: (limit) =>
      query<PendingAttachment>("select * from attachments where status = 'en_attente' limit $1", [limit]),
    async saveAttachment(attachment, path, media) {
      files.set(path, media.data);
      await query("update attachments set status = 'stocke', storage_path = $2 where id = $1", [
        attachment.id,
        path,
      ]);
    },
    async failAttachment(attachment, status) {
      await query("update attachments set status = $2, attempts = attempts + 1 where id = $1", [
        attachment.id,
        status,
      ]);
    },
    async claimNotifications(limit) {
      const rows = await query<ClaimedNotification & { sender: string | null; recipient: string | null }>(
        `with claimed as (
           update owner_notifications set status = 'en_envoi'
           where id in (select id from owner_notifications where status = 'en_attente' limit $1)
           returning *
         )
         select c.id, c.kind, c.request_id, r.title as request_title, o.sms_number as sender,
           case when not exists (
             select 1 from sms_opt_outs s where s.owner_id = o.id and s.phone = o.notification_phone
           ) then o.notification_phone end as recipient
         from claimed c join owners o on o.id = c.owner_id left join requests r on r.id = c.request_id`,
        [limit],
      );
      return rows.map(({ sender, recipient, ...row }) => ({
        ...row,
        route: sender && recipient ? { from: sender, to: recipient } : null,
      }));
    },
    async finishNotification(id, status, errorCode) {
      await query("update owner_notifications set status = $2, error_code = $3 where id = $1", [
        id,
        status,
        errorCode ?? null,
      ]);
    },
    async getReplyTarget(ownerId, requestId) {
      const [row] = await query<ReplyTarget>(
        `select r.owner_id, r.tenant_id, r.id as request_id, o.sms_number as "from", t.phone as "to",
           exists (select 1 from sms_opt_outs s where s.owner_id = o.id and s.phone = t.phone) as opted_out
         from requests r join owners o on o.id = r.owner_id join tenants t on t.id = r.tenant_id
         where r.id = $1 and r.owner_id = $2`,
        [requestId, ownerId],
      );
      return row ?? null;
    },
    async createOwnerMessage(target, body) {
      const [row] = await query<{ id: string }>(
        `insert into messages (owner_id, tenant_id, request_id, direction, author, body, status)
         values ($1, $2, $3, 'sortant', 'proprietaire', $4, 'en_attente') returning id`,
        [target.owner_id, target.tenant_id, target.request_id, body],
      );
      return row.id;
    },
    async finishOwnerMessage(id, result) {
      const [row] = await query<SentMessage>(
        "update messages set status = $2, twilio_sid = $3, error_code = $4 where id = $1 returning *",
        [
          id,
          result.status,
          result.status === "envoye" ? result.sid : null,
          result.status === "echec" ? result.errorCode : null,
        ],
      );
      return row;
    },
    async recordOptOut(ownerId, phone) {
      await query("insert into sms_opt_outs values ($1, $2) on conflict do nothing", [ownerId, phone]);
    },
  };
}
