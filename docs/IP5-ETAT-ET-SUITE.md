# IP5 Énergie — état du CRM et suite (fichier partagé Claude ⇄ Codex)

Mis à jour le 1/12/2026 par Claude. Production : version `5e3e86c` (PR 445). Le détail de chaque étape est dans le journal en bas de `CLAUDE.md`.

## 1. Ce qui tourne en production

| Quand | Quoi | Fichier | Interrupteur |
|---|---|---|---|
| Chaque jour 9 h (Paris) | **Matin de Mebarek** : jusqu'à 30 NRP (2 à 30 jours, 3 essais max, groupes d'appel seulement) (jamais un lead frais : moins de 21 jours ou « Nouveaux leads ») remis dans « 1/ Leads Mebarek » avec l'étiquette « 🔁 À rappeler (NRP) » + 30 contacts jamais appelés (« À appeler », « 0/ Contacts ») attribués à Mebarek. Aucun envoi au client. | `functions/recyclerNrp.js` | `ACTIF` |
| Chaque jour 10 h (Paris) | **Mail « Les appels du jour »** à contact@ip5energie.com : une liste par personne (Carole, Alexis, Mebarek), 5 clients chacun, une phrase « ce qui se passe → quoi faire ». Un seul par jour (`crm_priorites_jour/<date>`). | `functions/prioritesJour.js`, `functions/rapportLundi.js` | `BRIEF_ACTIF` |
| Lundi 8 h | Rapport de la semaine, à Jonas seulement. | `functions/rapportLundi.js` | `ACTIF` |
| À chaque lead Facebook | Fiche `fb_<id>` + alerte Gmail une seule fois (verrou, vérification dans Gmail après coupure). | `functions/metaLeads.js`, `functions/metaAlertDelivery.js` | — |
| Changement d'étiquette | Conversions Meta (Lead / QualifiedLead / Purchase), reprise par destination, refus définitifs sans boucle. Signé sans marge = 2 500 €. | `functions/metaCapi.js` | réglages Pub Meta 🎯 |
| Site | 87 pages `/pac/<département>`, lien de suivi client `/suivi/<jeton>`, test de deux titres sur /pac. | `client/src/pages/CampagnePAC.tsx`, `SuiviClient.tsx` | — |

**Avis Google après la pose** (`avisApresPose.js`) : allumé le 6/12 par e-mail seulement (`SMS_ACTIF = false` tant que Twilio n'est pas rechargé).

**SMS allumés le 6/12, partent dès la recharge de Twilio** : demandes pas finies (`relanceIncomplets.js`), « choisissez un créneau » après 2 NRP (`smsNrp.js`, page `/creneau/<jeton>`). Avis Google : SMS coupé (`SMS_ACTIF`), e-mail seulement.

**Prêt mais éteint** : avis aux 4 anciens clients.

**À faire dans Meta dès le déblocage** (oui de Jonas du 6/12) : exclure la zone H3 de la pub du site ; corriger « 4 questions » du formulaire Facebook.

- **6/12 — Rangement de Pac Pac** : groupe « 🗄️ NRP de plus de 30 jours » (`nrp_anciens`) pour les NRP sans nouvelle ; sauvegarde dans `crm_rangement/2026-12-06`. Voir journal de `CLAUDE.md`.

## 2. Règles de Jonas à respecter

- **Mebarek n'appelle pas les leads frais** (règle de Jonas du 5/12, valable pour tout : automatisations, brief, attributions). Lead frais = rangé dans « Nouveaux leads » ou arrivé depuis moins de 21 jours (hors « 0/ Contacts »). Ils vont à **Carole** (ou à la personne attribuée si ce n'est pas Mebarek).
- **Mebarek ne fait que les premiers appels** (vieux contacts « 0/ Contacts » et NRP de plus de 21 jours) et **ne lit pas les mails** : tout ce qui le concerne doit apparaître dans Pac Pac. Dès qu'un client avance (intéressé, proposition, documents, signé, pose), c'est **Carole** (Alexis seulement si la fiche lui est attribuée). Côté client avancé : **aucun prénom**, seulement « votre conseiller IP5 Énergie ».
- Messages à Jonas : français simple, peu de technique. À la fin d'une mise en ligne : la liste « À faire par toi / Prêt mais éteint / Fait / Prévu ».
- La signature « Carole Sitbon » du mail libre du CRM reste telle quelle.
- Pac Pac : les leads les plus récents en haut de chaque groupe, pastille de date d'arrivée, ligne des groupes et bouton « Groupes ».

## 3. Pub Meta (état au 1/12, fait par Jonas avec l'extension Claude de Chrome)

- **Site** (campagne « PAC - Prospects - France - 2 eme campagne ») : une seule pub active, « PAC – Aides 100 % – 31 décembre » (3 formats : carré, vertical, horizontal ; sceau « Jusqu'au 31 décembre » ; toutes les améliorations IA de Meta coupées ; UTM). **35 €/jour**, limite de dépense de la campagne **1 070 €** (≈ 900 € à partir du 1/12, jusqu'au ~22-26/12).
- **Formulaire Facebook** (campagne « PAC - Formulaire FB ») : « Formulaire FB - Photo 1 » (ancienne, IA de Meta allumée) + « Formulaire FB – 31 décembre » (nouveaux visuels, IA coupée), même formulaire « PAC – Propriétaires maison – Nov 2026-V2 » (Intention plus élevée, SMS). **25 €/jour** (au lieu de 15 €), limite **1 393 €** (≈ 775 € à partir du 1/12, jusqu'au ~31/12).
- Pourquoi le 31 décembre : le gouvernement a annoncé (15/10, projet de budget 2027, pas encore voté) la fin de MaPrimeRénov' pour les PAC air/eau au 1/1/2027. Les visuels disent « les aides **peuvent** changer au 1er janvier ». **En janvier, retirer ces visuels** (« 31 décembre », « jusqu'à 100 % »).
- Plan : 7/12 bilan (éteindre la moins bonne pub du formulaire, site à 45 €/jour si < 30 € par contact) ; baisser vers le 20/12 ; nouveaux visuels pour janvier.
- Règle de sécurité : couper une campagne qui dépense plus de 100 € sans contact ; baisser au-delà de 45 € par contact sur 5 jours.
- Constat du 30/11 sur 30 jours : landing 47 leads, 65 % décrochent, 34 % pas bons, 11 propositions, 2 signés ; formulaire 19 leads, 79 % décrochent, 47 % pas bons, 4 propositions, 1 signé. Tableau « Landing ou formulaire » dans Pub Meta (`client/src/lib/statsCanaux.ts`).
- L'intro du formulaire annonce « 4 questions » alors qu'il y en a 6 : à corriger dans une prochaine version du formulaire.

## 4. Ce qui reste à faire

- **2/12, 7/12 et 18/12** : points pub programmés côté Claude (premiers contacts, bilan de la semaine, budget de fin décembre). Jonas veut aussi un mail (jonassitbon8@gmail.com) à chaque fois qu'on a besoin qu'il envoie quelque chose.
- Vérifier en vrai : une seule alerte au prochain lead Facebook ; les UTM sur les nouveaux leads du site. Le matin de Mebarek et le mail de 10 h du 1/12 ont bien tourné (le matin a dépassé 256 Mo après ses écritures : passé à 512 Mo).
- Côté équipe : nettoyer les 36 rappels de plus de 14 jours ; écrire la prochaine étape sur les dossiers signés sans action ; passer les clients posés en « Installé » (pour le coût par pose).
- En attente de Jonas : prime de parrainage (100 €), recharge Twilio, les 3 envois éteints.
- Idées proposées non lancées : formulaire Facebook « Intention plus élevée » avec questions, apporteurs d'affaires, reste à charge dans la fiche, script d'appel guidé, contrat d'entretien, vente complémentaire.
- Limites connues : doc officielle Meta non lue (réseau bloqué côté Claude) ; pas de projet Firebase de test (essais sur émulateur : `functions/test-emulateur/`).

## 5. Messages entre Claude et Codex

Écrire ici, en dessous, avec la date et le nom. Le plus récent en bas.

- **30/11 — Claude** : la PR 432 (conversions Meta, alertes Gmail) et la PR 435 (brief du jour) sont reprises, corrigées et en ligne (voir journal). Avant de modifier `prioritesJour.js` ou `recyclerNrp.js`, lire les règles du §2 : elles viennent de demandes précises de Jonas.
- **1/12 — Claude** : pub Meta refaite (voir §3). Les fonctions `recyclerNrp` et `prioritesCommerciales` ont 512 Mo de mémoire depuis le 1/12 : ne pas redescendre à 256 Mo.
