# Consignes pour les mises en ligne (IP5 Énergie)

- À chaque mise en ligne qui change le CRM ou le site de façon visible pour l'équipe, ajouter une entrée EN HAUT de `client/src/lib/nouveautes.ts` (id unique, date AAAA-MM-JJ, emoji, titre, points en français simple, `pour` si réservé à certains comptes). Elle s'affiche une fois à chaque personne dans la fenêtre « ✨ Quoi de neuf dans le CRM ? ».
- Aucune fusion dans `main`, aucun déploiement, aucun envoi de mail, aucune suppression sans l'accord explicite de Jonas (« go ») à chaque fois.

## Journal de reprise Codex et Claude

À chaque mise à jour, ajouter une entrée datée ici avec les fichiers modifiés, les vérifications et le statut de mise en ligne.

### 2026-11-30 — Étape 1 · Conversions Meta

- Branche `codex/ip5-fiabilite-meta`. Correctif préparé pour revue. Aucun déploiement effectué par Codex.
- `functions/metaCapi.js` conserve un reçu par destination après confirmation par Meta. Les fonctions peuvent reprendre les erreurs avec le même identifiant. Les anciens marqueurs demandent un rapprochement avant toute reprise historique.
- `node --test functions/metaCapi.test.js` réussi localement avec deux destinations simulées, un refus puis une reprise. Aucun trafic réel vers Meta.
- Suite prévue : notification Gmail des leads Facebook. La règle de valorisation des signatures attend la décision de Jonas.

### 2026-11-30 — Étape 2 · Alerte Gmail des formulaires Facebook

- PR 432. Dans functions/index.js, création atomique de la fiche et de la demande d’alerte pour le webhook Meta. Les autres sources conservent leur circuit.
- functions/metaLeads.js et functions/metaAlertDelivery.js traitent la demande séparément, avec reprise Firebase, verrou temporaire et état final. Les anciennes fiches ne sont pas reprises.
- Test local simulé réussi : node --test functions/metaAlertDelivery.test.js. Syntaxe de metaLeads.js vérifiée. Aucun mail réel envoyé. À valider en environnement de test avec le déclencheur Firestore et Gmail avant mise en ligne.
- Limite : une interruption après acceptation par Gmail et avant confirmation dans Firestore peut produire un doublon. Configuration à vérifier : accès en écriture à crm_meta_alertes réservé au serveur.
- Statut : branche de revue, hors production.

### 2026-11-30 — Étape 3 · Tests avant déploiement

- Dans `.github/workflows/deploy-hosting.yml`, les tests de reprise des conversions Meta et des alertes Gmail précèdent la compilation et le déploiement Firebase. Un échec interrompt ce workflow.
- Commande vérifiée localement : `node --test functions/metaCapi.test.js functions/metaAlertDelivery.test.js`. Deux tests réussis, services simulés. Le workflow GitHub n’a pas été déclenché pour cette vérification.
- Branche de revue de la PR 432. Avant la mise en production, valider les déclencheurs et les droits Firebase dans un environnement de test. La valeur métier des signatures Meta reste à décider avec Jonas.

### 2026-11-30 — Étape 4 · Marge nulle sur une signature Meta

- `functions/metaCapi.js` transmet une valeur de 0 EUR pour une signature avec marge explicitement nulle. Le forfait existant de 1 000 EUR continue de servir quand la marge est inconnue, en attendant la décision métier.
- `functions/metaCapi.test.js` vérifie les charges utiles pour zéro numérique, zéro en euros, montant français, champ vide et absent. Suite locale : trois tests réussis. PR 432 en revue, hors production.

### 2026-11-30 — Étape 5 · Recherche dans le tableau commercial

- `client/src/pages/LeadsCRM.tsx` prépare les chiffres de la recherche et la personne sélectionnée une fois par filtrage. Le numéro normalisé de chaque fiche est réutilisé.
- Comparaison avant/après sur 96 combinaisons de recherche et filtres avec données simulées : résultats identiques. Mesure de latence sur appareil et validation de la compilation à effectuer. PR 432 en revue, hors production.
