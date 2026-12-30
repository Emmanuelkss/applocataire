# Contrats du backend

Référence pour le frontend (Composure) et l'intégration (Bryan). Les types
TypeScript des tables sont dans `src/lib/supabase/database.types.ts`, et le schéma
complet dans `supabase/migrations/`.

## Principes

- Chaque ligne appartient à un propriétaire (`owner_id`). RLS limite toutes les
  lectures et écritures au propriétaire connecté.
- L'interface utilise `createClient()` de `src/lib/supabase/server.ts` ou
  `client.ts`. `createAdminClient()` contourne RLS et sert seulement aux SMS.
- Ne pas envoyer `owner_id` à la création : la base le remplit.
- Les numéros sont au format E.164. Convertir la saisie avec `toE164()` de
  `src/lib/sms/phone.ts`.
- Les montants sont en cents (`amount_cents`), les dates de dépense en
  `AAAA-MM-JJ`.

## Tables

| Table | Contenu | Droits du propriétaire |
| --- | --- | --- |
| `owners` | Profil, créé à l'inscription | Lire; modifier `full_name`, `notification_phone` |
| `buildings`, `units`, `tenants` | Immeubles, logements, locataires | Tous |
| `requests` | Demandes de réparation | Lire; modifier `title`, `status`, `urgency`, `notes` |
| `messages` | Conversation | Lire |
| `attachments` | Photos reçues par MMS | Lire |
| `receipts` | Reçus et dépenses | Tous |
| `request_events` | Historique daté | Lire |
| `unclassified_messages` | « À classer » | Lire; classer par fonction |
| `sms_opt_outs` | Numéros désinscrits | Lire |
| `owner_notifications` | Textos envoyés au propriétaire | Lire |

`inbound_sms_log` et `tenant_dialogs` sont réservées au serveur.

### Valeurs

| Champ | Valeurs |
| --- | --- |
| `requests.status` | `nouveau`, `en_cours`, `regle` |
| `requests.urgency` | `normale`, `urgente` |
| `messages.author` | `locataire`, `proprietaire`, `systeme` |
| `messages.direction` | `entrant`, `sortant` |
| `messages.status` | `recu`, `en_attente`, `envoye`, `echec` |
| `attachments.status` | `en_attente`, `stocke`, `echec`, `refuse` |
| `unclassified_messages.status` | `a_classer`, `classe`, `ignore` |
| `request_events.kind` | `creation`, `statut`, `urgence`, `recu` |
| `receipts.category` | `plomberie`, `electricite`, `chauffage`, `electromenager`, `peinture`, `serrurerie`, `entretien`, `autre` |

`messages.status = 'envoye'` signifie que Twilio a accepté le message, pas que le
téléphone l'a reçu.

### À savoir

- **Inscription** : passer le nom dans `options.data.full_name` de
  `supabase.auth.signUp`. La ligne `owners` est créée automatiquement.
- **Départ d'un locataire** : mettre `active` à `false`. Un locataire qui a des
  demandes ne peut pas être supprimé.
- **Tableau de bord** : trier par `urgency` décroissant, puis `created_at`
  décroissant, place les urgences en premier.
- **Reçu lié à une demande** : fournir `request_id`; `building_id` est déduit du
  logement. Sans demande, fournir `building_id`.
- **Export CSV** : lire `receipts` avec `buildings(name)` et `requests(title)`,
  filtrer sur `spent_on` et `building_id`.
- **Messages à préciser** : un message entrant dont `request_id` est `null` attend
  que le locataire précise le problème. Les afficher dans « À classer » pour que le
  propriétaire puisse trancher.

## Fonctions SQL

Appelées avec `supabase.rpc(...)` par le propriétaire connecté. Une ressource
absente ou appartenant à un autre donne une erreur HTTP 404.

| Fonction | Effet |
| --- | --- |
| `classify_message(p_unclassified_id, p_tenant_id, p_request_id?)` | Rattache un message à classer. Sans demande, en crée une. Retourne l'identifiant de la demande. |
| `dismiss_message(p_unclassified_id)` | Retire le message de la liste sans le classer. |
| `assign_pending_messages(p_tenant_id, p_request_id?)` | Rattache les messages à préciser d'un locataire. Sans demande, en crée une. |

Pour un nouveau numéro, créer d'abord le locataire, puis appeler
`classify_message`.

## Fichiers privés

| Bucket | Chemin | Écriture |
| --- | --- | --- |
| `attachments` | `{owner_id}/{attachment_id}.{ext}` | Serveur |
| `receipts` | `{owner_id}/{nom unique}` | Propriétaire, depuis le navigateur |

Maximum 10 Mo par fichier. Images seulement, plus PDF pour les reçus. Après le
téléversement d'un reçu, enregistrer son chemin dans `receipts.storage_path`.

Pour afficher un fichier, utiliser ces routes. Elles redirigent vers une URL
signée valide 10 minutes, ou répondent 404 :

- `GET /api/attachments/{id}`, utilisable dans `<img src>` quand
  `status = 'stocke'`
- `GET /api/receipts/{id}/file`

## Répondre au locataire

`POST /api/requests/{id}/messages`, corps JSON `{ "body": "..." }` (1 à 1600
caractères), session du propriétaire requise.

| Statut | `error` | Signification |
| --- | --- | --- |
| 201 | | `{ "message": { id, request_id, body, status, error_code, created_at } }` |
| 400 | `message_invalide` | Vide ou trop long |
| 401 | `non_connecte` | Session absente |
| 404 | `demande_introuvable` | Absente ou d'un autre propriétaire |
| 409 | `locataire_desinscrit` | Le locataire a répondu STOP ou ARRET |
| 409 | `numero_non_configure` | `owners.sms_number` est vide |
| 502 | `envoi_echoue` | Refus de Twilio; le message reste dans la conversation avec `status = 'echec'` |

## Webhook Twilio

`POST /api/twilio/sms`, `application/x-www-form-urlencoded`.

- Champs lus : `MessageSid`, `From`, `To`, `Body`, `NumMedia`, `MediaUrlN`,
  `MediaContentTypeN` et `OptOutType`.
- La signature `X-Twilio-Signature` est vérifiée avec `APP_BASE_URL` suivi du
  chemin. L'URL configurée chez Twilio doit donc correspondre exactement.
- Réponses : 200 avec TwiML, 400 si un champ manque, 403 si la signature est
  invalide, 500 si l'enregistrement échoue. Dans ce dernier cas rien n'est
  conservé, donc le même message peut être renvoyé.

`To` désigne le propriétaire (`owners.sms_number`), puis `From` désigne le
locataire actif de ce propriétaire.

| Situation | Enregistrement | Réponse au locataire |
| --- | --- | --- |
| `MessageSid` déjà traité | Rien | Aucune |
| Locataire sans demande ouverte | Nouvelle demande | Accusé de réception |
| Locataire avec demande ouverte | Message à préciser | Question : 1 à 5 pour une demande existante, 0 pour un nouveau problème |
| Réponse à la question | Message rattaché ou nouvelle demande | Confirmation |
| Numéro inconnu | « À classer » | Avis, une fois par 24 h |
| Feu, gaz, danger, fumée, etc. | Demande urgente, sans question | Appeler le 911 |
| STOP | Désinscription | Aucune : Twilio répond |
| ARRET | Désinscription | Une confirmation |
| START | Réinscription | Aucune : Twilio répond |
| `To` attribué à personne | « À classer » sans propriétaire | Aucune, sauf le 911 |

Après la réponse, le serveur copie les photos et envoie un SMS au propriétaire.
Une photo non copiée est réessayée au prochain SMS, trois fois au maximum.

Les liens des notifications supposent les pages `/demandes/{id}` et
`/a-classer`.

### Attribuer un numéro Twilio

Le propriétaire ne peut pas changer `sms_number`, car ce champ détermine qui
reçoit les messages. Un administrateur l'attribue dans l'éditeur SQL de Supabase :

```sql
update public.owners set sms_number = '+15145550100'
where id = (select id from auth.users where email = 'proprietaire@example.com');
```

## Simulateur

Le simulateur appelle le même traitement que le webhook, sans signature :

```ts
import { createSmsDeps } from "@/lib/sms";
import { handleInboundSms, processPendingWork } from "@/lib/sms/inbound";

const deps = createSmsDeps({ media }); // media : MediaFetcher du simulateur
const { result, reply } = await handleInboundSms(
  { messageSid: `SIM${crypto.randomUUID()}`, from, to, body, media: [{ url, contentType }] },
  deps,
);
await processPendingWork(deps);
```

- `SMS_MODE=simulation` empêche tout envoi réel, y compris les réponses du
  propriétaire.
- `media.fetch(url)` reçoit l'`url` fournie ci-dessus et retourne
  `{ data, contentType }`. Garder l'URL courte, car elle est enregistrée.
- La route du simulateur doit être refusée si `SMS_MODE` n'est pas `simulation`,
  puisqu'elle contourne la signature.
