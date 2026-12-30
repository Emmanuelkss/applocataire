import { redirectToFile } from "@/lib/supabase/signed-file";

/** Fichier joint à un reçu. */
export async function GET(_request: Request, ctx: RouteContext<"/api/receipts/[id]/file">) {
  return redirectToFile("receipts", (await ctx.params).id);
}
