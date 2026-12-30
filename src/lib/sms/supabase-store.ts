import type { AdminClient } from "../supabase/admin";
import type { InboundResult, NotificationKind, SentMessage, SmsStore } from "./ports";

function check<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(`Supabase : ${error.message}`, { cause: error });
  return data as NonNullable<T>;
}

export function createSupabaseStore(db: AdminClient): SmsStore {
  async function isOptedOut(ownerId: string, phone: string): Promise<boolean> {
    const { data, error } = await db
      .from("sms_opt_outs")
      .select("phone")
      .eq("owner_id", ownerId)
      .eq("phone", phone)
      .maybeSingle();
    check({ data, error });
    return data !== null;
  }

  return {
    async processInbound({ p_choice, ...args }) {
      const result = check(
        await db.rpc("process_inbound_sms", { ...args, p_choice: p_choice ?? undefined }),
      );
      return result as unknown as InboundResult;
    },

    async recordAutoReply(result, body) {
      check(
        await db.from("messages").insert({
          owner_id: result.owner_id!,
          tenant_id: result.tenant_id!,
          request_id: result.request_id,
          direction: "sortant",
          author: "systeme",
          body,
          status: "envoye",
        }),
      );
    },

    async listPendingAttachments(limit) {
      return check(
        await db
          .from("attachments")
          .select("id, owner_id, source_url, content_type, attempts")
          .eq("status", "en_attente")
          .order("created_at", { ascending: false })
          .limit(limit),
      );
    },

    async saveAttachment(attachment, path, media) {
      check(
        await db.storage
          .from("attachments")
          .upload(path, media.data, { contentType: media.contentType, upsert: true }),
      );
      check(
        await db
          .from("attachments")
          .update({ status: "stocke", storage_path: path, content_type: media.contentType })
          .eq("id", attachment.id),
      );
    },

    async failAttachment(attachment, status) {
      check(
        await db
          .from("attachments")
          .update({ status, attempts: attachment.attempts + 1 })
          .eq("id", attachment.id)
          .eq("status", "en_attente"),
      );
    },

    async claimNotifications(limit) {
      const pending = check(
        await db
          .from("owner_notifications")
          .select("id")
          .eq("status", "en_attente")
          .order("created_at")
          .limit(limit),
      );
      if (pending.length === 0) return [];
      // La condition sur status rend la réservation atomique entre serveurs.
      const claimed = check(
        await db
          .from("owner_notifications")
          .update({ status: "en_envoi" })
          .in("id", pending.map(({ id }) => id))
          .eq("status", "en_attente")
          .select("id, kind, owner_id, request_id, owners(notification_phone, sms_number), requests(title)"),
      );
      return Promise.all(
        claimed.map(async (row) => {
          const { notification_phone: to, sms_number: from } = row.owners;
          const canSend = to && from && !(await isOptedOut(row.owner_id, to));
          return {
            id: row.id,
            kind: row.kind as NotificationKind,
            request_id: row.request_id,
            request_title: row.requests?.title ?? null,
            route: canSend ? { from, to } : null,
          };
        }),
      );
    },

    async finishNotification(id, status, errorCode) {
      check(
        await db.from("owner_notifications").update({ status, error_code: errorCode }).eq("id", id),
      );
    },

    async getReplyTarget(ownerId, requestId) {
      const { data, error } = await db
        .from("requests")
        .select("id, tenant_id, tenants(phone), owners(sms_number)")
        .eq("id", requestId)
        .eq("owner_id", ownerId)
        .maybeSingle();
      check({ data, error });
      if (!data) return null;
      const phone = data.tenants.phone;
      return {
        owner_id: ownerId,
        tenant_id: data.tenant_id,
        request_id: data.id,
        from: data.owners.sms_number,
        to: phone,
        opted_out: await isOptedOut(ownerId, phone),
      };
    },

    async createOwnerMessage(target, body) {
      const row = check(
        await db
          .from("messages")
          .insert({
            owner_id: target.owner_id,
            tenant_id: target.tenant_id,
            request_id: target.request_id,
            direction: "sortant",
            author: "proprietaire",
            body,
            status: "en_attente",
          })
          .select("id")
          .single(),
      );
      return row.id;
    },

    async finishOwnerMessage(id, result) {
      const changes =
        result.status === "envoye"
          ? { status: "envoye", twilio_sid: result.sid }
          : { status: "echec", error_code: result.errorCode };
      const row = check(
        await db
          .from("messages")
          .update(changes)
          .eq("id", id)
          .select("id, request_id, body, status, error_code, created_at")
          .single(),
      );
      return row as SentMessage;
    },

    async recordOptOut(ownerId, phone) {
      check(
        await db
          .from("sms_opt_outs")
          .upsert({ owner_id: ownerId, phone }, { ignoreDuplicates: true }),
      );
    },
  };
}
