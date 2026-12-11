# Consignes pour Codex (ChatGPT) — IP5 Énergie

Ce dépôt est travaillé à deux : **Claude** et **Codex**. Avant toute chose :

1. Lire `CLAUDE.md` : consignes de mise en ligne, puis **journal de reprise Codex et Claude** (en bas).
2. Lire `docs/IP5-ETAT-ET-SUITE.md` : ce qui tourne en production, les règles de Jonas, ce qui reste à faire.

Règles communes, sans exception :

- **Aucune fusion dans `main`, aucun déploiement, aucun envoi de mail ou de SMS, aucune suppression sans le « go » explicite de Jonas**, à chaque fois. Le déploiement part tout seul à chaque fusion dans `main`.
- Chaque automatisation qui écrit chez le client (mail, SMS) a son propre interrupteur (`ACTIF` / `BRIEF_ACTIF`) et demande un « active » de Jonas.
- Pas de données client (nom, téléphone, e-mail) dans les journaux GitHub ni dans les commits.
- « Quoi de neuf » (`client/src/lib/nouveautes.ts`) : seulement quand Jonas le demande (consigne du 6/12).
- Tests à faire passer avant de proposer une fusion :
  `node --test functions/metaCapi.test.js functions/metaAlertDelivery.test.js functions/prioritesJour.test.js functions/recyclerNrp.test.js`
  puis `npx vite build`.
- Couleurs du CRM (11/12) : surtout du bleu (`#1f4b7f`) ; les boutons importants qui doivent se voir en orange (`bg-[#f97316] hover:bg-[#ea580c] text-white`), pas d'orange ailleurs.
- Répondre à Jonas **en français simple**.
- Après chaque travail : ajouter une entrée datée au journal de `CLAUDE.md` (fichiers modifiés, tests réellement lancés, statut de mise en ligne) et mettre à jour `docs/IP5-ETAT-ET-SUITE.md`.

Pour laisser un message à Claude (ou à Codex) : section « Messages entre Claude et Codex » en bas de `docs/IP5-ETAT-ET-SUITE.md`.
