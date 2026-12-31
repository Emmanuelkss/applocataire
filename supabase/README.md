# Supabase

| Migration | Contenu |
| --- | --- |
| `..._schema.sql` | Tables, contraintes, index et déclencheurs |
| `..._rls.sql` | Droits et politiques RLS |
| `..._functions.sql` | Traitement des SMS et classement |
| `..._storage.sql` | Buckets privés et leurs politiques |
| `..._sms_sans_question.sql` | Retrait de la question posée au locataire |

## Appliquer

```bash
npx supabase login
npx supabase link --project-ref <référence du projet>
npx supabase db push --remote
```

Une migration fusionnée ne se modifie plus : ajouter un nouveau fichier.

Après un changement de schéma, régénérer les types :

```bash
npx supabase gen types typescript --linked --schema public > src/lib/supabase/database.types.ts
```

## Vérifier

`npm test` applique ces fichiers dans un PostgreSQL embarqué (PGlite), sans Docker
ni compte Supabase. `tests/rls.test.ts` vérifie l'isolation entre deux
propriétaires pour chaque table, et `tests/webhook.test.ts` le traitement des SMS.
`tests/supabase-stub.sql` remplace la partie d'Auth et de Storage nécessaire.
