# AppLocataire

MVP web en français, mobile-first, pour les propriétaires de 2 à 20 logements.
Un locataire signale une réparation par SMS/MMS, sans application ni compte. Le
propriétaire suit les demandes, répond par SMS, ajoute des reçus et exporte les
dépenses en CSV.

## Pile technique

Next.js, TypeScript, Tailwind CSS, Supabase (Auth, PostgreSQL, RLS, Storage) et
Twilio (SMS/MMS).

## Démarrer

Prérequis : Node.js 22 ou plus récent.

```bash
npm install
cp .env.example .env.local
npm run dev
```

L'application est servie sur http://localhost:3000. La page d'accueil actuelle
fonctionne sans remplir `.env.local`.

## Vérifications

```bash
npm run lint
npm run typecheck
npm run build
```

## État actuel

`main` contient seulement la base commune : projet Next.js, clients Supabase
(`src/lib/supabase/`), exemple de variables d'environnement et CI. Le schéma, le
webhook Twilio, les écrans et le simulateur arrivent par les branches d'équipe.

| Personne | Branche | Périmètre |
| --- | --- | --- |
| Retro (team lead) | `backend/retro` | Migrations, RLS, stockage, webhook Twilio |
| Composure | `frontend/composure` | Interface du propriétaire |
| Bryan | `integration/bryan` | Simulateur SMS, données d'exemple, documentation |

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour les règles de travail.
