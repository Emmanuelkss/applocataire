# Interface du propriétaire

Les écrans suivent [contrats.md](contrats.md). Aucun écran n'affiche de données
de démonstration : tout vient de Supabase, avec la session du propriétaire et RLS.

## Écrans

| Adresse | Écran |
| --- | --- |
| `/connexion`, `/inscription` | Compte par courriel et mot de passe |
| `/auth/confirmation` | Lien reçu par courriel à l'inscription |
| `/` | Urgences, messages à classer, demandes récentes, dépenses de l'année |
| `/demandes`, `/demandes/{id}` | Liste filtrée, puis conversation, statut, notes, reçus et historique |
| `/a-classer` | Relier un message à un locataire, en créer un, ou archiver |
| `/immeubles`, `/immeubles/{id}`, `/locataires/{id}` | Immeubles, logements, locataires et refus des SMS |
| `/recus`, `/recus/{id}` | Reçus filtrés par année et immeuble |
| `/recus/export?annee=2026&immeuble={id}` | CSV pour Excel (point-virgule, virgule décimale) |
| `/compte` | Nom, cellulaire de notification, déconnexion |

## Appels au backend

- Lectures : Server Components, avec `createClient()` de `lib/supabase/server.ts`.
- Écritures : Server Actions de `src/app/actions/`. Chacune revérifie la session.
- Réponse par SMS : `POST /api/requests/{id}/messages`.
- Classement : `classify_message` et `dismiss_message`.
- Fichier d'un reçu : téléversé du navigateur vers `receipts/{owner_id}/{uuid}.{ext}`,
  puis enregistré dans `receipts.storage_path`.
- `src/proxy.ts` rafraîchit la session et renvoie vers `/connexion`.

## Configuration de Supabase

Dans Authentication > URL Configuration, ajouter
`{APP_BASE_URL}/auth/confirmation` aux adresses de redirection permises. Sans cela,
le lien de confirmation n'ouvre pas la session.

## Simulateur

Le bandeau « Simulation » apparaît quand `SMS_MODE=simulation`. Son lien vers
`/simulateur` s'affiche seulement avec `npm run dev`, comme la page elle-même. Il
répond 404 tant que `integration/brayan` n'est pas fusionnée.

## À régler côté backend

- `createSmsDeps()` exige `TWILIO_ACCOUNT_SID` et `TWILIO_AUTH_TOKEN` même en
  simulation, dès que `media` n'est pas fourni. Répondre à un locataire donne alors
  une erreur 500. En attendant, mettre deux valeurs factices dans `.env.local`.

## Limites

- Montants en dollars canadiens. La devise est la constante `CURRENCY` de
  `src/lib/format.ts`; la base ne l'enregistre pas.
- Un message archivé ne peut pas être récupéré : le backend n'a pas de fonction
  pour cela.
- Pas de réinitialisation du mot de passe.
- Un nouveau SMS apparaît au prochain chargement de la page, pas en direct.
