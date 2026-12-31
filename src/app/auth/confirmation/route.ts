import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Lien de confirmation envoyé par courriel à l'inscription. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const supabase = await createClient();

  let confirmed = false;
  if (code) {
    confirmed = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash) {
    confirmed = !(await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash })).error;
  }
  redirect(confirmed ? "/" : "/connexion?lien=invalide");
}
