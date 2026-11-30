# Essais sur émulateur (Firestore émulé, Meta et Gmail simulés)

Aucun appel réel à Meta ni à Gmail : `commun.cjs` remplace `googleapis` et `fetch`.

1. Démarrer l'émulateur Firestore avec les règles de production (`firebase emulators:start --only firestore --project demo-ip5`, port 8085).
   Les règles ne sont pas dans le dépôt : les copier depuis la console Firebase (ou l'API firebaserules) dans un fichier local.
2. `npm ci --prefix functions`, puis depuis `functions/test-emulateur/` :
   - `node test-capi.cjs` : conversions Meta (reprise par destination, refus définitif, anciens marqueurs, montants) ;
   - `node test-alerte.cjs` : lead Facebook fictif, alerte Gmail (panne, simultanéité, coupure après envoi) ;
   - `node test-parcours.cjs` : demande de rappel du site → fiche CRM → source → étape Meta → lien de suivi ;
   - `node test-regles.cjs` : droits Firestore sur crm_meta_alertes, reçus Meta et crm_suivi.
