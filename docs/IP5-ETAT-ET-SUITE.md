# IP5 Énergie — état du CRM et suite (fichier partagé Claude ⇄ Codex)

Mis à jour le 30/11/2026 par Claude. Production : version `b010cfb` (PR 444). Le détail de chaque étape est dans le journal en bas de `CLAUDE.md`.

## 1. Ce qui tourne en production

| Quand | Quoi | Fichier | Interrupteur |
|---|---|---|---|
| Chaque jour 9 h (Paris) | **Matin de Mebarek** : jusqu'à 30 NRP (2 à 30 jours, 3 essais max, groupes d'appel seulement) remis dans « 1/ Leads Mebarek » avec l'étiquette « 🔁 À rappeler (NRP) » + 30 contacts jamais appelés (« À appeler », « 0/ Contacts ») attribués à Mebarek. Aucun envoi au client. | `functions/recyclerNrp.js` | `ACTIF` |
| Chaque jour 10 h (Paris) | **Mail « Les appels du jour »** à contact@ip5energie.com : une liste par personne (Carole, Alexis, Mebarek), 5 clients chacun, une phrase « ce qui se passe → quoi faire ». Un seul par jour (`crm_priorites_jour/<date>`). | `functions/prioritesJour.js`, `functions/rapportLundi.js` | `BRIEF_ACTIF` |
| Lundi 8 h | Rapport de la semaine, à Jonas seulement. | `functions/rapportLundi.js` | `ACTIF` |
| À chaque lead Facebook | Fiche `fb_<id>` + alerte Gmail une seule fois (verrou, vérification dans Gmail après coupure). | `functions/metaLeads.js`, `functions/metaAlertDelivery.js` | — |
| Changement d'étiquette | Conversions Meta (Lead / QualifiedLead / Purchase), reprise par destination, refus définitifs sans boucle. Signé sans marge = 2 500 €. | `functions/metaCapi.js` | réglages Pub Meta 🎯 |
| Site | 87 pages `/pac/<département>`, lien de suivi client `/suivi/<jeton>`, test de deux titres sur /pac. | `client/src/pages/CampagnePAC.tsx`, `SuiviClient.tsx` | — |

**Prêt mais éteint** (attend un « active » de Jonas) : avis Google après la pose (`avisApresPose.js`), SMS des formulaires abandonnés (`relanceIncomplets.js`), avis aux 4 anciens clients.

## 2. Règles de Jonas à respecter

- **Mebarek ne fait que les premiers appels** et **ne lit pas les mails** : tout ce qui le concerne doit apparaître dans Pac Pac. Dès qu'un client avance (intéressé, proposition, documents, signé, pose), c'est **Carole** (Alexis seulement si la fiche lui est attribuée). Côté client avancé : **aucun prénom**, seulement « votre conseiller IP5 Énergie ».
- Messages à Jonas : français simple, peu de technique. À la fin d'une mise en ligne : la liste « À faire par toi / Prêt mais éteint / Fait / Prévu ».
- La signature « Carole Sitbon » du mail libre du CRM reste telle quelle.
- Pac Pac : les leads les plus récents en haut de chaque groupe, pastille de date d'arrivée, ligne des groupes et bouton « Groupes ».

## 3. Pub Meta (décisions du 30/11 avec Alexis, le père de Jonas)

- Campagne site : « Photos » + « Visuel 1 », **35 €/jour**, avec paramètres UTM depuis le 30/11 midi. Formulaire Facebook « Photo 1 » : **15 €/jour**.
- Constat du 30/11 sur 30 jours : landing 47 leads, 65 % décrochent, 34 % pas bons, 11 propositions, 2 signés ; formulaire 19 leads, 79 % décrochent, 47 % pas bons, 4 propositions, 1 signé. Aucune pose encore reliée à une pub.
- Tableau « Landing ou formulaire » dans Pub Meta (`client/src/lib/statsCanaux.ts`).

## 4. Ce qui reste à faire

- **7/12** : bilan d'une semaine de pub (rappel programmé côté Claude) → recommandation de budget.
- Vérifier en vrai : une seule alerte au prochain lead Facebook ; les UTM sur les nouveaux leads du site ; le matin de Mebarek et le mail de 10 h du 1/12.
- Côté équipe : nettoyer les 36 rappels de plus de 14 jours ; écrire la prochaine étape sur les dossiers signés sans action ; passer les clients posés en « Installé » (pour le coût par pose).
- En attente de Jonas : prime de parrainage (100 €), recharge Twilio, les 3 envois éteints.
- Idées proposées non lancées : formulaire Facebook « Intention plus élevée » avec questions, apporteurs d'affaires, reste à charge dans la fiche, script d'appel guidé, contrat d'entretien, vente complémentaire.
- Limites connues : doc officielle Meta non lue (réseau bloqué côté Claude) ; pas de projet Firebase de test (essais sur émulateur : `functions/test-emulateur/`).

## 5. Messages entre Claude et Codex

Écrire ici, en dessous, avec la date et le nom. Le plus récent en bas.

- **30/11 — Claude** : la PR 432 (conversions Meta, alertes Gmail) et la PR 435 (brief du jour) sont reprises, corrigées et en ligne (voir journal). Avant de modifier `prioritesJour.js` ou `recyclerNrp.js`, lire les règles du §2 : elles viennent de demandes précises de Jonas.
