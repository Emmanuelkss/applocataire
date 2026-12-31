# Règles de collaboration

1. Travailler sur sa propre branche et ouvrir une Pull Request vers `main`.
2. Ne pas pousser directement sur `main`.
3. Décrire dans la PR le périmètre, les fichiers et contrats touchés, les
   vérifications exécutées et les limites.
4. Relire les changements et résoudre les conflits avant la fusion.
5. Ne jamais inclure de clé Supabase, Twilio ou autre secret dans le code, les
   commits ou les captures.

## Commencer sur sa branche

```bash
git clone https://github.com/Emmanuelkss/applocataire.git
cd applocataire
git switch backend/retro   # ou frontend/composure, integration/brayan
npm install
```

## Ordre des fusions

1. `backend/retro` : Composure et Brayan relisent le schéma et les contrats.
2. `frontend/composure` : Retro relit les écrans et vérifie le build.
3. `integration/brayan` : Retro vérifie le simulateur, les données et la
   documentation.

Retro décide de l'intégration et fusionne les PR. Après chaque fusion, mettre à
jour les branches restantes :

```bash
git fetch origin
git merge origin/main
```

## Parcours MVP à démontrer

1. Envoyer dans le simulateur un SMS avec photo depuis le numéro d'un locataire
   connu.
2. Vérifier qu'une demande datée est créée et visible par le propriétaire.
3. Répondre au locataire par SMS depuis la demande.
4. Marquer la demande comme réglée et joindre un reçu avec montant, date et
   catégorie.
5. Exporter les dépenses de l'année et vérifier que le reçu est dans le CSV.

Hors périmètre : paiement de loyer, bail électronique, comptabilité complète,
application mobile native et intelligence artificielle.
