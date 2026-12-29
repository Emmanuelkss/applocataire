// Les accès à process.env.NEXT_PUBLIC_* doivent rester littéraux : Next.js les
// remplace au moment du build pour le code exécuté dans le navigateur.
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Configuration Supabase manquante : copier .env.example vers .env.local et remplir les valeurs NEXT_PUBLIC_SUPABASE_*.",
    );
  }

  return { url, publishableKey };
}
