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

L'application est servie sur http://localhost:3000. Les écrans demandent un
projet Supabase : voir [Préparer la base](#préparer-la-base).

## Vérifications

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## État actuel

Le backend est en place : schéma et RLS ([supabase/README.md](supabase/README.md)),
webhook Twilio et routes API ([docs/contrats.md](docs/contrats.md)). Le simulateur
SMS est décrit ci-dessous, et les écrans du propriétaire dans
[docs/frontend.md](docs/frontend.md).

| Personne          | Branche              | Périmètre                                        |
| ----------------- | -------------------- | ------------------------------------------------ |
| Retro (team lead) | `backend/retro`      | Migrations, RLS, stockage, webhook Twilio        |
| Composure         | `frontend/composure` | Interface du propriétaire                        |
| Brayan            | `integration/brayan` | Simulateur SMS, données d'exemple, documentation |

## Simulateur SMS et données de démo

Le simulateur (`/simulateur`) envoie un message au même traitement que le webhook
Twilio, sans envoyer de vrai SMS. Il fonctionne seulement en développement, avec
`SMS_MODE=simulation`.

### Préparer la base

1. Créer un projet Supabase de test, puis appliquer les migrations :

   ```bash
   npx supabase login
   npx supabase link --project-ref <référence du projet>
   npx supabase db push --remote
   ```

2. Dans Supabase, ouvrir **Authentication > Users** et créer le compte
   `demo@example.com`.
3. Dans **SQL Editor**, lancer le contenu de `supabase/seed.sql`. Il peut être
   relancé sans créer de doublons.
4. Dans `.env.local`, remplir les trois valeurs Supabase et mettre
   `SMS_MODE=simulation`. Les clés Twilio peuvent rester vides.
5. Lancer `npm run dev`, puis ouvrir http://localhost:3000/simulateur.

### Données fictives

`seed.sql` crée 2 immeubles, 5 logements, 5 locataires, 4 demandes et 8 reçus.
Les reçus totalisent 1 240,50 $ en 2025 et 916,00 $ en 2026.

| Personne                        | Numéro          |
| ------------------------------- | --------------- |
| Propriétaire (Camille Tremblay) | +1 514-555-0100 |
| Yann Kouadio                    | +1 514-555-0101 |
| Sam Lvsq                        | +1 514-555-0102 |
| Eminike Iketchuku               | +1 514-555-0103 |
| Sofia Rossi                     | +1 514-555-0104 |
| Karim Benali                    | +1 514-555-0105 |

### Cas à montrer

| Cas                               | Résultat attendu                                          |
| --------------------------------- | --------------------------------------------------------- |
| Karim écrit pour la première fois | Nouvelle demande et accusé de réception                   |
| « Fuite d'eau » (Yann)            | Message ajouté à sa demande ouverte                       |
| « Urgence »                       | Demande urgente et rappel du 911                          |
| « Numéro inconnu »                | Message « À classer », une réponse par 24 h               |
| « STOP »                          | Locataire désinscrit, sans réponse. `START` le réinscrit. |
| Message avec photo                | Photo réduite, puis enregistrée dans Storage              |

Une photo est toujours facultative.

Voir [CONTRIBUTING.md](CONTRIBUTING.md) pour les règles de travail.
