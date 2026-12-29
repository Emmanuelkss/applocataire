import { createSmsDeps } from "@/lib/sms";
import { sendOwnerReply } from "@/lib/sms/outbound";
import { getOwnerId } from "@/lib/supabase/session";
import { isUuid } from "@/lib/uuid";

const STATUS = {
  message_invalide: 400,
  demande_introuvable: 404,
  locataire_desinscrit: 409,
  numero_non_configure: 409,
  envoi_echoue: 502,
} as const;

/** Répond au locataire par SMS. Corps JSON : { "body": string }. */
export async function POST(request: Request, ctx: RouteContext<"/api/requests/[id]/messages">) {
  const ownerId = await getOwnerId();
  if (!ownerId) return Response.json({ error: "non_connecte" }, { status: 401 });

  const { id } = await ctx.params;
  if (!isUuid(id)) return Response.json({ error: "demande_introuvable" }, { status: 404 });

  const payload: unknown = await request.json().catch(() => null);
  const body = (payload as { body?: unknown } | null)?.body;
  if (typeof body !== "string") {
    return Response.json({ error: "message_invalide" }, { status: 400 });
  }

  const result = await sendOwnerReply({ ownerId, requestId: id, body }, createSmsDeps());
  if (result.ok) return Response.json({ message: result.message }, { status: 201 });
  return Response.json(
    { error: result.code, message: "message" in result ? result.message : undefined },
    { status: STATUS[result.code] },
  );
}
