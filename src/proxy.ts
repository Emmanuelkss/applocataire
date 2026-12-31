import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database.types";

const AUTH_PAGES = ["/connexion", "/inscription"];
const PUBLIC_PREFIXES = ["/auth/", "/simulateur"];

/**
 * Rafraîchit la session Supabase et renvoie les visiteurs non connectés vers
 * /connexion. Ce n'est qu'un confort de navigation : chaque page et chaque
 * action vérifie elle-même la session, et RLS protège les données.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // Sans configuration, la page affiche l'erreur de getSupabaseEnv().
  if (!url || !key) return response;

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  const connected = Boolean(data?.claims);

  const { pathname } = request.nextUrl;
  if (request.method !== "GET" || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) {
    return response;
  }
  const isAuthPage = AUTH_PAGES.includes(pathname);
  if (connected !== isAuthPage) return response;

  const redirection = NextResponse.redirect(new URL(connected ? "/" : "/connexion", request.url));
  for (const cookie of response.cookies.getAll()) redirection.cookies.set(cookie);
  return redirection;
}

export const config = {
  // Les routes API vérifient elles-mêmes la session ou la signature Twilio.
  matcher: ["/((?!api/|_next/|.*\\.(?:ico|png|jpg|svg|webp|txt|xml)$).*)"],
};
