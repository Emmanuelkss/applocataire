import { redirectToFile } from "@/lib/supabase/signed-file";

/** Photo d'un locataire. Utilisable directement dans <img src>. */
export async function GET(_request: Request, ctx: RouteContext<"/api/attachments/[id]">) {
  return redirectToFile("attachments", (await ctx.params).id);
}
