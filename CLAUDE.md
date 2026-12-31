# Consignes pour les mises en ligne (IP5 Énergie)

- **« Quoi de neuf » seulement quand Jonas le demande** (consigne du 6/12) : ne plus ajouter d'entrée dans `client/src/lib/nouveautes.ts` à chaque mise en ligne. Quand il le demande : entrée EN HAUT (id unique, date AAAA-MM-JJ, emoji, titre, points en français simple, `pour` si réservé à certains comptes).
- **Mebarek n'appelle pas les leads frais** (règle de Jonas du 5/12, pour tout : automatisations, brief, attributions, futures fonctions). Lead frais = groupe « Nouveaux leads » ou arrivé depuis moins de 21 jours (hors « 0/ Contacts ») : il va à Carole, ou à la personne attribuée si ce n'est pas Mebarek. Code commun : `estFrais` dans `functions/prioritesJour.js`.
- **Design de l'appli du CRM gelé jusqu'à la fin de la vérification Apple** (demande de Jonas du 28/12) : ne rien changer à l'aspect ni à la disposition du CRM sur téléphone et tablette avant la réponse d'Apple, sauf défaut signalé par Jonas. Retirer cette ligne quand il le dit.
- Aucune fusion dans `main`, aucun déploiement, aucun envoi de mail, aucune suppression sans l'accord explicite de Jonas (« go ») à chaque fois.
- **Pac Pac : vérifier avant chaque mise en ligne** (demande de Jonas du 8/12, « trop de problèmes à chaque modification ») : aperçu Tableau ET Liste avec fiches fictives, couleurs de ligne présentes (`data-age` vert / orange / rouge), aucune erreur dans la console. Couleurs de ligne : une seule règle, `couleurLigne` / `dateEtiquette` dans `client/src/lib/crm.ts`, utilisée par les deux vues ; ne pas la recopier ailleurs.
- **Mise en page : tout l'écran, sans surcharge** (demande de Jonas du 15/12, pour le CRM et le site) : sur ordinateur, chaque page utilise toute la largeur de l'écran (pas de colonne étroite `max-w-3xl … mx-auto` pour une page entière), avec seulement l'essentiel à l'écran : retirer ce qui ne sert pas. Sur téléphone, mise en page pensée pour le mobile. Vérifier les deux (ordinateur 1440 et 1920 px, iPhone) avant chaque mise en ligne.
- **Couleurs du CRM** (demande de Jonas du 11/12, pour tout le CRM) : le CRM reste surtout en bleu (`#1f4b7f`). Les boutons importants, qui doivent se voir (ajouter, ouvrir, action principale demandée par Jonas), sont en **orange** : `bg-[#f97316] hover:bg-[#ea580c] text-white`. Pas d'orange pour le reste. **Exception (27/12) : l'appli du téléphone et de la tablette est toute en bleu**, `client/src/crm-telephone.css` y passe ces boutons en bleu tout seul.

- **Rappels** (demande de Jonas du 29/12) : il les donne à Muse, son assistant dans WhatsApp. Quand il y a quelque chose à ne pas oublier, lui écrire un texte prêt à copier pour Muse (date, heure, quoi faire). Claude peut garder ses propres rappels en plus.
- **Bouton « Mettre à jour »** (Jonas, 31/12) : seulement quand il le demande (« mets le bouton mise à jour »). Dans la mise en ligne, changer le numéro de `client/public/maj.json` ; sinon ne pas y toucher. Toute l'équipe voit le bouton au milieu de l'écran, sans fermer l'appli.
- **À reproposer à Jonas dès qu'Apple a accepté l'appli iPhone** (sa demande du 30/12) : la photo de la personne avec le petit logo sur les notifications de l'écran de l'iPhone. Il faut une nouvelle version de l'appli (extension de notification dans `ios-crm`, ancien dépôt) ; le serveur envoie déjà la photo (`photo`, `functions/crmPush.js`). Ne rien envoyer à Apple avant. Retirer cette ligne une fois fait.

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

### 2026-11-30 — Étape 6 · Reprise par Claude : vérifications et corrections

- Base : PR 432 rebasée sur `main` au commit `b30e2bb` (production, déploiement n° 551). Aucun travail de `main` perdu : vitesse (copie locale des colonnes, mode léger), rangement de Pac Pac (dans Firestore, non touché), attribution Meta (pages par département, lien de suivi), tout reste identique.
- **Fichiers modifiés** : `functions/metaCapi.js`, `functions/metaLeads.js`, `functions/metaAlertDelivery.js`, `functions/metaCapi.test.js`, `functions/metaAlertDelivery.test.js`, nouveau dossier `functions/test-emulateur/` (essais sur émulateur + LISEZMOI).
- **Corrections** :
  1. Conversions Meta : un refus définitif (jeton invalide, paramètre refusé, code 4xx hors 429) ne fait plus échouer la fonction, ce qui évite des relances en boucle pendant 7 jours. Il est journalisé, et la fiche n'est pas marquée « envoyée ». Les erreurs passagères (réseau, 5xx, 429, `is_transient`) sont relancées, au plus 24 h après l'événement. Une configuration sans destination ne lève plus d'erreur.
  2. Marge : lecture des formats « 1.234,50 », « 2 500 », « 2500.75 ». Négatif → 0. Une marge explicitement nulle envoie 0. Une marge inconnue envoie toujours le forfait de 1 000 € (voir la limite plus bas).
  3. Alerte Gmail : la tentative est notée avant l'envoi. Après une coupure juste après l'acceptation par Gmail, la reprise cherche la référence unique du mail (`IP5ALERTEfb…`) dans Gmail et ne le renvoie pas. Une panne de plus de 24 h donne le statut `echec`, sans relance infinie.
- **Tests réellement exécutés** :
  - `npx vite build` puis sitemap et aperçus : réussi. `npx tsc --noEmit` : 16 erreurs, toutes déjà présentes sur `main` (anciennes pages voitures), aucune nouvelle. Chargement de `functions/index.js` : 52 fonctions exportées.
  - `node --test functions/metaCapi.test.js functions/metaAlertDelivery.test.js` : 7 réussis sur 7 (3 de Codex + 4 nouveaux).
  - Émulateur Firestore avec les **règles de production** (lues le 30/11, ensemble de règles du 27/11), Meta et Gmail simulés, aucun appel réel :
    - `test-capi.cjs` : 19/19, dont la comparaison avec la version d'origine de la PR. Une destination acceptée et l'autre en erreur 500 : seule celle en erreur est retentée, avec le même `event_id` et le même `event_time`. Refus 400 et jeton 190 : pas de relance. 429 : relance. Anciens marqueurs : rien n'est renvoyé et ils restent intacts. Version d'origine : un refus définitif faisait échouer la fonction.
    - `test-alerte.cjs` : 16/16. Lead Facebook fictif reçu 2 fois, puis 3 webhooks simultanés : une seule fiche, une seule demande d'alerte. Panne Gmail : reprise, 1 mail. Deux traitements simultanés : 1 mail. Coupure après acceptation par Gmail : pas de doublon, alors que la version d'origine en faisait un. Fiche à la corbeille : alerte annulée. Panne de plus de 24 h : statut `echec`.
    - `test-parcours.cjs` : 14/14. Demande de rappel fictive sur /pac/essonne venue d'une pub Meta : fiche CRM unique (y compris si l'événement est rejoué), source `landing-pac-meta-dep-91-rappel` et pub d'origine reprises, comptée Meta et département 91, « Intéressé » envoie QualifiedLead, lien de suivi créé par l'équipe et refusé aux autres, aucun prénom de l'équipe côté client, faux lien en 404.
    - `test-regles.cjs` : 10/10. `crm_meta_alertes`, les reçus `crm_meta_capi_envoyes/…/destinations` et `crm_suivi` sont refusés en lecture et en écriture à l'équipe, aux inconnus et aux visiteurs non connectés (règle générale `if false`). Seul le serveur y accède.
  - Chronomètre du CRM, banc identique (2 500 fiches fictives, deux séries de 7 ouvertures et 91 recherches) :
    - `main` : ouverture 421 / 422 ms, recherche médiane 43 / 37 ms ;
    - PR : ouverture 471 / 410 ms, recherche médiane 37 / 39 ms.
    - Pas d'écart mesurable : la PR n'est ni plus lente ni nettement plus rapide.
    - Référence production (`crm_perf`, depuis le 27/11) : recherche chez Mebarek médiane 99 ms (90 % sous 279 ms) ; ouverture du tableau médiane de 2,8 à 5,9 s selon l'appareil.
- **Limites restantes** :
  - Pas de vrai Gmail ni de boîte de test réelle : envoyer un mail demande l'accord de Jonas, et aucun compte de test n'est configuré. La recherche dans Gmail (`messages.list`) n'est vérifiée qu'en simulation. À contrôler une fois en production avec un lead de test.
  - Pas de projet Firebase de test : les relances réelles (`retry: true`) de Cloud Functions n'ont pas été exécutées. Les reprises ont été simulées en rappelant la fonction.
  - La documentation officielle de Meta (`developers.facebook.com`) est bloquée par le réseau de cette session. Le classement passager ou définitif repose sur le statut HTTP et le champ `is_transient` de la réponse Meta, à confirmer avec la doc. Deux traitements simultanés de la même étape peuvent envoyer deux fois à la même destination ; Meta est censé dédoublonner par `event_id` + `event_name`, ce qui reste aussi à confirmer avec la doc.
  - Forfait de 1 000 € : aucune trace interne ne l'explique. Il vient du commit `f27f685` (27/11, Claude), sans décision de Jonas, alors que la page Pub Meta compte une marge minimale de 2 500 € (`MARGE_MIN`). Convention inchangée en attendant la décision de Jonas.
  - Ouverture et recherche « après » sur les vrais appareils : mesurables seulement après la mise en ligne.
- **Statut** : branche de revue `codex/ip5-fiabilite-meta`, hors production. Fusion et déploiement uniquement après le « go » de Jonas.

### 2026-11-30 — Étape 7 · Mise en ligne et décisions de Jonas

- PR 432 fusionnée et déployée : version `8ff6962`, déploiement n° 552 réussi. Les 7 tests de reprise ont tourné avant le déploiement, 7 réussis. `notifyMetaFacebookLead` a été créée ; `metaCapiEtapeLead` et `metaCapiLeadFormulaire` ont été mises à jour avec relance automatique.
- PR 433 (bouton « Groupes » dans Pac Pac, titres du menu en couleur) déployée : version `564da7a`.
- Valeur d'un signé Meta sans marge saisie : **2 500 €**, décision de Jonas, alignée sur `MARGE_MIN` de la page Pub Meta. L'ancien forfait était de 1 000 €. Fichiers : `functions/metaCapi.js`, `functions/metaCapi.test.js`, `functions/test-emulateur/test-capi.cjs`.
- Reste à vérifier en conditions réelles : une seule alerte Gmail au prochain lead Facebook, et les chronomètres « après » sur les appareils de l'équipe.

### 2026-11-30 — Projet de brief quotidien IP5

Branche codex/brief-commercial-quotidien. functions/prioritesJour.js classe les rappels, dossiers à avancer, propositions, leads et NRP. functions/rapportLundi.js ajoute un déclencheur distinct à 10 h Paris vers contact@ip5energie.com. Aperçu du jour à réaliser avec accès autorisé au CRM. Essai local sur fiches fictives : ordre, exclusion des dossiers fermés et rappels futurs, date d’appel inconnue. Avant déploiement, vérifier les vrais champs d’appel, étapes personnalisées, oppositions et notes, comparer la sélection à la file des commerciaux, contrôler les doublons avec les mails existants. Suivre les traces envoi sans confirmation Gmail avant toute reprise manuelle. Aucun mail réel envoyé par Codex.

### 2026-11-30 — Brief commercial du jour (PR 435 reprise par Claude)

- **Fichiers** : `functions/prioritesJour.js` (classement, fonctions pures), `functions/rapportLundi.js` (envoi `prioritesCommerciales`), `functions/prioritesJour.test.js` (lancé avant chaque déploiement).
- **Envoi** : un mail par jour à **contact@ip5energie.com**, à **10 h heure de Paris** (`0 10 * * *`, `Europe/Paris`). Un seul rapport par jour : le verrou est `crm_priorites_jour/<date>`. Si un envoi s'est interrompu, la reprise cherche la référence `IP5PRIO<date>` dans Gmail avant de renvoyer. Activé par Jonas le 30/11/2026 (« go brief ») ; `BRIEF_ACTIF = false` pour couper.
- **Règles retenues** :
  1. Ordre : rappels promis pour aujourd'hui → rappels en retard (14 jours maximum) → dossiers à faire avancer (signés d'abord) → propositions à relancer (3 à 30 jours sans réponse) → leads à appeler (meilleure note d'abord) → NRP à retenter (NRP après 4 h, NRP 2 après 24 h, 14 jours maximum).
  2. Dernier appel : le dernier changement d'étiquette fait par une personne, ou une relance d'appel tracée ; sinon « dernier appel non renseigné ».
  3. Mebarek seulement pour les premiers appels : un client intéressé, avec une proposition, un dossier ou une signature va à **Carole** (règle de Jonas du 30/11 : Carole fait avancer la plupart des dossiers), ou à Alexis si la fiche lui est attribuée. « 3/ Client a rappeler Caro » va à Carole, « 3 bis/ … Alex » à Alexis.
  4. L'étape « 🧭 Étape » décide de l'action, puis le pipeline, puis l'étiquette.
  5. Pas de relance inutile. Ne sont pas dans la liste : les fiches traitées depuis moins de 24 h (48 h pour un dossier avancé), les rappels prévus plus tard, les consignes « ne plus appeler / stop » dans les notes, les relances déjà tracées ces 3 derniers jours.
  6. Jamais dans la liste : la corbeille, les perdus, les pas éligibles, les pas bons, les mauvais numéros, les chantiers posés ou terminés, les « À appeler » de plus de 21 jours (file « 0/ Contacts »).
  7. Détail limité à 10–15 fiches par partie, avec un résumé par personne en haut du mail.
- **Aperçu du 30/11 sur les vraies fiches**, chiffré, sans nom dans les journaux : 265 clients (15 rappels en retard, 71 dossiers, 4 propals, 30 leads, 145 NRP). 36 rappels de plus de 14 jours sont à nettoyer.
- **Premier envoi confirmé : lundi 30/11/2026 à 10 h 58 (heure de Paris)** vers contact@ip5energie.com, envoyé à la demande de Jonas en déclenchant la tâche programmée : 265 clients, 1 tentative, message accepté par Gmail (`crm_priorites_jour/2026-11-30` : `envoye`). Ensuite, envoi automatique chaque jour à 10 h. PR 436 et 437, version `cfac4e4`.
- **30/11/2026, nouveau format demandé par Jonas** (le premier mail était trop compliqué) : « Bonjour à tous », puis une liste par personne (Carole, Alexis, Mebarek), **5 clients maximum chacun**, une phrase par client : « ce qui se passe → ce qu'il faut faire ». Ordre dans chaque liste : rendez-vous du jour, dossiers signés, propositions, rappels en retard, autres dossiers, leads, NRP. En bas, une ligne « Ensuite : N autres dans Pac Pac » (pour Mebarek : les NRP à retenter). Objet : « ☀️ IP5 · Les appels du jour (JJ/MM) ».
- **Renvoi le même jour** : seulement sur demande de Jonas. Poser `etat: "a_renvoyer"` sur `crm_priorites_jour/<date>`, puis déclencher la tâche programmée. Le mail repart avec une nouvelle référence (`IP5PRIO<date>V2`…).

### 2026-11-30 — NRP remis à rappeler pour Mebarek

- `functions/recyclerNrp.js` (+ `recyclerNrp.test.js`, lancé avant chaque déploiement) : chaque jour à 9 h (Paris), jusqu'à 30 fiches NRP / NRP 2 / Lead NRP passent dans « 1/ Leads Mebarek » avec l'étiquette « 🔁 À rappeler (NRP) » (`o_rappel_nrp`, ajoutée aux étiquettes de Pac Pac), attribuées à Mebarek, avec une ligne d'historique. Raison : Mebarek ne lit pas les mails (demande de Jonas).
- Règles : dernier essai il y a 2 à 30 jours ; 3 essais au plus ; seulement les groupes NRP, 1/ Leads Mebarek, Nouveaux leads, 0/ Contacts (jamais « Pas éligibles ») ; pas de rappel prévu plus tard ; pas de consigne « ne plus appeler » ; pas de dossier avancé ; meilleures notes d'abord. Écritures signées « automation » : aucune autre automatisation, aucun envoi.
- Essai à blanc du 30/11 : 30 remises pour le 1/12 (70 possibles, toutes au 2e essai). Activé par Jonas le 30/11 (« active NRP ») ; `ACTIF = false` pour couper.
- Ajouté le 30/11 à la demande de Jonas : dans la même automatisation de 9 h, **30 contacts jamais appelés** (« À appeler », « 0/ Contacts », non attribués, avec téléphone, plus récents d'abord) sont attribués à Mebarek et rangés dans « 1/ Leads Mebarek ». Cela remplace les « 50 leads comme d'hab » faits à la main.

### 2026-12-01 — Mémoire des automatisations du matin, notes partagées, pub Meta

- `functions/recyclerNrp.js` et `functions/rapportLundi.js` (`prioritesCommerciales`) : `memory: "512MiB"`. Le matin de Mebarek du 1/12 avait fait son travail (30 NRP + 30 contacts) puis dépassé 256 Mo (261 Mo). « go mémoire » de Jonas.
- `AGENTS.md` (consignes pour Codex) et `docs/IP5-ETAT-ET-SUITE.md` (état, règles de Jonas, pub Meta, suite) : « go notes » de Jonas.
- Pub Meta refaite par Jonas avec l'extension Claude (rien dans le code) : visuels « Jusqu'au 31 décembre » (carré, vertical, horizontal), site 35 €/jour avec limite 1 070 €, formulaire 25 €/jour avec limite 1 393 €. Détail dans `docs/IP5-ETAT-ET-SUITE.md` §3.
- `functions/metaCapi.test.js` : le premier test avait une date fixe (30/11 8 h). Passé 24 h, le code abandonne la reprise (voulu) et le test échouait, ce qui bloquait tout déploiement à partir du 1/12. La date est maintenant celle du jour.
- Tests lancés : `node --test functions/metaCapi.test.js functions/metaAlertDelivery.test.js functions/prioritesJour.test.js functions/recyclerNrp.test.js` : 10 réussis sur 10 ; chargement de `functions/index.js` : OK. Statut : fusion et déploiement avec le go de Jonas du 1/12 (« go mémoire », « go notes »).

### 2026-12-01 — Formulaire /pac : moins de clics, filtre des radiateurs

- Analyse (lecture seule, nombres seulement, script retiré après usage) : aucun bug ; `ip5_leads` et `crm_leads` concordent (dernière demande du site le 27/11, la pub ne diffusait plus du 29/11 au 1/12). Depuis octobre, chauffage « Autre » : 1 devis pour 9 « pas bons » sur 17 ; zone H3 : 1 devis, 4 « pas bons » ; échéance et revenus ne trient pas. Le 27/11, 4 visiteurs sur 8 sont partis à l'écran « Comment souhaitez-vous avancer ? ».
- `client/src/pages/CampagnePAC.tsx` (« go formulaire » de Jonas) : Fioul / Gaz → simulateur directement ; bouton « Électrique » ajouté ; Électrique / Autre → « Radiateurs à eau ou plancher chauffant ? » (Oui / Je ne sais pas → simulateur ; Non → message, pas de fiche, pas de prospect Meta ; compteurs `radiateurs_oui|non|nsp`) ; « Être rappelé(e) » et le numéro sous la première question. `client/src/lib/nouveautes.ts` : entrée du 1/12.
- Vérifié sur iPhone simulé (réseau vers Firebase, Meta et Google coupé) : Fioul, Électrique → Non, Autre → Je ne sais pas → Maison → Propriétaire, Être rappelé → Retour ; aucune erreur. `npx tsc --noEmit` : rien de nouveau sur CampagnePAC.
- Proposé, pas fait : exclure la zone H3 de la pub du site dans Meta (comme le formulaire Facebook).

### 2026-12-01 — Bandeau « 31 décembre » sur /pac

- « go bandeau » de Jonas. `client/src/pages/CampagnePAC.tsx` : composant `Bandeau31` sous le titre (téléphone et ordinateur), masqué automatiquement à partir du 1/1/2027 (`FIN_AIDES_2026`) ; sur téléphone, le badge « Aides 2026 » est caché tant que le bandeau s'affiche. « 2 minutes » → « 1 minute » dans `CampagnePAC.tsx` et `ip5-sections.tsx` (en-tête du simulateur, étapes). `client/src/lib/nouveautes.ts` : entrée du 1/12.
- Vérifié sur iPhone simulé (réseau coupé) : bandeau visible, rien de coupé. Build et tests : voir la PR.

### 2026-12-01 — Page « Dossier RGE » dans Pac Pac (préparée, pas encore en ligne)

- Contexte : à partir du 1/1/2027 l'entreprise qui signe le devis aidé doit être RGE (décret 2026-774). Suivi des démarches d'IP5 CONSEILS : Kbis (formalités J00299204487 validée à Aix le 26/11, J00298730235 en attente du greffe de Paris puis de la CMAR), assurance, référent Loan, dossier Qualit'EnR.
- `client/src/pages/DossierRGE.tsx` (nouvelle page, groupe « Entreprise » du menu, réservée à NEWS_VIEWERS) ; cases partagées dans `crm_boards/dossier_rge` (`etapes.<id> = { fait, quand, par }`, règle existante `isTeam`, aucune règle Firestore à changer). Les 4 étapes déjà faites sont cochées par défaut (constante `DEJA`). Fichiers touchés aussi : `AdminShell.tsx`, `AdminSidebar.tsx`, `crmSidebar.ts`, `OutilDevis.tsx`, `nouveautes.ts`.
- Vérifié : `npx tsc --noEmit` (16 erreurs, toutes déjà sur main), aperçu téléphone et ordinateur avec Firestore simulé (sens de lecture forcé en `ltr`).
- Statut : « go » de Jonas du 5/12, PR 458, version `750a718`, déploiement n° 577 réussi.

### 2026-12-01 — Colonne « Arrivée » dans le tableau Pac Pac

- Demande de Jonas : la date d'arrivée du lead dans une petite colonne en tout premier. `client/src/pages/LeadsTable.tsx` : case de 54 px en début de cellule du nom (ligne) et libellé « Arrivée » dans l'en-tête ; le badge après le nom est retiré. `client/src/components/ArriveeBadge.tsx` : option `compact` (« Auj. », « Hier », « 3 j », « 20/11 »). Téléphone inchangé (badge sous le nom). `nouveautes.ts` : entrée du 1/12.
- Vérifié : `npx tsc --noEmit` (16 erreurs, toutes déjà sur main), aperçu du tableau avec fiches fictives. Statut : branche, en attente du go.
- Même jour, demande de Jonas : page « Dossier RGE » refaite pour toute la largeur et plus lisible (bandeau avec barre d'avancement, bloc « À faire en priorité », parties en cartes sur 2 colonnes sur grand écran, détails cachés une fois l'étape faite). Aperçu téléphone et ordinateur vérifié. En attente du go avec la colonne « Arrivée ».
- Même jour, demande de Jonas : dans « Dossier RGE », chaque étape accepte des fichiers (Storage `crm/rge/<étape>/…`, liste dans `crm_boards/dossier_rge.fichiers`) et un bouton « Faire vérifier par Claude » pose `verifs.<étape> = { statut: "demande" }`. Sans API payante : Claude (session Claude Code de Jonas) passe plusieurs fois par jour par une tâche programmée, lit les fichiers via un workflow temporaire (fichiers chiffrés avec la clé de la session, rien en clair dans les journaux), puis écrit `verifs.<étape> = { statut: "ok" | "probleme", message }` et coche l'étape si c'est bon. En attente du go.

- Même jour : bouton « Ajouter un fichier — pour vérification par Claude Code » en couleur ; un fichier ajouté part directement en vérification ; message « Claude vérifie dans X (passage de HH h 31) ». En attente du go.
- Même jour : une étape cochée qui a déjà son fichier n'affiche plus les boutons (fichiers toujours visibles). En attente du go.
- Même jour : les 6 documents des 4 étapes déjà faites (décision, attestation de parution, attestation RNE + capture du guichet unique, 2 captures de la régularisation) déposés par Claude via `scripts/rge-depot.mjs` (clé RSA temporaire créée côté serveur dans `rge_depot_cle/k`, collection fermée aux navigateurs, effacée après dépôt ; aucun secret GitHub).
- Même jour (remarques de Jonas) : Dossier RGE refait en une seule liste propre (groupes les uns sous les autres, sans numéros, en-tête de colonnes Étape / Fichiers et avis de Claude / Action), bouton d'ajout discret et petit, fichiers en pastilles vertes « ✓ », plus de bouton sur une étape faite qui a son fichier. En attente du go.
- Même jour (go de Jonas donné d'avance) : lignes séparées par un trait net, fond de page bleu-gris clair, en-tête du tableau bleu foncé, bande de couleur par groupe. Déployé.
- Même jour (demande de Jonas) : la page ne garde que ce qu'il faut pour la demande QualiPAC — pièces de l'entreprise (Kbis < 3 mois, décennale, RC pro, URSSAF, fiscale), du référent (attestation QualiPAC, contrat + DPAE), 2 chantiers de référence, puis dépôt (compte Qualit'EnR, demande, audit, qualification). 13 étapes ; bloc « priorités » retiré (doublon) ; pas de bouton fichier sur les étapes de dépôt. Les anciennes étapes (formalités du greffe, etc.) et leurs fichiers restent dans crm_boards/dossier_rge mais ne sont plus affichés. En attente du go.

### 2026-12-02 — Dossier RGE : pièces reçues et suivi « En cours »

- Pièces vérifiées et déposées par Claude (`scripts/rge-depot.mjs`, avis joint) : attestation QualiPAC de Loan (21/05/2021, QCM 24/30, pratique favorable) + attestation fluides frigorigènes ; attestation de régularité fiscale du 02/12/2026. Refusées : certificat Chauffage+ de LP&CO (chaudières, expiré), attestation Efficacité énergétique (pas QualiPAC), attestation de non-sinistralité (pièce de souscription, pas une attestation d'assurance).
- Recherche dans la boîte contact@ : contrat RC décennale/RCP LUN2606864 (Leader/MIC) en vigueur depuis le 15/10/2026, activités 5.2 chauffage et 5.5 électricité, sous-traitance limitée à 30 % sauf accord ; mail envoyé au courtier le 2/12 (go de Jonas) pour l'attestation et l'accord. IP5 sans salarié : attestation URSSAF « entreprise sans salarié » demandée par Carole à la comptable le 2/12. Jonas inscrit à la formation QualiPAC Forma Play du 14 au 18/12 (convention, acompte et solde à régler).
- `client/src/pages/DossierRGE.tsx` : champ `enCours` (note orange « En cours ») sur les étapes ; ligne « Contrat en CDI de Loan » ; nouvelle partie « Formation de Jonas ». tsc : 16 erreurs toutes déjà sur main ; aperçu vérifié. Déployé à la demande de Jonas.

### 2026-12-05 — Analyse du site et du CRM, corrections (« corrige déjà tout » de Jonas)

- **Pages voitures retirées** (reste d'un ancien modèle de location) : `Home`, `CarDetails`, `ListCar`, `MyBookings`, `CarCard`, `Layout`, `use-cars`, `use-bookings`, `use-auth`. Les anciens liens (`/autos`, `/cars/…`, `/list-car`, `/my-bookings`, `/my-cars`, `/profile`) renvoient vers l'accueil. `npx tsc --noEmit` : **0 erreur** (16 avant, toutes dans ces pages).
- **Lien public des marges fermé** : `/marges-premi-1e3e9eef05` (coûts d'IP5 visibles sans connexion) renvoie vers `/admin` ; le simulateur reste dans le CRM (« Marges PRAIMY », réservé à TOTALS_VIEWERS). `MargesPremiPublic.tsx` supprimé.
- **Menu allégé** (`AdminShell.tsx`) : hors direction (STATS_VIEWERS), plus de Gonflage, Archives Monday, Clients (copie Monday), Dossiers PRAIMY, Dossiers BETS.
- **Compteur « 🧹 À ranger »** dans Pac Pac (`client/src/lib/aRanger.ts`, `LeadsCRM.tsx`) : rappel oublié > 14 j, date de pose passée sans « Installé », dossier avancé (rang 3–4) sans changement depuis 14 j. Essai sur 9 cas fictifs : OK.
- **CRM plus rapide** (`vite.config.ts`) : Firebase découpé par module (base, connexion, fichiers, fonctions, IA, notifications). Écran de connexion du CRM sur téléphone simulé (4G lente, processeur ÷4) : 2 047 → 1 375 Ko, 4,0 → 3,0 s. /pac : 738 → 703 Ko, ~1,9 s.
- Vérifié : build OK, redirections OK, aucune erreur dans la console sur /, /pac, /admin. `nouveautes.ts` : entrée du 5/12.
- Hors code : le formulaire Facebook annonce « 4 questions » pour 6 (à corriger dans Meta) ; retirer les visuels « 31 décembre » début janvier.
- Statut : « go » de Jonas du 5/12, PR 458, version `750a718`, déploiement n° 577 réussi.

### 2026-12-05 — Alarme « pas de lead », créneaux précis, étiquette NRP protégée (« go alarme et go créneaux »)

- **Alarme** : `functions/alarmeLeads.js` (+ `alarmeLeads.test.js`, lancé avant chaque déploiement), toutes les 2 h de 8 h à 22 h (Paris). Aucun lead de la pub (landing, formulaire Facebook, demande pas finie) depuis 24 h, ou mail de paiement refusé (Finom / Meta) dans contact@ → mail à Jonas (au plus 1 par jour, tout de suite pour un paiement) + bandeau rouge dans Pac Pac (`client/src/components/AlarmePub.tsx`, direction seulement). Retour des leads → mail « c'est reparti ». État : `crm_boards/alarme_leads` ; « Pub coupée exprès » = `pauseJusqu` 7 jours. `ACTIF = false` pour couper.
- **Créneaux précis** : `functions/creneauAppel.js` (`action: "dispos"` → demi-heures libres des 3 prochains jours ouvrés, lun–ven 9 h–19 h, sam 9 h–12 h, dans 45 min au plus tôt, complet à 2 rappels programmés à la même heure) ; `CreneauAppel` dans `client/src/pages/ip5-sections.tsx` (jour puis heure ; si la liste ne charge pas, les 4 anciens choix). Les anciens choix restent acceptés par le serveur.
- **Étiquette NRP** : le 5/12 vers 20 h, « 🔁 À rappeler (NRP) » (`o_rappel_nrp`) a été retirée de la liste des étiquettes (`crm_boards/leads_columns`) : 150 fiches de « 1/ Leads Mebarek » affichaient une case vide. Correction : `ETIQUETTES_AUTO` dans `client/src/lib/crmColumns.ts` (toujours affichée), et dans `StatusLabelEditor.tsx` le bouton ✕ cache d'abord l'étiquette (les fiches la gardent) ; suppression seulement au 2e clic avec confirmation ; l'étiquette NRP ne peut pas être supprimée. Rien d'écrit dans Firestore (le matin de 9 h la remet aussi dans la liste).
- Vérifié : `npx tsc --noEmit` 0 erreur, 13 tests réussis, chargement de `functions/index.js` (alarmeLeads exportée), liste des créneaux sur données simulées.
- Statut : en ligne (go de Jonas du 5/12), PR 459, version `2a85995`, déploiement n° 578 : `alarmeLeads` créée, `choisirCreneau` mise à jour.

### 2026-12-05 — Haut de Pac Pac refait (« je le trouve brouillon »)

- `client/src/pages/LeadsCRM.tsx` : les 3 bandeaux (personnes, groupes, chiffres) deviennent un seul bloc blanc à 3 lignes titrées « Personne » / « Groupe » / « À traiter », onglets bleu nuit ; Tableau / Suivi des dossiers et le nombre de fiches à droite ; « Cette semaine : N nouveaux · N intéressés » en texte ; légende des couleurs au survol de « Couleurs ⓘ ». Barre d'outils inchangée. `nouveautes.ts` : entrée du 5/12.
- Vérifié : `npx tsc --noEmit` 0 erreur, aperçu ordinateur 1680 et 1280 px avec 600 fiches fictives.
- Statut : « go » de Jonas du 5/12, PR 460, version `f46cee4`, déploiement n° 579 réussi.

### 2026-12-05 — Mebarek n'appelle pas les leads frais (règle de Jonas)

- `functions/prioritesJour.js` : `estFrais(l, now)` (groupe « Nouveaux leads », ou moins de 21 jours hors « 0/ Contacts »). Dans le brief de 10 h, un lead frais va à Carole (ou à la personne attribuée si ce n'est pas Mebarek), même s'il est en NRP.
- `functions/recyclerNrp.js` : le matin de 9 h ne remet plus à Mebarek les NRP du groupe « Nouveaux leads » ni les NRP frais (compteur `ecartes.frais`) ; les 30 contacts restent pris dans « 0/ Contacts » seulement.
- Règle notée en haut de ce fichier et dans `docs/IP5-ETAT-ET-SUITE.md` §2.
- Tests : `node --test` des 5 fichiers lancés avant déploiement : 15 réussis sur 15 (2 nouveaux) ; chargement de `functions/index.js` : OK.
- Statut : « go leads frais » de Jonas du 5/12, PR 461, version `de99d7e`, déploiement n° 580 réussi.

- Même jour, « go Carole » de Jonas : les 7 fiches fraîches restées dans « 1/ Leads Mebarek » (leads de la pub du 15 au 23/11, étiquette « 🔁 À rappeler (NRP) ») passent dans « Nouveaux leads », attribuées à Carole, étiquette inchangée, 2 lignes d'historique signées « automation ». Script ponctuel par workflow, garde-fou « exactement 7 », relu après écriture : 7/7. Script retiré, aucun nom dans les journaux.

### 2026-12-06 — Analyse business (lecture seule)

- Chiffres seulement, script ponctuel retiré. Aucun lead depuis le 30/11 : compte Meta bloqué (connu de Jonas, contact Meta le 7/12). Premier appel des leads du site : médiane 11,7 h (14/79 dans l'heure). 26 signés, aucune marge nette saisie ; 16 signés sans changement depuis 14 j ; 4 posés. 48 rappels en retard de plus de 15 j ; 24 « propal envoyée ». Dépenses Meta saisies jusqu'au 12/11 seulement. Rien modifié. Propositions faites à Jonas (alerte « lead frais » sur téléphone de Carole, listes de relance) : en attente du go.

### 2026-12-06 — « 📋 Listes » dans Pac Pac (« go listes »)

- `client/src/lib/listesCarole.ts` (nouveau) et `client/src/pages/LeadsCRM.tsx` : menu « 📋 Listes (N) » dans la ligne « À traiter » (ordinateur, tableau Pac Pac) ; calculé en direct, rien d'écrit. 4 listes : propositions à relancer (proposition envoyée, rien depuis 3 j), signés qui n'avancent pas (pas posés, rien depuis 14 j), rappels en retard de plus de 15 j, signés ou posés sans « 💵 Marge nette ». Choisir une liste filtre le tableau ; « Tout enlever » la retire. `nouveautes.ts` : entrée du 6/12.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, 15 tests OK, aperçu ordinateur 1680 px avec fiches fictives (menu et filtre).
- Statut : « go listes » de Jonas du 6/12, PR 462, version `e571da4`, déploiement n° 581 réussi.

### 2026-12-06 — Avis Google après la pose (« go avis »)

- `functions/avisApresPose.js` : `ACTIF = true`, nouveau `SMS_ACTIF = false` (Twilio pas rechargé) : e-mail seulement, chaque jour à 11 h 07, poses depuis le 28/11, 1 à 30 jours après, une seule fois (`avis_demande/<id>`), trace dans la fiche. Client sans e-mail : attend les SMS. `nouveautes.ts` et `docs/IP5-ETAT-ET-SUITE.md` mis à jour.
- Vérifié : chargement de `functions/index.js`, 15 tests, tsc.
- Même jour, à la demande de Jonas (« ça aussi activ et quand y aura du crédit ça enverra ») : `functions/relanceIncomplets.js` `ACTIF = true` ; **bug corrigé** : la recherche des demandes pas finies était vide (`source >= X` et `< X`) → `< X\uf8ff` ; date de création lue en texte ou en date. Sans crédit Twilio, l'envoi échoue et repart au passage suivant (dans les 6 h).
- Même jour (« ça aussi ») : **SMS après 2 NRP**. `functions/smsNrp.js` (+ `smsNrp.test.js`, ajouté aux tests avant déploiement) : toutes les 30 min, lun–sam 9 h–19 h, fiche du site ou du formulaire Facebook passée en « NRP 2 » depuis moins de 48 h, portable, pas de rappel prévu ni de consigne stop → un SMS avec `ip5energie.fr/creneau/<jeton>` (`crm_creneau/<jeton>`, serveur seulement, 7 jours, un choix ; repère `crm_sms_nrp/<id>`). `functions/creneauAppel.js` : chemin `jeton` (vérifier / choisir → rappel + note dans la fiche). `client/src/pages/CreneauLien.tsx` (nouvelle page, noindex, `robots.txt`), `App.tsx` (route), `ip5-sections.tsx` (`CreneauAppel` accepte `jeton`, message si lien expiré). Aperçu iPhone simulé (réseau coupé) : OK, aucune erreur.
- Statut : « go avis » et demandes de Jonas du 6/12, PR 463, version `7d37c66`, déploiement n° 582 réussi.

### 2026-12-06 — Rangement de Pac Pac (« go rangement 925 »)

- Script ponctuel par workflow (essai à blanc puis écriture), retiré après usage ; aucun nom dans les journaux. **925 fiches, relues après écriture : 925/925.**
  1. 124 fiches de « 0/ Contacts » sans étiquette → « À appeler » (file des 30 contacts du matin de Mebarek).
  2. 742 NRP / NRP 2 / Lead NRP du groupe « NRP » sans nouvelle depuis plus de 30 jours → nouveau groupe **« 🗄️ NRP de plus de 30 jours »** (`nrp_anciens`, ajouté à `crm_boards/leads` avant « Pas éligibles ») ; attribution inchangée. Le matin de 9 h et le brief ne les prennent pas (groupe hors liste, plus de 30 jours).
  3. 53 dossiers avancés (qualifié, proposition, documents, signé…) attribués à Mebarek → Carole.
  4. 6 perdus / pas bons dans un groupe d'appel → « Pas éligibles ».
- Chaque fiche a une ligne « 🧹 Rangement : … » signée « automation ». **Sauvegarde** de chaque valeur changée : `crm_rangement/2026-12-06/fiches/*` (serveur seulement) pour tout remettre si besoin.
- Statut : appliqué en production le 6/12 avec le go de Jonas.

### 2026-12-06 — Pac Pac plus épuré (« go épuré »)

- `client/src/lib/crm.ts` : `AGE_COLORS` en couleurs franches (pastille, légende), `ageBackground` = fond très pâle sans reflet. `client/src/pages/LeadsTable.tsx` : trait de 3 px de la couleur d'âge sur la case « Arrivée », traits du tableau `#e6e9f0`, case d'étiquette vide transparente (contour pointillé au survol). `nouveautes.ts` : entrée du 6/12.
- Vérifié : tsc 0 erreur, build OK, aperçu ordinateur 1600 px avec fiches fictives.
- Statut : « go épuré » de Jonas du 6/12, PR 464, version `02f1b29`, déploiement n° 583 réussi.

### 2026-12-06 — Colonnes vides cachées, « Quoi de neuf » sur demande seulement

- « go cache les colonnes vides » : `client/src/pages/LeadsCRM.tsx` cache une seule fois par appareil (repère `crm-cols-vides-cachees:<tableau>` dans le navigateur) les colonnes remplies sur moins de 3 % des fiches (jamais Nom, Statut, Téléphone, Rappel, Appels, formules, fichiers). « Masquer » → « Tout afficher » les remet et ce choix reste. Aperçu ordinateur avec fiches fictives : OK.
- Consigne de Jonas du 6/12 : plus d'entrée « Quoi de neuf » sauf demande (règle en haut de ce fichier et dans `AGENTS.md`). Aucune entrée ajoutée pour ce changement.
- Statut : « go » de Jonas du 6/12, PR 465, version `e47339d`, déploiement n° 584 réussi.

### 2026-12-06 — Menu de gauche épuré, barres de défilement fines (« go menu »)

- `client/src/pages/AdminSidebar.tsx` : titres des parties en petit gris avec un point de couleur, bouton « Nouveau groupe » blanc à bord pointillé (plus de dégradé), texte et icônes plus fins. `client/src/index.css` : barres de défilement du CRM fines et grises (plus de dégradé bleu), plus foncées au survol. Pas d'entrée « Quoi de neuf ».
- Vérifié : tsc 0 erreur, build OK, aperçu du menu (données fictives).
- Statut : « go menu » de Jonas du 6/12, PR 466, version `f76a451`, déploiement n° 585 réussi.

### 2026-12-06 — Barres de défilement plus épaisses (« go barres »)

- `client/src/index.css` : barres du CRM à 16 px, pouce gris `#b4bcc8` sur fond `#f1f3f6`, `#7d8799` au survol. Build OK, aperçu vérifié. PR 467, version `4e1b553`, déploiement n° 586 réussi.

### 2026-12-06 — Bouton « Réduire le menu » plus visible, colonne du nom réglable (« go »)

- `client/src/pages/AdminShell.tsx` : bouton « Réduire le menu » en bleu clair sur toute la largeur ; menu réduit : carré bleu foncé avec flèche blanche. `client/src/pages/LeadsTable.tsx` : poignée « || » toujours visible à droite de l'en-tête de la colonne du nom (tirer pour régler, double-clic : largeur d'origine). La largeur est enregistrée dans le tableau (`columnsApi.setWidth`), donc commune à toute l'équipe ; « Masquer » reste par appareil.
- Vérifié : tsc 0 erreur, build OK, aperçu avec fiches fictives (tirer de 120 px élargit la colonne de 120 px).
- Statut : go de Jonas du 6/12, PR 468, version `54c2e0c`, déploiement n° 587 réussi.

### 2026-12-06 — Vitesse vérifiée, défilement horizontal fluide, logo de chargement au centre (« go fluide »)

- Mesure du site public en ligne (workflow ponctuel, retiré) : ordinateur 0,4–0,7 s ; téléphone en 4G lente (processeur ÷4) : accueil 1,8 s, /pac 1,7 s (image complète 3 s), connexion du CRM 1,4 s.
- `client/src/pages/LeadsTable.tsx` : le tableau ne redessine plus ses lignes à chaque petit défilement horizontal ; il dessine 1 000 px de chaque côté et ne recalcule qu'à 150 px du bord. Banc 2 500 fiches fictives, processeur ÷4 : défilement horizontal, image la plus lente (p95) 233 → 17 ms, 97 → 186 images ; vertical inchangé (17 ms) ; recherche 0,1–0,3 s.
- `client/src/components/BrandLoader.tsx` : logo de chargement rendu dans `<body>` (portail), au centre exact de l'écran partout (vérifié ordinateur et iPhone simulé, même dans une zone zoomée), hauteur 64 → 40 px ; fond blanc seulement au démarrage.
- Vérifié : tsc 0 erreur, build OK.
- Statut : « go fluide » de Jonas du 6/12, PR 469, version `2525c86`, déploiement n° 588 réussi.

### 2026-12-06 — Balise de vérification du domaine Meta (« go balise »)

- `client/index.html` : `<meta name="facebook-domain-verification" content="754im6tb2a7nvzzy13yy5m7nrkbvsb" />` en haut de `<head>`, pour vérifier ip5energie.fr dans le Business Manager IP5 Énergie (remise en ordre du compte Meta bloqué depuis le 29/11). Build OK, balise présente dans `index.html` compilé.
- Statut : « go balise » de Jonas du 6/12, PR 470, version `65acf65`, déploiement n° 589 réussi.

### 2026-12-07 — Pac Pac : vue « 📃 Liste » et bouton « Réduire le haut » remis

- Demande de Jonas : remettre le bouton qui replie le haut, et une vue Liste pour les leads au lieu du tableau qui défile de gauche à droite.
- `client/src/pages/LeadsListe.tsx` (nouveau) : une ligne par client sur toute la largeur (arrivée, nom, téléphone, ville, groupe, personne attribuée, dernière note, rappel, statut modifiable sur place, boutons appeler / WhatsApp / discussion), 100 lignes puis « Afficher plus ». Clic sur la ligne : la fiche s'ouvre.
- `client/src/pages/LeadsCRM.tsx` : choix « 📋 Tableau · 📃 Liste · 📁 Suivi des dossiers » ; la Liste suit les mêmes filtres (personne, groupe, recherche, listes…) et revient à la réouverture (mémorisée sur l'appareil). Bouton « ⌃ Réduire le haut » / « ⌄ Afficher le haut » (cache les lignes Groupe et À traiter, mémorisé sur l'appareil, `crm-haut-reduit`), comme celui du 26/11 demandé par Mebarek. Téléphone inchangé.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, aperçu ordinateur 1440 px avec 2 500 fiches fictives (liste sans défilement horizontal, bouton réduire/afficher, choix gardé après rechargement).
- Statut : « go liste » de Jonas du 7/12, PR 471, version `6aa1267`, déploiement n° 590 réussi.

### 2026-12-07 — Bouton « Réduire le haut » plus visible

- Remarque de Jonas (« pas très voyant ») : `client/src/pages/LeadsCRM.tsx`, le bouton devient un bouton plein avec une double flèche (`ChevronsUp` / `ChevronsDown`) : bleu foncé « Réduire le haut », orange « Afficher le haut » quand le haut est caché.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, aperçu ordinateur 1440 px avec fiches fictives (les deux états). Pas d'entrée « Quoi de neuf ».
- Statut : « go » de Jonas du 7/12, PR 472, version `b0d08b8`, déploiement n° 591 réussi.

### 2026-12-07 — Liste de Pac Pac : mêmes étiquettes que le tableau

- Remarque de Jonas : les étiquettes de la Liste n'étaient pas les mêmes que dans le tableau (liste déroulante du navigateur). `client/src/pages/LeadsListe.tsx` utilise maintenant `StatusCell` du tableau (mêmes couleurs, même grille de choix, « Nouvelle étiquette », « Modifier les étiquettes ») ; `LeadsCRM.tsx` donne `StatusEditContext` à la Liste. Le choix d'une étiquette n'ouvre pas la fiche.
- Vérifié : tsc 0 erreur, build OK, aperçu 1440 px avec fiches fictives (Liste et tableau identiques, grille de choix, fiche non ouverte).
- Statut : « go » de Jonas du 7/12, PR 473, version `9f18c97`, déploiement n° 592 réussi.

### 2026-12-07 — Bilan pub Meta de la semaine (lecture seule)

- Tâche programmée du lundi. Script ponctuel par workflow, retiré après usage, nombres seulement. 2 452 fiches, 123 venues de la pub : **aucun lead du 30/11 au 7/12** (site, formulaire Facebook, demandes pas finies). Dernier lead du site le 27/11, du formulaire le 28/11. L'alarme « pas de lead » est en pause jusqu'au 14/12.
- Aucune recommandation par pub possible sans diffusion. Mail « 📩 J'ai besoin de toi » envoyé à Jonas pour l'état du compte Meta et les chiffres par pub sur 7 jours. Rien modifié.

### 2026-12-07 — Dossier RGE : attestation URSSAF déposée

- Carole a envoyé à contact@ l'attestation de vigilance URSSAF d'IP5 CONSEILS (2/12/2026, déclarations et cotisations à jour, valable 6 mois). Vérifiée par Claude et déposée sur la ligne `doc-urssaf` via `scripts/rge-depot.mjs` (avis « ok », ligne cochée) : « DEPOSES 1 ». Fichier chiffré retiré, copies locales effacées.
- Recherche de la décennale : dans contact@, seulement les conditions particulières, le mandat SEPA et l'attestation de non-sinistralité d'octobre (déjà refusées le 2/12). Message WhatsApp préparé pour Carole. Formalité J00298730235 : aucun mail de l'INPI dans contact@ (compte INPI de contact@ créé le 1/12, la formalité a été déposée depuis un autre compte).
- Même jour, 12 h 36 : Carole a envoyé l'**attestation d'assurance** MIC Insurance (contrat LUN2606864, délivrée le 16/10/2026, valable du 15/10/2026 au 14/10/2027, décennale + RC pro, activité 5.2 dont l'annexe cite les pompes à chaleur). Vérifiée et déposée sur `assu-decennale` et `assu-rc` (avis « ok », lignes cochées) : « DEPOSES 2 ». Le document « garantie decennale » envoyé avant (conditions particulières) n'a pas été déposé. Reste : Kbis à jour, accord du courtier pour la sous-traitance au-delà de 30 %.

### 2026-12-07 — Chronomètre avant / après les mises en ligne du 6/12 (lecture seule)

- Tâche programmée « chrono lundi aprem ». Workflow ponctuel `lire-chrono` recréé puis retiré, chiffres seulement. Avant = 28/11–5/12, après = depuis le 6/12 18 h UTC (déploiements 585–588).
- Peu de mesures « après » (1 à 4 ouvertures par personne). Mebarek (ordi) : gels par session 26,9 → 8,2, ouverture du tableau 5,1 → 6,3 s (2 mesures), recherche ~0,1 s. Jonas (ordi) : tableau 2,8 → 2,3 s, gels par session 5,7 → 9,8. Compte contact@ (ordi) : une ouverture lente d'environ 17 s après (déjà vu avant au 90e centile). Carole (tél.) : 2,5 s, première mesure. Alexis et les téléphones de Jonas et de contact@ : pas de mesure exploitable après. Rien modifié.

### 2026-12-08 — Liste de Mebarek ramenée à 50 « À appeler », matin de 9 h à couper

- Demande de Jonas : Mebarek n'appelle pas tout le monde, sa liste était trop longue.
- Script ponctuel par workflow (essai à blanc puis écriture), retiré après usage, nombres seulement. « 1/ Leads Mebarek » : 483 fiches. **50 « À appeler » gardées** (meilleure note puis plus récentes). **394 remises dans « 0/ Contacts », plus attribuées, étiquette inchangée** (215 À appeler, 177 « 🔁 À rappeler (NRP) », 2 NRP). Pas touchées : 16 fiches attribuées à quelqu'un d'autre, 23 rendez-vous / rappels demandés / dossiers. Relu : 394/394, 50 « À appeler » dans le groupe. Ligne « 🧹 Rangement » signée « automation » ; sauvegarde dans `crm_rangement/2026-12-08-mebarek/fiches/*`.
- `functions/recyclerNrp.js` : `ACTIF = false` (plus de 30 NRP ni de 30 contacts donnés chaque matin). Tests : 16 réussis. Statut : « go » de Jonas du 8/12, PR 474, version `1292a08`, déploiement n° 593 réussi.

### 2026-12-08 — Prospects « pas bons » rangés dans « Pas éligibles »

- Demande de Jonas. Script ponctuel par workflow (essai à blanc puis écriture), retiré après usage, nombres seulement. Étiquettes retenues : « Prospe pas bon », « Lead pas bon », « Client Perdu », « Pas éligible à la PAC », « Mauvais numéro », « PAS BON » (l'ancienne clé `pas_eligible_revenu`, renommée « 2/Client qualifié Nrp », est exclue). **4 fiches** hors du groupe : 3 dans « 1/ Leads Mebarek », 1 dans « Nouveaux leads » → « Pas éligibles », étiquette et attribution inchangées. Relu : 4/4. Sauvegarde `crm_rangement/2026-12-08-pas-bons/fiches/*`.

### 2026-12-08 — Liste de Pac Pac : colonnes propres et vue « Par groupe »

- Demande de Jonas (« les informations sont un peu mal écrites », « les groupes dans le mode liste »). `client/src/pages/LeadsListe.tsx` : colonnes alignées avec un en-tête (Arrivée, Client + ville, Téléphone, Groupe, Suivi par, Dernière note sur 2 lignes, Rappel, Étiquette, boutons). Boutons « Toute la liste » / « Par groupe » : tous les groupes l'un sous l'autre, titre en couleur et nombre, repliables (« Tout replier » / « Tout ouvrir »), 50 fiches par groupe puis « Afficher plus ». Choix gardé sur l'appareil (`crm-liste-par-groupe`).
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, aperçu 1440 et 1280 px avec 2 500 fiches fictives (pas de défilement horizontal, repli, choix gardé après rechargement). Pas d'entrée « Quoi de neuf ».
- Statut : « go » de Jonas du 8/12, PR 475, version `bb08cf9`, déploiement n° 594 réussi.

### 2026-12-08 — Couleurs de ligne remises et calculées à un seul endroit

- Remarque de Jonas : plus de trait vert / orange / rouge. Lecture seule des vraies fiches (workflow ponctuel, retiré, nombres seulement) : les couleurs existent toujours (ex. « 1/ Leads Mebarek » 86 fiches : 36 en couleur, les 50 « À appeler » sans couleur, comme toujours pour cette étiquette). Deux défauts trouvés : la Liste n'avait qu'un trait fin sans le fond pâle du Tableau ; et, sans date d'étiquette enregistrée (1 113 fiches), la couleur prenait la dernière modification, même faite par une automatisation ou un rangement (les fiches rangées ce matin passaient au vert).
- `client/src/lib/crm.ts` : `dateEtiquette` (date d'étiquette, sinon dernière modification faite par une personne, sinon arrivée) et `couleurLigne` (trait + fond), seule règle pour le Tableau (`LeadsTable.tsx`) et la Liste (`LeadsListe.tsx`) ; trait de 4 px ; la Liste a maintenant le même fond pâle que le Tableau. Règle de vérification ajoutée en haut de ce fichier.
- Vérifié : tsc 0 erreur, build OK, aperçu 1440 px avec fiches fictives (Tableau : 16 lignes en couleur à l'écran ; Liste : 60), aucune erreur de page.
- Statut : « go » de Jonas du 8/12, PR 476, version `646f6e4`, déploiement n° 595 réussi.

### 2026-12-08 — Couleurs de ligne plus visibles

- Demande de Jonas (« que les couleurs se voient un peu plus », surtout le rouge). `client/src/lib/crm.ts` seulement : fonds plus marqués (vert `#dcf5e6`, orange `#ffe9c7`, rouge `#ffdcdc`) et trait de 6 px (`couleurLigne(...).ombre`), utilisés tels quels par `LeadsTable.tsx` et `LeadsListe.tsx`.
- Vérifié : tsc 0 erreur, build OK, aperçu Tableau et Liste 1440 px avec fiches fictives (lignes vertes et orange bien visibles, aucune erreur).
- Statut : « go » de Jonas du 8/12, PR 477, version `d5d46cb`, déploiement n° 596 réussi.

### 2026-12-08 — Trait d'attente retiré, seul le bandeau du groupe reste

- Remarque de Jonas : deux traits verticaux à gauche (couleur du groupe + couleur d'attente) font doublon. `client/src/lib/crm.ts` : `couleurLigne` ne donne plus de trait (`ombre` retiré), seulement le fond vert / orange / rouge. `LeadsTable.tsx` : plus de trait sur la case « Arrivée », le bandeau du groupe reste. `LeadsListe.tsx` : le trait de gauche prend la couleur du groupe, le fond garde la couleur d'attente.
- Vérifié : tsc 0 erreur, build OK, aperçu Tableau et Liste 1440 px avec fiches fictives (fonds en couleur : Tableau 16, Liste 60 ; un seul trait, celui du groupe), aucune erreur.
- Statut : « go » de Jonas du 8/12, PR 478, version `5f8786a`, déploiement n° 597 réussi.

### 2026-12-08 — Nouveau tableau « 🤖 Appels robot »

- Demande de Jonas : les leads du robot d'appel (Google Sheets « Alexi – PAC IA », onglet « alexipacia » ; l'onglet « Benny V7 » ne sert plus) dans un tableau à part du menu de gauche (dossier « Tableau IP5 », sous Pac Pac), même style que Pac Pac, avec une colonne « bon ou pas », un bouton pour écouter l'enregistrement, les bons en haut et les pas bons en bas.
- `functions/appelsRobot.js` (+ `appelsRobot.test.js`, lancé avant chaque déploiement) : `importerAppelsRobot` toutes les 2 minutes lit l'onglet (colonnes trouvées par leur titre), et chaque nouvelle ligne « Lead » devient une fiche `crm_leads/robot_<réf>` du tableau `appels_robot` (jamais dans Pac Pac, le brief, les SMS ou les relances : tout cela ne lit que `board = leads`). Tri : propriétaire + gaz ou fioul → « ✅ Bons — à écouter » ; électrique seul, pas propriétaire (CDC Habitat, HLM, locataire) ou chauffage collectif → « ❌ Pas bons » ; réponse pas claire → « ⚠️ À vérifier ». Étiquette « Rappel demandé » (couleurs d'attente comme Pac Pac), « Pas éligible à la PAC » pour les pas bons. Groupes et colonnes posés une seule fois dans `crm_boards/appels_robot` et `crm_boards/appels_robot_columns` ; références déjà importées dans `crm_boards/appels_robot_import` (une fiche mise à la corbeille ne revient pas). `ACTIF = false` pour couper.
- Client : type de colonne `link` (bouton « ▶ Écouter ») dans `crmColumns.ts` / `LeadsTable.tsx` ; entrée de menu ajoutée une fois dans `crmSidebar.ts` ; en mode léger, les groupes des autres tableaux sont ouverts sauf « Pas bons » (`LeadsCRM.tsx`).
- Accès : le Google Sheets doit être partagé en lecture avec `930806777855-compute@developer.gserviceaccount.com` (compte des fonctions). Test du 8/12 : l'API Google Sheets répond, refus « pas de permission » tant que le fichier n'est pas partagé.
- Vérifié : tri des 20 leads du 8/12 identique au tri à la main (9 bons, 4 à vérifier, 7 pas bons), 19 tests réussis, tsc 0 erreur, build OK, aperçu Tableau et Liste avec fiches fictives (couleurs vert / orange, bouton « Écouter », aucune erreur).
- Statut : « go » de Jonas du 8/12, PR 479, version `5d69c6c`, déploiement n° 598 réussi. En attente du partage du Google Sheets par son propriétaire.
- 9/12 : partage accepté. Vérification en lecture seule (workflow ponctuel, retiré, nombres seulement) : 40 lignes du Google Sheets importées, 40 fiches (14 bons, 10 à vérifier, 16 pas bons), dernière lecture le 9/12 à 15 h 35 (Paris). L'import tourne seul toutes les 2 minutes.
- Même jour : le menu de gauche rangeait le tableau dans le groupe « LED » (tout tableau ajouté y va). `client/src/pages/AdminSidebar.tsx` : « 🤖 Appels robot » est placé dans « Tableau », juste sous Pac Pac.

### 2026-12-08 — Menu de gauche rangé à la souris

- Demande de Jonas : déplacer les tableaux à la souris où il veut, créer des groupes (comme Tableau, BETS, PRAIMY, Loan) et y glisser des tableaux.
- `client/src/pages/AdminSidebar.tsx` : glisser un tableau à une autre place ou dans un autre groupe ; glisser un groupe par son titre ; « Nouveau groupe » crée un titre vide (« Glisser un tableau ici ») ; « ⋯ » d'un groupe : Renommer, Ajouter un tableau ici, Supprimer le groupe (ses tableaux vont dans le premier groupe, rien n'est effacé) ; « ⋯ » d'un tableau : Renommer, Ouvrir en superposition, Supprimer (tableaux ajoutés seulement, corbeille 30 jours). Rangement enregistré dans `crm_boards/sidebar` (`config.menu`, type `MenuGroupe` dans `client/src/lib/crmSidebar.ts`), commun à toute l'équipe ; tant que personne n'a rangé, les groupes d'origine s'affichent ; un tableau ou une page ajoutés plus tard rejoignent leur groupe d'origine (ou le dernier groupe).
- Vérifié : tsc 0 erreur, build OK, aperçu du menu avec la souris (Playwright) : tableau glissé dans un autre groupe, nouveau groupe « Clim » rempli par glisser, groupe déplacé en haut, tableau ajouté depuis « ⋯ », groupe supprimé (son tableau va dans le premier groupe), aucune erreur.
- Statut : « go » de Jonas du 8/12, PR 480, version `f3d2f17`, déploiement n° 599 réussi.

### 2026-12-09 — « Pas bons » et « Déjà appelé » rangés dans « Pas éligibles »

- Demande de Jonas (« nettoyage client en pas bon et déjà appelé dans le groupe pas bon »). Lecture seule d'abord (nombres par groupe et étiquette), puis script ponctuel par workflow (essai à blanc puis écriture), retiré après usage, nombres seulement.
- Étiquettes : « Prospe pas bon », « Lead pas bon », « Client Perdu », « Pas éligible à la PAC », « Mauvais numéro », et maintenant « Déjà appelé » (`o_vl3i2`, déjà 147 fiches dans « Pas éligibles »). Fiches avec un rappel prévu plus tard : gardées (aucune).
- **46 fiches** → « Pas éligibles » : 30 « Déjà appelé » du groupe NRP, 9 « Prospe pas bon » et 5 « Déjà appelé » de « 1/ Leads Mebarek », 1 « Lead pas bon » et 1 « Déjà appelé » de « Nouveaux leads ». Étiquette et attribution inchangées, ligne « 🧹 Rangement » signée « automation ». Relu : 46/46. Sauvegarde `crm_rangement/2026-12-09-pas-bons/fiches/*`.
- Même jour, « go » de Jonas : 4 automatisations actives dans ⚡ Automatiser (`crm_automations`, créées par le workflow « Créer une automatisation du CRM », sans déploiement) : quand l'étiquette passe à « Prospe pas bon », « Lead pas bon », « Client Perdu » ou « Déjà appelé », la fiche va dans « Pas éligibles ». On peut les couper ou les supprimer depuis ⚡ Automatiser.

### 2026-12-09 — ⚡ Automatismes : tout voir et couper depuis le CRM (Jonas seulement)

- Demande de Jonas : voir tous les automatismes en haut à droite du CRM, un bouton activer / désactiver pour chacun, lui seul. `client/src/components/AutomatismesBouton.tsx` (affiché pour jonassitbon8@gmail.com seulement), `client/src/pages/AdminShell.tsx`. `functions/automatismes.js` : liste des 13 tâches programmées, `estActif(db, id, défaut)` lu au début de chacune (`alarmeLeads`, `appelsRobot`, `avisApresPose`, `crmPush`, `index.js` (Praimy), `rappelMails` ×3, `rapportLundi` ×2, `recyclerNrp`, `relanceIncomplets`, `smsNrp`), fonction appelable `automatismes` (refus pour tout autre compte). État dans `crm_automatismes/etat` (fermé aux navigateurs) ; sans choix, la valeur `ACTIF` du code compte.
- Vérifié : 21 tests (dont `automatismes.test.js`, ajouté avant déploiement), tsc 0 erreur, build OK ; les 13 tâches s'arrêtent désactivées et repartent activées (faux Firestore) ; émulateur avec les règles de production (`functions/test-emulateur/test-automatismes.cjs`) : `crm_automatismes` refusé à tous les navigateurs, fonction refusée à Alexis, Carole, contact@, inconnu, non connecté ; Jonas voit, coupe et rallume ; aperçu du bouton (ordinateur, téléphone) et de Pac Pac Tableau + Liste avec fiches fictives (couleurs présentes, aucune erreur).
- Règle Firestore préparée (essai à blanc) : `crm_automations` passe de `isTeam()` à `if false` (aujourd'hui Alexis et Carole peuvent encore la modifier depuis un navigateur, sans bouton) ; aucun écran ne la lit, tout passe par le serveur.
- Statut : PR 481, en attente du go de Jonas (fusion + déploiement + publication de la règle).

### 2026-12-09 — Pub Meta : nouveau compte publicitaire (information de Jonas)

- L'ancien compte 894246657056156 ne diffuse plus depuis le 29/11 (blocage de paiement invisible) : ses 2 campagnes sont en pause depuis le 9/12. Le nouveau compte « IP5 Energie - France » (2859953564419084) diffuse les 2 campagnes recréées depuis le 9/12 vers 11 h 30 : formulaire à 25 €/jour, site à 35 €/jour, avec le même Pixel et le même formulaire. Rien à changer dans le code. Détail et règles (ne rien toucher pendant l'apprentissage, jamais les deux comptes actifs) dans `docs/IP5-ETAT-ET-SUITE.md` §3.
- Statut de la première version : go de Jonas du 9/12, PR 481, version `a422be9`, déploiement n° 600 réussi (`automatismes` créée). Règle `crm_automations` → `if false` publiée le 9/12 (vérifiée sur émulateur avec les règles en vigueur : 403 pour tous les navigateurs).

### 2026-12-09 — ⚡ Automatismes : tous les automatismes, avec explication

- Demande de Jonas : l'alarme et tous les automatismes possibles dans le bouton, chacun avec une explication claire. `functions/automatismes.js` : 27 automatismes en 6 parties (« Quand un lead arrive », « Relances des clients », « Mails et rappels pour l'équipe », « Rangement automatique », « Meta et Praimy », « Boîte mail et sauvegardes »), avec titre, moment et explication en français simple ; règles « étiquette » à part.
- Nouveaux interrupteurs : mail « Nouveau lead », mail de bienvenue, SMS de confirmation, copie Monday (`index.js`), alerte lead Facebook (`metaLeads.js` : l'alerte passe en « cancelled »), notification nouveau lead (`crmPush.js`), Journal des aides (`journalAidesMail.js`). Conversions Meta : même interrupteur que la page Rentabilité Meta (`crm_meta_capi_config/reglages.actif`, jeton gardé). Alarme : affichée « désactivée » pendant une pause ; l'activer enlève `pauseJusqu`.
- Tâches lancées par GitHub (sauvegarde, copies Drive, corbeille, étapes Praimy) : étape « Interrupteur » (`scripts/automatisme-actif.mjs`) avant les autres, seulement pour les lancements programmés ; en cas d'erreur de lecture, la tâche tourne. Boîte mail : `scripts/request-mail-sync.mjs` lit `syncMailboxAuto` (le bouton « Actualiser » marche toujours).
- Jamais coupables (perte de leads) : réception des leads du site et du webhook Facebook, copie vers le CRM.
- Vérifié : 24 tests, tsc 0 erreur, build OK. Les 13 tâches programmées et les 6 automatismes déclenchés par un événement s'arrêtent quand ils sont désactivés et tournent quand ils sont activés (faux Firestore, réseau coupé). Alerte Facebook désactivée : statut « cancelled », fiche non lue. Sur l'émulateur avec les règles en vigueur : 27 automatismes ; alarme en pause puis relancée ; conversions Meta coupées avec le jeton gardé ; corbeille désactivée → la tâche de nuit ne tourne pas ; sauvegarde sans choix → elle tourne. En production (lecture seule) : l'interrupteur de la sauvegarde et celui de la boîte mail sont bien lus. Aperçu de la fenêtre (ordinateur, téléphone) et de Pac Pac Tableau + Liste (couleurs présentes, aucune erreur).
- Statut : go de Jonas du 9/12, PR 482, version `37ed5d2`, déploiement n° 601 réussi.

### 2026-12-09 — ⚡ Automatismes visibles par toute l'équipe, idées d'automatisme

- Demande de Jonas : tout le monde voit la liste sans pouvoir modifier, et chacun peut écrire une idée d'automatisme, enregistrée et visible par toute l'équipe.
- `functions/automatismes.js` : `liste` et nouvelle action `idee` ouvertes aux membres du CRM (`isCrmMember` passé depuis `index.js`) ; `basculer`, `basculerRegle`, `ideeFaite`, `ideeRetirer` réservés à Jonas. Idées dans `crm_automatismes_idees` (`texte` ≤ 1 000 caractères, `par`, `nom`, `le`, `fait`), serveur seulement (règle générale `if false`, aucune règle à changer) ; « Retirer » cache l'idée sans l'effacer.
- `client/src/components/AutomatismesBouton.tsx` : bouton visible pour toute l'équipe ; encadré « 💡 Une idée d'automatisme ? » en haut avec la liste des idées (auteur, date, « ✓ Mis en place ») ; pour les autres que Jonas, interrupteurs remplacés par un badge 🔒 Activé / Désactivé.
- Vérifié : 25 tests (dont 6 sur les automatismes), tsc 0 erreur, build OK ; émulateur avec les règles en vigueur : Alexis, Carole et contact@ voient les 27 automatismes, leurs 4 essais de modification refusés et rien n'a changé ; idée de Carole vue par Alexis ; `crm_automatismes_idees` refusé à tous les navigateurs ; inconnu et non connecté refusés. Aperçu de la fenêtre (Carole et Jonas, ordinateur et téléphone) et de Pac Pac Tableau + Liste (couleurs présentes, aucune erreur).
- Statut : « go » de Jonas du 14/12, PR 497, version `eaf59a1`, déploiement n° 616 réussi.
- Même jour, « je vois plus le rappel de 18 h 30 » : lecture seule (workflow ponctuel `lire-rappel`, retiré, aucun nom) : 2 493 fiches, aucun rappel à 18 h 30 ; les fiches au nom cherché n'ont plus de rappel (une en « Pas éligibles »). Jonas a vu dans l'historique de la fiche qu'Alexis l'avait enlevé : pas un défaut du CRM, rien modifié.

### 2026-12-09 — Article « Chauffe-eau solaire ou chauffe-eau thermodynamique : lequel choisir ? »

- `client/src/pages/articles-data.ts` (article du 7/12, rubrique Solaire) et `client/public/images/articles/chauffe-eau-solaire-ou-thermodynamique.jpg` (photo IP5 recadrée en 16:9). Aucun montant d'aide, sources citées, fin vers le simulateur et le 07 49 52 52 67. Pas d'entrée « Quoi de neuf » (consigne du 6/12).
- Vérifié : `npx vite build` OK, `npx tsc --noEmit` sans erreur sur l'article, capture locale de la page. Les articles du 23/11 et du 30/11 étaient déjà en ligne.
- Statut : « go » de Jonas du 9/12.

### 2026-12-09 — Pac Pac : on voit la colonne ou la ligne qu'on déplace (préparé, en attente du go)

- Demande de Jonas : voir vraiment la colonne attrapée bouger, et pouvoir attraper une ligne client par la bande de couleur à gauche pour la voir se déplacer.
- `client/src/lib/pointerDrag.ts` : option `ghost` (fantôme sur mesure, sens de lecture gauche-droite) et `axis` (colonne : gauche-droite ; ligne : haut-bas).
- `client/src/pages/LeadsTable.tsx` : colonne → fantôme = en-tête + cases visibles de la colonne, la vraie colonne s'efface, la colonne visée s'éclaire en bleu. Ligne → bande de couleur du groupe tout à gauche (main) ou poignée ⋮⋮ : la ligne entière suit la souris, l'original s'efface, le groupe visé s'éclaire ; lâcher dans un autre groupe y range le client (même fonction qu'avant). Le glisser natif de la poignée est remplacé par ce glisser à la souris.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, aperçu ordinateur avec fiches fictives (glisser d'une colonne et d'une ligne vers « NRP » : les deux enregistrés), aperçu temporaire supprimé.
- Statut : « go » de Jonas du 9/12.

### 2026-12-10 — Mail « Lead Formulaire Facebook » avec les réponses du client

- Demande de Jonas : voir l'essentiel du client dans le mail d'alerte. `functions/metaLeadResume.js` (nouveau, + `metaLeadResume.test.js`, lancé avant chaque déploiement) : réponses du formulaire en clair (Logement, Chauffage actuel, Surface, Personnes au foyer, Projet, Rappel souhaité, autres questions à la suite), département (zone H3 signalée) et un avis rapide : ✅ Bon profil (propriétaire + fioul ou gaz), ⚠️ À vérifier (électrique, déjà une PAC, bois / autre, H3, se renseigne, réponses incomplètes), ❌ Pas éligible (locataire, appartement). L'avis est aussi dans l'objet.
- `functions/metaLeads.js` (`sendAlert`) et `functions/index.js` (`buildLeadNotificationEmailHtml` : `extraRows`, `banner`, `ficheUrl` facultatifs ; les autres mails ne changent pas). Bouton « Ouvrir la fiche » (`/admin?lead=<id>`, déjà utilisé par les notifications).
- Lecture seule des 6 derniers leads Facebook (questions réelles du formulaire, nombres et intitulés seulement, script retiré).
- Vérifié : 29 tests réussis, chargement de `functions/index.js`, aperçu du mail sur téléphone avec 2 leads fictifs (bon profil, pas éligible). Aucun mail envoyé.
- Statut : « oui » de Jonas du 10/12, PR 486, version `f33a00e`.
- Même jour, « sur le même principe celui du site » : `resumeSite` et `bandeauAvis` dans `functions/metaLeadResume.js` ; `notifyNewLead` (`functions/index.js`) met l'avis dans l'objet et en bandeau, le département en clair (H3 signalée) et le bouton « Ouvrir la fiche » (`crm_leads` a le même identifiant que `ip5_leads`). Avis : ❌ locataire ou appartement ; ⚠️ bientôt propriétaire, électrique (radiateurs à vérifier), déjà une PAC, autre chauffage, H3, revenus « rose », se renseigne, réponses incomplètes (rappel) ; ✅ propriétaire d'une maison au fioul ou au gaz. Les valeurs du site sont maintenant échappées dans le mail. 31 tests, aperçu sur téléphone avec 2 demandes fictives. Aucun mail envoyé. Statut : go de Jonas du 10/12, PR 487, version `aced691`, déploiement n° 606 réussi.

### 2026-12-10 — Pub vidéo animée Facebook / Instagram (dossier `pub-video/`)

- Demande de Jonas : pub animée « qualité agence » en 9:16 et 1:1. Projet complet dans `pub-video/` (voir `pub-video/LISEZMOI.md`) : animation `index2.html` (rendu image par image Playwright + ffmpeg), musique et bruitages synthétisés (`music2.cjs`, `sfx2.cjs`, aucun son extérieur), `build3.sh` pour tout refaire.
- 2 pubs : « Presse » (25 s, ouverture sur 4 citations réelles du 9/12/2026 : Le Figaro, Moneyvox, ICI, Sud Radio, puis « les primes CEE sont toujours là* ») et « Facture » (23 s). Décor de Noël (`noel=0` pour janvier). Chaudière qui fume remplacée par la pompe à chaleur, maison froide → chaude, photos Unsplash (licence vérifiée, logo de marque effacé), démo du formulaire, 07 49 52 52 67.
- Version « décembre » (« Agissez avant le 31 décembre ») abandonnée : MaPrimeRénov' ne finance plus les petits travaux depuis le 9/12 (Moneyvox, Sud Radio).
- Vérifié : images clés de chaque scène en vertical et en carré, aucune erreur de page. Rien publié, rien payé.
- Statut : fichiers sur la branche seulement (pas de fusion dans `main`, ce n'est pas du code du site). La photo Atlantic (accord d'Atlantic selon Jonas) reste à recevoir en pièce jointe.

### 2026-12-10 — Pub vidéo : remplacement de la photo par la PAC Atlantic

- Demande de Jonas : remplacer `pub-video/img/pac.jpg` par sa photo Atlantic (dossier `03 - PHOTOS & CHANTIERS`, `pompe-a-chaleur-alfea-excellia-ai-16-...`, accord d'Atlantic).
- Fichiers modifiés : `pub-video/img/pac.jpg` (1500×1500 JPEG), `pub-video/index2.html` (réglage `FRAME.C` pour 9:16 et 1:1 sans toucher aux animations ni aux textes), `pub-video/LISEZMOI.md`.
- Vérifié : 6 images clés capturées avec `shots2.cjs` (8,5 s, 9,6 s et 10,9 s en vertical 9:16 et carré 1:1), polices 500/700/800 chargées, 0 erreur de page, PAC Atlantic centrée sans rognage. Aperçus copiés dans `02 - VIDEOS PUB/` pour validation avant le rendu complet.
- Statut : poussé sur la branche `claude/ip5-energie-landing-8fhstc` seulement ; en attente du « go » de Jonas pour lancer le rendu vidéo complet (`build3.sh`).

### 2026-12-10 — Pub vidéo : nouveau décor de Noël (suppression de l'ancienne guirlande)

- Demande de Jonas : retirer la guirlande multicolore du haut qui ne faisait pas assez Noël et la remplacer par un vrai décor de Noël.
- Fichiers modifiés : `pub-video/index2.html` (suppression de l'ancienne guirlande d'ampoules et remplacement dans les coins supérieurs par des branches de sapin givrées, houx à baies rouges, boules 3D rouge rubis et or champagne avec étoiles dorées qui se balancent doucement, micro-lumières dorées scintillantes, vrais flocons de neige cristallins à 6 branches, et lumières de toit rouge/or sur la maison — tout reste désactivable via `noel=0`), `pub-video/LISEZMOI.md`.
- Vérifié : 8 images clés capturées avec `shots2.cjs` (2,5 s, 7,2 s, 9,6 s et 23,8 s en vertical 9:16 et carré 1:1), polices 500/700/800 chargées, 0 erreur de page, aucun chevauchement avec le logo ni avec les titres. Aperçus copiés dans `02 - VIDEOS PUB/` pour validation avant le rendu complet.
- Statut : poussé sur la branche `claude/ip5-energie-landing-8fhstc` seulement ; en attente du « go » de Jonas.

### 2026-12-10 — Pub vidéo : retouches avant le rendu final

- Demande de Jonas : enlever les deux étoiles autour de « Joyeuses fêtes de fin d'année » (elles faisaient « étoiles de renvoi ») et corriger ce qui était mal fait. `pub-video/index2.html` : étoiles retirées ; espace entre les mots des grands titres élargi (« sont toujours là* » était collé) ; « jusqu'à » remonté au-dessus du « 100 % » en vertical (il le touchait). `pub-video/.gitignore` : les images et vidéos du rendu ne vont pas sur GitHub.
- Vérifié : images clés des 2 pubs en vertical et en carré avec `shots2.cjs`, aucune erreur de page.
- Statut : rendu complet lancé (« go » de Jonas du 10/12), branche seulement, rien publié.

### 2026-12-10 — Pub vidéo « Facture » : ouverture qui rappelle combien on paie

- Demande de Jonas (« que ça rappelle aux gens comme ils paient cher »). `pub-video/index2.html` : ouverture de 4,2 s (au lieu de 3,5) : facture « FACTURE CHAUFFAGE » avec flamme, « Fioul / Gaz · par mois », montant 120 → 240 € en rouge qui tremble en montant, halo rouge, flèche, puis « soit 2 880 € par an » et « Vous payez trop cher ? ». Pub de 24 s. `music2.cjs` (accords qui montent, groove à 4,2 s), `sfx2.cjs`, `render2.cjs`, `build3.sh` (couverture 0110) recalés ; `build_facture.sh` refait seulement cette pub.
- Logo EDF sur la facture demandé puis refusé (marque d'un tiers, risque de refus Meta, cible fioul/gaz) : facture sans marque.
- Vérifié : images clés en vertical et carré, aucune erreur. Pub « Presse » finale envoyée à Jonas (rendu du 10/12, photo Atlantic et décor de Noël).
- Statut : rendu de la pub « Facture » en cours, branche seulement, rien publié.

### 2026-12-10 — Pub vidéo : ouverture « choc » sans décor de Noël

- Demande de Jonas : la première page doit choquer (« bim, voilà ce qui se passe ») et pousser à accélérer, sans le décor de Noël ; ni « bonne nouvelle » ni « mauvaise » : on peut encore agir. `pub-video/index2.html` : décor de Noël (neige, étoiles, branches) invisible pendant l'ouverture des deux pubs, il apparaît avec la maison ; flash rouge et petite secousse à chaque citation de presse ; « Bonne nouvelle : » devient « Il est encore temps : les primes CEE sont toujours là* ».
- Vérifié : images clés presse (vertical, carré) et facture, aucune erreur.
- Statut : rendu complet des 2 pubs lancé, branche seulement, rien publié.

### 2026-12-10 — Pub vidéo « Facture » : facture qui baisse refaite, décor qui arrive en douceur

- Jonas : on se concentre sur la pub « Facture » ; la facture qui baisse « mal exécutée » ; le décor de Noël ne doit pas apparaître d'un coup. `pub-video/index2.html` : scène « facture qui baisse » refaite (« Avant (fioul / gaz) 240 € » barré par un trait qui se dessine, « Avec la pompe à chaleur 90 € » en vert, barres qui descendent, pastille « − 150 € par mois », mention « Par mois · exemple indicatif ») et ajoutée à la pub « Facture » (25 s : ouverture 4,2 s, maison, 100 %, on s'occupe de tout, facture qui baisse, démo, fin). Décor : branches qui descendent lentement en se balançant, neige et étoiles qui arrivent une à une, à partir de la maison ; maison construite après le départ du texte précédent (plus de rectangle blanc par-dessus). `music2.cjs`, `sfx2.cjs`, `render2.cjs` recalés (25 s) ; `build_facture.sh` sort aussi une version sans musique (sons discrets seulement).
- Musique : Jonas n'aime pas la musique synthétisée. Licence Mixkit non vérifiable d'ici (site bloqué par un contrôle anti-robot), donc pas utilisée. Proposé : ajouter une musique sous licence directement dans le Gestionnaire de publicités Meta, ou un morceau dont Jonas a la licence.
- Flashs d'appareil photo autour des titres de presse : demandés pour la pub « Presse », reportés (on se concentre sur « Facture »).
- Vérifié : images clés vertical et carré, aucune erreur. Statut : rendu « Facture » en cours, branche seulement, rien publié.

### 2026-12-10 — Pub vidéo « Presse » : flashs d'appareil photo

- Correction : Jonas voulait mettre de côté la pub « Facture » (« basta la facture ») et se concentrer sur la pub « Presse ». `pub-video/index2.html` : flashs d'appareil photo façon paparazzi autour des titres de presse (2 à 3 flashs blancs après chaque titre + quelques-uns au hasard, éclat blanc et rayons, chaque flash avec son propre dégradé pour qu'il s'affiche) ; voile rouge des titres adouci (0,2 → 0,12). `pub-video/sfx2.cjs` : déclic d'obturateur très discret sur les flashs. `pub-video/build_presse.sh` : refait seulement la pub « Presse », avec et sans musique.
- La pub « Presse » profite aussi de la nouvelle facture qui baisse, de l'ouverture choc sans décor et du décor de Noël qui arrive en douceur.
- Vérifié : images clés vertical et carré, 0 erreur. Statut : rendu « Presse » en cours, branche seulement, rien publié.

### 2026-12-10 — Pub vidéo « Presse » : retours de Jonas (ton grave, maison, PAC dorée)

- `pub-video/index2.html` : ouverture plus grave (flashs d'appareil photo retirés, sources des citations en rouge, zoom lent, texte qui s'efface sur place sans bouger) ; « Il est encore temps : les primes CEE sont toujours là* » affiché plus longtemps (ouverture 5,4 s) ; maison et chaudière qui apparaissent d'un seul bloc en fondu (plus de formes qui s'assemblent) ; pompe à chaleur dorée avec une lueur ; lueur dorée transparente derrière le « 100 % » au lieu de l'anneau ; « financée grâce aux aides* ! » plus gros sur 2 lignes ; « On s'occupe de tout » : les 3 lignes arrivent presque ensemble (scène raccourcie à 3,4 s). Durée totale inchangée : 25 s.
- `music2.cjs` : ouverture presse en accords mineurs graves sans cuivres, groove à 5,4 s (8 mesures) ; `sfx2.cjs` : déclics d'obturateur retirés, minutage recalé.
- Vérifié : images clés vertical et carré, 0 erreur. Statut : rendu « Presse » en cours, branche seulement, rien publié.

### 2026-12-11 — Simulateur de marge PAC : bouton « Barème 2027 » (arrêté du 8/12/2026)

- Demande de Jonas : mettre le nouveau barème CEE dans le CRM, vérifié, sans enlever l'ancien, avec un bouton « 2027 ». `client/src/lib/margeSimu.ts` : option `bareme: "2026" | "2027"` dans `calculMarge` (par défaut l'ancien, donc « Tournées Loan » ne change pas) ; barème 2027 = plus de MaPrimeRénov' par geste (MPR à 0), Coup de pouce ×5 (Jaune ×3) puis forfait : Bleu et Jaune + 358 000 kWh cumac (total plafonné à 800 000), Violet + 690 000 sans plafond, Rose sans forfait ; forfaits et plafond modifiables (`forfaitBJ`, `plafondBJ`, `forfaitV`, réglages partagés `crm_boards/simulateur_marge`). `client/src/pages/SimulateurMarge.tsx` (page « Marges PRAIMY ») : boutons « Ancien barème (MPR + CEE) » / « Barème 2027 (CEE seules) » (choix gardé sur l'appareil), bloc « Forfaits 2027 » dans les réglages, explication du calcul selon le barème.
- Vérification du barème : référence officielle confirmée (arrêté du 8 décembre 2026 modifiant les bonifications BAR-TH-171 et BAR-TH-172, JO n° 288 du 10/12/2026) mais texte Légifrance non lisible d'ici (refus 403). Date d'application « dès le 11/12/2026 » confirmée par Effy pro et Roy Habitat ; forfaits, plafond et condition MaPrimeRénov' (pas de dossier déposé pour la PAC avant le 1/1/2027, sauf refus) donnés par Roy Habitat seulement, identiques au simulateur externe montré par Jonas. Désaccord : Effy dit « devis signés depuis le 27/11 », Roy Habitat parle d'une dérogation de 14 jours. À confirmer avec le délégataire.
- Vérifié : `npx tsc --noEmit` 0 erreur ; calcul sur les 12 cas (3 zones × 4 profils) identique à la formule de référence, ancien barème inchangé ; aperçu de la page (1500 px, réglages partagés simulés) dans les deux barèmes, aucune erreur ; `npx vite build` OK.
- Statut : « go » de Jonas du 11/12, PR 488, version `0c4de1b`, déploiement n° 607 réussi.

### 2026-12-11 — CRM : titres unifiés, nom de la page en gris, simulateur plus lisible

- Demande de Jonas : titres pas tous au même endroit, nommer chaque page, case « Devis signé avant le 16/11 » mal placée, boutons du barème peu visibles.
- `client/src/pages/AdminShell.tsx` : sous le titre de la barre du haut, petit nom gris de la page (`PAGE_KINDS` : « Tableau des clients », « Tableau » pour les tableaux ajoutés comme Appels robot, « Simulateur de marge », « Suivi des dossiers », « Programme de parrainage »…).
- Titres en double retirés dans les pages (le nom est dans la barre du haut), description en petit gris identique partout, marges intérieures en trop retirées : `PraimyCRM`, `DossiersBets`, `ParrainageCRM`, `TourneesLoan`, `DossierRGE`, `ActiviteEquipe`, `PacPacArchive`, `PlanningChantiers`, `ActusCRM`.
- `SimulateurMarge.tsx` : deux gros boutons « Ancien barème » / « Barème 2027 » en haut à gauche avec une ligne d'explication ; case « Devis signé avant le 16/11/2026 » rangée dans les réglages (partie « Date du devis », ancien barème seulement).
- Pac Pac : seul le haut commun (barre du titre) change ; `LeadsCRM`, `LeadsTable`, `LeadsListe` et `crm.ts` ne sont pas touchés.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, aperçu du simulateur 1500 px dans les deux barèmes, aucune erreur.
- Statut : « oui » de Jonas du 11/12, PR 489, version `1123ce4`, déploiement n° 608 réussi.

### 2026-12-11 — Tournées Loan : grande carte, semaines choisies à la main, clients du CRM

- Demande de Jonas : cliquer sur la carte pour une vraie carte (Google Maps si possible), jouer avec le planning et les semaines, ajouter tous les clients de Pac Pac et des Dossiers PRAIMY.
- `client/src/components/CarteTournees.tsx` (nouveau, chargé au clic) : grande carte zoomable (Leaflet + fond OpenStreetMap, gratuit, sans clé), une couleur par semaine, clic sur une semaine = elle seule avec la liste des poses, bouton « Voir le trajet dans Google Maps » ; clic sur un client = « Ouvrir dans Google Maps ». Google Maps n'est pas intégré dans la page (il faudrait une clé payante) : liens vers Google Maps dans un nouvel onglet (`client/src/lib/liensMaps.ts`). Dépendance ajoutée : `leaflet` 1.9.4 (+ `@types/leaflet`).
- `client/src/lib/tourneesLoan.ts` : champ `semaine` sur un dossier (semaine choisie à la main) ; le client attend sa semaine et passe en premier cette semaine-là ; une semaine sans client possible reste vide ; un client mis à la main n'est jamais « trop loin ». Champs `source` (pacpac / praimy), `leadId`, `adresse`. `cpDeVille` (code postal depuis la ville, pour PRAIMY).
- `client/src/components/AjoutClientsLoan.tsx` (nouveau) : « Ajouter des clients » avec onglets Pac Pac (signés et dossiers avancés d'abord, case « Tout Pac Pac ») et Dossiers PRAIMY (`listPraimyDossiers`, devis et brouillons cachés par défaut) ; « déjà dans le plan » grisé (même fiche ou même référence IC-…). Rien n'est écrit dans Pac Pac ni chez PRAIMY.
- `client/src/pages/TourneesLoan.tsx` : bouton « Ajouter des clients », petite carte cliquable (« Agrandir »), boutons « Carte » et « Google Maps » par semaine, choix « Semaine auto / Semaine N » sur chaque pose et dans le tableau des dossiers, badge Pac Pac / PRAIMY, corbeille pour retirer un client ajouté, marge vide en rouge quand le profil de revenus est inconnu. L'import Excel garde les clients ajoutés depuis le CRM.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK (carte dans un fichier à part), calcul sur 6 clients fictifs (semaine 3 imposée → semaines 1–2 vides), aperçu ordinateur 1500 px et iPhone avec données fictives (grande carte, semaine seule, ajout Pac Pac et PRAIMY, semaine choisie), aucune erreur. Pac Pac non touché.
- Statut : « go » de Jonas du 11/12, PR 490, version `80bc1cc`, déploiement n° 609 réussi.

### 2026-12-11 — Tournées Loan plus simple, boutons orange pour tout le CRM

- Demande de Jonas : bouton « Ajouter des clients » plus visible ; les boutons importants en orange sur tout le CRM (le reste en bleu) ; en haut seulement le planning et la carte ; pouvoir ajouter ou enlever un client dans une semaine et voir si ça tient.
- Règle « Couleurs du CRM » ajoutée en haut de ce fichier et dans `AGENTS.md` : orange `bg-[#f97316] hover:bg-[#ea580c]` pour les boutons qui doivent se voir.
- `client/src/pages/TourneesLoan.tsx` : « Ajouter des clients » en orange ; en haut le planning avec la carte à droite (bouton orange « Ouvrir la carte » et rond orange sur la petite carte) ; les 4 chiffres et le conseil passent en bas (« Les chiffres »). Chaque semaine : bouton orange « + Ajouter un client » (clients du plan triés par distance, ou lien vers Pac Pac / PRAIMY), ✕ sur chaque pose pour l'enlever du planning, ligne ✅ « Ça tient : N jours de pose sur 5 » ou ⚠️ (client choisi qui ne rentre pas et posé plus tard, journée de 5 h de route ou plus, semaine qui coûte plus qu'elle ne rapporte). `client/src/lib/tourneesLoan.ts` : repère `horsSemaine`. `AjoutClientsLoan.tsx` : « Ajouter au plan » en orange.
- Vérifié : `npx tsc --noEmit` 0 erreur, build OK, aperçu ordinateur 1500 px et iPhone avec données fictives (ajout dans la semaine 1, retrait, ✅ / ⚠️, grande carte), aucune erreur. Pac Pac non touché.
- Pac Pac vérifié avant la mise en ligne : Tableau (vert 2), Liste (vert 21, orange 19), bloc « Espace client du site » dans la fiche ; seul avertissement « même clé » déjà connu.
- Statut : « go » de Jonas du 21/12, PR 532, version `99f167b`, déploiement n° 651 réussi.

### 2026-12-14 — CRM plus rapide, haut de Pac Pac plus simple, icônes homogènes

- Demande de Jonas : « booster la rapidité du CRM », enlever ce qui ne sert à rien, des logos propres (ex. ajouter un fichier), un CRM homogène.
- Chronomètre réel des 7 derniers jours (lecture seule, workflow ponctuel retiré, 320 lots, chiffres seulement) : relire les fiches déjà sur l'appareil prenait 0,6 à 5 s (Mebarek : ouverture du tableau 5,2 s, ordinateur 2,1 à 2,4 s, téléphone 5,6 à 6,7 s).
- **Copie rapide des fiches** : `client/src/lib/copieFiches.ts` (nouveau) et `client/src/lib/crmStore.ts`. Copie simple des fiches dans IndexedDB (un seul bloc, liée au compte connecté, 7 jours au plus), lue dès l'ouverture : le tableau s'affiche tout de suite, puis Firebase la remplace par les fiches à jour. Écrite au plus une fois par minute quand l'ordinateur est libre ; effacée à la déconnexion (`OutilDevis.tsx`) ; jamais utilisée pour écrire. Banc avec Firebase ralenti à 3 s : 1re ouverture 6,8 s, ouvertures suivantes 0,5 s. Petits gains en plus : un seul formateur de date pour toutes les lignes (`ArriveeBadge.tsx`, `formatShortDate` dans `crm.ts`).
- **Haut de Pac Pac** (`LeadsCRM.tsx`, `LeadsToolbar.tsx`, `LeadsTable.tsx`) : bouton orange « Ajouter un client » (au lieu de « Ajouter noms sociétés ») ; « Ajouter un lead » → « Ajouter un client » ; barre d'outils sur une seule ligne à 1440 px ; « Exporter CSV » retiré (il est dans « … ») ; menu « Groupes » seulement quand le haut est réduit (doublon de la ligne « Groupe ») ; émojis d'interface remplacés par des icônes lucide (Tableau / Liste / Suivi des dossiers, À appeler, Rappels en retard, À ranger, Listes, relances). Les noms des groupes et des colonnes (données) ne changent pas.
- **Fiche, bloc Documents** (`DocumentsPanel.tsx`) : zone de dépôt en pointillés avec un bouton orange « Ajouter un fichier », icône et couleur par type (PDF rouge, Excel vert, photo violet, archive ambre).
- **Barre du haut** (`MailSyncStatus.tsx`) : « Boîte contact@ il y a … » → « Mails il y a … », texte seulement sur grand écran (toujours affiché en cas d'erreur).
- Vérifié : `npx tsc --noEmit` 0 erreur, `npx vite build` OK, 31 tests ; aperçu 1440 px avec 2 500 fiches fictives : Tableau (vert 3, orange 10, rouge 3) et Liste (vert 46, orange 14), aucune erreur de page ni de console ; bloc Documents avec 5 documents fictifs.
- Statut : « go » de Jonas du 14/12, PR 492, version `8b12154`, déploiement n° 611 réussi.

### 2026-12-14 — Autres pages du CRM au même style que Pac Pac (« oui fais pareil sur les autres pages »)

- Émojis d'interface remplacés par des icônes lucide (titres, boutons, puces, étiquettes de formulaire) dans `PlanningChantiers.tsx`, `PraimyCRM.tsx`, `ParrainageCRM.tsx`, `RentaMeta.tsx`, `DossiersBoard.tsx` (Suivi des dossiers), `TourneesLoan.tsx`, `DossierRGE.tsx`, `CorbeilleCRM.tsx`, `CorbeilleEtDoublons.tsx`, `DoublonsCRM.tsx`, `ActusCRM.tsx`. Les données (noms d'étapes, notes, étiquettes) ne changent pas.
- Boutons importants en orange (règle « Couleurs du CRM ») : « Ouvrir la fiche » et « Enregistrer » du Planning, « Portail PRAIMY », « Importer l'export Meta ». Orange retiré là où il ne servait pas d'action (jour d'aujourd'hui et choix Mois / Semaine du Planning → bleu).
- Cartes : même bord `#e6eaf2` partout (Planning, Actus, Pub Meta, Statistiques, Parrainage).
- `LeadsTable.tsx` : petit défaut corrigé dans la barre de résumé des groupes (deux segments « Vide » avec la même clé → avertissement React dans la console).
- Vérifié : `npx tsc --noEmit` 0 erreur, `npx vite build` OK, 31 tests ; aperçu 1440 px avec fiches fictives de Planning, Dossiers PRAIMY, Parrainage, Tournées, Pub Meta, Dossier RGE, Corbeille : aucune erreur ; Pac Pac Tableau (vert 4, orange 8, rouge 3) et Liste (vert 48, orange 17), aucune erreur de console.
- Statut : « go » de Jonas du 14/12, PR 493, version `81b4db5`, déploiement n° 612 réussi.

### 2026-12-14 — Audit du CRM (lecture seule) et corrections sans risque (« go pour les corrections sans risque »)

- **Audit** (workflow ponctuel `audit-crm`, lecture seule, chiffres seulement, retiré) : sur 30 jours, Pac Pac 896 min (4 personnes), Dossier RGE 795 min, autres tableaux 138 min ; Planning, Statistiques, Veille des aides, Documents, Artisans, Gonflage : 0 min. Carole 4 min (téléphone). Pac Pac : 2 292 fiches dont ~214 « vivantes » (742 NRP > 30 j, 690 « 0/ Contacts », 646 « Pas éligibles »), 134 téléphones en double, 605 fiches sans changement depuis 60 j. 37 étiquettes dont 7 jamais utilisées ; une vingtaine de colonnes remplies sur moins de 2 % (date de pose vide partout).
- **Étiquettes** (Firestore `crm_boards/leads_columns`, script ponctuel avec essai à blanc puis écriture, retiré) : « 4/ Propal envoyée », « Me rappelle », « 2/ Client qualifié NRP », « Signé en octobre » (espace en tête retirée) ; 7 étiquettes jamais utilisées cachées de la liste de choix (2 nouvelles, 5 l'étaient déjà). Les fiches gardent leur clé. Relu : 4 renommées, 7 cachées, 37 au total. Sauvegarde `crm_rangement/2026-12-14-etiquettes`.
- **Code** : `client/src/lib/crm.ts` noms d'origine corrigés (« Manque les infos », « Pas éligible à la PAC », « Installation prévue », « Proposition PRAIMY à faire », « Me rappelle ») ; `functions/prioritesJour.js` (mêmes noms, expressions du brief qui reconnaissent aussi les nouveaux noms) ; `functions/index.js` (relance : « me rappelle » et « manque les infos » acceptés en plus des anciens).
- **Menu** (`AdminShell.tsx`, `PAGES_JONAS`) : Statistiques, Veille des aides, Documents, Artisans et Colonnes archivées visibles pour Jonas seulement.
- **Fichiers retirés** (plus utilisés nulle part) : `client/src/pages/AutomationsDialog.tsx`, `client/src/lib/auth-utils.ts`.
- Vérifié : tsc 0 erreur, build OK, 31 tests, chargement de `functions/index.js` ; Pac Pac Tableau (vert 3, orange 10, rouge 3) et Liste (vert 46, orange 14), aucune erreur de console.
- Statut : go de Jonas du 14/12, PR 494, version `a26cdf7`, déploiement n° 613 réussi.

### 2026-12-14 — Esthétique de Pac Pac et du menu (« et niveau esthétique ? »)

- `AutomatismesBouton.tsx` : bouton « Automatismes » en bleu clair (ce n'est pas une action principale, règle « Couleurs du CRM »), éclair orange.
- `AdminSidebar.tsx` : « Nouveau groupe » passe en bas du menu, en petit lien gris (plus de grand cadre pointillé en haut).
- `LeadsCRM.tsx` : « Suivi des dossiers » → « Dossiers » (explication au survol), « Cette semaine » → « 7 jours » (même calcul) : le haut tient sur une ligne à 1440 px avec le menu ouvert (le nombre de fiches et les chiffres de la semaine étaient coupés).
- `LeadsTable.tsx` : téléphone affiché « 06 10 00 05 85 » (affichage seulement, `formatPhone`) ; « Ajouter » à côté du nom du groupe au lieu d'une ligne à part au-dessus de chaque groupe (l'ajout en bas du groupe reste).
- `LeadsListe.tsx` : colonnes un peu resserrées, les boutons appeler / WhatsApp / discussion ne sont plus coupés au bord droit à 1440 px.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu CRM complet (menu + barre du haut + Pac Pac) 1440 px et téléphone avec fiches fictives : Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), aucune erreur de console.
- Statut : « go » de Jonas du 14/12, PR 495, version `8c8a3fd`, déploiement n° 614 réussi.

### 2026-12-14 — Mode sombre pour tout le CRM

- Demande de Jonas. L'ancien mode sombre (`crm-dark`, retiré le 3/11 : couleurs recopiées une par une, beaucoup d'oublis, peu lisible) n'est pas repris.
- `client/src/lib/crmTheme.ts` : `useAdminTheme()` renvoie `[theme, basculer]` ; choix gardé sur l'appareil (`crm-sombre` = "1") ; classe `crm-sombre` sur `<html>` seulement dans le CRM (retirée en le quittant).
- `client/src/index.css` : `html.crm-sombre` inverse toute la page (`invert(0.9) hue-rotate(180deg)`, mêmes teintes), donc toutes les pages, fiches, fenêtres et menus passent en sombre ; photos, vidéos, cartes, voiles derrière les fenêtres (`bg-black/…`) et `[data-garder-couleurs]` (bandeau du logo) restent dans leurs vraies couleurs.
- `client/src/pages/AdminShell.tsx` : bouton lune / soleil dans la barre du haut (ordinateur) et « Mode sombre / Mode clair » dans le menu du profil (téléphone et ordinateur).
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 px et téléphone avec fiches fictives en sombre : Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), fiche ouverte, menu du profil, choix gardé après rechargement, retour au clair. Avertissement « même clé » (`L135`) à l'ouverture d'une fiche après la Liste : déjà présent sans le mode sombre, aucune ligne en double à l'écran, non corrigé ici.
- Statut : « go » de Jonas du 14/12, PR 496, version `b3bffe8`, déploiement n° 615 réussi.
- Même jour, remarque de Jonas (« pas que ça soit couleur inverse ») : en sombre, les fonds vert / orange / rouge des lignes sont dessinés par une couche à part (`data-fond-ligne`, `index.css`, `LeadsTable.tsx`, `LeadsListe.tsx`) qui garde de vraies couleurs : vert et orange francs ; le rouge reste un rouge foncé (le filtre de la page ne permet pas un rouge vif). Le calcul (`couleurLigne`) ne change pas.

### 2026-12-14 — Haut de Pac Pac épuré (« le haut c'est trop fourni »)

- Demande de Jonas : le haut doit être propre sans « Réduire le haut ». `client/src/pages/LeadsCRM.tsx` : une seule ligne (Personne, alerte « pas encore appelés » s'il y en a, menu « À traiter », relances, Tableau / Liste / Dossiers, nombre de fiches). Lignes « Groupe » et « À traiter » et bouton « Réduire le haut » retirés. Menu « À traiter » : À appeler, Rappels en retard, À ranger, les 4 listes, chiffres des 7 jours et légende des couleurs ; le bouton affiche le filtre actif, « Tout enlever » le retire. Groupes : menu « Groupes » de la barre d'outils, toujours affiché. Bouton relances raccourci (« 194 relances », détail au survol).
- `client/src/pages/LeadsToolbar.tsx` : « Grouper par » → « Grouper », badge « tous » retiré du menu Groupes, recherche un peu plus étroite : la barre d'outils tient sur une ligne à 1440 px, menu ouvert.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 et 1680 px, clair et sombre, avec 2 500 fiches fictives : Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), filtre « Rappels en retard » puis « Tout enlever », aucune erreur. Pas d'entrée « Quoi de neuf ».
- Statut : « go » de Jonas du 14/12, avec le mode sombre, PR 496, version `b3bffe8`, déploiement n° 615 réussi.

### 2026-12-14 — Alerte « pas encore appelé » retirée du haut de Pac Pac

- Demande de Jonas (« ça sert à rien ») : `client/src/pages/LeadsCRM.tsx`, pastille rouge « N pas encore appelé · le plus ancien depuis … » retirée (composant `AlerteAppels` et calcul `enAttente` supprimés). Le reste du haut ne change pas.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 px avec 2 500 fiches fictives : Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), aucune erreur de page (seul message : appel réseau de l'aperçu vers les fonctions, bloqué ici).
- Statut : « go » de Jonas du 14/12, PR 497, version `eaf59a1`, déploiement n° 616 réussi.
- Même jour, « je vois plus le rappel de 18 h 30 » : lecture seule (workflow ponctuel `lire-rappel`, retiré, aucun nom) : 2 493 fiches, aucun rappel à 18 h 30 ; les fiches au nom cherché n'ont plus de rappel (une en « Pas éligibles »). D'après l'historique de la fiche, c'est Alexis qui l'a enlevé : pas un défaut du CRM, rien modifié.

### 2026-12-14 — Dossiers BETS comme Pac Pac, pages du CRM plus homogènes

- Demandes de Jonas (« dossier BETS comme les tableaux récents », « tout le CRM un maximum homogène »).
- `client/src/pages/DossiersBets.tsx` : présenté comme la Liste de Pac Pac (une carte, en-tête de colonnes Arrivée / Client + ville / Téléphone / Étape BETS / Dernière note / Contact, groupes par étape repliables avec titre en couleur et nombre, trait de couleur à gauche, étape modifiable dans une case de sa couleur, boutons appeler et WhatsApp, clic sur la ligne = fiche) ; barre blanche du haut avec les étapes en onglets (filtre) et la recherche. Même enregistrement qu'avant (statut + ligne d'historique).
- `client/src/index.css` + `AdminShell.tsx` (`data-crm-page` sur la zone des pages) : tous les tableaux des pages du CRM ont le même en-tête (gris clair, petites majuscules) et les mêmes lignes que la Liste ; `data-tableau-libre` garde la présentation propre du Barème (`BaremeCRM.tsx`) et de l'archive Monday (`PacPacArchive.tsx`). La fiche client et Pac Pac ne sont pas touchés.
- `PraimyCRM.tsx` : filtres, recherche, « Mettre à jour » et « Portail PRAIMY » (orange) dans la même barre blanche que Pac Pac. `RentaMeta.tsx` (Pub Meta) : bandeau « Période » bleu foncé remplacé par cette barre blanche à onglets. `ParrainageCRM.tsx` : cartes au même bord et à la même ombre.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 px et téléphone avec fiches fictives : Dossiers BETS (81 lignes, filtre par étape), Parrainage, Pub Meta, Dossiers PRAIMY (barre seulement : PRAIMY injoignable d'ici) ; Pac Pac Tableau (vert 3, orange 10, rouge 3) et Liste (vert 46, orange 14), aucune erreur de page.
- Statut : « oui » de Jonas du 14/12, PR 498, version `c40580d`, déploiement n° 617 réussi.

### 2026-12-14 — Planning et Tournées de Loan réunis : « Chantiers et tournées »

- Demande de Jonas (« tournée et planning ensemble, bien présenté, puissant et simple »). `client/src/pages/Chantiers.tsx` (nouveau) : une seule page, barre blanche « Vue » avec deux onglets, « Calendrier » (l'ancien Planning) et « Tournées de Loan » (réservé à TOTALS_VIEWERS, marges comprises) ; onglet gardé sur l'appareil (`crm-chantiers-onglet`). Carole voit le calendrier seul, comme avant.
- Lien entre les deux : les poses calculées par la tournée (`prevusDe` dans `lib/tourneesLoan.ts`) apparaissent dans le calendrier en pointillé cyan « Tournée de Loan (prévu) » (filtre à cocher), tant que la fiche n'a pas cette date ; clic → journée avec « Fixer la pose ce jour » (même enregistrement que le calendrier : `datePose` + « Pose programmée »). Dans les tournées, chaque pose d'un client lié à Pac Pac a « Fixer dans la fiche » ou « Date dans la fiche » (vert). Les clients du fichier Excel sans fiche restent seulement dans la tournée.
- `OutilDevis.tsx` : pages `planning` et `loan` → `Chantiers` (`loan` ouvre l'onglet Tournées) ; `AdminShell.tsx` / `AdminSidebar.tsx` : « Tournées Loan » retiré du menu, « Planning chantiers » affiché « Chantiers et tournées ». `PlanningChantiers.tsx` : barre du calendrier en blanc (comme le reste du CRM).
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 px avec fiches et tournée fictives : 8 poses prévues dans le calendrier, « Fixer dans la fiche » écrit `datePose` + « Pose programmée » sur la bonne fiche puis affiche « Date dans la fiche », la puce disparaît du calendrier, fenêtre du jour avec « Fixer la pose ce jour » ; Pac Pac Tableau (vert 3, orange 10, rouge 3) et Liste (vert 46, orange 14), aucune erreur de page.
- Statut : « go » de Jonas du 14/12, PR 499, version `414c11c`, déploiement n° 618 réussi.

### 2026-12-15 — Pub Meta : leads de Pac Pac comparés à Meta (lecture seule)

- Chiffres Meta lus avec Windsor.ai (branché le 15/12 sur le compte Windsor de contact@, essai de 30 jours, lecture seule), compte « IP5 Energie - France », du 9 au 15/12 : formulaire 185,52 € / 6 prospects ; site 204,91 € / 400 clics / 2 prospects.
- Pac Pac (workflow ponctuel `comparer-meta`, retiré, chiffres seulement) depuis le 9/12 : 5 formulaires Facebook ; site 3 demandes complètes (2 landing, 1 simulateur) + 3 demandes pas finies (à la corbeille). Entonnoir /pac depuis le 9/12 : 304 visites, 29 choix du chauffage, 23 simulations, 20 arrivées aux coordonnées, 3 envois.
- Conclusion : le Pixel compte à peu près juste ; la page /pac perd 9 visiteurs sur 10 au premier écran et 17 sur 20 à l'étape des coordonnées. Rien modifié.

### 2026-12-15 — Pub Meta en onglets, « Équipe & leads » rangé dedans

- Demande de Jonas : page Pub Meta propre et organisée, « Équipe & leads » dedans. `client/src/pages/RentaMeta.tsx` : période et chiffres clés en haut, puis onglets « Pubs et dépense », « Clients signés », « Leads », « Page /pac », « Équipe » (l'ancienne page `StatsCRM`), « Réglages Meta » (Jonas seulement) ; onglet gardé sur l'appareil (`crm-pubmeta-onglet`) ; le haut (période, chiffres) est caché sur l'onglet Équipe, qui a sa propre période. Aucun calcul modifié. `AdminShell.tsx` : « Équipe & leads » (`stats`) retiré du menu pour tous.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 px des 6 onglets (titres attendus, aucune erreur de page ; seuls messages : appels réseau de l'aperçu vers les fonctions, bloqués ici) ; Pac Pac Tableau (vert 3, orange 10, rouge 3) et Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 15/12, PR 500, version `ba93a6e`, déploiement n° 619 réussi.

### 2026-12-15 — Chiffres Meta remplis dans le CRM avec Windsor (« remplis les chiffres Meta dans le CRM avec Windsor », « je veux tout »)

- `scripts/meta-windsor.mjs` + workflow `.github/workflows/meta-windsor.yml` (branche de travail, lancé quand `scripts/meta-windsor.json` change) : écrit dans `crm_meta_jours` les chiffres lus avec Windsor.ai (dépense, prospects, impressions, couverture, budget, statut), un document par jour et par campagne, même identifiant que l'import de l'export Excel. Rien d'autre n'est modifié.
- Premier remplissage : 16/11 → 14/12 (l'essai Windsor ne donne que 30 jours ; avant, les exports Excel déjà importés), 31 lignes, 1 424,17 €, 30 prospects, relues : 31/31 (141 documents en tout).
- Tâche programmée « Chiffres Meta dans le CRM (Windsor) » (`trig_01D7FVstrgT6PYLCggGhhx4w`) chaque jour à 8 h 43 (Paris) : relit les 3 derniers jours et les réécrit. Lecture seule côté Meta. Fin de l'essai Windsor de 30 jours vers le 14/01/2027 : à décider avec Jonas.

### 2026-12-15 — Page /pac : premier écran et étape des coordonnées (« améliore la page /pac »)

- Constat (entonnoir du 9 au 15/12) : 304 visites, 29 choix du chauffage, 20 arrivées aux coordonnées, 3 envois. Sur iPhone, seuls Fioul et Gaz se voyaient à moitié ; à l'étape des coordonnées, le titre de la question restait caché sous le menu (on arrivait sur les cases Nom / Prénom).
- `client/src/pages/CampagnePAC.tsx` : sur téléphone, photo du haut plus basse (250 → 200 px), titre un peu plus petit, en-tête du simulateur plus compact, 4 choix de chauffage en tuiles horizontales : les 4 se voient d'un coup au-dessus de la barre Appeler / WhatsApp. Sous la question : « Un clic pour estimer vos aides. » (au lieu de « vos aides MaPrimeRénov' et CEE »). Ordinateur inchangé.
- `client/src/pages/ip5-sections.tsx` : à chaque nouvelle question, si le haut du simulateur est passé sous le menu, la page remonte en douceur ; écran des coordonnées : pastille verte « Bonne nouvelle : votre maison peut bénéficier des aides » (maison + propriétaire ou bientôt propriétaire), titre « À qui envoyer votre estimation ? », « Un conseiller IP5 vous rappelle… gratuitement et sans engagement », e-mail retiré de cet écran (il reste facultatif à la fin). Nom, prénom, téléphone et la mention d'accord inchangés ; création de la fiche inchangée.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; iPhone simulé (réseau extérieur coupé) : 4 choix visibles, parcours Fioul → Maison → Propriétaire → surface → coordonnées (titre visible), ordinateur : Gaz → … → coordonnées remplies → question suivante ; aucune erreur de page (seul avertissement `fetchPriority`, déjà présent avant). Pac Pac non touché : Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « GO » de Jonas du 15/12, PR 501, version `35ab2d9`, déploiement n° 620 réussi.

### 2026-12-15 — Pub Meta : onglet « Pubs et dépense » en tableau de bord, import en bas

- Demande de Jonas (« import meta met le en bas », « que ça ressemble vraiment à un truc qui montre tout ce qui peut nous aider, bien expliqué »). `client/src/pages/RentaMeta.tsx`, onglet « Pubs et dépense » : 1) « Le point des 7 derniers jours » (dépense, prospects, coût par prospect, évolution par rapport aux 7 jours d'avant, campagnes en route et budget par jour, formulaire contre site) ; 2) « Jour par jour, sur 30 jours » (dépense et prospects, détail au survol) ; 3) une carte Formulaire Facebook et une carte Site (dépensé, prospects Meta, coût par prospect, arrivés dans Pac Pac, signés, coût des 1 000 affichages) ; 4) « Les campagnes » en cartes (En route / Arrêtée, budget, dernier jour actif) ; 5) « Semaine par semaine » ; 6) « Quelle pub amène des clients ? » ; 7) en bas « D'où viennent ces chiffres » (mise à jour automatique Windsor, petit lexique) avec un petit bouton gris « Importer un export Meta à la main ». Aucun calcul de rentabilité modifié.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; aperçu 1440 px et téléphone avec chiffres Meta fictifs (8 parties, pas de défilement horizontal, aucune erreur de page) ; Pac Pac Tableau (vert 3, orange 10, rouge 3) et Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 15/12, PR 502, version `3a054f5`, déploiement n° 621 réussi.

### 2026-12-15 — Page /pac plus claire et plus rassurante (préparée)

- Remarque de Jonas : « il est moche et il donne pas confiance ». `client/src/pages/CampagnePAC.tsx` : sur téléphone, haut de page clair (fond bleu très pâle, titre bleu nuit, « 100 % d'aides » en orange, pastille « Entreprise française · Paris 9e » ou le département), sans la photo assombrie ; carte du simulateur blanche avec en-tête bleu (plus de verre sombre, `QuickShell` et `Simulator` sans `glass`) ; 3 gages clairs (aides déduites du devis, on monte tous les dossiers, entreprise familiale) ; nouveau bloc « Qui sommes-nous ? » (`IdentiteIP5` : IP5 Conseils, 45 rue de Maubeuge 75009 Paris, SIREN 890 293 277, téléphone). Ordinateur : même photo en fond, carte blanche, bloc « Qui sommes-nous ? » sous le haut.
- Mentions « Certifié RGE », « Conseiller RGE », « Artisans certifiés RGE » remplacées par « Entreprise française » (dossier RGE d'IP5 pas encore validé) ; `ip5-sections.tsx` : même changement dans le simulateur. « Pose par un artisan RGE QualiPAC » (méthode, aides, description des pages départements) : à garder, consigne de Jonas du 15/12 (« n'enlève PAS la phrase RGE QualiPAC »). Restaient aussi les 3 avis clients de `REVIEWS` (origine inconnue).
- Même jour, « enlève les faux avis » (Jonas) : les 3 avis inventés (`REVIEWS`, section `AvisSection` « Ils ont sauté le pas ») sont retirés du site entier : /pac, /pompe-a-chaleur, /aides, /realisations, /solaire (`ip5-sections.tsx`, `CampagnePAC.tsx`, `PompeAChaleur.tsx`, `Aides.tsx`, `Realisations.tsx`, `CampagneSolaire.tsx`). Vérifié : les 5 pages s'affichent sans erreur et sans la section.
- Vérifié : tsc 0 erreur, build OK, 31 tests ; iPhone simulé (réseau extérieur coupé) : 4 choix visibles, Fioul → Maison → Propriétaire → surface → coordonnées ; ordinateur 1440 px ; aucune erreur de page. Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 15/12, PR 503, version `2447da3`, déploiement n° 622 réussi.


### 2026-12-15 — Vrais avis Google sur le site (préparé)

- Demande de Jonas (« mets les vrais avis Google dès qu'on en reçoit », « si c'est un bon avis »). `functions/avisGoogle.js` (+ `avisGoogle.test.js`, lancé avant chaque déploiement) : `importerAvisGoogle` toutes les 6 h (Paris) lit dans contact@ les mails de Google « … a laissé un avis sur IP5 ÉNERGIE » (note, nom, texte) et les range dans `site_avis/<id du mail>` (serveur seulement, règle générale `if false`). `avisSite` (HTTP, comme `choisirCreneau`) renvoie au site au plus 6 avis : clients seulement (pas l'équipe : Sitbon, Mebarek, Loan, IP5), 4 ou 5 étoiles, avec un texte ; nom affiché « Prénom N. ». Interrupteur dans ⚡ Automatismes (« ⭐ Vrais avis Google sur le site »).
- Site : `AvisSection` (`ip5-sections.tsx`) refaite : « Avis Google · Ce que disent nos clients », remise sur /pac, /pompe-a-chaleur, /aides, /realisations, /solaire ; ne s'affiche pas tant qu'il n'y a aucun avis à montrer. Mention sous les avis : « Sélection d'avis de 4 et 5 étoiles laissés par nos clients sur Google, recopiés sans modification » + lien « Voir tous nos avis sur Google ».
- À ce jour, un seul avis dans contact@ (13/10, 5 étoiles sans texte, laissé par Jonas) : rien ne s'affichera jusqu'au premier avis client écrit.
- Vérifié : 34 tests (dont 3 nouveaux), chargement de `functions/index.js` (`importerAvisGoogle`, `avisSite`), tsc 0 erreur, build OK ; iPhone simulé : sans avis → aucune section ; avec 2 avis fictifs → 2 cartes sur /pac et /pompe-a-chaleur, aucune erreur. Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « oui » de Jonas du 15/12, PR 504, version `edbe587`, déploiement n° 623 réussi.

### 2026-12-15 — Doublons de Pac Pac fusionnés (« fait ce que t'as à faire » de Jonas, partie B de l'audit)

- Lecture seule d'abord (workflow ponctuel, retiré, chiffres seulement) : 134 clients en double (même téléphone ou e-mail), 283 fiches, 149 en trop ; dans 110 cas une copie est dans « Pas éligibles » ou « NRP de plus de 30 jours ».
- **95 doublons simples fusionnés** (une seule copie avec notes de l'équipe, documents ou dossier avancé) : fiche gardée = copie traitée le plus récemment par une personne (groupe et étiquette inchangés), complétée par les champs vides, notes et documents des autres copies ; ligne « 🧹 Rangement : fusion… » signée « automation » ; 95 fiches en trop à la corbeille (30 jours, `mergedInto`). Essai à blanc puis écriture, relu : 95 gardées, 95 en corbeille. Sauvegarde de chaque fiche avant : `crm_rangement/2026-12-15-doublons/fiches/*` (190).
- **39 doublons restent à trier à la main** (notes sur plusieurs copies, ou dossier avancé, dont un signé) : menu « Corbeille et doublons » → onglet « Doublons ».

### 2026-12-15 — Fiches anciennes rangées (« fais la suite de l'audit, les fiches anciennes »)

- Script ponctuel par workflow (essai à blanc puis écriture), retiré, chiffres seulement. **246 « À appeler » de « 0/ Contacts » sans changement depuis plus de 60 jours** → nouveau groupe **« 🗄️ Anciens contacts »** (`contacts_anciens`, ajouté à `crm_boards/leads` après « NRP de plus de 30 jours ») ; étiquette et attribution inchangées, ligne « 🧹 Rangement » signée « automation ». Aucune fiche avec un rappel prévu. Relu : 246/246. Sauvegarde `crm_rangement/2026-12-15-anciennes/fiches/*`.
- NRP de plus de 60 jours hors « NRP de plus de 30 jours » : aucun (déjà rangés le 6/12). Le brief, le matin de Mebarek et les relances ne lisent pas ce nouveau groupe.
- Contrôle de la fusion des doublons du jour : aucune des 95 copies mises à la corbeille n'avait un dossier avancé.

### 2026-12-15 — Dossiers BETS et Dossiers PRAIMY au format du tableau de Pac Pac (préparé)

- Demande de Jonas (« dossiers bets et dossier praimy j'aimerais que ça soit dans le même format que tableau »).
- `client/src/pages/DossiersBets.tsx` : la page affiche le vrai tableau de Pac Pac (`LeadsCRM`) limité aux clients BETS (même règle `estBets`), groupé par étiquette (« Statut Appel ») ; mêmes colonnes, couleurs, fiches et étiquettes modifiables. `client/src/pages/LeadsCRM.tsx` : prop `vueFixe` (filtre + groupement), Tableau par défaut, pas de masquage automatique des colonnes vides calculé sur ce sous-ensemble.
- `client/src/pages/PraimyCRM.tsx` : un groupe par chose à faire (titre en couleur repliable, nombre de dossiers), carte avec en-tête de colonnes, bande de couleur à gauche, cases séparées par un trait, étape PRAIMY dans une case de couleur (lien vers le portail). Mêmes données et actions qu'avant.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu 1440 px : BETS (210 fiches fictives, groupes, couleurs vert 5 / orange 6 / rouge 31), PRAIMY (14 dossiers fictifs, réponse PRAIMY simulée) ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), aucune erreur.
- Statut : « go » de Jonas du 15/12, PR 505, version `f706b51`, déploiement n° 624 réussi.

### 2026-12-15 — Colonnes presque vides rangées (« fais la suite de l'audit, les colonnes presque vides »)

- Lecture seule d'abord (workflow ponctuel, retiré) : remplissage de chaque colonne sur 2 199 fiches actives.
- `crm_boards/leads_columns` (script ponctuel, essai à blanc puis écriture, retiré) : **6 colonnes archivées** (page « Les archives de Pac Pac », restaurables, valeurs gardées dans les fiches) : % de réussite (21 fiches), Montant attendu (22), Montant pondéré (calcul), Date prévue d'installation (1), Date prévue de paiement (6), Marge CEE (2). **4 colonnes du suivi des poses encore vides** (Heure VT, Heure Pose, Dépôt MPR, MPR reçue) déplacées en fin de tableau (le Planning et PRAIMY les lisent toujours). 43 → 37 colonnes. Relu : OK. Sauvegarde de la configuration : `crm_rangement/2026-12-15-colonnes`.
- Gardées malgré peu de valeurs : colonnes lues par le code ou les calculs (Chauffage, Revenu fiscal, Foyer, Mail+SMS (Auto), Réf Praimy, primes).

### 2026-12-15 — Clients (copie Monday), Station de gonflage et Artisans retirés du menu (« go » de Jonas)

- Jonas n'a plus accès à Monday. Lecture seule de l'archive Monday dans le CRM : 493 tableaux, 101 195 lignes (toutes complètes), 42 201 commentaires, 15 649 fichiers tous copiés dans Firebase Storage : l'historique ne dépend plus de Monday.
- `client/src/pages/AdminShell.tsx` : `PAGES_RETIREES` = Clients (copie Monday), Station de gonflage, Artisans, cachées du menu pour tout le monde (rien d'effacé, pages et données gardées) ; « Archives Monday » visible pour Jonas seulement (rubrique « Paramètres » du menu).
- Automatisme « Copie des leads du site dans Monday » : déjà coupé dans `crm_automatismes/etat` (vérifié, laissé coupé). Page publique /gonflage et espace artisans non touchés.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu du menu (Jonas) et Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), aucune erreur de page.
- Statut : « go » de Jonas du 15/12, PR 506, version `ca94eec`, déploiement n° 625 réussi.

### 2026-12-15 — Audit du CRM terminé

- Dernier point (« garde le Planning », Jonas) : le Planning reste, dans « Chantiers et tournées » avec les tournées de Loan. Rien modifié.
- Audit du 14/12 entièrement traité : corrections sans risque (PR 494), doublons (95 fusionnés, 39 à trier à la main), fiches anciennes (246 rangées), colonnes presque vides (6 archivées, 4 en fin de tableau), menu allégé (PR 506), Planning gardé.

### 2026-12-15 — 39 doublons restants triés (« trie les 39 doublons qui restent », Jonas)

- Script ponctuel par workflow (essai à blanc puis écriture), retiré, chiffres seulement. **20 groupes fusionnés** (25 fiches en trop à la corbeille, 30 jours, `mergedInto`) : toutes les notes de toutes les copies gardées (relu : 20/20), fiche gardée = celle au dossier avancé (4 cas), sinon la plus récemment traitée par une personne ; rappel à venir repris s'il manquait ; étiquette et groupe des autres copies écrits dans la ligne « 🧹 Rangement : fusion… ». Sauvegarde `crm_rangement/2026-12-15-doublons-2/fiches/*`.
- **19 laissés pour un tri à la main** (onglet « Doublons ») : 3 avec 2 dossiers avancés ou plus, 16 où les noms diffèrent (souvent deux personnes avec le même téléphone, ex. un couple).

### 2026-12-15 — Dossiers PRAIMY : étapes cochées, rapprochement vérifié (« relie les dossiers PRAIMY et coche les étapes »)

- Script ponctuel par workflow (clé PRAIMY lue dans Secret Manager, PRAIMY seulement lu ; essai à blanc puis écriture), retiré, chiffres seulement.
- 78 dossiers PRAIMY : 54 déjà reliés à leur fiche. **Avancement coché sur 20 fiches** (`fields.suiviPraimy`, jamais rien décoché) d'après l'étape PRAIMY : 20 « Propal envoyée », 13 « Propal signée » ; ligne « ✅ Avancement coché d'après PRAIMY » signée « automation ». Relu : 20/20. Sauvegarde `crm_rangement/2026-12-15-praimy/fiches/*`.
- **Aucun rapprochement automatique** : l'API PRAIMY ne donne que le nom et la ville (ni téléphone ni e-mail) et aucun nom ne désigne une seule fiche sans doute (3 douteux, 21 sans fiche au même nom). Sur les 24 dossiers non reliés : 10 abandonnés, 9 devis, 5 à relier à la main (2 signés, 2 en signature, 1 en audit) avec « Choisir le client dans Pac Pac ».

### 2026-12-15 — PV de pose dans la fiche client (préparé)

- Demande de Jonas (un « Kizeo » dans le CRM, « fais le PV de pose en premier »). `client/src/components/PvPose.tsx` (nouveau, chargé au clic) et `client/src/lib/pvPose.ts` (questions, contrôles, PDF) ; `LeadsCRM.tsx` : bouton orange « Remplir le PV de pose » dans la fiche, au-dessus des Documents.
- Formulaire pour téléphone : client (prérempli), pose (date, technicien = poseur de la fiche, marque, modèle, puissance, n° de série extérieure / intérieure, ballon, ancien chauffage et ce qu'il devient), 10 contrôles Oui / Non (« Tout mettre à Oui »), photos par rubrique (unité extérieure et plaque signalétique obligatoires, réduites à 1 600 px), réception sans réserve / avec réserves, observations, signatures du client et du technicien au doigt. Liste « Il manque encore » avant l'envoi. Réponses écrites gardées sur l'appareil jusqu'à l'envoi (`crm-pv-pose:<id>`).
- À l'envoi : photos (« Photos du chantier ») puis PDF au nom d'IP5 (« Dossier CEE / MaPrimeRénov' », photos en annexe) rangés dans les Documents (Storage `crm/leads/<id>/`, index `crm_documents`, mêmes droits que l'ajout de fichier) ; ligne « 📋 PV de pose » dans l'historique ; case cochée par défaut : `pipeline` = « Installé », `datePose` = date de pose, `suiviPraimy` + « installe » (la demande d'avis Google part ensuite si l'automatisme est activé). Coupure réseau : « Réessayer » ne renvoie pas ce qui est déjà parti. Aucune règle Firestore ou Storage à changer.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; parcours complet sur iPhone simulé (Firebase simulé) : liste des manques, 3 photos, signatures, coupure réseau puis reprise sans doublon (3 photos + 1 PDF), mise à jour de la fiche attendue, brouillon effacé ; PDF relu (3 pages) ; bouton dans la fiche (ordinateur 1440 px), aucune erreur ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Limite : sans aucun réseau, le PV ne part pas (il attend « Réessayer », page ouverte). À essayer par Loan sur un vrai chantier.
- Statut : « oui » de Jonas du 15/12, PR 507, version `81510fe`, déploiement n° 626 réussi.

### 2026-12-15 — Rubrique « Terrain » : pré-visite et PV de pose (préparé)

- Demandes de Jonas (« fais la pré-visite maintenant », et une rubrique à part dans le menu « où il y a tout » : on tape le nom d'un client, proposé dès 2-3 lettres s'il est dans le CRM, ou un nom libre s'il n'y est pas).
- Moteur commun des formulaires : `client/src/lib/formTerrain.ts` (description d'un formulaire : sections, champs, photos, signatures, effet sur la fiche ; liste « Il manque encore » ; PDF au nom d'IP5) et `client/src/components/FormulaireTerrain.tsx` (écran téléphone, photos, signatures, envoi avec reprise sans doublon, brouillon `crm-form-<formulaire>:<id>` sur l'appareil). `client/src/lib/pvPose.ts` décrit maintenant le PV de pose dans ce moteur (mêmes questions et même effet qu'avant) ; `PvPose.tsx` retiré. `client/src/lib/formulaires.ts` : liste des formulaires.
- **Pré-visite** (`client/src/lib/previsite.ts`) : client, visite (date, technicien), logement (type, année, surface, foyer, niveaux, combles, fenêtres), chauffage actuel (énergie, chaudière si fioul / gaz / bois, émetteurs, radiateurs, eau chaude, cuve si fioul), emplacement de la PAC (unité extérieure, distance, voisin à moins de 3 m, accès, place intérieure, condensats), électricité (compteur, abonnement, tableau), préconisation (puissance, marque, modèle, ballon, travaux en plus, installation possible + raison si non) ; 4 photos obligatoires (façade, chauffage actuel, emplacement extérieur, tableau électrique) + 4 facultatives ; signature du client facultative (« client absent »). À l'envoi : PDF « Pré-visite » + photos dans les Documents, ligne « 🔎 Pré-visite » dans l'historique, `fields.dateVt` = date de la visite.
- **Page « Terrain »** (`client/src/pages/Terrain.tsx`, page `terrain`) : nouvelle rubrique « Terrain » dans le menu (2e position, ajoutée seule même si le menu a été rangé à la souris : `GROUPES_NOUVEAUX` dans `AdminSidebar.tsx`), visible par toute l'équipe. 1) choix du formulaire, 2) client : suggestions de Pac Pac dès 2 lettres (début des mots du nom, ville, ou 4 chiffres du téléphone), ou « Pas dans le CRM : remplir quand même » (fichiers rangés sous `crm/leads/terrain_<id>/`, aucune fiche créée ni modifiée), 3) « Derniers formulaires envoyés » (index `crm_documents`, champs `formulaire`, `formulaireDate`, `formulairePar`, `formulaireLibre`) avec « Fiche » et « PDF ». Fichiers touchés : `AdminShell.tsx`, `AdminSidebar.tsx`, `crmSidebar.ts`, `OutilDevis.tsx`.
- Fiche client (`LeadsCRM.tsx`) : deux boutons orange « Pré-visite » et « PV de pose ».
- Vérifié : tsc 0 erreur, build OK, 34 tests ; iPhone simulé (Firebase simulé) : pré-visite (13 manques listés à vide, cuve affichée seulement pour le fioul, 4 photos, signature du technicien seule, coupure réseau puis reprise sans doublon, `dateVt` + note) et PV de pose (avec réserves, `Installé` + date + suivi) ; PDF relus (pré-visite 4 pages, PV 3 pages) ; page Terrain ordinateur et téléphone : rubrique dans le menu, « Tapez au moins 2 lettres », 8 suggestions pour « Ma », nom inconnu → formulaire « client hors CRM » prérempli ; boutons de la fiche ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), aucune erreur.
- Statut : « go » de Jonas du 15/12, PR 508, version `22495a7`, déploiement n° 627 réussi.

### 2026-12-15 — Terrain : formulaire dans la page, recherche dès la 1re lettre, rattacher à une fiche

- Demandes de Jonas : « rattache le PDF à la fiche plus tard » ; sur la page Terrain, le formulaire doit s'ouvrir dans la page, en dessous, sans fenêtre ni fond assombri, et la recherche doit proposer des noms dès la première lettre (ou garder le nom tapé en entier).
- `client/src/components/FormulaireTerrain.tsx` : option `dansLaPage` (même contenu, sans fenêtre). Dans la fiche client de Pac Pac, la fenêtre ne change pas.
- `client/src/pages/Terrain.tsx` : recherche commune `chercherClients` ; suggestions dès 1 lettre ; touche Entrée = la fiche au nom exact, sinon le nom tapé (client hors CRM) ; formulaire affiché sous la recherche (la page y descend). « Derniers formulaires envoyés » : bouton orange « Rattacher à une fiche » sur les formulaires hors CRM → recherche de la fiche (2 lettres) → le PDF et ses photos (`crm_documents`, même `ownerId` `terrain_…`) passent sur la fiche (`ownerId`, `ownerName`, `formulaireLibre: false`, `rattacheDe`, `rattachePar`, `rattacheLe`), note « 📎 … rattaché(e) à la fiche », date de visite reportée pour la pré-visite ; passage en « Installé » du PV seulement si la case est cochée (décochée par défaut). Fichiers Storage non déplacés. Règle Firestore `crm_documents` (lue en lecture seule, workflow ponctuel retiré) : `isTeam()` en lecture et écriture, rien à changer.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu ordinateur et iPhone : 8 suggestions dès « M », nom inconnu + Entrée → formulaire dans la page (aucune fenêtre), fermeture, suggestion d'un client du CRM ; rattachement : 3 documents passés sur la fiche, `dateVt` + note écrites ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14), aucune erreur de page.
- Statut : « go » de Jonas du 15/12, PR 509, version `57f291e`, déploiement n° 628 réussi.

### 2026-12-15 — Terrain : 3 nouveaux formulaires ; pages du CRM sur toute la largeur

- Demandes de Jonas : « ajoute d'autres formulaires dans Terrain » ; « sur l'ordinateur, ça ne prend pas tout l'écran » (règle « tout l'écran, sans surcharge » ajoutée en haut de ce fichier).
- `client/src/lib/formulairesSuivi.ts` (nouveau) : **Entretien** (« Rapport d'entretien » : matériel, 8 contrôles avec « Tout mettre à Oui », état général, pièces, conseils, prochain entretien ; photo de l'unité extérieure obligatoire), **Intervention SAV** (« Bon d'intervention » : heures, panne, code erreur, constat, travaux, pièces, résultat, reste à faire, garantie ; photo de la panne obligatoire), **Rapport photo** (motif, commentaire, photos). Signature du client facultative pour les trois. Aucun ne change les colonnes de la fiche : une note dans l'historique (🔧, 🛠️, 📷) et le PDF dans les Documents. `client/src/lib/formulaires.ts` : 5 formulaires. `client/src/lib/crmDocs.ts` : catégorie « Entretien et SAV ».
- `client/src/pages/Terrain.tsx` : ordinateur = 5 formulaires sur une ligne, « Le client » et « Derniers formulaires envoyés » côte à côte, formulaire ouvert en dessous ; téléphone = formulaires en 2 colonnes compactes, sans texte d'aide. `client/src/components/FormulaireTerrain.tsx` : dans la page, rubriques sur 2 colonnes sur ordinateur.
- Largeur maximale retirée (toute la largeur sur ordinateur) : `ActiviteEquipe`, `ActusCRM`, `ArchivesMonday`, `BaremeCRM`, `CorbeilleCRM`, `CorbeilleEtDoublons`, `DoublonsCRM`, `PacPacArchive`, `ParrainageCRM`, `SimulateurMarge`, `TeamPage`, `TourneesLoan`.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu 1440 / 1920 px et iPhone : les 3 nouveaux formulaires vont au bout (liste des manques, photos, signature, PDF, catégorie), 2 colonnes sur ordinateur et 1 sur téléphone ; Terrain, Corbeille, Actus, Parrainage, Marges, Équipe sans défilement horizontal (ordinateur et téléphone), aucune erreur ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « oui » de Jonas du 15/12, PR 510, version `c98eb94`, déploiement n° 629 réussi.

### 2026-12-15 — /pac sur téléphone : seulement le simulateur, présenté comme un logiciel

- Remarques de Jonas sur /pac au téléphone (l'ordinateur ne change pas, « on bosse pas sur le site de l'ordi pour l'instant ») : le simulateur doit s'afficher tout de suite en grand ; retirer la pastille « Entreprise française », le bandeau « Les aides peuvent changer… » (« ça fait trop pub »), l'étoile « IA », le « C'est parti ! », « Données protégées / Entreprise française » ; boutons plus jolis, Fioul et Électrique de couleurs trop proches, « Électrique » trop grand ; bouton Retour dès le début ; plus de barre Appeler / WhatsApp / Question en bas, WhatsApp dans le menu.
- `client/src/pages/ip5-sections.tsx` : `EnteteSimuMobile` (téléphone : fond blanc, « Simulation des aides » ou « ← Retour », « Gratuit · sans engagement », fine barre de progression bleue) ; `Simulator` : prop `onExit` (Retour dès la 1re question), carte plein écran sans bord sur téléphone, en-tête bleu et ses mentions réservés à l'ordinateur, illustrations, bandeaux « c'est noté » et « Données protégées » cachés sur téléphone ; `Choice` : bord fin et icônes plates (pastille grise, icône bleue) sur téléphone. `PageLayout` : `MobileActionBar` retirée (toutes les pages du site, téléphone).
- `client/src/pages/CampagnePAC.tsx` : sur téléphone, plus de pastille, de titre visible (gardé pour Google, `sr-only`) ni de bandeau 31/12 ; `QuickShell` plein écran avec `EnteteSimuMobile` ; chauffage en liste (Fioul orange, Gaz bleu ciel, Électrique violet, Autre gris, flèche à droite) ; Retour du simulateur → choix du chauffage. Les 3 gages et « Qui sommes-nous ? » restent en dessous. « Pose par un artisan RGE QualiPAC » non touché.
- `client/src/pages/site-chrome.tsx` : menu du téléphone « Écrire sur WhatsApp » sous « Appeler » ; pied de page sans la marge de l'ancienne barre.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; iPhone simulé (réseau extérieur coupé) : 4 choix visibles d'un coup, ni barre du bas, ni étoile, ni bandeau 31/12 ; Fioul → logement → Retour → choix du chauffage ; Gaz → Maison → Propriétaire → surface → coordonnées ; menu avec WhatsApp ; pas de défilement horizontal, aucune erreur ; ordinateur 1440 px identique ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 15/12, PR 511, version `484702a`, déploiement n° 630 réussi.

### 2026-12-15 — /pac sur téléphone : couleur et animations remises

- Remarque de Jonas après la PR 511 : « il manque de la couleur … faut quand même un peu de couleur et de jolie animation ». Téléphone seulement, ordinateur inchangé ; style sérieux gardé (en-tête blanc, Retour, pas d'étoile, pas de bandeau, pas de barre du bas).
- `client/src/pages/CampagnePAC.tsx` : choix du chauffage avec icônes en dégradé (Fioul orange, Gaz bleu ciel, Électrique violet, Autre gris), lignes qui arrivent une à une en glissant, léger enfoncement au toucher.
- `client/src/pages/ip5-sections.tsx` : barre de progression dorée (dégradé ambre → orange) plus épaisse, avec un reflet qui passe (`ip5-barre`, `client/src/index.css`) ; icônes des réponses de nouveau en couleur ; petits dessins de chaque question remis sur téléphone, plus petits (80 px).
- Vérifié : tsc 0 erreur, build OK, 34 tests ; iPhone simulé (réseau extérieur coupé) : 4 choix visibles, parcours Gaz → Maison → Propriétaire → surface → coordonnées, pas de défilement horizontal, aucune erreur ; ordinateur 1440 px identique ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 15/12, PR 512, version `9655701`, déploiement n° 631 réussi.

### 2026-12-15 — Site en mode sombre du téléphone : simulateur lisible

- Remarque de Jonas : quand le téléphone (Chrome, Safari) est réglé en sombre, le site doit suivre. Le site suivait déjà ce réglage (classe `dark` posée par `client/index.html`), mais le simulateur restait blanc et la question « Comment chauffez-vous votre logement ? » devenait invisible (texte blanc sur fond blanc), sur téléphone comme sur ordinateur.
- `client/src/index.css` : règles `html.dark .ip5-simu …` (fond bleu nuit, textes clairs, champs, encadré « Bonne nouvelle », dessins, chiffre de la surface en doré), une seule règle pour toutes les étapes. Classe `ip5-simu` posée sur l'en-tête du simulateur, la carte du simulateur (`ip5-sections.tsx`), la carte du choix du chauffage, les 3 gages et « Qui sommes-nous ? » (`CampagnePAC.tsx`) ; fond de la page /pac sur téléphone en sombre.
- Vérifié : iPhone et ordinateur 1440 px simulés en mode sombre : choix du chauffage, logement, surface, coordonnées lisibles ; pages /pac et accueil parcourues en entier ; mode clair inchangé ; aucune erreur ; tsc 0 erreur, build OK, 34 tests ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 513, version `6c70377`, déploiement n° 632 réussi.

### 2026-12-16 — /pac sur téléphone : maisons en 3D, choix plus « application », appartement non bloquant

- Demandes de Jonas (16/12) : plus de petit rond jaune coché sur la réponse touchée (seulement le contour jaune) ; maison en 3D légère qui grandit avec la surface ; 1re question en grille 2 × 2 sous la maison, tout visible sans défiler ; maison + immeuble à la question logement ; écran « appartement » qui ne bloque plus.
- `client/src/components/IsometricHouseIllustration.tsx` (nouveau) : maison isométrique en SVG (aucune librairie), paliers < 80 m² plain-pied, 80–114 extension, 115–154 étage (le toit monte), ≥ 155 cheminée + baie vitrée + halo doré ; légère mise à l'échelle continue ; unité extérieure de PAC avec ondes de chaleur ; flocons ; option `energie` (halo et fenêtres à la couleur du chauffage touché) et `compact` (135 px). Seuls transform et opacity sont animés ; hauteur fixe.
- `client/src/components/SurfacePicker.tsx` (nouveau) : chiffre qui défile vers la valeur d'un raccourci (~250 ms), chiffre un peu plus gros et doré pendant le glisser, vibration de 8 ms à chaque palier de 10 m² au curseur. Remplace le bloc chiffre / curseur / raccourcis de l'étape surface (`ip5-sections.tsx`). Ancienne `SurfaceScene` retirée de `simulator-illustrations.tsx`.
- `client/src/components/IsometricHousingTypeIllustration.tsx` (nouveau) : maison et immeuble ; le choix touché (ou survolé à la souris) avance et s'allume, l'autre recule ; fenêtres de l'immeuble qui s'allument en cascade.
- `client/src/pages/CampagnePAC.tsx` (téléphone) : maison compacte en haut, choix du chauffage en grille 2 × 2 (entrée en cascade, icônes vivantes : reflet du fioul, flamme du gaz, éclair qui pulse), au toucher : vibration, pression, contour et maison à la couleur de l'énergie, barre qui avance, puis la suite après 180 ms. Espacements resserrés : tout tient sur l'écran (iPhone SE et iPhone 13).
- `client/src/pages/ip5-sections.tsx` : réponse touchée = contour jaune, sans le rond coché (téléphone) ; vibration de 10 ms à chaque réponse ; 200 ms avant la suite pour le logement. Écran « appartement » : « C'est pour une maison (principale ou secondaire) » (logement = Maison) ou « Continuer la simulation quand même » (logement reste Appartement) → question suivante (« Vous êtes… ? »). Le choix est écrit dans « Résultat affiché » de la demande (champ déjà accepté par la base, repris dans le mail et la fiche CRM) : « Appartement : a continué la simulation quand même » ou « Avait d'abord choisi Appartement, puis « c'est pour une maison » ». Pixel Meta : une demande en appartement n'est pas comptée comme prospect (même règle que les locataires).
- `client/src/index.css` : animations des icônes (coupées si l'appareil demande moins d'animations) et règle sombre du contour jaune.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; iPhone SE, iPhone 13 (clair et sombre) et 430 px : 1re question entière visible (numéro à 635 px), toucher Gaz → logement ; logement : maison / immeuble mis en avant, Appartement → écran avec les 2 boutons (bas à 611 px), « Continuer quand même » → « Vous êtes… ? », Retour → logement ; surface : 4 paliers, chiffre qui défile (130 → 124 → 80), cadre fixe 160 px ; parcours complet jusqu'aux coordonnées ; ordinateur 1440 px : mise en page inchangée ; aucune erreur ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14). Aucune demande réelle envoyée (réseau extérieur coupé).
- Même jour, suite des consignes de Jonas (même PR) : **coordonnées tout à la fin**. Ordre : logement, statut, surface, département, foyer, revenus, délai, puis « À qui envoyer votre estimation ? » (badge « Bonne nouvelle : votre estimation est prête ! », bouton « Voir mon estimation », sans e-mail), puis le résultat. Plus de coordonnées après la surface : **plus de fiche « Demande incomplète »** pour ceux qui abandonnent en route (`trackStep` ne sert plus). Retour depuis les coordonnées → question du délai ; barre à 94 % sur cet écran.
- `client/src/components/IsometricStepScenes.tsx` (nouveau) : dessins en 3D légère du département (carte, repère qui se pose avec un rebond, ondes, badge du numéro), du foyer (petite famille de 1 à 5 devant la maison, refaite à la demande de Jonas), des revenus (pile de pièces et bouclier, halo de la couleur du profil) et du délai (calendrier, chrono plus rapide pour « dès que possible », date verte pour « 6 mois »). `IsometricHouseIllustration` : option `fete` (écran final, halo doré et vert, confettis). Département : recherche par numéro ou nom au lieu de la liste déroulante. Revenus : barre et contour aux vraies couleurs (bleu `#2563EB`, jaune `#F59E0B`, violet `#7C3AED`, rose `#EC4899`). Écran final : coche dessinée, « jusqu'à 100 % » qui monte, reflet sur « 0 € de reste à charge », double vibration, ligne « Un conseiller vous rappelle sous 24 h ouvrées ». `index.css` : cartes du résultat lisibles en sombre (elles ne l'étaient pas).
- Vérifié : tsc 0 erreur, build OK, 34 tests ; parcours complet iPhone 13 (clair et sombre), iPhone SE, ordinateur 1440 px jusqu'au résultat, SDK Firebase remplacé par un faux (aucune vraie demande) : la demande contient département, foyer, revenus, délai, téléphone et le résultat affiché ; revenus tiennent sur l'écran de l'iPhone 13 (sur iPhone SE il faut défiler un peu) ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 514, version `e209afa`, déploiement n° 633 réussi.

### 2026-12-16 — /pac : dessins 3D refaits, même maison et même cadre à toutes les étapes

- Remarques de Jonas après la PR 514 (captures de son téléphone) : « Vous êtes… ? » avait encore l'ancien dessin ; la maison sortait du cadre (délai) ; le cadre changeait de taille d'une étape à l'autre ; la maison revenait petite après l'étape surface ; famille et revenus « pas beaux » ; vraie carte sous la maison, repère plus haut ; sol quadrillé partout ; un peu de décor.
- `client/src/components/IsometricHouseIllustration.tsx` : `MaisonSurface` (la maison de l'étape surface, réutilisée partout : plain-pied, extension, étage, villa), jardin commun (arbre, buissons, chemin, unité de la pompe à chaleur), sol quadrillé sur tout le cadre qui s'efface au loin.
- `client/src/components/IsometricStepScenes.tsx` : cadre commun (320 × 150), maison toujours à la même place et à la même taille, la plus grande comprise ; « Vous êtes… ? » (clé qui va à la porte, panneau « Vendu », clé grise pour un locataire) ; plan de quartier façon carte (îlots, parc, rivière, grande route jaune) et repère au-dessus du toit ; famille refaite (bustes, coiffures, haie fleurie) ; revenus en jauge des aides (4 couleurs des profils, aiguille) ; calendrier « Planning » et chrono. `IsometricHousingTypeIllustration.tsx` : même maison, immeuble à droite.
- `client/src/pages/ip5-sections.tsx` : même hauteur de dessin à toutes les étapes (120 px téléphone, 140 px ordinateur), la surface choisie suit dans tous les dessins, « Vous êtes… ? » avec couleur par réponse et survol, contour au survol seulement sur ordinateur, sous-titre des revenus raccourci sur téléphone.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; chaque dessin pour 50, 60, 130 et 200 m² (ordinateur et iPhone 13) : rien ne sort du cadre, hauteur 120 px partout sur téléphone ; parcours complet iPhone 13 clair et sombre (faux SDK Firebase, aucune vraie demande) ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 515, version `217d6da`, déploiement n° 634 réussi.

### 2026-12-16 — /pac : repère, département, clavier, famille debout, fluidité

- Remarques de Jonas (captures de son téléphone) : le repère semblait derrière la maison ; le badge du département « ne veut rien dire » ; le clavier cachait la liste des départements ; la famille derrière une haie « ne va pas du tout » (il veut des personnes en 3D debout sur le sol, qui saluent, qui s'ajoutent comme la maison grandit) ; les boutons « scintillaient » en avançant ou en revenant ; les cheveux de la maman cachaient son cou.
- `client/src/components/IsometricStepScenes.tsx` : repère plus gros, posé au-dessus du milieu du toit avec des pointillés et une ombre rouge sur le toit ; étiquette blanche « VOTRE DÉPARTEMENT · 33 · Gironde » en haut à droite ; famille refaite : personnages en relief debout sur le sol quadrillé, en quinconce, qui apparaissent un par un avec un rebond, l'un d'eux fait coucou de temps en temps (rotation du bras seulement), cheveux de la maman au-dessus des épaules.
- `client/src/pages/ip5-sections.tsx` : département sur téléphone : en touchant la case, la page la remonte sous le menu (liste au-dessus du clavier, 4 lignes visibles). Scintillement : l'animation d'entrée des réponses garde son état de départ pendant le délai (`fill-mode-both`, avant : réponse visible puis effacée puis réapparue) ; effets de survol seulement à la souris (sur téléphone ils restaient sur le bouton sous le doigt à l'étape suivante) ; transitions limitées à ce qui bouge.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; iPhone 13 : case en haut de l'écran (76 px), liste jusqu'à 188 px ; famille de 1 à 5 ; parcours complet iPhone clair et sombre et ordinateur (faux SDK Firebase, aucune vraie demande) ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 516, version `3eb634b`, déploiement n° 635 réussi.

### 2026-12-16 — /pac sur téléphone : dessin sans cadre, plein écran, retouches des dessins

- Remarques de Jonas : les boutons doivent faire partie de la simulation (pas un rectangle en haut et les boutons en dessous) ; tout l'écran du téléphone ; allée qui rentrait dans la maison ; porte noire de l'immeuble ; arbres trop collés ; maison un peu plus grande, gens plus petits ; quadrillé plus joyeux ; pas de fond coloré derrière la famille ou l'immeuble ; calendrier sans horloge, plus grand ; clé plus petite qui bouge sur place.
- `client/src/index.css` (téléphone seulement) : `.ip5-etape` occupe toute la hauteur de l'écran, `.ip5-scene` grandit dans l'espace libre, le dessin n'a plus de cadre (fond dégradé qui s'efface) ; le sol quadrillé continue derrière le titre et les boutons (`.ip5-flotte` : boutons légèrement transparents). `ip5-sections.tsx` et `CampagnePAC.tsx` : classes posées sur l'étape, la scène et les boutons.
- `IsometricStepScenes.tsx`, `IsometricHouseIllustration.tsx`, `IsometricHousingTypeIllustration.tsx` : sol quadrillé en dégradé arc-en-ciel doux et prolongé vers le bas ; maison 10 % plus grande ; porte sur l'extension quand elle existe et allée qui part de la porte ; arbre et buissons écartés ; personnages 26 % plus petits ; taches de couleur (halos) retirées ; calendrier « VOTRE PLANNING » plus grand avec jours et dates, sans chrono ; clé plus petite qui se balance, posée sur la porte visible ; porte de l'immeuble en bleu ; cadre sur ordinateur sans teinte jaune.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; iPhone 13 (clair et sombre), iPhone 14 Pro Max, iPhone SE et ordinateur 1440 px : parcours complet sans erreur (faux SDK Firebase, aucune vraie demande), pas de défilement horizontal ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 517, version `f477e24`, déploiement n° 636 réussi.

### 2026-12-16 — /pac sur téléphone : espacement, département, temps pour voir l'animation

- Remarques de Jonas (captures de son téléphone) : trop d'espace dans les premières étapes, le bas sortait de l'écran ; après le choix du département, la page restait remontée ; famille et jauge des revenus : la question suivante arrivait avant qu'on voie l'animation. Pas de bouton « Confirmer » en plus (un clic de plus fait perdre des demandes).
- `client/src/index.css` : dessin limité à 196 px de haut, hauteur minimale de l'étape réduite (le contenu tient dans l'écran avec les barres du navigateur).
- `client/src/pages/ip5-sections.tsx` : `DepartementCombo` garde la position de la page avant de remonter la case pour le clavier, et y revient après le choix ; `DELAI_ANIMATION` : temps avant la question suivante (logement 0,5 s, statut 0,85 s, foyer et revenus 0,9 s, délai 0,8 s ; 0,4 s sinon), la réponse touchée reste en surbrillance pendant ce temps.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; écran 412 × 740 (comme le téléphone de Jonas) et iPhone 13 : parcours complet sans erreur (faux SDK Firebase), page revenue en haut après le département, chaque écran tient sans défiler (revenus compris) ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 518, version `49919fc`, déploiement n° 637 réussi.

### 2026-12-16 — /pac : étiquette « Votre département » refaite

- Remarque de Jonas : le texte de l'étiquette sortait de son encadré blanc. `client/src/components/IsometricStepScenes.tsx` : l'étiquette n'est plus dessinée dans le SVG mais en HTML par-dessus le dessin (`Cadre` accepte `dessus`) : carte blanche qui s'adapte à la longueur du nom, icône repère rouge, « VOTRE DÉPARTEMENT » puis « 04 · Alpes-de-Haute-Provence », coupé proprement par « … » si le nom est trop long.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; département au nom long sur écran 412 × 740, iPhone 13, iPhone SE et ordinateur : texte toujours dans la carte, aucune erreur ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 519, version `eeb4b58`, déploiement n° 638 réussi.

### 2026-12-16 — /pac sur téléphone : rien ne sort de l'écran, immeuble plus haut que la maison

- Remarques de Jonas (capture de son téléphone) : le buisson de gauche sortait de l'écran ; la maison était plus grande que l'immeuble ; « tu vérifies pas que c'est bien ».
- Nouveau contrôle automatique (aperçu Playwright) : à chaque étape et après chaque choix, aucun élément des dessins ne doit dépasser l'écran (marge 6 px) ; 4 tailles de téléphone (360 × 740, 390 × 664, 412 × 740, 430 × 830), petite et grande maison. Avant correction : 7 écrans sur 14 dépassaient à 412 px.
- `IsometricStepScenes.tsx` : la maison et son jardin décalés vers la droite (`HL` 20 → 38). `IsometricHousingTypeIllustration.tsx` : maison réduite à 82 % sur cette étape, immeuble de 6 étages (plus haut que la maison), placé plus à gauche. `index.css` : hauteur du dessin calée sur la largeur de l'écran (même taille de dessin à toutes les étapes) et réduite sur les écrans courts.
- Vérifié : contrôle automatique sans aucun dépassement sur les 4 tailles ; seul le petit iPhone (390 × 664) a 2 px de bouton sous le bord aux étapes chauffage et revenus ; parcours complet iPhone et ordinateur (faux SDK Firebase) ; tsc 0 erreur, build OK, 34 tests ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12 (donné d'avance), PR 520, version `f647def`, déploiement n° 639 réussi.

### 2026-12-16 — /pac : immeuble et maison symétriques, retour du téléphone

- Remarques de Jonas (capture de son téléphone) : l'immeuble était trop à droite, il veut une image symétrique ; « le bouton retour, j'ai pas l'impression qu'il marche ».
- `IsometricHousingTypeIllustration.tsx` : maison au-dessus de la carte « Maison », immeuble au-dessus de la carte « Appartement », posés sur le même sol (`DX_MAISON`, `DX_IMMEUBLE`, `DY_IMMEUBLE`).
- Le bouton « Retour » de la page marchait déjà (vérifié à chaque étape). Le retour du téléphone (geste ou flèche du navigateur) quittait la page : `useRetourTelephone` dans `ip5-sections.tsx` (en-tête du simulateur) le fait revenir d'une question, et quitter la page seulement depuis la 1re question.
- Vérifié : contrôle automatique des dépassements sur 4 tailles de téléphone (0), retour de la page et du téléphone sur plusieurs étapes, parcours iPhone et ordinateur (une seule demande enregistrée), tsc 0 erreur, build OK, 34 tests ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 521, version `b353422`, déploiement n° 640 réussi.

### 2026-12-16 — /pac : clé qui ouvre la porte, calendrier et cadran des aides refaits, adresse retirée

- Remarques de Jonas (captures de son téléphone) : la clé « pas très réaliste » ; enlever l'adresse facultative ; calendrier trop grand et encombrant (« c'est juste pour la simulation ») ; aiguille « Vos aides » pas jolie.
- `IsometricStepScenes.tsx` :
  - « Vous êtes… ? » : petite clé (anneau, collet, tige, panneton) qui va à la serrure dorée de la porte visible, entre, tourne d'un quart de tour, puis la porte s'ouvre (battant ouvert, intérieur éclairé, lumière au sol). `DELAI_ANIMATION.ownerStatus` 850 → 1 550 ms pour voir l'animation.
  - Délai : petite feuille de calendrier (bande bleue, 2 anneaux, cases sans chiffres) avec un badge rond : éclair doré, coche verte ou loupe.
  - Revenus : petit cadran de la même taille, 4 profils séparés par un fin espace, graduations, « − / + », aiguille fine et effilée, centre blanc.
- `ip5-sections.tsx` : champ « Facultatif : votre adresse (diagnostic énergétique) » retiré de l'étape département (le composant `AddressDpe` reste dans le fichier, non utilisé).
- Vérifié : images de la clé à 6 moments, cadran (4 profils), calendrier (3 réponses) ; contrôle automatique des dépassements sur 4 tailles de téléphone (0) ; parcours iPhone et ordinateur (une demande, sans adresse) ; tsc 0 erreur, build OK, 34 tests ; Pac Pac Tableau (vert 3, orange 10, rouge 3), Liste (vert 46, orange 14).
- Statut : « go » de Jonas du 16/12, PR 522, version `83de208`, déploiement n° 641 réussi.

### 2026-12-16 — /pac : page des coordonnées refaite

- Demande de Jonas (« Tu peux arranger cette page aussi »). `client/src/components/IsometricStepScenes.tsx` : `IsometricContactIllustration` (même maison et même sol que les autres étapes, téléphone à droite dont une ligne s'allume à chaque champ rempli ; prénom, nom et téléphone remplis → bouton vert, ondes et coche). `client/src/pages/ip5-sections.tsx` : ce dessin sur l'écran des coordonnées (il n'y en avait pas) ; Prénom avant Nom ; icônes dans les champs (personne, téléphone) ; mention d'accord plus petite (texte inchangé) ; sous-titre plus court sur téléphone ; ligne « Vos données restent chez IP5 · rappel sous 24 h ouvrées » sous le bouton. `client/src/index.css` : `ip5-scene-court` (dessin plus bas sur les écrans courts pour que « Voir mon estimation » reste visible).
- Vérifié : tsc 0 erreur, build OK, 34 tests ; parcours complet (faux SDK Firebase, une seule demande) sur 412 × 740, iPhone 13 clair et sombre, ordinateur 1440 px ; contrôle des dépassements sur 360 × 740, 390 × 664, 412 × 740, 430 × 830 : 0, bouton visible sans défiler partout. Pac Pac non touché (le banc de couleurs n'a pas pu être relancé dans ce nouveau conteneur).
- Statut : « go » de Jonas du 16/12, PR 523, version `481c1d7`, déploiement n° 642 réussi.

### 2026-12-16 — Calendrier « Chantiers et tournées » allégé (style Interfast)

- Demande de Jonas (« le rendre moins lourd et plus simple », « couleur que vraiment en cas de besoin »), d'après la photo du logiciel Interfast du 15/12. `client/src/pages/PlanningChantiers.tsx` : cartes « Aujourd'hui / Demain » et 4 compteurs colorés retirés (aujourd'hui est marqué dans le calendrier, les nombres sont dans « À organiser ») ; une seule barre fine (mois, flèches, Aujourd'hui, Mois / Semaine) et une ligne de filtres légère (point de couleur + nom) ; rendez-vous sur une ligne : point de la couleur du type, heure, nom, sans bloc coloré ; rouge seulement pour une pose sans MaPrimeRénov' ou une pose passée ; jusqu'à 4 rendez-vous par case puis « + N de plus » ; cases plus hautes (tout l'écran), week-end grisé ; vue semaine : noms en entier sur 2 lignes ; « À organiser » en une seule carte blanche (sections séparées par un trait, une ligne par client, plus de cadres colorés), qui reste visible en faisant défiler ; fenêtre du jour avec un en-tête blanc. Paiement prévu en vert (le violet était trop proche de « Pose »). `client/src/pages/Chantiers.tsx` : onglets Calendrier / Tournées plus discrets, phrase d'aide retirée.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu avec 20 clients signés fictifs à 1440 et 1920 px (mois et semaine) et sur iPhone : pas de défilement horizontal, aucune erreur de page ; fiche d'un client ouverte depuis le calendrier. Pac Pac non touché.
- Statut : « oui » de Jonas du 16/12, PR 524, version `122f616`, déploiement n° 643 réussi.

### 2026-12-16 — Pac Pac allégé, week-end plus foncé dans le calendrier

- Demandes de Jonas (« oui et continue » : même style léger que le calendrier ; « samedi dimanche en foncé un peu dans le calendrier psq ça bosse pas »). Couleur seulement quand elle sert.
- `client/src/pages/PlanningChantiers.tsx` : samedi et dimanche sur fond gris-bleu (`#e9edf3`), en-tête des deux colonnes aussi.
- Pac Pac : `LeadsToolbar.tsx` (survol et menus ouverts en gris au lieu d'orange, filtre actif bleu pâle ; « Ajouter un client » reste orange) ; `LeadsTable.tsx` (« Masquer / N » et flèches de page neutres, titre du groupe plus petit avec le nombre en gris, barre de résumé des étiquettes fine sans cases) ; `LeadsCRM.tsx` (personne choisie et « À traiter » en gris clair au lieu de bleu foncé, bouton des relances sans cadre orange, nombre en ambre) ; `LeadsListe.tsx` (boutons appeler / WhatsApp en contour, choix « Toute la liste / Par groupe » en blanc) ; `ArriveeBadge.tsx` (colonne « Arrivée » : vert seulement pour aujourd'hui / hier, sinon texte gris). Couleurs de ligne (`couleurLigne`) et étiquettes inchangées.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu avec 400 fiches fictives à 1440 et 1920 px et iPhone : Tableau (orange 5, vert 4), Liste (vert 44, orange 18), aucune erreur ; calendrier avec poses fictives (week-end plus foncé, aucune erreur).
- Statut : « go » de Jonas du 16/12, PR 525, version `2eb1155`, déploiement n° 644 réussi.

### 2026-12-16 — Tout le CRM au même style : une barre commune en haut de chaque page

- Demande de Jonas (« refaire tout le CRM dans cette nouvelle DA, plus simple et légère, que tout soit uniforme, que les pages se ressemblent en haut »).
- `client/src/components/BarrePage.tsx` (nouveau) : `BarrePage` (barre blanche comme celle de Pac Pac), `ongletClasse` (onglet choisi en gris clair, plus de bleu foncé), `LibelleBarre`, `TexteBarre` (phrase d'explication en petit gris dans la barre), `CARTE`, `TitreSection`.
- Pages passées sur cette barre : Dossiers PRAIMY, Pub Meta (onglets en haut, puis période), Chantiers et tournées, Terrain (choix du formulaire en onglets), Dossier RGE (avancement dans la barre, en-tête du tableau gris clair au lieu de bleu foncé, groupes sur fond blanc), Parrainage, Marges PRAIMY (choix du barème en onglets, carte « Meilleur cas » blanche avec le chiffre en vert), Corbeille et doublons (titres en double retirés), Activité de l'équipe, Actualités aides (jours en onglets), Équipe, Barème (zones en onglets, en-tête gris), Documents (recherche et filtres dans la barre), Équipe & leads (période en onglets, cartes sans trait de couleur), Archives de Pac Pac, Archives Monday.
- Cartes : bord `#e6eaf2`, coins `rounded-xl`, sans ombre forte. Ancien bleu « Monday » `#0073ea` remplacé par le bleu du CRM `#1f4b7f` partout. Même marge en haut de toutes les pages (`AdminShell.tsx`).
- Aucun calcul ni aucune donnée modifiés.
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu du CRM complet (menu, barre du haut, 18 pages) avec données fictives à 1440 et 1920 px et iPhone : aucune page ne défile sur le côté, aucune erreur ; Pac Pac Tableau (orange 4, vert 5) et Liste (vert 48, orange 17).
- Statut : « go » de Jonas du 16/12, PR 526, version `470c176`, déploiement n° 645 réussi.

### 2026-12-16 — Alerte pub de Pac Pac : croix pour la fermer

- Remarque de Jonas : impossible d'enlever le bandeau rouge « Alarme pub » (seul bouton : « Pub coupée exprès »). `client/src/components/AlarmePub.tsx` : croix ✕ qui ferme l'alerte en cours pour toute l'équipe (`fermeCle` = raison + début + sujet du paiement, dans `crm_boards/alarme_leads`, même droit d'écriture qu'avant) et sur l'appareil (`crm-alarme-fermee`, si l'écriture échoue) ; une nouvelle alerte (autre paiement refusé, nouvelle période sans lead) réapparaît. « Pub coupée exprès » ferme aussi le bandeau tout de suite. Erreur d'écriture : plus d'erreur non gérée. `functions/alarmeLeads.js` non modifié (il ne touche pas `fermeCle`).
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu avec données fictives à 1440 px et iPhone : bandeau affiché, croix → bandeau fermé, `fermeCle` écrit, toujours fermé après rechargement ; Pac Pac Tableau (vert 2) et Liste (vert 21, orange 19), aucune erreur de page.
- Statut : « oui » de Jonas du 16/12, PR 527, version `8b3f473`, déploiement n° 646 réussi.

### 2026-12-16 — Terrain : écran technicien façon Kizeo

- Demande de Jonas (captures de Kizeo Forms : « quelque chose d'aussi bien que ça »), 1re étape sur 3 (puis constructeur de formulaires, puis modèles Word / PDF). `client/src/components/FormulaireTerrain.tsx` seulement (questions, PDF et enregistrement inchangés) : en-tête blanc avec le nom du formulaire, le client, « N/M » et une barre d'avancement verte ; chaque partie a une icône de couleur (client, visite, logement, chauffage, emplacement, électricité, contrôles, réception, matériel…) et à droite une coche verte quand elle est complète, sinon « N à remplir » ; photos en vignettes avec une case « Prendre » / « + Ajouter », rangées sur 2 colonnes ; signatures avec « Signez ici avec le doigt » ; barre du bas qui reste visible (« N/M parties complètes · encore N éléments » ou « Tout est prêt ») avec un bouton rond orange « Envoyer ». Une photo illisible affiche son message près des photos (avant, le bouton d'envoi passait à tort sur « Réessayer »).
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu iPhone 13 et 1440 px avec données fictives : PV de pose et pré-visite ouverts depuis Terrain, 3 photos ajoutées en vignettes, barre du bas, pas de défilement horizontal, aucune erreur ; Pac Pac Tableau (vert 2) et Liste (vert 21, orange 19).
- Même jour (« continue ») : **constructeur de formulaires** (2e étape façon Kizeo). `client/src/lib/formulairesPerso.ts` (nouveau : formulaires de l'équipe dans `crm_boards/formulaires_perso`, `liste`, même droit que les autres tableaux du CRM, aucune règle à changer ; enregistrement par transaction ; `versFormDef` les transforme en formulaire comme ceux d'IP5 : partie « Le client », « Le passage » (date, fait par), les parties créées, photos, signatures, PDF au nom d'IP5 rangé en « Autre », note « 📝 … » dans la fiche ; « Retirer » cache seulement : `supprime: true`). `client/src/components/ConstructeurFormulaire.tsx` (nouveau) : nom, sous-titre du PDF, parties (titre, monter / descendre / retirer), questions ajoutées d'un clic par type (texte court, texte long, nombre, date, liste de choix avec ses choix, oui / non), « Obligatoire » par question, rubriques photo (obligatoire ou non), signature du client facultative ou obligatoire, « Visible dans Terrain » ou brouillon, liste « Il manque encore » avant d'enregistrer. Sur téléphone, les types de question s'affichent dans la partie choisie. `client/src/pages/Terrain.tsx` : formulaires de l'équipe à la suite de ceux d'IP5 dans la barre, bouton orange « Créer un formulaire », « Modifier » sur un formulaire de l'équipe, menu « Brouillons… », « Derniers formulaires envoyés » et « Rattacher à une fiche » valables aussi pour eux. `AdminShell.tsx` : sous-titre de la page « Formulaires de chantier ».
- Vérifié : tsc 0 erreur, build OK, 34 tests ; aperçu avec données fictives à 1440 px et iPhone : création « Mise en service clim » (liste des manques à vide, 2 parties, 4 questions dont une liste de choix et un oui / non obligatoire, 1 rubrique photo), enregistrement, nouvel onglet dans Terrain, rempli pour un client du CRM avec photo et signature, envoi : 1 photo + 1 PDF indexés ; PDF relu (en-tête IP5, parties, signatures) ; pas de défilement horizontal à 1440, 1920 px et sur iPhone ; Pac Pac Tableau (vert 2) et Liste (vert 21, orange 19).
- Statut : « oui » de Jonas du 16/12, PR 528 (avec l'écran technicien), version `9704b05`, déploiement n° 647 réussi.

### 2026-12-16 — Constructeur de formulaires retiré (« enlève ce qui nous sert à rien »)

- Jonas : seulement ce qui sert à IP5 ; un nouveau formulaire, il le demande et Claude le fait sur mesure. `client/src/components/ConstructeurFormulaire.tsx` et `client/src/lib/formulairesPerso.ts` supprimés ; `client/src/pages/Terrain.tsx` remis comme avant le constructeur (5 formulaires d'IP5, sans « Créer un formulaire », « Modifier » ni « Brouillons »). L'écran technicien façon Kizeo reste. Aucune donnée touchée (`crm_boards/formulaires_perso`, s'il a été créé entre-temps, n'est plus lu).
- Vérifié : tsc 0 erreur, build OK, 34 tests.
- Statut : « go » de Jonas du 16/12, PR 529, version `0b6d6e3`, déploiement n° 648 réussi.

### 2026-12-17 — Chronomètre après la copie rapide des fiches (lecture seule)

- Tâche programmée « chrono Mebarek ». Workflow ponctuel `lire-chrono` recréé puis retiré, chiffres seulement. Avant = 7/12 → 14/12 16 h (Paris), après = depuis (déploiements 611–612) ; 663 lots.
- **Mebarek : aucune mesure depuis le 14/12 16 h** (ordinateur avant : ouverture du tableau 5,9 s, réponse de la base 5,0 s, 7,2 gels par session). Comparaison impossible pour lui.
- Autres comptes (médiane, peu de mesures) : Jonas téléphone 3,8 → 1,6 s (copie lue en 1,4 s) ; Jonas ordinateur 2,4 → 3,0 s (copie lue en 1,7 s) ; compte contact@ ordinateur 2,0 → 1,4 s, téléphone 6,7 → 5,0 s ; Carole téléphone 2,5 → 3,2 s, ordinateur 5,1 s (première mesure) ; Alexis : pas d'ouverture du tableau mesurée après. La copie rapide est bien utilisée (`fiches-copie` présent chez Jonas, Carole, contact@). Rien modifié.

### 2026-12-21 — Analyse des leads Meta (Windsor) ; GitHub Actions désactivé

- Windsor (lecture seule) du 9 au 20/12, compte « IP5 Energie - France » : formulaire 309,93 € / 7 prospects (dernier le 15/12, 0 du 16 au 20/12 pour 111 €) ; vidéo du site 362 € / 11 prospects ; image « 31 décembre » 55,85 € / 0. Prospects surtout chez les 55 ans et plus. Rien modifié dans Meta.
- `scripts/meta-windsor.json` (14 au 20/12) et lecture ponctuelle `comparer-meta` poussés, mais **aucun workflow ne s'est lancé** : « Actions has been disabled for this repository » (dernière exécution le 18/12 vers 22 h 50, Paris). Bloqués : chiffres Meta dans le CRM, mises en ligne, synchro boîte mail, synchro Praimy, sauvegardes, Dossier RGE. À réactiver par Jonas (GitHub → Settings → Actions → General). Ensuite : relancer les deux workflows, puis retirer `comparer-meta`.

### 2026-12-21 — Nouveau mail de bienvenue et espace client (préparés, pas en ligne)

- Demande de Jonas : mail de bienvenue plus beau (photos de pompes à chaleur, pas d'installateur souriant), ce que la PAC apporte en quelques mots, « Carole va vous rappeler », en gras « un appel de 5 minutes, puis on s'occupe de tout de A à Z, pré-visite », et en bas le lien vers un espace client (connexion Google, SMS ou e-mail + mot de passe ; accueil par le prénom ; avis d'imposition expliqué puis déposé, profil d'aides affiché, suite du dossier étape par étape).
- Constat : le mail de bienvenue ne partait presque plus. Le simulateur de /pac ne demande plus l'e-mail (depuis le 16/12) et les leads du formulaire Facebook (qui ont un e-mail) arrivent directement dans `crm_leads`, sans passer par `ip5_leads` où le mail est déclenché.
- `functions/bienvenue.js` (nouveau, + `bienvenue.test.js`, ajouté aux tests avant déploiement) : mail (objet « Prénom, votre projet de pompe à chaleur est bien enregistré »), photos `client/public/images/email/pac-jardin.jpg`, `pac-chappee.jpg`, `pac-daikin.jpg`, `pac-hiver.jpg`, `pac-pose-ip5.jpg` (recadrées depuis les photos déjà sur le site), bloc « MaPrimeRénov' s'arrête au 1er janvier » masqué tout seul à partir du 1/1/2027, « jusqu'à 100 % » avec astérisque. Sans espace client ouvert : bloc « envoyez votre avis d'imposition à contact@ ».
- `functions/index.js` : `envoyerBienvenue` (un seul mail par fiche, repère `crm_bienvenue/<id>`, serveur seulement) utilisé par `sendLeadWelcomeEmail` (site) et la nouvelle `bienvenueFacebook` (fiches `crm_leads` du formulaire Facebook avec e-mail). Même interrupteur ⚡ « Mail de bienvenue au client » (texte mis à jour dans `functions/automatismes.js`). Ancien modèle (`buildLeadWelcomeEmailHtml`, photo `pac-atlantic-isilia.jpg`) retiré du code.
- `functions/espaceClient.js` (nouveau) : fonction appelable `espaceClient` (`voir`, `avis`). Fermée tant que `crm_settings/client_space` n'a pas `enabled: true`. Fiche retrouvée par le lien du mail (`/mon-espace?d=<jeton>`, `crm_espace/<jeton>`, serveur seulement), sinon `espaceUids`, e-mail vérifié ou téléphone (SMS). Avis d'imposition : Storage `crm/leads/<id>/…`, index `crm_documents` (catégorie « Avis d'imposition », visible dans la fiche), note dans l'historique, `fields.revenuFiscal` / `fields.foyerCalc` / code postal remplis seulement s'ils sont vides ; profil Bleu / Jaune / Violet / Rose calculé avec les plafonds 2026 (même table que `crmColumns.ts`). Le client ne voit jamais les notes.
- `client/src/pages/ClientSpace.tsx` refait : connexion (Google, code SMS, e-mail + mot de passe, mot de passe oublié), « Bonjour Marie 👋 », maison 3D et avancement, avis d'imposition (pourquoi, photo ou PDF réduite à 2 000 px, revenu fiscal, foyer, code postal), écran « C'est bien reçu ! Vous êtes dans le profil Bleu » avec le cadran des aides, « Comment se passe la suite » en 6 étapes, carte « Carole, votre conseillère ». `App.tsx` : route `/mon-espace` active (page « arrive très bientôt » tant que le serveur est fermé) ; `robots.txt` : `Disallow: /mon-espace`.
- Vérifié : tsc 0 erreur, build OK, 38 tests ; aperçu du mail (téléphone et ordinateur, avant et après le 1/1/2027) ; espace client avec Firebase simulé sur iPhone 13 (clair et sombre), 1440 et 1920 px : connexion, dépôt d'un avis fictif, profil Bleu, aucune erreur, pas de défilement horizontal. Aucun mail envoyé, rien écrit en production.
- À faire par Jonas avant la mise en ligne : console Firebase → Authentication → activer Google, E-mail/Mot de passe et Téléphone ; domaines autorisés : `ip5energie.fr` ; puis `crm_settings/client_space = { enabled: true }`. Réactiver GitHub Actions (désactivé depuis le 18/12) : sans lui, aucun déploiement possible.
- Pac Pac vérifié avant la mise en ligne : Tableau (vert 2), Liste (vert 21, orange 19), bloc « Espace client du site » dans la fiche ; seul avertissement « même clé » déjà connu.
- Statut : « go » de Jonas du 21/12, PR 532, version `99f167b`, déploiement n° 651 réussi.

### 2026-12-21 — Choix de l'heure de l'appel de Carole ; suivi des poses (Kanban PAC) dans le CRM (préparés, pas en ligne)

- Précision de Jonas : après la pré-visite, le suivi du client se fait chez PRAIMY (le client reçoit leur lien). Le mail et l'espace client servent au début : ne pas perdre le client quand on ne le rappelle pas tout de suite (soir, week-end).
- Mail de bienvenue (`functions/bienvenue.js`, `functions/index.js`) : bouton orange « 📅 Choisir l'heure de l'appel » dans le bloc de Carole → `/creneau/<jeton>` (même page et même grille que le SMS après NRP, sans connexion ; `crm_creneau/<jeton>` avec `origine: "bienvenue"`, 7 jours). Bouton de l'espace client en bleu, avec « Après la pré-visite, vous recevrez un lien de suivi personnel ».
- `functions/creneauAppel.js` : `origine` renvoyée à la vérification ; note de la fiche « (lien du mail de bienvenue) » / « (espace client) » / « (lien du SMS après NRP) ». `CreneauLien.tsx` : titre « Quand Carole peut-elle vous appeler ? » pour le mail et l'espace.
- Espace client (`functions/espaceClient.js`, `ClientSpace.tsx`) : action `rdv` (jeton `crm_creneau`, `origine: "espace"`), bloc « Quand Carole peut-elle vous appeler ? » (en haut sur téléphone), puis « 📅 Carole vous appelle … » une fois choisi ; étapes : demande, avis d'imposition, appel de Carole (avec le créneau), pré-visite, « Votre lien de suivi personnel » (installation et mise en service retirées). Débordement horizontal sur téléphone corrigé (colonnes de la grille `minmax(0, …)`).
- **Suivi des poses** (demande de Jonas, fichier « Kanban PAC V5 » d'Alexis) : page Dossiers PRAIMY → onglets « Dossiers PRAIMY » / « Suivi des poses » (choix gardé sur l'appareil, `crm-praimy-vue`). `client/src/lib/suiviPac.ts` (lecture des feuilles « Dossiers » et « Installé », étape d'après le commentaire), `client/src/components/SuiviPac.tsx` : une colonne par étape (signature, re-signer, devis à refaire, attente MPR, pré-visite, pose ; « Installés » repliés par défaut), une carte par client (ville, m², kW, matériel, prime CEE, marge pour TOTALS_VIEWERS seulement, zone et profil, lien vers la fiche Pac Pac si trouvée), glisser une carte ou choisir l'étape, note par client. Import du fichier depuis le CRM (« Importer le fichier Kanban ») : les données vont dans `crm_boards/suivi_pac` (droit de l'équipe, aucune règle à changer), jamais dans le code ; un nouvel import garde les étapes et notes changées dans le CRM. `lireClasseur` ajouté dans `tourneesLoan.ts`.
- Vérifié : tsc 0 erreur, build OK, 39 tests ; aperçu de l'espace (iPhone 13, 1440 px) avec faux serveur : créneau choisi, aucune erreur, plus de débordement ; mail à 390 px ; Kanban avec le vrai fichier en local (aucune écriture réelle) : 33 dossiers (26 en cours, 7 installés, 1 référence en double), mêmes nombres par étape que le fichier, glisser enregistré, 1180 / 1440 / 1920 px et iPhone sans débordement, aucune erreur. Pac Pac non touché.
- Même jour, nouvelle version du fichier envoyée par Alexis (« Kanban PAC Dernière action ») : colonne « Dernière action » ajoutée (dates en nombre de jours Excel), étape « Signé », feuille « Calcul » cachée. `client/src/lib/suiviPac.ts` : colonnes reconnues par leur titre (plus par leur position), étape « Signé », `derniereAction` (date), feuilles « Kanban » et « Calcul » ignorées ; à un nouvel import, l'étape changée dans le CRM n'est gardée que si le fichier n'a pas changé l'étape de ce client (`etapeFichier`), la dernière action la plus récente l'emporte. `SuiviPac.tsx` : « Dernière action : JJ/MM » sur chaque carte (date modifiable, en orange au-delà de 14 jours), mise à aujourd'hui quand on change l'étape ; colonnes vides cachées. Lecture des deux versions du fichier en local : V5 33 dossiers (inchangé), nouvelle version 33 dossiers (9 signature, 4 re-signer, 2 MPR, 1 signé, 8 pré-visite, 2 pose, 7 installés, 3 dernières actions au 21/12), mêmes nombres que son Kanban ; aperçu 1180 / 1440 / 1920 px et iPhone sans débordement, aucune erreur.
- 21/12 : GitHub Actions réactivé par Jonas (bouton de l'onglet Actions : le dépôt est un fork public de firebase/firebase-framework-tools, impossible à passer en privé ; rappel du 23/12 pour le déplacer dans un dépôt privé). Fournisseurs Firebase Auth (Google, e-mail, téléphone) et domaines activés par Jonas.
- Statut : « oui » de Jonas du 21/12, PR 530, version `9350422`, déploiement n° 649 réussi (`bienvenueFacebook` et `espaceClient` créées, 39 tests). Espace client encore fermé (`crm_settings/client_space`), à ouvrir avec un go séparé.


### 2026-12-21 — Dossier RGE : formation QualiPAC de Jonas réussie

- Passage programmé (GitHub Actions de nouveau actif) : aucune demande de vérification dans Pac Pac. Dans contact@, Qualit'EnR a envoyé le résultat de l'évaluation du 18/12 (QCM 30/30, pratique favorable, au nom d'IP5 CONSEILS) et Forma Play l'attestation de fin de formation (35 h). Les deux déposés sur la ligne `jonas-formation` via `scripts/rge-depot.mjs` (avis « ok », ligne cochée) : « DEPOSES 2 ». Fichiers chiffrés et copies locales effacés. La note « enCours » de cette ligne (inscription, acompte) est périmée : à retirer à la prochaine mise en ligne (go de Jonas).

### 2026-12-21 — Fichier Kanban du père de Jonas importé dans le Suivi des poses

- Demande de Jonas (« fais passer tout ce qu'il y a dans le Excel »). Fichier « Kanban PAC Dernière action » lu en local avec le code du CRM (`lireClasseur` + `depuisClasseur`), puis envoyé chiffré (clé temporaire créée côté serveur dans `suivi_import_cle/k`, collection fermée aux navigateurs, effacée après usage) par un script et deux workflows ponctuels, retirés ensuite : aucun nom en clair sur GitHub ni dans les journaux.
- `crm_boards/suivi_pac` : **33 dossiers** (9 attente de signature, 4 à re-signer, 2 attente MPR, 1 signé, 8 pré-visite, 2 pose, 7 installés), relus après écriture : 33/33, mêmes nombres que son Kanban. Fusion avec les mêmes règles que le bouton « Importer le fichier Kanban » (rien avant). Copies locales effacées.

### 2026-12-21 — Espace client ouvert (« ouvre l'espace client »)

- `crm_settings/client_space = { enabled: true }` posé par un script et un workflow ponctuels (retirés), relu : avant `false`, après `true`. Vérifié sur le vrai site (iPhone simulé) : ip5energie.fr/mon-espace affiche l'écran de connexion (Google, code SMS, e-mail), aucune erreur de page. À partir de maintenant, le mail de bienvenue contient le lien vers l'espace client. Pour refermer : `enabled: false`.

### 2026-12-21 — Note RGE périmée retirée ; avant-après de /pac avec photos d'illustration ; mail de test

- `client/src/pages/DossierRGE.tsx` : note « En cours » de `jonas-formation` (inscription, acompte) retirée (formation réussie).
- Demande de Jonas : avant-après de /pac avec de plus belles photos prises sur internet. `client/src/pages/CampagnePAC.tsx` (`ChantierPreuve`) : 6 photos libres de droits Pexels (licence gratuite, usage commercial, sans attribution obligatoire) dans `client/public/images/illustration/` (vieux radiateur « Avant », pompe à chaleur au jardin « Après », 4 détails). Comme ce ne sont pas des chantiers IP5 : titre « Avant, après : adieu le vieux chauffage » (au lieu de « un vrai chantier IP5 ») et mention « Photos d'illustration ». Les vraies photos restent sur /realisations. Les photos de pompe à chaleur portent un petit logo de leur fabricant (alpha innotec). Hôtes images.unsplash.com et images.pexels.com ajoutés au réseau de la session (accord de Jonas).
- Mail de test du mail de bienvenue envoyé à contact@ (demande de Jonas), objet « [TEST] … », images jointes dans le mail ; lien du créneau factice.
- Vérifié : tsc 0 erreur, build OK, tests ; aperçu iPhone 13 et 1440 px (aucune erreur, pas de défilement horizontal). Pac Pac non touché.

### 2026-12-21 — Mail de bienvenue simplifié (retours de Jonas sur le mail de test)

- `functions/bienvenue.js` (`htmlBienvenue`) : logo sans fond blanc (`images/email/logo-ip5-transparent.png`), une seule photo entière (`pac-atlantic-entiere.jpg`, la photo Atlantic déjà sur le site) avec sa légende en petit ; plus de badge « Entreprise française » ni des 4 photos (Chappée, Daikin…) ; « Comment on avance » en 3 étapes (Carole appelle 5 min + bouton créneau, avis d'imposition + bouton espace client, pré-visite gratuite puis tout de A à Z) ; avantages de la PAC en petit ; boutons et pastilles avec le fond sur la cellule (`bgcolor`) car l'appli Gmail retirait le fond des liens (boutons invisibles dans le 1er test). Pas de logo RGE : IP5 n'a pas encore la qualification (à mettre quand Qualit'EnR l'accorde) ; « Pose par un artisan RGE QualiPAC » en bas.
- 2e mail de test envoyé à contact@ (« [TEST 2] … »). Tests : `bienvenue.test.js` mis à jour.

### 2026-12-21 — Un seul lead par client, créneau en gros pour l'équipe, mail de bienvenue avec le rendez-vous

- Demandes de Jonas. Constat dans contact@ : un même client (même téléphone) qui refait la simulation donnait 2 ou 3 mails « Nouveau lead » et autant de fiches ; le créneau choisi arrivait dans un 2e mail.
- `functions/leadsSuivi.js` (+ `leadsSuivi.test.js`, ajouté aux tests avant déploiement) : `chercherDoublon` (même téléphone, 9 derniers chiffres, demande précédente de moins de 3 jours → identifiant de la 1re), `attendreCreneau` (attend 2 min au plus le créneau de l'écran « Merci »), `lienAgenda` (Google Agenda, 15 min, heure de Paris), `blocCreneauEquipe` (encadré orange : créneau en gros, « Ne pas appeler avant », bouton « Ajouter à mon agenda »).
- `functions/index.js` : `notifyNewLead` (timeout 300 s) attend le créneau 2 min au plus et l'affiche en haut du mail et dans l'objet (« 📅 RDV … ») ; un doublon ne fait plus de mail « Nouveau lead » mais une courte réponse « 🔁 a refait la simulation » dans la conversation du 1er (`ip5_leads.doublonDe`). `copyLeadToCrm` : doublon → note sur la fiche existante, pas de 2e fiche (sauf si la 1re est à la corbeille). `sendLeadWelcomeEmail` (timeout 300 s) : pas de 2e mail pour un doublon, attend le créneau 2 min au plus. `sendLeadWelcomeSms` : un seul SMS. Lien « choisir l'heure » retiré du mail de bienvenue.
- `functions/creneauAppel.js` : créneau gardé avec date et heure (`creneauYmd`, `creneauHeure`, `creneauTexte`) ; rappel posé sur la 1re fiche pour un doublon ; mail à l'équipe seulement si le mail « Nouveau lead » est déjà parti sans ce créneau (réponse dans la conversation, avec l'encadré).
- `functions/bienvenue.js` : étape 1 « Votre rendez-vous téléphonique avec Carole » + date choisie, sinon « Carole, votre conseillère, va vous appeler… très prochainement » ; boutons plus sobres (coins 10 px, « › ») ; signature « Carole Sitbon · Votre conseillère · 06 95 92 04 09 ».
- `functions/rappelMails.js` : mail « à rappeler dans 20 min » : « 📅 Rendez-vous téléphonique d'un lead (site / formulaire Facebook) » + « Le client a choisi cette heure lui-même, appeler à …, pas avant » quand il y a un créneau, sinon « 📞 Lead à rappeler » pour un nouveau lead ; objet et notification du téléphone pareil ; bouton « Ouvrir la fiche ».
- Limite : sans créneau choisi, le mail « Nouveau lead » part 2 min après la demande (au lieu de tout de suite).
- Vérifié : 41 tests, chargement de `functions/index.js`, aperçu des mails sur téléphone (avec et sans rendez-vous, encadré équipe). Aucun mail réel envoyé pour cette partie.

### 2026-12-21 — Mail de bienvenue plus sobre et imposant ; agenda iPhone et Google pour l'équipe

- Retours de Jonas : plus épuré, une seule police, pas trop d'icônes, plus « sérieux » et imposant. `functions/bienvenue.js` : en-tête bleu foncé avec le logo blanc (`images/email/logo-ip5-blanc.png`) et le titre « Votre demande est bien enregistrée », photo pleine largeur, « Les prochaines étapes » (1 rendez-vous ou appel de Carole, 2 avis d'imposition + bouton, 3 pré-visite), plus d'émojis, police Helvetica/Arial partout, avantages et mentions en bas en petit, signature de Carole avec son 06.
- Mail « Nouveau lead » : deux boutons « iPhone » et « Google Agenda » dans l'encadré du rendez-vous. iPhone : nouvelle fonction `agendaRdv` (`functions/index.js`, HTTP, `?lead=<id>`) qui renvoie un fichier de rendez-vous `.ics` (15 min, rappel 10 min avant, heure de Paris) ; `icsRdv` et `parisVersUtc` dans `functions/leadsSuivi.js` (testés).
- Tests : 42 réussis. Mails de test 3 (client) et 4 (encadré équipe) envoyés à contact@ (le bouton iPhone ne marche qu'une fois déployé).

### 2026-12-21 — Mail de bienvenue : carte du rendez-vous, étapes alignées, note « Bon à savoir »

- Retours de Jonas sur le test 3 : `functions/bienvenue.js` : rendez-vous choisi sur le site présenté dans une carte avec une petite page de calendrier (mois, jour, jour de la semaine) et l'heure en grand (« Mardi 22 décembre / à 14 h 30 ») ; étapes 1-2-3 : pastilles de 28 px alignées sur le titre, trait fin entre les étapes ; annonce MaPrimeRénov' en petite note « Bon à savoir » sur fond gris-bleu clair (plus de texte orange). Test 5 envoyé à contact@. 42 tests.
- Avertissement « redirection » de Google en touchant « Ouvrir mon espace client » dans le test : vu sur un mail envoyé de contact@ à contact@ ; à vérifier sur le premier vrai mail de bienvenue.
- Statut : « oui » de Jonas du 21/12, PR 531 (avant-après /pac, note RGE, mail de bienvenue, un seul lead par client, créneau en gros pour l'équipe, agenda iPhone / Google, mails « à rappeler »), version `22a3f50`, déploiement n° 650 réussi (42 tests, `agendaRdv` créée).

### 2026-12-21 — Espace client : création du compte, lien avec la fiche, numéro de Carole partout

- Demandes de Jonas : « nous ne trouvons pas encore votre dossier » ne doit plus arriver (le client crée son compte et accède à son espace) ; tout ce que fait le client doit se voir dans le CRM ; étape 1 (avis d'imposition) bien présentée ; le 06 de Carole partout au lieu du 07.
- `functions/espaceClient.js` : sans fiche trouvée, une fiche est créée dans « Nouveaux leads » (`crm_leads/espace_<uid>`, source `espace-client`, une seule par compte, note dans l'historique) ; chaque visite est notée (`espaceClient` : première, dernière, nombre, moyen de connexion ; au plus une fois par 15 min) ; action `coordonnees` (nom et téléphone si la fiche ne les a pas). `functions/crmPush.js` : notification « nouveau lead » aussi pour `espace-client`.
- `client/src/pages/ClientSpace.tsx` : « Créez votre espace projet », carte « Comment Carole peut-elle vous joindre ? » si nom ou téléphone manquent, étape 1 « Envoyez votre avis d'imposition » mise en avant. `client/src/components/EspaceClientCRM.tsx` (nouveau) dans la fiche Pac Pac : espace ouvert, dernière visite, avis reçu avec le profil, heure d'appel choisie.
- Lien de suivi Praimy (demande de Jonas : « que ça soit automatique ») : `praimyLienSuivi` (`functions/index.js`) cherche dans chaque dossier Praimy une adresse https de suivi et la range dans `fields.lienSuiviPraimy` (synchro du matin, 6 h 30, et bouton « Mettre à jour ») ; on ne sait pas encore si l'API Praimy donne ce lien. L'équipe peut aussi le coller dans la fiche (bloc « Espace client du site »). Dès qu'il existe : carte « Votre lien de suivi est prêt · Suivre mon dossier » en haut de l'espace client, étape 5 cochée.
- 07 49 52 52 67 → 06 95 92 04 09 (Carole) sur le site, les mails et SMS. Gardés au 07 en attendant la mise à jour de Meta par Jonas : lien WhatsApp et page /gonflage.
- Vérifié : tsc 0 erreur, build OK, 42 tests ; aperçu de l'espace (iPhone 13 clair et sombre, 1440 et 1920 px, serveur simulé) : écran de création, carte coordonnées enregistrée, étape 1, aucune erreur, pas de débordement.
- Pac Pac vérifié avant la mise en ligne : Tableau (vert 2), Liste (vert 21, orange 19), bloc « Espace client du site » dans la fiche ; seul avertissement « même clé » déjà connu.
- Statut : « go » de Jonas du 21/12, PR 532, version `99f167b`, déploiement n° 651 réussi.

### 2026-12-22 — Anciens clients LED rangés dans Pac Pac (« compte les clients LED et fais-moi ça en groupe dans Pac Pac », Jonas)

- Lecture seule d'abord (scripts ponctuels par workflow, retirés, chiffres seulement) : l'activité LED est dans l'archive Monday (tableaux Leds intérieur, Tableau pour Dépôt et ses copies, payé pour Dépôt, OPERATION LED ADMIN, Depot LSF, et les lignes signées / AH reçue des tableaux des commerciaux). Ce sont surtout des entreprises (SIRET, commerces, entrepôts).
- **283 clients LED posés** (doublons retirés par nom). Téléphone trouvé pour 253 : 33 dans leur ligne, 213 par le même nom ailleurs dans l'archive Monday (un seul numéro pour ce nom, noms trop courts ou communs refusés), 7 par le même nom dans le CRM ; **30 sans téléphone**, laissés de côté.
- Nouveau groupe **« 💡 Anciens clients LED »** (`led_anciens`, après « Nouveaux leads » dans `crm_boards/leads`) : **126 fiches créées** (`crm_leads/led_<téléphone>`, source `ancien-client-led`, « À appeler », attribuées à Carole, note avec le tableau Monday d'origine et le contact) + **89 fiches existantes qui dormaient** (Anciens contacts, NRP de plus de 30 jours, 0/ Contacts) déplacées, étiquette inchangée, attribuées à Carole, ligne « 🧹 Rangement ». Relu : 215/215.
- Pas touchées : les clients LED déjà rappelés ou refusés (« Pas éligibles ») et ceux qui ont un dossier en cours (signés, documents, Mebarek). Écritures signées « automation » : aucun mail, SMS, notification ni envoi à Meta. Sauvegarde `crm_rangement/2026-12-22-led` (fiches créées, groupe et attribution d'avant des fiches déplacées).

### 2026-12-22 — Rendez-vous de Mebarek retrouvés dans Pac Pac (lecture seule)

- Fichier Excel de Mebarek « RDV pac pac » (3 pages, 99 rendez-vous, nom et parfois ville et statut, aucun téléphone). Liste chiffrée dans la session et comparée côté serveur aux fiches (clé temporaire `rdv_import_cle/k` créée par le serveur puis effacée ; scripts et workflows ponctuels retirés ; aucun nom sur GitHub ni dans les journaux ; copies locales effacées).
- Résultat : **60 rendez-vous ont leur fiche dans le CRM** (34 sûrs : au moins 2 mots du nom ; 19 probables : nom de famille rare porté par une seule fiche ; 7 par le numéro retrouvé dans l'archive Monday), **10 n'ont un numéro que dans l'archive Monday** (pas de fiche), 6 douteux (plusieurs fiches possibles), 23 introuvables (11 lignes d'un seul mot, 12 de deux mots).
- Où sont les 34 sûrs : 10 qui dorment (NRP de plus de 30 jours, 0/ Contacts, Anciens contacts, NRP), 12 en cours (Mebarek, documents, pré-visite, signés), 7 dans « Pas éligibles », le reste ailleurs.
- Correspondances rangées côté serveur : `crm_rangement/2026-12-22-rdv-mebarek` (fermé aux navigateurs). Rien écrit sur les fiches ; groupe d'appel en attente de la décision de Jonas.

### 2026-12-22 — Groupe « 📅 RDV pris par Mebarek » (demande de Jonas)

- Script ponctuel par workflow (essai à blanc puis écriture), retiré, chiffres seulement, à partir des correspondances `crm_rangement/2026-12-22-rdv-mebarek`. Nouveau groupe `rdv_mebarek` (après « Anciens clients LED »).
- **46 fiches retrouvées déplacées** dans le groupe et attribuées à Mebarek (note « 🧹 Rangement », règle de rapprochement indiquée : « nom de famille, à vérifier » ou « numéro de l'archive Monday »). **13 dossiers en cours** (pré-visite, documents, installation) laissés dans leur groupe, avec une note seulement. **39 fiches créées** (`rdvmeb_<n>`, source `rdv-mebarek`) : 10 avec le numéro de l'archive Monday (« À appeler »), 29 sans numéro (« Manque les infos », note « 📞 Numéro pas trouvé », dont 6 douteuses « à vérifier »). Relu : 85/85. Sauvegarde (groupe et attribution d'avant) dans le même document.
- Rappel : la règle des leads frais n'est pas concernée (rendez-vous pris par Mebarek lui-même).

### 2026-12-22 — Devis LED signés retrouvés dans contact@ (demande du père de Jonas)

- Lecture seule de contact@ : avis Yousign « entièrement signé » (juillet 2025 → juillet 2026), Docusign « Complétée », devis « à 0 euro pour éclairage » renvoyés par les clients. 229 traces. Liste chiffrée (clé temporaire `led_import_cle/k`, effacée), comparée côté serveur ; scripts et workflow ponctuels retirés, aucun nom sur GitHub ni dans les journaux.
- Nouvelle colonne Pac Pac **« ✅ Devis signé reçu »** (`fields.devisSigneLed`, ex. « ✅ Reçu le 12/08/2025 (Yousign) »), remplie sur **114 fiches** : 77 du groupe LED, 14 fiches qui dormaient ailleurs déplacées dans le groupe LED (attribuées à Carole), le reste dans d'autres groupes (colonne + note seulement). **56 clients signés absents ajoutés** au groupe LED (13 avec le numéro de l'archive Monday, 43 sans numéro : note « 📞 Numéro pas trouvé »). 15 traces douteuses (plusieurs fiches possibles) et 8 sans nom laissées de côté. Relu : 170/170. Sauvegarde : `crm_rangement/2026-12-22-led-devis`.

### 2026-12-22 — Leads de la pub vérifiés, formulaire Facebook mis en pause (« met le formulaire en pause », Jonas)

- Lecture seule (Windsor + workflow ponctuel retiré, chiffres seulement + journaux du webhook Meta) : leads du site reçus chaque jour (12 dans Pac Pac depuis le 16/12, Meta en compte 11 ; dernier le 22/12 à 18 h 20). Formulaire Facebook : dernier lead le 15/12 à 21 h 07, Meta compte 0 prospect depuis (182 € et 35 ouvertures du formulaire du 16 au 22/12, ~94 € les 1 000 affichages contre ~16 € pour le site) ; dernier appel du webhook le 15/12 (200) : rien de perdu côté CRM.
- Chiffres Meta du 15 au 22/12 écrits dans `crm_meta_jours` (`scripts/meta-windsor.json`, ECRIT 16).
- Campagne « PAC - Formulaire FB » (120252737121310679, compte 2859953564419084) **mise en pause** via Windsor sur demande de Jonas, relu : PAUSED. Campagne du site non touchée (ACTIVE). Pour la relancer : `enable_campaign` (avec son accord).
- Même jour, « tu peux vérifier le formulaire ? » (lecture seule, API Meta, outil ponctuel retiré) : la pub utilise depuis le 11–13/12 la **V3 « filtré »** (2233475627519498, créée le 1/12) au lieu de la V2 (1098684746321721). V3 : 5 envois du 13 au 15/12, puis 0 pour 35 clics ; V2 : 20 envois. Les deux : « intention élevée », 10 champs ; la V3 ajoute « résidence principale de plus de 2 ans ? » et n'a pas d'écran de fin lisible par l'API. Vérification par SMS et règles de filtre non lisibles par l'API : cause exacte non prouvée.
- **Un lead perdu** : envoi V3 du 14/12 à 6 h 47 (Paris), absent du CRM, aucune fiche au même numéro, aucun appel du webhook par Meta. Les 12 autres envois depuis le 27/11 sont bien dans le CRM. À importer avec le go de Jonas ; prévoir un rattrapage automatique (lecture régulière des envois).

### 2026-12-22 — Lead Facebook du 14/12 récupéré, rattrapage automatique (préparé, pas en ligne)

- « oui » de Jonas. **Lead du 14/12 à 6 h 47 ajouté** dans « Nouveaux leads » avec le vrai code du rattrapage (outil ponctuel retiré, garde-fou « exactement 1 ») : date d'envoi d'origine, note « ajouté après coup », alerte équipe `sent`, mail de bienvenue parti (`crm_bienvenue`).
- `functions/metaLeads.js` : `rattraperLeadsFacebook` (chaque heure à la minute 17) relit chez Meta les envois des 3 derniers jours de tous les formulaires de la Page et crée les fiches absentes (`fb_<id>`, même circuit que le webhook). Un envoi de moins de 10 min est laissé au webhook ; un numéro déjà venu du formulaire n'est pas recréé ; une erreur n'arrête pas les autres. `functions/index.js` : `createCrmFacebookLead` accepte `notes`. Interrupteur « 🛟 Rattrapage des leads Facebook oubliés » dans ⚡ Automatismes (`functions/automatismes.js`).
- `functions/metaLeads.test.js` (ajouté aux tests avant déploiement). Vérifié : 45 tests, chargement de `functions/index.js`, essai réel chez Meta (lecture) sur 9 jours : un seul envoi manquant, celui du 14/12. Client non modifié.
- Statut : « go » de Jonas du 22/12, PR 533. Le déploiement n° 652 s'est arrêté aux tests (dépendances des Functions installées après), sans rien publier ; ordre corrigé dans `deploy-hosting.yml` (PR 534), version `1fa26ed`, déploiement n° 653 réussi, `rattraperLeadsFacebook` créée.

### 2026-12-22 — Mails des bulles refaits, réponse depuis Gmail (préparé, pas en ligne)

- Demande de Jonas. Les mails de test vont sur son adresse personnelle, plus sur contact@.
- `functions/bulleMail.js` (nouveau, + `bulleMail.test.js`, lancé avant chaque déploiement) : mail au style du CRM (en-tête bleu, client, ville, téléphone, 2 derniers messages, le nouveau message, bouton orange « Ouvrir la bulle »). Un fil Gmail par fiche (objet « 💬 Client »).
- Lien direct : `/admin?lead=<id>&bulle=1` ouvre la bulle (`OutilDevis.tsx`, `LeadsCRM.tsx`), aussi depuis les notifications du téléphone. `?lead=` seul ouvre toujours la fiche.
- Répondre depuis Gmail : adresse de réponse `contact+bulle-<jeton>@…` (jeton par destinataire, `crm_bulles_jetons`) ; `releverReponsesBulles` (`crmTeam.js`, chaque minute) écrit la réponse dans la bulle au nom de la personne et prévient les autres. Acceptée seulement si le jeton existe, si Google a vérifié l'expéditeur (DMARC) et s'il fait partie de l'équipe ; une seule fois (`crm_bulles_recues`). Interrupteur dans ⚡ Automatismes. `crmMail.js` ne range plus ces mails comme des mails de clients. Pièces jointes d'une réponse : signalées, pas copiées.
- Vérifié : 50 tests, dont l'aller-retour complet simulé ; tsc 0 erreur, build OK ; aperçu ordinateur et téléphone : le lien ouvre la bulle ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19). Mail de test envoyé à Jonas (modèle seulement). Réponse Gmail réelle : vérifiable seulement après la mise en ligne.
- Même jour, demande de Jonas (« dans la même DA, nouveau lead », « des couleurs différentes ») : `functions/mailEquipe.js` (nouveau, + `mailEquipe.test.js`, lancé avant chaque déploiement), présentation commune des mails de l'équipe avec **une couleur par type** : bleu = commentaire, vert = nouveau lead, orange = lead avec rendez-vous choisi. Contenu : avis (bon profil / à vérifier / pas éligible), « Appeler », « Ouvrir la fiche », détails en lignes ; rendez-vous en gros avec « pas avant » et agendas iPhone / Google. Utilisé par `notifyNewLead`, le doublon et l'ancien webhook Facebook (`index.js`), `metaLeads.js` (référence `IP5ALERTE…` gardée), `creneauAppel.js` et `bulleMail.js`. Anciens modèles retirés (`buildLeadNotificationEmailHtml`, `blocCreneauEquipe`, `bandeauAvis`). Objets des mails inchangés. 51 tests ; aperçu à 390 px ; 2 mails de test envoyés à Jonas. Mails « à rappeler dans 20 min » : pas encore refaits.
- Même jour, retour de Jonas (« trop gros en haut », « vraiment épuré ») : `mailEquipe.js` et `bulleMail.js` : fine bande de couleur avec seulement le type du mail, puis le nom, l'avis en une ligne, « Appeler 06… » et « Ouvrir la fiche » ; plus de logo, d'encadrés ni d'infos dans le haut ; détails en bas. Commentaire : le nouveau message d'abord, les précédents en petit en bas. 3 mails de test (v2) envoyés à Jonas.
- Même jour, retours de Jonas (« bon profil avec le pourcentage », « bouton appeler plus petit », « un peu plus moderne ») : note de la fiche à côté de l'avis (« Bon profil 88 % », même calcul que la colonne « ⭐ Note », `noteLead` de `prioritesJour.js`, note sur 99), petit bouton arrondi « Appeler » avec le numéro à côté, bouton « Ouvrir la fiche » retiré (le nom du client ouvre la fiche), bande en léger dégradé. 2 mails de test (v3) envoyés. Limite : pour un lead Facebook, la note ne lit que le chauffage (Pac Pac aussi), donc environ 55 pour un bon profil.
- Même jour, retours de Jonas (pas de vert, « comme il apparaît sur le CRM », un seul bouton agenda) : **couleurs définitives** reprises des étiquettes de Pac Pac (lues en base, workflow ponctuel retiré) : corail `#ff6d3b` = nouveau lead, violet = lead avec rendez-vous, bleu = commentaire. Avis et note en étiquette pleine (« Bon profil 88 % » corail, « À vérifier » ocre, « Pas éligible » rouge). Un bouton « Ajouter à l'agenda » à côté de « Appeler » : `agendaRdv` reconnaît l'appareil (`agendaPour` dans `leadsSuivi.js`) : Apple → fichier Calendrier, sinon → Google Agenda. 52 tests. 2 mails de test (v4) envoyés.
- Même jour, demande de Jonas : dans les mails de lead, « Revenus » en étiquette à la couleur du profil (bleu, jaune, violet, rose ; `PROFILS` dans `mailEquipe.js`). 53 tests, aperçu des 4 couleurs, mail de test (v5) envoyé. Jonas confirme après l'avoir vu.
- Même jour, retours de Jonas : plus de violet pour le rendez-vous. Bande corail pour tous les nouveaux leads ; date et « Appeler à cette heure, pas avant » dans un **encadré rouge** (`#d92d20`), bouton « Ajouter à l'agenda » du même rouge. 53 tests, mail de test (v6) envoyé.
- Même jour, retour de Jonas (« mieux organisé, homogène ») : mise en page refaite avec une seule règle pour tous les mails de l'équipe. Bande, puis blocs de même largeur (client ; rendez-vous en rouge) avec l'info à gauche et son bouton à droite (« Appeler », « + Agenda », « Ouvrir »), puis un seul tableau où toutes les étiquettes (Profil, Revenus) sont dans la même colonne. 53 tests ; aperçu à 390 et 320 px sans débordement. Mails de test (v7) envoyés.
- Même jour, retour de Jonas (« orange j'aime pas », « plus classe ») : **couleurs retenues** : bleu nuit `#122f4d` pour les nouveaux leads (bande, « Appeler », « Bon profil »), bleu clair `#3576b5` pour les commentaires, rouge seulement pour le rendez-vous, ocre pour « À vérifier », couleur du profil pour les revenus. 53 tests, mail de test (v8) envoyé.
- Même jour, demande de Jonas : encadré bleu clair dans le mail de commentaire (« Pour répondre, répondez simplement à ce mail. Votre réponse s'ajoute toute seule dans la bulle du client. »), affiché seulement si l'automatisme `releverReponsesBulles` est activé. 53 tests, mail de test (v9) envoyé.
- Même jour, retours de Jonas : mail de commentaire dans l'ordre client, commentaire, une seule phrase (« Répondez à ce mail : ça s'ajoute dans la bulle. »), puis « Ouvrir la bulle » en bas ; les messages précédents ne sont plus dans le mail. Mail de lead : le rendez-vous tient sur deux lignes (jour, puis « Appeler à 14 h 30, pas avant »), même rectangle que celui du client. 53 tests, mails de test (v10) envoyés.
- Même jour, demande de Jonas : bouton « Appeler » en vert (`#15883e`), le reste inchangé. 53 tests, aperçu envoyé dans la conversation.
- Même jour, demande de Jonas : boutons ronds avec icône dans les mails de lead, vert avec un combiné (« Appeler »), bleu avec un calendrier (« Agenda ») ; images `client/public/images/email/bouton-appeler.png` et `bouton-agenda.png` (dessinées par nous, pas le logo de Google). Si Gmail bloque les images, le mot s'affiche sur le rond de couleur. 53 tests, mail de test (v11) envoyé.
- Même jour, demande de Jonas : la note devient un **cercle qui se remplit**, dans un bloc « Bon profil / À vérifier / Pas éligible » (raison en dessous), aligné sous les boutons ronds. Vert à partir de 70, orange à partir de 45, rouge en dessous (seuils de la colonne « ⭐ Note »). Une image par note : `client/public/images/email/note/1.png` à `99.png` (400 Ko en tout), faites par `scripts/icones-mail.cjs`. 53 tests, mail de test (v12) envoyé.
- Même jour, demande de Jonas : le rendez-vous passe **tout en haut**, avant le client. Mails « à rappeler dans 20 min » et « NRP du matin » (`rappelMails.js`) refaits dans le même style (`htmlRappel`, `htmlNrp` dans `mailEquipe.js`) ; objets et envois inchangés. Ronds ajoutés : bulle (commentaire), horloge (rappel), flèches (même client). Pas refaits : alarme pub, brief de 10 h, rapport du lundi, rappel Excel Meta. 56 tests ; les 10 modèles envoyés en images (v13).
- Statut : « go, mets en ligne les 10 mails » de Jonas du 22/12, PR 535, version `a510bb5`, déploiement n° 654 réussi (56 tests, `releverReponsesBulles` créée), images des mails servies par le site. Reste à vérifier en vrai : un commentaire puis une réponse depuis Gmail, et le bouton agenda au prochain rendez-vous.

### 2026-12-22 — Dossier RGE : compte Qualit'EnR créé

- Passage de 19 h 31 (UTC) : aucune demande de vérification dans Pac Pac. Dans contact@, Qualit'EnR a confirmé le 22/12 la création du compte d'IP5 CONSEILS. Aucune pièce à déposer. Étape « compte Qualit'EnR » à cocher par l'équipe.

### 2026-12-22 — Note des leads Facebook corrigée (préparé, pas en ligne)

- « Oui » de Jonas. La note (« ⭐ Note », mails, brief) ne lisait que le chauffage d'un lead Facebook : ses autres réponses sont rangées sous le texte des questions. `reponsesFacebook` dans `client/src/lib/noteLead.ts` et `functions/prioritesJour.js` (deux copies identiques) les ramène aux cases du site : propriétaire / locataire, maison / appartement, délai. Barème inchangé. Fiche reconnue par sa source (`formulaire-facebook`) ou « Formulaire Meta » (absent sur 18 fiches sur 26).
- Contrôle en lecture seule sur les vraies fiches (workflow ponctuel retiré, nombres seulement) : 26 leads Facebook, avant 0 vert / 19 orange / 2 rouges, après 13 verts / 2 orange / 6 rouges, 5 sans réponse donc sans note ; aucune des 2 772 autres fiches ne change.
- Vérifié : 57 tests, tsc 0 erreur, CRM et serveur identiques sur 192 combinaisons, build OK ; Pac Pac Tableau (vert 2) et Liste (vert 21, orange 19), aucune erreur.
- Statut : « Mets la note en ligne » de Jonas, PR 536, version `18282b6`, déploiement n° 655 réussi (57 tests).

### 2026-12-23 — Journal des aides au style des mails de l'équipe

- Demande de Jonas (« Refais le Journal »). `htmlJournal` dans `functions/mailEquipe.js` (+ test), utilisé par `functions/journalAidesMail.js` : bande bleu nuit avec la date, titre, résumé, puis une carte par actualité, les importantes d'abord dans un encadré rouge clair ; « Pour IP5 : … » sous un trait, source en lien, bouton « Voir dans le CRM ». Envoi, destinataire et objet inchangés.
- Même jour, 6 mails de test (les 10 modèles) puis le Journal du 20/12 dans le nouveau style envoyés à Jonas sur son adresse personnelle.
- Vérifié : 58 tests, aperçu à 390 et 320 px sans débordement, jour sans nouvelle compris. Client non modifié.
- Statut : « oui » de Jonas du 23/12, PR 537, version `7af8e05`, déploiement n° 656 réussi (58 tests).

### 2026-12-23 — Brief de 10 h, rapport du lundi et alarme pub au style des mails de l'équipe

- Demande de Jonas (« Refais les trois mails »). Modèles `htmlBrief`, `htmlSemaine`, `htmlAlarme`, `htmlReprise` dans `functions/mailEquipe.js` (+ tests), utilisés par `prioritesJour.js` (`render(res, ref)`), `rapportLundi.js` et `alarmeLeads.js`. Brief : une carte par personne, bouton « Appeler » par client. Lundi : leads pas appelés en rouge en haut, chiffres en tuiles. Alarme : seule bande rouge, « Quoi faire » en 3 étapes. Calculs, choix des clients, horaires, destinataires et objets inchangés.
- Vérifié : 59 tests, aperçu à 390 et 320 px sans débordement. 3 mails de test envoyés à Jonas sur son adresse personnelle. Client non modifié.
- Statut : « Mets les trois en ligne » de Jonas du 23/12, PR 538, version `6bd1e72`, déploiement n° 657 réussi (59 tests).

### 2026-12-23 — Budget de la campagne du site : 35 → 42 € ? (lecture seule)

- Windsor, campagne du site : du 9 au 15/12 229 € / 4 prospects (57 €), du 16 au 22/12 261 € / 12 prospects (22 €) ; 11 734 personnes touchées en 14 jours, 2,45 vues par personne. Conseil : rester à 35 € pendant les fêtes, puis 42 € début janvier si le coût par prospect tient. Rien modifié dans Meta.

### 2026-12-23 — Anciens clients LED : étiquettes d'après les anciens appels

- Remarque de Jonas : l'étiquette doit dire ce qui a déjà été fait. Le 22/12, les fiches créées avaient toutes été mises « À appeler » sans regarder l'historique (erreur de Claude). Lecture seule puis écriture (script ponctuel par workflow, retiré, nombres seulement) : anciens tableaux Monday de prospection pompe à chaleur, colonne du résultat d'appel.
- 279 fiches dans le groupe, 234 « À appeler » : **48 corrigées** (18 Pas éligible à la PAC, 11 Client Perdu, 8 Me rappelle, 3 NRP, 2 Rappel demandé, 2 Attente docs, 1 Intéressé, 1 Proposition PRAIMY, 1 Docs reçus, 1 Mauvais numéro), groupe et attribution inchangés, relu 48/48. 11 retrouvées par le nom seulement (note « à vérifier »). 186 restent « À appeler » : aucun résultat d'appel retrouvé. Sauvegarde `crm_rangement/2026-12-23-led-etiquettes`.

### 2026-12-23 — Parrainage par Twilio, page Terrain guidée, « Nos poseurs »

- Demandes de Jonas. **Parrainage** : `functions/parrainageSms.js` (+ test, lancé avant chaque déploiement), fonction appelable `parrainageSms` (`solde`, `envoyer`) ; bouton « Envoyer le SMS » (plus de « Copier le SMS »), crédit Twilio restant en haut, rouge s'il est bas. Équipe seulement, portable seulement, lundi–samedi 8 h–20 h, pas de fiche « ne plus appeler », confirmation pour un 2e envoi, verrou contre les doubles clics (`crm_sms_parrainage`). Texte raccourci à 2 SMS, avec STOP.
- **Terrain** : `client/src/components/GuideTerrain.tsx`, « Sur le CRM, en 4 gestes » en haut, « Le chantier, du début à la fin » en 8 étapes chiffrées ; cachés pendant qu'un formulaire est rempli.
- **Nos poseurs** (remplace « Tournées de Loan ») : `client/src/pages/NosPoseurs.tsx`, `client/src/lib/poseurs.ts`, `client/src/components/CartePoseurs.tsx` (MapLibre, sans clé ; `leaflet` retiré ; contours dans `client/public/data/departements.json`). Page vide au départ, poseurs à ajouter (Loan déjà là), clients ajoutés depuis Pac Pac, PRAIMY, à la main ou Excel, puis poseur + semaine ; « Organiser pour moi » ; « Fixer la date » écrit `datePose`, « Pose programmée » et le poseur si la case est vide. Données : `crm_boards/poseurs_planning` ; l'ancien plan reste dans `crm_boards/tournees_loan`, plus lu.
- Vérifié : tsc 0 erreur, build OK, 64 tests ; aperçu avec fiches fictives (1440, 1920 px, iPhone, sombre) : parcours complet, aucune erreur, rien ne déborde ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19). Non vérifié d'ici : Twilio réel (aucun SMS envoyé), plan des rues en zoomant (OpenStreetMap bloqué ici), chargement complet des fonctions serveur.
- Statut : « Mets les trois en ligne » de Jonas du 23/12, PR 539, version `7c6f2dd`, déploiement n° 658 réussi (64 tests, `parrainageSms` créée).

### 2026-12-23 — Carte des poseurs jusqu'à la maison, application du poseur

- Demande de Jonas (tourner la carte, zoomer très précisément, une application pour le poseur avec son lien et un bouton pour voir ce qu'il voit).
- **Carte** (`client/src/components/CartePoseurs.tsx`) : boutons zoom, tourner, « Faire tourner », 3D / à plat, relief, plan / vue du ciel, tout voir, plein écran ; recherche d'une ville ou d'une adresse ; « Voir la maison ». Sources gratuites sans clé : IGN Géoplateforme (plan, photos aériennes, adresses), OpenFreeMap (bâtiments), Terrain Tiles (relief). `client/src/lib/adresses.ts` : position exacte d'une adresse (seule l'adresse est envoyée, jamais le nom).
- **Application du poseur** : `ip5energie.fr/poseur#<jeton>` (`client/src/pages/EspacePoseur.tsx`, noindex, `robots.txt`) : ses poses, appeler, y aller, message de l'équipe, PDF de la pré-visite, carte, « En route / Arrivé / Pose terminée » (note dans la fiche ; l'étape du dossier ne change pas). Jamais de prix, marge ni note interne.
- **Dans « Nos poseurs »** : bouton « Application du poseur » (`client/src/components/ApercuPoseur.tsx`) : aperçu dans un téléphone, lien à envoyer par WhatsApp ou à copier, « Changer le lien » coupe l'ancien. Crayon d'une pose : adresse exacte et message pour le poseur.
- **Serveur** : `functions/poseurApp.js` (+ test, lancé avant chaque déploiement) : `poseurLien` (équipe) et `poseurPlan` (application). Jetons dans `crm_poseurs_acces` et `crm_poseurs` (serveur seulement). Le programme est écrit dans `crm_boards/poseurs_planning` (`programme`, `suivi`) quand la page « Nos poseurs » est ouverte.
- Réseau de la session : data.geopf.fr et tiles.openfreemap.org ajoutés (accord de Jonas).
- Vérifié : 67 tests, tsc 0 erreur, build OK ; aperçu ordinateur et iPhone avec clients fictifs et vraies cartes (Aix, Briançon), plein écran, aucun débordement ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19). Non vérifié d'ici : le vrai serveur (lien réel) et la fluidité sur un vrai téléphone.
- Statut : « Oui, dans cet ordre » de Jonas du 23/12, PR 540, version `a9c1141`, déploiement n° 659 réussi (67 tests, `poseurLien` et `poseurPlan` créées). Ensuite : déplacement du projet dans un dépôt privé (dépôt à créer par Jonas).

### 2026-12-14 — Article « Pompe à chaleur : ce que change la nouvelle prime CEE depuis le 11 décembre »

- Tâche du lundi. `client/src/pages/articles-data.ts` (article du 14/12, rubrique Aides & subventions, slug `pompe-a-chaleur-nouveau-coup-de-pouce-cee-decembre-2026`) et `client/public/images/articles/pompe-a-chaleur-nouveau-coup-de-pouce-cee-decembre-2026.jpg` (photo IP5 recadrée en 16:9, en attendant une photo choisie par Jonas). Arrêté du 8/12/2026 (JO du 10/12), conditions (engagement à partir du 11/12, pas de dossier MaPrimeRénov' pour la même PAC avant le 1/1/2027 sauf refus), budget Anah du 9/12. Aucun montant d'aide, sources citées, fin vers le simulateur et le 07 49 52 52 67.
- Vérifié : `npx tsc --noEmit` 0 erreur, `npx vite build` OK, capture locale de la page (aucune erreur).
- Statut : « Mets le message en ligne » de Jonas du 28/12, PR 603, version `7b7d3db`, déploiement n° 722 réussi, message relu sur le vrai site avec l'accès démo. À confirmer avec PRAIMY : « jusqu'à 100 % » avec la prime CEE seule.

### 2026-12-21 — Article « DPE : l'électricité mieux notée au 1er janvier 2027 »

- Tâche du lundi. `client/src/pages/articles-data.ts` (article du 21/12, rubrique Actualités, slug `dpe-2027-electricite-mieux-notee-pompe-a-chaleur`) et `client/public/images/articles/dpe-2027-electricite-mieux-notee-pompe-a-chaleur.jpg` (photo IP5 du tableau électrique recadrée en 16:9, en attendant une photo choisie par Jonas). Coefficient de l'électricité du DPE 2,3 → 1,9 (1/1/2026, ecologie.gouv.fr) → 1,7 (1/1/2027, service-public.fr), seuils inchangés, calendrier de location G / F / E (loi Climat et résilience). Aucun montant d'aide, sources citées, fin vers le simulateur et le 07 49 52 52 67.
- Vérifié : `npx tsc --noEmit` 0 erreur, `npx vite build` OK, capture locale de la page (aucune erreur).
- Le 21/12, GitHub Actions est désactivé sur le dépôt (« Actions has been disabled for this repository ») : la veille du soir (`publier-actu.yml`) et les déploiements ne peuvent pas partir tant qu'il n'est pas réactivé.
- Statut : branche seulement, en attente du go de Jonas (avec l'article du 14/12).

### 2026-12-23 — Audit de l'espace pro : 7 corrections (préparées, pas en ligne)

- Demande de Jonas (« prépare toutes les corrections, sans mettre en ligne »).
- **Barème par date de devis** : `baremeOf` dans `client/src/lib/chantiers.ts`, seule règle pour le calendrier, Pub Meta, Dossiers PRAIMY et « Nos poseurs ». Devis signé depuis le 11/12/2026 : barème 2027 (CEE seules, on n'attend plus MaPrimeRénov'). Avant, ou dossier MaPrimeRénov' déjà déposé / reçu : ancien barème. Date lue dans le nouveau champ « Devis signé le » (`fields.dateSignature`, fiche du calendrier), sinon date de l'étiquette « Signé », sinon arrivée de la fiche ; pas encore signé : 2027. CEE 2027 = `primeCee` de la fiche, sinon **estimation** du simulateur (réglages d'origine), moins frais Praimy et fourni-posé. Le minimum de 2 500 € reste. À confirmer avec le délégataire.
- **Nos poseurs** (`tourneesLoan.ts`, `NosPoseurs.tsx`, `Chantiers.tsx`) : marge au bon barème ; date de signature modifiable au crayon pour un client sans fiche.
- **Marges PRAIMY** : s'ouvre toujours sur « Barème 2027 », l'ancien à un clic.
- **Ancien « Devis PAC »** (`#devis`) et `MargesPremi` retirés de `OutilDevis.tsx` (environ 670 lignes).
- **Page en panne** : `ErrorBoundary` avec `page` dans `AdminShell.tsx` : message dans la page seulement, menu et autres pages utilisables.
- **Téléphone** : titres de page en entier (bouton « i » et état des mails cachés sur téléphone, sauf erreur de la boîte mail) ; dates de Pub Meta dans l'écran.
- **Dossier RGE** : note du Kbis mise à jour (appeler le greffe) ; notes périmées de la décennale, de la RC pro et de l'URSSAF retirées.
- Vérifié : tsc 0 erreur, build OK, 67 tests ; 13 cas de barème ; 19 adresses du CRM à 1440, 1920 px et iPhone (aucun titre coupé, rien ne déborde ; seule erreur : Documents, due aux fausses données) ; panne simulée ; marge des poseurs avant / après ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : les vraies fiches.
- Statut : « go mets tout en ligne » de Jonas du 23/12, PR 541, version `36959c7`, déploiement n° 660 réussi, avec les articles du 14/12 et du 21/12. Vérifié en ligne : les 2 articles, /pac et la connexion du CRM s'ouvrent sans erreur ; nouveaux textes présents dans les fichiers publiés.

### 2026-12-24 — Simulateur sur téléphone : plus de rectangle derrière la maison

- Remarque de Jonas (capture de l'accueil) : un rectangle plus clair derrière la maison et l'immeuble s'arrêtait net, alors que le quadrillage continuait. Cause : sur l'accueil et /solaire, le simulateur est en version « verre » (`glass`), dont le voile blanc (`GLASS_CSS`) restait derrière l'en-tête et le dessin. /pac n'était pas touchée.
- `client/src/pages/ip5-sections.tsx` (`GLASS_CSS`, téléphone seulement) : voile retiré, simulateur d'un bord à l'autre de l'écran, boutons et champs avec un fond plein (le quadrillage ne passe plus derrière le texte), « Retour » en bleu clair (illisible avant en mode clair). `client/src/components/IsometricStepScenes.tsx` : la carte du département s'estompe en haut et en bas (toutes les pages).
- Vérifié : tsc 0 erreur, build OK, 67 tests ; accueil et /solaire, toutes les étapes jusqu'aux coordonnées, clair et sombre à 412 px (aucune demande envoyée), premières étapes à 360 px ; ordinateur 1440 px inchangé sauf la carte ; /pac clair et sombre ; aucune erreur, rien ne déborde. Écran du résultat non revu. Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « go » de Jonas du 24/12, PR 542, version `f5e348b`, déploiement n° 661 réussi.

### 2026-12-24 — CRM relié partout, bulles plus rapides, pages Automatismes, Paramètres et Archives

- Demande de Jonas. **Un client s'ouvre depuis n'importe quelle page** : `client/src/lib/ficheClient.ts` (`ouvrirClient`, `allerPage`, `lieuxDe`), `components/ClientHote.tsx` (une seule fiche et une seule bulle pour tout le CRM, par-dessus la page ; charge les étiquettes et colonnes de Pac Pac si la page n'a pas de tableau ; un client d'un autre tableau s'ouvre sur le sien), `components/NomClient.tsx` (nom cliquable, bulle, pastilles « où est ce client »), `components/RechercheClient.tsx` (recherche en haut de toutes les pages, Ctrl + K). Noms cliquables dans Dossiers PRAIMY, Suivi des poses, Parrainage, Pub Meta, Équipe & leads, Documents, Terrain.
- **Bulles** (`pages/LeadChat.tsx`) : 40 derniers messages puis « Voir plus ancien », changements regroupés, zone d'écriture séparée, boutons Appeler / WhatsApp / SMS / Mail / Fiche. Banc (2 500 fiches fictives, 120 notes, processeur ÷4) : bulle visible 505 → 331 ms, en place 951 → 534 ms, frappe 92 → 17 ms.
- **Automatismes** : page (`pages/Automatismes.tsx`, remplace la fenêtre `AutomatismesBouton.tsx`), onglets, recherche, dernier passage et « en retard » (`crm_automatismes/passages`, écrit par `estActif` dans `functions/automatismes.js`, au plus une fois par 10 min). Seul Jonas modifie. Le dernier passage ne s'affiche qu'après la mise en ligne, au premier passage de chaque tâche.
- **Paramètres** (`pages/Parametres.tsx`) : profil, clair / sombre, menu, vue de Pac Pac, notifications, équipe et accès, automatismes, boîte mail. **Archives** (`pages/Archives.tsx`) : anciens clients (« Remettre dans… »), corbeille, doublons, et pour Jonas colonnes de Pac Pac et Monday. Les deux en bas du menu.
- **Boîte mail** : GitHub ne lançait la lecture que 3 fois par jour environ au lieu de toutes les 15 min. Nouvelle fonction `syncMailboxProgramme` (`functions/crmMail.js`), horaire retiré de `sync-mailbox.yml`. Même limite pour les étapes Praimy (pas changé, texte corrigé en « Plusieurs fois par jour »).
- Fiche : bouton « Bulle », avertissement « même clé » corrigé. Voile derrière les fenêtres plus léger.
- Vérifié : tsc 0 erreur, build OK, 68 tests, chargement de `functions/index.js` ; 19 adresses et les 3 nouvelles pages à 1440, 1920 px et iPhone (rien ne déborde ; seule erreur : Documents, due aux fausses données) ; recherche, fiche, bulle, pastilles, autre tableau, lien direct, message envoyé, remise d'un ancien client, interrupteur, idée, sombre ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : les vraies fiches et la lecture réelle de la boîte mail.
- Statut : « Ok top » de Jonas du 24/12, PR 543, version `f585889`, déploiement n° 662 réussi. Vérifié en ligne : /pac (phrase, 33000 → Gironde), accueil, /solaire et connexion du CRM sans erreur ; nouvelles pages du CRM publiées (non ouvertes avec un vrai compte).

### 2026-12-24 — /pac : promesse au premier écran, code postal, réponses « radiateurs »

- « oui prépare les trois changements » de Jonas, après la lecture du parcours du 17 au 24/12 (455 visites, 57 choix du chauffage, 21 arrivées au département, 14 ensuite, 8 demandes).
- **Premier écran, téléphone** (`CampagnePAC.tsx`, `index.css` `.ip5-promesse`) : le titre de la page (test A / B, ou celui du département) devient visible au-dessus de la maison, dans le même ciel, avec « Pose par un artisan RGE QualiPAC » (l'étoile du titre renvoie à une petite ligne sous « Qui sommes-nous ? » ; Jonas, 24/12 : pas de « sous conditions » en haut, pas « entreprise familiale », parler du RGE ; IP5 n'est pas encore RGE elle-même, donc pas « Certifié RGE » ici). « Un clic pour estimer vos aides » retiré sur téléphone pour garder la place. Avant, le titre était caché sur téléphone : le test A / B n'y mesurait rien. Ordinateur inchangé.
- **Code postal** (`ip5-sections.tsx`, `CodePostal` remplace `DepartementCombo`, toutes les pages du simulateur) : clavier à chiffres, 5 chiffres → département trouvé et case validée ; 2 chiffres ou un nom marchent toujours ; code inconnu signalé ; Corse 2A / 2B comme le serveur. `postalCode` est rempli dans la demande (champ déjà existant, vide depuis le 16/12), `department` garde le même format.
- **Radiateurs** (serveur, `compterEtape`) : `radiateurs_oui|non|nsp` acceptés (refusés avant). `RentaMeta.tsx`, onglet « Page /pac » : ces réponses affichées, chiffres de /pac seulement (sans l'accueil), noms des étapes corrigés (« Coordonnées » en dernier, puis « Demande envoyée »).
- Vérifié : tsc 0 erreur, build OK, 68 tests. Premier écran à 360 × 740, 390 × 664, 412 × 740 (clair et sombre), 430 × 830 : tout visible sans défiler. 13 saisies de code postal ; parcours complet jusqu'au résultat avec une fausse base (une demande, 33000 et 33 - Gironde) ; accueil et /solaire en sombre ; ordinateur 1440 px ; Pub Meta à 1440, 1920 px et iPhone ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30) ; aucune erreur. Non vérifié : le vrai serveur du compteur (seulement sa règle).
- Statut : « Ok top » de Jonas du 24/12, PR 543, version `f585889`, déploiement n° 662 réussi. Vérifié en ligne : /pac (phrase, 33000 → Gironde), accueil, /solaire et connexion du CRM sans erreur ; nouvelles pages du CRM publiées (non ouvertes avec un vrai compte).
- Idées proposées à Jonas en maquettes (rien de fait) : 1) fioul et gaz en grand au premier écran, 2) « Plus que 3 questions », 3) résultat affiché avant le téléphone, 4) reprendre une simulation commencée.

### 2026-12-24 — Simulateur : les 4 idées des maquettes (préparé, pas en ligne)

- Demande de Jonas : mettre en place les 4 maquettes, garder l'électrique (radiateurs à eau : ils peuvent aussi).
- **Premier écran de /pac, téléphone** (`CampagnePAC.tsx`) : Fioul et Gaz en grand, « Électrique · radiateurs à eau » et « Autre · bois, propane… » juste dessous ; « Résultat en 1 minute, sans inscription pour commencer ».
- **« Plus que N questions »** (`ip5-sections.tsx`, `questionsRestantes`) : à partir du code postal (4, 3, 2, dernière) ; bandeau sur téléphone, pastille de l'en-tête sur ordinateur.
- **Résultat avant le téléphone** (`apercu`, même calcul que l'écran final), puis prénom et téléphone seulement : plus de nom de famille. Textes à part pour Rose, H3, locataire, électrique avec radiateurs à eau. « Radiateurs à eau : oui / ne sait pas » ajouté au « Résultat affiché » de la demande.
- **Reprendre** (/pac seulement) : premières réponses gardées 14 jours sur l'appareil du visiteur (`ip5-simu-reprise`), jamais les coordonnées, le foyer ni les revenus ; effacé après l'envoi ou « Recommencer du début ».
- Défaut corrigé : à la question du code postal, sur téléphone, le dessin de la carte passait par-dessus « Retour », qui ne réagissait pas.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; parcours complets avec une fausse base (360 × 740, 390 × 664 sombre, 412 × 740, 430 × 830, ordinateur 1440 px), une seule demande à chaque fois ; électrique, Violet, Rose, H3, locataire ; reprise, retours, recommencer ; accueil et /solaire ; règles Firestore lues (`ip5_leads` : création libre, prénom seul accepté) ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- À confirmer avec Jonas : les restes à charge affichés (`RESTE_A_CHARGE`) datent de l'ancien barème (MaPrimeRénov' + CEE), pas de celui du 11/12.
- Même jour, retour de Jonas (capture de son téléphone) : titre du premier écran plus haut et plus gros (17 → 21 px au plus, selon la largeur), plus d'espace avant la maison, étoile toute petite en exposant (`.ip5-promesse`, `.ip5-asterisque` dans `index.css`). Vérifié : tsc 0 erreur, build OK, 360 × 740, 390 × 664, 412 × 740 (clair et sombre), 430 × 830, les deux titres du test A / B sur deux lignes, tout visible sans défiler sur /pac.
- Même jour, retour de Jonas : le titre cachait le sol 3D. Le quadrillage monte maintenant derrière le titre jusqu'à l'en-tête, le texte est posé par-dessus (`solHaut` dans `IsometricHouseIllustration.tsx`, `index.css`). Les autres étapes ne changent pas. Mêmes vérifications, Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30).
- Statut : « oui » de Jonas du 24/12, PR 544, version `c443b9d`, déploiement n° 663 réussi. Vérifié en ligne, sans envoyer de demande : titre, « Plus que 4 questions », résultat avant le téléphone, « Bon retour », accueil, /solaire et connexion du CRM sans erreur. À comparer le 31/12 : part des visiteurs de /pac qui choisissent leur chauffage (avant : 57 sur 455, du 17 au 24/12).

### 2026-12-24 — /pac : clé juste devant la porte, question plus rapide (préparé, pas en ligne) ; restes à charge vérifiés

- Demande de Jonas (« trop long, la clé tout proche de la porte »). `client/src/components/IsometricStepScenes.tsx` : la clé attend juste devant la serrure, dans l'axe, à toutes les réponses ; `client/src/pages/ip5-sections.tsx` : `DELAI_ANIMATION.ownerStatus` 1 550 → 850 ms.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; question suivante après 0,87 s (3 réponses, 360, 412 clair et sombre, ordinateur 1440 px), parcours complet 390 × 664 (fausse base, une demande), images de l'animation ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- **Restes à charge** (`RESTE_A_CHARGE`, rien modifié) : l'arrêté du 8/12/2026 fixe des volumes (kWh cumac), pas des euros ; 8 sites professionnels concordent avec le barème 2027 du CRM, texte officiel non lisible d'ici. La prime dépend du prix du MWh cumac payé par le délégataire : 13 / 7 € dans les réglages d'origine du CRM, 10 à 11,5 / 7 à 7,8 € dans les prix publiés. À confirmer avec Praimy avant de changer les montants.
- Même jour, « oui mets la clé en ligne et remplace les montants » (Jonas) : plus aucun montant de reste à charge dans le simulateur (`RESTE_A_CHARGE` retiré ; résultats « zero » et « rac » réunis en « aides » dans `ip5-sections.tsx`). Bleu, Jaune et Violet voient « Vous avez droit aux aides* » et « Votre reste à charge exact, calculé avec un conseiller », avant le téléphone et sur l'écran final (prime CEE seule citée). Résumé dans la fiche : « droit aux aides annoncé, reste à charge à calculer avec le conseiller ». Rose, H3, locataire et cas à étudier inchangés.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; parcours complets 360 × 740, 390 × 664 sombre, 412 × 740, ordinateur 1440 et 1920 px, 4 profils (fausse base) ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- Reste à corriger avec l'accord de Jonas : textes du site qui citent encore MaPrimeRénov', et la question fréquente de /pac « parfois quelques centaines d'euros ».
- Statut : go de Jonas du 24/12, PR 545, version `a3d6e37`, déploiement n° 664 réussi. Vérifié en ligne, sans envoyer de demande : résultat sans montant, accueil, /solaire et connexion du CRM sans erreur.

### 2026-12-24 — Textes MaPrimeRénov' du site corrigés (préparé, pas en ligne)

- Demande de Jonas. Demandes « par geste » fermées depuis le 9/12/2026 (ToutSurMesFinances, Solteo, Hellio ; texte officiel non lu) : le site ne promet plus MaPrimeRénov' pour un équipement seul, l'aide citée est la prime CEE. Pages : accueil, /pac et départements, /pompe-a-chaleur et villes, /aides (carte MaPrimeRénov' « rénovation d'ampleur seulement » en dernier, nouvelle question), /solaire (« à partir de 0 € » retiré), /contact, simulateur, assistant du site, espace artisan. Logo MaPrimeRénov' retiré.
- Aussi : descriptions Google (`client/index.html`, `scripts/generate-og-pages.mjs`), images de partage `og/simulateur.jpg` et `og/aides.jpg`, note du mail de bienvenue (`functions/bienvenue.js`), consignes de l'assistant du CRM (`relanceIA.js`), suivi client (`clientSpace`), modèle du mail LED (`index.js`).
- Anciens articles non réécrits : encadré « Les règles ont changé depuis cet article » en haut de ceux d'avant le 9/12 qui citent MaPrimeRénov' (`Articles.tsx`).
- Non modifié, à décider par Jonas : « jusqu'à 100 % » (titres de l'accueil, /pac, /aides, villes), « sans avancer d'argent », bandeau « avant le 31 décembre » (ordinateur), « certifié RGE QualiPAC » sur plusieurs pages alors qu'IP5 ne l'est pas encore. CRM interne non touché.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; 12 pages à 390, 1440 et 1920 px (aucune erreur, rien ne déborde) ; parcours du simulateur ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30). Aucun mail envoyé.
- Statut : « oui mets tout en ligne et change les trois phrase » de Jonas du 24/12, PR 546, version `ea08b3a`, déploiement n° 665 réussi.

### 2026-12-24 — Simulateur sur téléphone : département choisi du doigt, sans clavier (préparé, pas en ligne)

- Demande de Jonas (capture de l'étape « Où se trouve votre maison ? »). `client/src/pages/ip5-sections.tsx` (`REGIONS`, `ChoixDepartement`) : 12 régions en boutons, puis les départements de la région ; toucher le département passe tout seul à la suite (0,7 s). « Taper mon code postal » garde l'ancienne case ; « Changer de région » ; « Retour » (page et téléphone) revient d'abord aux régions. Ordinateur inchangé (code postal). Toutes les pages du simulateur.
- Conséquence : sans code postal tapé, la demande contient seulement le département (`postalCode` vide, comme avant le 24/12) : la ville est à demander au téléphone.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; 96 départements dans 12 régions, aucun nom coupé à 360 px, tout tient sans défiler ; parcours complets 360 × 740, 390 × 664 sombre, 412 × 740, 430 × 830, ordinateur 1440 px ; accueil et /solaire ; 1920 px ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- Même jour, doute de Jonas (« les Français et ce qu'ils savent ») : première question = **numéro de département** (`NumeroDepartement`), 10 gros chiffres dans la page, 2 touches, le nom s'affiche puis la suite arrive seule ; chiffres impossibles grisés ; 20 → choix entre les deux Corses ; un code postal tapé en entier ne répond pas à la question suivante. La liste par région reste derrière « Chercher par région » (remplace le lien du code postal). Mêmes vérifications refaites (4 téléphones, accueil, /solaire, ordinateur, retours, Pac Pac), aucune erreur.
- Statut : « oui mets tout en ligne et change les trois phrase » de Jonas du 24/12, PR 546, version `ea08b3a`, déploiement n° 665 réussi.

### 2026-12-24 — Trois phrases changées partout sur le site (go de Jonas)

- « Jusqu'à 100 % d'aides » → « prime déduite du devis » (accueil, /pac et départements, villes, /aides, messages du locataire, espace client, mails de bienvenue et LED, descriptions Google). Titre A du test de /pac changé ce jour : ne pas comparer ses chiffres avec ceux d'avant. « Sans avancer d'argent » (titre B) gardé.
- « Certifié RGE QualiPAC » à propos d'IP5 → « Pose par un artisan RGE QualiPAC » (site, assistant du site avec consigne de ne jamais dire le contraire, images de partage).
- Bandeau « avant le 31 décembre » (`Bandeau31`) supprimé.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; 12 pages à 390, 1440 et 1920 px ; premier écran de /pac avec les deux titres sur 4 téléphones ; parcours complets ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- Statut : go de Jonas du 24/12, PR 546, version `ea08b3a`, déploiement n° 665 réussi. Hors code : les pubs Meta et le formulaire Facebook peuvent encore dire « 100 % » ou « 31 décembre » (à vérifier par Jonas).

### 2026-12-24 — Simulateur : « Passer cette question » (préparé, pas en ligne)

- Version courte (4 questions) préparée puis refusée par Jonas : il garde toutes les questions, mais on doit pouvoir continuer sans répondre à celles qui ne sont pas indispensables.
- `client/src/pages/ip5-sections.tsx` (toutes les pages du simulateur) : lien « Passer cette question » en haut à droite (toujours visible, téléphone et ordinateur) sur la surface, le foyer, les revenus et le délai. Foyer passé → les revenus sont passés aussi (les tranches dépendent du foyer). Chauffage, logement, statut et département restent obligatoires.
- Réponse passée : rien d'inventé dans la fiche (surface absente, autres champs vides). Sans revenus : nouveau résultat « Une prime est possible, son montant dépend de vos revenus » (fiche : « prime possible, revenus non donnés : à demander au téléphone »).
- Aussi : écran d'attente « Calcul en cours » retiré, animations un peu plus courtes, ancien code des coordonnées en cours de route retiré. `CampagnePAC.tsx` : la reprise n'affiche pas une surface passée.
- Chiffres (visiteurs de la pub, 9 au 15/12 et 17 au 24/12) : la surface fait partir 7 personnes sur 53. Reste à surveiller : 25 sur 57 s'arrêtent juste après le chauffage.
- Vérifié : tsc 0 erreur, build OK, 68 tests ; parcours complets avec et sans réponses sur 360 × 740, 390 × 664, 412 × 740, 430 × 830 et ordinateur (fausse base) ; locataire, électrique, Rose, reprise, retours, accueil sombre ; Pac Pac Tableau (vert 7, orange 5) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « ok » de Jonas du 24/12, PR 547, version `b794ac2`, déploiement n° 666 réussi. Vérifié en ligne sans envoyer de demande.

### 2026-12-24 — Mail « Nouveau lead » : « Pas répondu » en rouge, département corrigé (préparé, pas en ligne)

- Demande de Jonas. `functions/mailEquipe.js` (`htmlLead`) : pour une demande du simulateur, revenus, surface, foyer et échéance sans réponse affichent l'étiquette rouge « Pas répondu ». Rien de changé pour les demandes de rappel et les leads Facebook.
- Défaut corrigé (`functions/metaLeadResume.js`) : sans code postal, le simulateur envoie « 59 - Nord », que le mail lisait mal (« 59 - NORD · ? ») ; l'alerte zone H3 ne sortait pas non plus. La fiche du CRM n'était pas touchée.
- Vérifié : 70 tests (2 nouveaux), aperçu du mail à 390 et 320 px sans débordement. Aucun mail envoyé. Client non modifié.
- Statut : « oui go mets le mail en ligne » de Jonas du 24/12, PR 548, version `e7ae81c`, déploiement n° 667 réussi. À voir en vrai au prochain lead du simulateur.

### 2026-12-24 — /pac sur téléphone : style modernisé, écran qui ne bouge plus (préparé, pas en ligne)

- Maquette validée par Jonas (« Go »), d'après sa demande : garder notre simulation et notre style, en plus moderne, et que rien ne monte ni ne descende entre les questions.
- `client/src/pac-moderne.css` (nouveau) : tout le style, limité à `html.ip5-mod` (posé par `CampagnePAC.tsx`, /pac et pages départements, téléphone seulement). `html.ip5-question` : pendant les questions, le simulateur occupe exactement l'écran, la page ne défile pas ; dessin, titre et réponses à la même hauteur partout. Clair et sombre.
- `ip5-sections.tsx` (`Simulator`, option `fixe`, /pac seulement) : « Plus que N questions » posé sur le dessin, résultat à la place du titre sur l'écran des coordonnées, plus de remontée automatique de la page. Titres raccourcis sur téléphone (« Maison ou appartement ? », « Combien de personnes ? », « Vos revenus de l'année ? »…), longs sur ordinateur.
- Dessins : maison à la même place et à la même taille à toutes les questions (surface comprise, avec un panneau « 100 m² ») ; dessin ajouté aux écrans des radiateurs ; plan du département sombre en mode sombre.
- Changent aussi un peu ailleurs : la maison de la question « logement » et les titres courts sur téléphone (accueil, /solaire, pages villes) ; le panneau de surface sur /pac ordinateur.
- Vérifié sur le site compilé (faux Firebase, aucune demande envoyée) : parcours complets 360 × 740, 390 × 664 sombre, 412 × 740, 430 × 830 sombre, positions identiques à chaque question, rien ne défile ni ne déborde ; les deux titres du test A / B, page département, radiateurs, rappel, reprise, menu, retour du téléphone ; accueil, /solaire, page ville ; ordinateur 1440 et 1920 px ; tsc 0 erreur, build OK, 70 tests ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPhone (Safari).
- Statut : « oui mets la simulation en ligne » de Jonas du 24/12, PR 549, version `64890d9`, déploiement n° 668 réussi. Vérifié en ligne sans envoyer de demande.

### 2026-12-24 — Simulateur : la maison grandit de nouveau, clavier, petits téléphones (préparé, pas en ligne)

- Remarque de Jonas (« la maison ne s'agrandit plus ») : depuis la PR 549, elle ne changeait plus qu'à 80, 115 et 155 m², sans grandir entre les deux. `IsometricStepScenes.tsx` (`tailleMaison`) : croissance continue de 30 à 250 m² depuis le sol, taille gardée dans toutes les questions suivantes. « Vous êtes… ? » reste à la taille normale (la clé est posée sur la porte).
- Clavier (`CampagnePAC.tsx`, `pac-moderne.css`, classe `ip5-saisie`) : dès qu'on touche une case sur /pac au téléphone, le menu et le dessin se replient, les cases et « Confirmer mes aides » remontent (bas du bouton à 329 px au lieu de 590 sur 390 × 664). Rien ne rebouge à la fermeture du clavier.
- Petits téléphones (`ip5-sections.tsx`, `reprendreEnHaut`) : chaque question s'ouvre en haut, même si la précédente avait défilé.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; maison à 8 surfaces, même taille aux 5 écrans suivants (téléphone clair et sombre, 1440 et 1920 px) ; saisie, alerte du numéro, retour et rappel sur 5 téléphones ; accueil et /solaire en entier ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19), aucune erreur. Non vérifié d'ici : le vrai clavier d'un téléphone.
- Même jour, demande de Jonas (« le orange plus jovial ») : `pac-moderne.css`, orange plus vif et ensoleillé sur /pac au téléphone (boutons `#ffbe2e` → `#ff8a00`, barre, contour de la réponse, lueur du fond), icône Fioul plus claire. Aperçu clair et sombre, aucune erreur.
- Statut : « oui mets tout en ligne » de Jonas du 24/12, PR 550, version `1bb966b`, déploiement n° 669. Contrôlé sur le vrai site sans envoyer de demande.

### 2026-12-24 — Simulateur : repère qui vole, panneau « m² » retiré (préparé, pas en ligne)

- Demandes de Jonas (captures de son téléphone). `client/src/components/IsometricStepScenes.tsx` : à « Où se trouve votre maison ? », le repère rouge flotte au-dessus de la maison sans pointillés, son ombre sur le toit suit le mouvement, petit saut quand le département est trouvé ; il reste nettement au-dessus du toit, même pour les plus grandes maisons (« faut que ça soit plus haut », Jonas). Pour lui laisser la place, « Plus que N questions » passe à droite sur /pac ; sur ordinateur et sur l'accueil, le dessin recule un peu pour les grandes maisons. À la surface, le petit panneau blanc avec l'échelle jaune est supprimé.
- `client/src/pac-moderne.css` : « Continuer → » du département au même orange que les autres boutons.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; maisons de 40 à 240 m², clair et sombre, /pac et accueil, parcours sur 5 téléphones et ordinateur, aucune erreur ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19).
- Statut : « oui mets le simulateur en ligne » de Jonas du 24/12, PR 551, version `0e9402c`, déploiement n° 670. Contrôlé sur le vrai site sans envoyer de demande.

### 2026-12-24 — /pac sur téléphone : premier écran « maison ou appartement + chauffage », pelouse (essai, pas validé)

- Demandes de Jonas : titre du haut retiré, dessin plus grand, maison ou appartement choisi avec le chauffage dès le premier écran ; la grande maison ne rentre plus dans l'arbre ; un peu de pelouse autour.
- `CampagnePAC.tsx`, `ip5-sections.tsx` (`initialLogement` : la question du logement n'est pas reposée si elle a été répondue), `pac-moderne.css`, `index.css` ; `IsometricHouseIllustration.tsx` et `IsometricStepScenes.tsx` (`Pelouse`, `Allee`, jardin qui s'écarte ; pas de pelouse sur la carte du département). Le test A / B du titre ne mesure plus rien sur téléphone. Ordinateur : seuls les dessins changent.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; parcours et retours sur 6 tailles d'écran, accueil, /solaire, ordinateur ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19), aucune erreur. Sur 320 × 568, il faut défiler un peu.
- Statut : Jonas a répondu « Nan nan » pendant le travail ; en attente de savoir ce qui ne va pas. Branche seulement, ni PR ni mise en ligne.

### 2026-12-24 — /pac sur téléphone : version retenue du premier écran (remplace l'essai ci-dessus)

- Retours de Jonas : d'abord le chauffage, puis maison ou appartement comme avant (`initialLogement` retiré) ; maison seule en grand à la place du titre ; pompe à chaleur collée au mur, ventilateur face à nous, hélice qui tourne (`UnitePAC`) ; vrais cadres de fenêtre (`CadreFenetre`) ; buissons retirés ; pelouse, clôture et fleurs gardées ; plus de vide sous les choix.
- « Être rappelé(e) » retiré du premier écran sur téléphone. Bandeau fixe en bas (`.ip5-bandeau`, /pac et départements, premier écran seulement, même en descendant) : WhatsApp (message déjà écrit qui dit que la personne vient du site, toujours le 07) et Appeler (06 de Carole). Absent pendant les questions et sur ordinateur (formulaire de rappel toujours sur ordinateur).
- Vérifié : tsc 0 erreur, build OK, 70 tests ; parcours sur 6 tailles d'écran, accueil, /solaire, ordinateur ; Pac Pac Tableau (vert 2), Liste (vert 21, orange 19), aucune erreur.
- Statut : « oui mets en ligne avec le bandeau » de Jonas du 24/12, PR 552, version `bfff9e1`, déploiement n° 671. Contrôlé sur le vrai site sans envoyer de demande.

### 2026-12-24 — Accueil sur téléphone au style de /pac, nouvelle barre WhatsApp / Appeler

- Maquette validée par Jonas (« oui prépare l'accueil et la barre de /pac, sans mettre en ligne »). Son choix : l'accueil d'abord, la simulation seulement quand on touche le bouton orange.
- `client/src/pages/AccueilTel.tsx` et `client/src/accueil-moderne.css` (nouveaux, moins de 1 024 px) : titre, maison 3D, « Estimer mes aides », puis chiffres en couleur (plus de texte noir sur orange), 4 étapes, 3 pages, vidéos à faire glisser. Page de 4 250 px au lieu de 7 300. `IP5Energie.tsx` choisit téléphone ou ordinateur ; l'ordinateur ne change pas.
- La simulation est celle de /pac en plein écran (`QuickStart`, option `onQuitter`), source `simulateur-landing` inchangée ; elle commence donc par le chauffage et demande toujours « Pompe à chaleur / Panneaux solaires / Les deux ». Sans radiateurs à eau : lien « Voir le chauffe-eau solaire ». Les liens `/#simulateur` des autres pages l'ouvrent directement. « Retour » (page et téléphone) ramène à l'accueil.
- Barre du bas (`BarreContact`, `.ip5-bandeau` dans `pac-moderne.css`), /pac et accueil : capsule qui flotte, petites icônes de couleur.
- `scripts/generate-og-pages.mjs` : la photo d'ordinateur de l'accueil n'est plus préchargée sur téléphone.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; accueil et parcours complet sur 360 × 740, 390 × 664 sombre, 412 × 740, 430 × 830 sombre (faux Firebase, aucune demande envoyée) ; /pac, page département, page ville, /solaire, /aides, /contact ; ordinateur 1440 et 1920 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPhone.
- Statut : « oui mets en ligne l'accueil et la barre » de Jonas du 24/12, PR 553, version `f073fc2`, déploiement n° 672 réussi. Contrôlé sur le vrai site sans envoyer de demande.

### 2026-12-24 — Les autres pages du site au style de l'accueil, sur téléphone

- Demande de Jonas (« applique le même style moderne aux autres pages »). Téléphone seulement (moins de 1 024 px) : pompes à chaleur, villes, aides, réalisations, solaire, contact, conseils et articles, mentions légales et confidentialité. Ordinateur inchangé.
- `client/src/pages/style-tel.tsx` et `client/src/site-moderne.css` (nouveaux) : blocs communs (haut de page avec bouton orange, gages, étapes) et style limité à `html.ip5-site`. `AccueilTel.tsx` utilise ces blocs, rendu inchangé. Haut de page clair, chiffres en couleur, plus de grands bandeaux bleu nuit, marques à faire glisser, une ligne par article. Capsule WhatsApp / Appeler partout, sauf contact et pages légales.
- Villes et /solaire : la simulation s'ouvre en plein écran avec le bouton orange, comme sur l'accueil ; sources des demandes inchangées (`landing-pac-<ville>`, `landing-solaire-insta`).
- `RentaMeta.tsx`, onglet « Page /pac » : les pages villes ne sont plus comptées avec /pac.
- Non touchés : /gonflage, espace client, pages de rendez-vous et de suivi.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; 10 pages en clair (412 et 360 px) et en sombre (390 et 360 px), rien ne déborde ; 7 simulations complètes (/solaire et 3 villes, 4 tailles, fausse base), retours de la page et du téléphone ; ordinateur 1440 et 1920 px, accueil et /pac du téléphone comparés à la version en ligne : identiques ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPhone.
- Même jour, demande de Jonas (« la pelouse un tout petit peu plus réaliste ») : `client/src/components/IsometricHouseIllustration.tsx` (`Pelouse`, `BRINS`) : vert plus naturel, légères bandes de tonte, petits brins d'herbe surtout sur le bord. Change partout où la maison a sa pelouse (accueil, villes, /pac et simulateur), y compris le dessin du simulateur sur ordinateur. Vérifié : tsc 0 erreur, build OK ; accueil et /pac en clair et sombre, plus grande maison sur 3 téléphones, /pac ordinateur 1440 px, rien ne déborde.
- Statut : « oui mets tout en ligne » de Jonas du 24/12, PR 554, version `93796f9`, déploiement n° 673 réussi. Contrôlé sur le vrai site (10 pages sur téléphone, accueil, /solaire et connexion du CRM sur ordinateur) sans envoyer de demande.

### 2026-12-24 — Contrôle complet du site en ligne, petits défauts corrigés

- Demande de Jonas (« vérifie que tout est fluide, beau, propre »). Vrai site, compteurs et pub bloqués, aucune demande envoyée : 12 pages sur téléphone (clair 412 px, sombre 390 px) et ordinateur 1440 px, aucune erreur, rien ne déborde ; 5 simulations jusqu'au résultat, titres toujours à la même hauteur ; 4G lente et processeur ÷4 : affichage en 1,8 à 2,3 s, défilement à 60 images par seconde.
- **Défaut de la PR 554 corrigé** (`client/src/site-moderne.css`) : en clair, le titre du dernier bloc bleu (« Prêt à réduire vos factures de chauffage ? ») était bleu nuit sur bleu nuit, donc invisible, sur pompes à chaleur, aides, réalisations et solaire.
- Aussi : petits textes gris trop pâles foncés, même orange sur /aides, « ? » qui ne passe plus seul à la ligne dans les questions, boutons des villes centrés, 07 → 06 de Carole dans 2 articles de décembre.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; lisibilité de chaque texte mesurée sur 12 pages, clair et sombre ; 7 simulations (fausse base) ; ordinateur 1440 et 1920 px : seuls écarts, la pelouse et le numéro des articles ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- À décider par Jonas : la page Confidentialité dit « pas de cookies publicitaires ni d'outil de traçage » alors que le Pixel Meta est sur le site.
- Statut : « oui mets les corrections en ligne » de Jonas du 24/12, PR 555, version `bb55b46`, déploiement n° 674 réussi. Titres vérifiés sur le vrai site.

### 2026-12-24 — Bas de /pac au style de l'accueil, sur téléphone

- Demande de Jonas (« refais le bas de /pac »), aussi pour les pages départements. Téléphone seulement, ordinateur inchangé. Sous le simulateur : 3 gages (« Entreprise familiale » retiré), avant / après et photos à faire glisser, chiffres en couleur, 4 étapes, aides (sans la carte « Votre projet clé en main », qui répétait les étapes), avis Google, questions, département, « Qui sommes-nous ? », dernier bloc.
- `CampagnePAC.tsx` utilise `StyleTel`, `GagesTel`, `EtapesTel` et `ChiffresTel` (sorti de `AccueilTel.tsx`) de `style-tel.tsx` ; `BarreContact` est maintenant dans `client/src/pages/barre-contact.tsx`. Styles dans `site-moderne.css` ; `.pac-haut` garde le simulateur en dehors de ces styles.
- Vérifié : tsc 0 erreur, build OK, 70 tests ; 36 écrans du simulateur comparés avant / après (412, 390 sombre, 360 px) : identiques, sauf deux petits textes gris plus foncés ; bas de page en clair, en sombre et sur /pac/essonne, rien ne déborde, textes lisibles ; bouton du bas et questions ; accueil, autres pages et ordinateur 1440 et 1920 px inchangés ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPhone.
- Statut : « oui mets le bas de /pac en ligne » de Jonas du 24/12, PR 556, version `bbf595d`, déploiement n° 675 réussi. Contrôlé sur le vrai site (/pac et /pac/essonne, téléphone clair et sombre, ordinateur 1440 px ; accueil et /solaire sur téléphone) sans envoyer de demande.

### 2026-12-24 — Accord des visiteurs pour le Pixel Meta, page Confidentialité

- Demande de Jonas. Constat : le Pixel se chargeait pour tous sans accord, y compris sur le CRM et les pages personnelles des clients (adresse avec lien secret), et la page Confidentialité disait « pas de cookies publicitaires ».
- `client/src/lib/accordPub.ts` (nouveau) : seule règle. Rien n'est chargé ni envoyé à Meta avant « Accepter » ; choix gardé 6 mois ; sans réponse, les événements attendent en mémoire (envoyés si la personne accepte pendant sa visite, effacés si elle refuse) ; accord retiré : cookies effacés et page rechargée. Jamais sur le CRM, `/mon-espace`, `/creneau`, `/suivi`, `/poseur`, `/espace-pro`… Pixel retiré de `client/index.html`.
- `client/src/components/AccordPub.tsx`, `client/src/accord-pub.css` : petite carte « Cookies de pub », « Refuser » et « Accepter » identiques (règle CNIL). Téléphone : à la place de la capsule WhatsApp / Appeler le temps de répondre, cachée pendant les questions de /pac, de retour sur « Demande envoyée » si pas de réponse. « Gérer mes cookies » en bas du site.
- `pubOrigine.ts` : pub d'origine gardée 30 jours sur l'appareil seulement avec accord, sinon le temps de la page. Elle reste jointe à la demande : les chiffres de Pac Pac ne dépendent pas de l'accord.
- Serveur : champ `accordPub` (oui / non) sur la demande et la fiche ; `metaCapi.js` n'envoie rien à Meta pour « non ». Fiches d'avant et formulaire Facebook : inchangés.
- `Legal.tsx` : données, prestataires et cookies mis à jour, choix modifiable dans la page.
- Conséquence : Meta comptera moins de prospects du site qu'avant ; comparer avec Pac Pac, pas avec les chiffres Meta d'avant.
- Vérifié : tsc 0 erreur, build OK, 71 tests (1 nouveau) ; carte sur 4 téléphones (clair, sombre) et ordinateur 1440 et 1920 px, aucun choix du chauffage caché ; accepter, refuser, répondre à la fin, changer d'avis ; 6 pages privées sans Pixel ; parcours complets (fausse base) ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : la réception réelle chez Meta, un vrai iPhone.
- Statut : « Oui » de Jonas du 24/12, PR 557, version `ea3cf12`, déploiement n° 676 réussi (71 tests). Contrôlé sur le vrai site sans envoyer de demande : rien n'est demandé à Meta sans réponse ni après « Refuser » ; après « Accepter », le Pixel se charge ; jamais sur /admin, /mon-espace et /poseur.

### 2026-12-25 — Simulateur sur téléphone : plein écran, famille redessinée, barre du bas

- Demandes de Jonas (captures de son téléphone). Site en ligne contrôlé avant : 12 pages sur téléphone et ordinateur, 5 simulations, carte cookies, aucune erreur.
- **Plein écran** (`pac-moderne.css`, classes `ip5-rep`, `ip5-col`, `ip5-etale`, `ip5-form`) : pendant les questions, les réponses se partagent toute la place jusqu'en bas ; le dessin et le titre gardent la même hauteur partout. Foyer : 1, 2, 3 puis 4 et 5+ en grand. Avant : 45 à 185 px vides en bas sur un écran de 412 × 736. Ordinateur : mise en page inchangée.
- **Famille** (`client/src/components/FamilleSimu.tsx`, nouveau) : cinq personnages redessinés (père, mère, garçon, fille à couettes, tout-petit avec son doudou), qui arrivent d'un petit saut, clignent des yeux et saluent. Temps laissé avant la question suivante : 550 → 850 ms. Aussi sur ordinateur.
- **Barre WhatsApp / Appeler** (`barre-contact.tsx`, `pac-moderne.css`) : posée tout en bas, d'un bord à l'autre ; la carte cookies aussi. Premier essai (deux gros boutons de couleur) abandonné ; trois styles proposés à Jonas, le style A est dans le code en attendant son choix.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; tous les écrans sur 360 × 640, 390 × 664 sombre, 412 × 736 et 430 × 830 (rien ne déborde) ; parcours complets depuis l'accueil, /pac, une ville et /solaire (fausse base) ; ordinateur 1440 et 1920 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPhone.
- Statut : « mets en ligne avec la barre aux deux ronds » (style A) de Jonas, PR 558, version `d2d5358`, déploiement n° 677 réussi. Contrôlé sur le vrai site sans envoyer de demande : 12 pages sur téléphone et ordinateur, 5 simulations plein écran, barre collée en bas, aucune erreur.

### 2026-12-25 — Simulateur : pompe à chaleur seulement, solaire seulement sur /solaire

- Demande de Jonas (la pub ne parle que de la pompe à chaleur). `client/src/pages/ip5-sections.tsx` : question « Votre projet » (pompe à chaleur / panneaux solaires / les deux) retirée de l'accueil, téléphone et ordinateur ; la demande part avec « Pompe à chaleur », ou « Panneaux solaires » sur /solaire. Écran « appartement » : ne cite que l'équipement de la page. `CampagnePAC.tsx` : lien « Voir le chauffe-eau solaire » retiré de l'écran « sans radiateurs à eau ». La page /solaire et le menu ne changent pas.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; parcours complets avec une fausse base sur accueil, /pac, une ville et /solaire (téléphone), accueil et /solaire (ordinateur) : plus de choix du projet, le résultat cite le bon équipement ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « oui mets en ligne la pompe à chaleur seulement » de Jonas, PR 559, version `7d25f74`, déploiement n° 678 réussi. Contrôlé sur le vrai site sans envoyer de demande (accueil, /pac, une ville, /solaire, accueil sur ordinateur) : plus de choix du projet, aucune erreur.

### 2026-12-25 — Simulateur : le bâtiment choisi glisse au milieu

- Demande de Jonas. `client/src/components/IsometricHousingTypeIllustration.tsx` (`choisi`) : réponse touchée → la maison (ou l'immeuble) glisse au milieu, l'autre s'efface. `IsometricStepScenes.tsx` (`VERS_MILIEU`, `AuMilieu`) : la maison reste au milieu à « Vous êtes… ? » et à la surface, puis reglisse à gauche au département, où le repère arrive ensuite (la famille et les aides se mettent à sa droite). `ip5-sections.tsx` : temps avant la question suivante après le logement 400 → 750 ms. Téléphone et ordinateur, toutes les pages du simulateur ; coupé si l'appareil demande moins d'animations.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; images du mouvement sur 412 × 736, 360 × 640 sombre et 1440 px, maison de 100 et 240 m², appartement puis « c'est pour une maison » ; tous les écrans sur 4 téléphones, parcours complets ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « oui mets en ligne la maison qui glisse au milieu » de Jonas, PR 560, version `4b89bab`, déploiement n° 679 réussi. Contrôlé sur le vrai site sans envoyer de demande : mouvement sur téléphone et ordinateur, 12 pages en 412 et 1440 px, aucune erreur.
- Petit défaut vu au contrôle : l'immeuble s'arrêtait 17 px à droite du milieu (`IMMEUBLE_VERS_MILIEU` -76 → -89 : écart 0 à 1 px sur 360, 412, 430 et 1440 px ; tsc 0 erreur, build OK). 71 tests, Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30) sans erreur. Statut : go de Jonas, PR 561, version `3a029ee`, déploiement n° 680 réussi, mouvement contrôlé sur le vrai site.

### 2026-12-25 — Simulateur sur téléphone : moitié claire, moitié bleu nuit (préparé, pas en ligne)

- Maquette 2 choisie par Jonas (« j'aime bien la maquette 2, mais il faudrait que tout soit parallèle », et un mode sombre adapté). `client/src/pac-moderne.css` seulement, téléphone, toutes les pages du simulateur : le dessin en haut sur fond clair, puis un bloc bleu nuit arrondi avec titre blanc et boutons blancs. Le bloc commence à la même hauteur à toutes les étapes (`--dessin`), premier écran compris. Dessin un peu plus haut, herbe plus coupée, réponses un peu moins hautes. Barre WhatsApp / Appeler toujours blanche en clair.
- Mode sombre du téléphone : mêmes boutons blancs et même bloc bleu, seul le ciel devient bleu nuit. Pas de blocage du mode sombre : la page déclare toujours qu'elle a sa version sombre (`color-scheme`), ce qui évite que le navigateur inverse les couleurs lui-même.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; tous les écrans sur 360 × 640, 390 × 664 (sombre), 412 × 736 (clair et sombre), 430 × 830 et 430 × 932, rien ne défile ni n'est coupé pendant les questions ; erreurs de saisie, locataire, appartement, sans radiateurs, résultat, choix de l'heure (fausse base) ; accueil, /solaire, page département, pages villes ; ordinateur non touché ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone, dont Samsung Internet en mode sombre forcé.
- Même jour, demande de Jonas (« fais voir s'il y a partout de la pelouse ») : pelouse ajoutée aux deux endroits où elle manquait, sous la maison à la question du département (`IsometricStepScenes.tsx`) et au pied de l'immeuble (`IsometricHousingTypeIllustration.tsx`, `Pelouse` avec l'option `simple`, sans clôture ni fleurs). Aussi sur ordinateur (même dessin). Vérifié : tsc 0 erreur, build OK, 71 tests ; 360 × 640, 390 × 664 sombre, 412 × 736 clair et sombre, 1440 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Même jour, remarque de Jonas (« les flocons, c'est pas beau ») : flocons retirés de tous les dessins du simulateur, téléphone et ordinateur (`IsometricHouseIllustration.tsx`, `IsometricStepScenes.tsx`, `IsometricHousingTypeIllustration.tsx`, `simulator-illustrations.tsx`, `pac-moderne.css`, `accueil-moderne.css`). Mêmes vérifications refaites, aucune erreur.
- Même jour, retours de Jonas : pelouse ronde refusée, **socle blanc** choisi parmi 4 idées (`Socle` dans `IsometricHouseIllustration.tsx`, sous la maison et l'immeuble, remplace pelouse, clôture, fleurs et pierres devant la porte ; il grandit avec la maison). **Maison au milieu** : même espace entre la barre du haut et le bloc bleu à chaque question (`bornes` de `Cadre` dans `IsometricStepScenes.tsx`, repère du département compris) ; cadran, calendrier et téléphone à la même hauteur que la maison. **Clé déjà dans la serrure** : elle tourne et la porte s'ouvre, question suivante après 0,4 s (`DELAI_ANIMATION.ownerStatus` 850 → 400). Même dessin sur l'accueil, les pages villes et l'ordinateur.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; espaces mesurés (haut et bas à 2 px près, 5 à 6 px au département) sur 360 × 640, 412 × 736 clair et sombre, 430 × 932, maisons de 40, 150 et 240 m² ; tous les écrans sans défilement ni coupure, aussi 390 × 664 sombre ; ordinateur 1440 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « oui mets tout en ligne » de Jonas du 25/12, PR 562, version `4b728fc`, déploiement n° 681 réussi. Contrôlé sur le vrai site sans envoyer de demande : 5 simulations, 12 pages sur téléphone et ordinateur, clair et sombre, aucune erreur.

### 2026-12-25 — Simulateur : objets à côté de la maison refaits en vraie 3D (préparé, pas en ligne)

- Demande de Jonas (« garder cette dynamique, mais mieux fait, plus précis, toujours rapide »). Défaut trouvé : le calendrier, le cadran et le téléphone étaient des images à plat à côté d'une maison en 3D, et les personnages flottaient au-dessus du sol.
- `client/src/components/ObjetsSimu.tsx` (nouveau) : calendrier, cadran des aides, téléphone et panneau « VENDU » tournés comme la façade de la maison, avec épaisseur, ombre et socle blanc. Famille posée sur son socle. Aides : une pièce de plus par niveau, textes plus courts et plus gros (« Aides maximales », « élevées », « moyennes », « Prime CEE »). Calendrier : 20 cases, le jour choisi s'allume, « 6 mois » remplit les jours. Pièces et étoiles volantes retirées.
- `IsometricStepScenes.tsx` : utilise ces objets, anciennes animations retirées ; `IsometricHouseIllustration.tsx` : ombre de la maison à la forme de ses murs (`OmbreMaison`). Temps entre les questions inchangé.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; tous les écrans sur 360 × 640, 390 × 664 sombre, 412 × 736 clair et sombre, 430 × 932, ordinateur 1440 et 1920 px, maisons de 40 à 240 m² : rien ne déborde ni ne défile ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Même jour, retour de Jonas (sans socle à droite, plus grand, plus près, plus de face) : objets et famille au premier plan (`Devant`, `Face` dans `ObjetsSimu.tsx`), environ 1,5 fois plus grands, presque de face, avec une épaisseur et une ombre au sol, léger flottement ; famille 30 % plus grande. Le socle reste seulement sous la maison et l'immeuble. Mêmes vérifications refaites, aucune erreur.
- Statut : go de Jonas du 25/12 (« envoie tout », il regarde le rendu et dira s'il faut changer), PR 563, version `91c1bb5`, déploiement n° 682 réussi. Contrôlé sur le vrai site sans envoyer de demande : 5 simulations sur téléphone, 12 pages sur téléphone et ordinateur, aucune erreur.

### 2026-12-25 — Simulateur : la maison ne bouge plus, proportions réglées (préparé, pas en ligne)

- Demandes de Jonas (« la décaler un peu à gauche pour qu'elle soit restée au même endroit », « que les dimensions soient parfaites »). `IsometricStepScenes.tsx`, `IsometricHousingTypeIllustration.tsx`, `ObjetsSimu.tsx` : la maison reste à gauche, à la même place à toutes les questions (plus de glissement au milieu puis retour) ; 7 % plus petite, alignée sur le bord des boutons. Tous les dessins de droite sont centrés dans la place libre (`AXE_DROITE`), à la hauteur du milieu de la maison ; famille plus grande à 2 ou 3, plus petite à 5 (elle ne touche plus le socle). Repère du département plus compact : la maison descend de 13 px au lieu de 20 à cette question. Même dessin sur ordinateur.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; place mesurée à chaque question et tous les écrans sur 360 × 640, 390 × 664 sombre, 412 × 736 clair et sombre, 430 × 932, 1440 et 1920 px, maisons de 40 à 240 m² : rien ne déborde ni ne défile ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Oui » de Jonas du 25/12, PR 564, version `1f9c8c5`, déploiement n° 683 réussi. Contrôlé sur le vrai site sans envoyer de demande : maison à la même place aux 8 questions (412, 390 sombre, 1440 px), 5 simulations sur téléphone, 12 pages sur téléphone et ordinateur, aucune erreur.

### 2026-12-25 — Simulateur : 5 améliorations (préparé, pas en ligne)

- « Oui » de Jonas à la liste proposée. 1) Question des radiateurs (`CampagnePAC.tsx`) : mêmes boutons que les autres questions (`Choice`, plus de coche verte sur « Oui ») et radiateur en 3D. 2) Numéro du département (`ip5-sections.tsx`, `.ip5-vide` dans `index.css`) : cases vides creuses, celle à remplir en orange. 3) Revenus : « Profil Bleu » au lieu de « Revenus très modestes — profil Bleu » (valeurs enregistrées inchangées). 4) `ObjetsSimu.tsx` : trousseau de clés à « Vous êtes… ? », mètre ruban à la surface (il se déroule avec le curseur). 5) Dernier écran, électrique ou revenus passés : bouton « Être rappelé(e) gratuitement » au lieu de « Calculer mes aides ». Place de la maison, questions et ordre inchangés. Aussi sur ordinateur (mêmes dessins et boutons).
- Vérifié : tsc 0 erreur, build OK, 71 tests ; tous les écrans sur 360 × 640, 390 × 664 sombre, 412 × 736, 430 × 932, 1440 et 1920 px, maisons de 100 à 300 m² : rien ne défile ni ne déborde ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Go » de Jonas du 25/12, PR 565, version `1af5edc`, déploiement n° 684 réussi. Contrôlé sur le vrai site sans envoyer de demande : parcours électrique sur 3 téléphones, 5 simulations, 12 pages sur téléphone et ordinateur, aucune erreur.

### 2026-12-25 — Simulateur : mètre ruban qui ne bouge plus, écran « Bon retour » lisible, « à peu près »

- Remarques de Jonas (capture et vidéo de son téléphone). **« Bon retour »** : les réponses déjà données étaient écrites en blanc sur blanc sur téléphone (défaut de la PR 562) ; corrigé dans `CampagnePAC.tsx`. « Recommencer du début » était caché derrière la barre WhatsApp : dessin un peu plus bas sur cet écran (`pac-moderne.css`).
- **Mètre ruban** : il sautait quand la maison changeait de taille et flottait tout seul. Le boîtier est maintenant posé au sol, immobile (`pose` de `Devant` dans `ObjetsSimu.tsx`, `fixe` de `Cadre` dans `IsometricStepScenes.tsx`) ; seul le ruban, devenu jaune, sort avec la surface. Aussi sur ordinateur.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; boîtier à la même place au dixième de pixel de 30 à 300 m² sur 4 téléphones (dont un en sombre) et 1440 px ; lisibilité de chaque texte du simulateur mesurée sur 7 parcours, clair et sombre ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut des deux points ci-dessus : « Go » de Jonas du 25/12, PR 566, version `1e39f09`, déploiement n° 685 réussi.
- Même jour, demande de Jonas : « à peu près » écrit au milieu du mètre, à la place de la petite maison (`MetreRuban` dans `ObjetsSimu.tsx`). Vérifié : tsc 0 erreur, build OK, 71 tests, 4 téléphones (dont un en sombre) et 1440 px, Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Statut : « Go » de Jonas du 25/12, PR 567, version `f975648`, déploiement n° 686 réussi. Contrôlé sur le vrai site sans envoyer de demande : mètre immobile et « Bon retour » (2 téléphones, ordinateur), 5 simulations, 12 pages sur téléphone, aucune erreur.

### 2026-12-25 — Simulateur : la France en 3D pour le département

- Demandes de Jonas : l'étiquette « Votre département » était collée sous « Plus que 4 questions » ; premier essai (panneau) refusé, « on dirait un calendrier » ; il veut la carte de France, plus en 3D, et la saisie mieux centrée.
- `client/src/components/CarteFranceSimu.tsx` (nouveau) : France en maquette à droite de la maison ; les départements possibles s'éclairent au premier chiffre, puis celui du client sort en bloc orange avec son numéro dans une bulle (Paris et la petite couronne agrandis). Tracés dans `client/src/lib/carteFrance.ts` (6 Ko, chargé à part dès la question de la surface), refaits par `scripts/carte-france.py` depuis `client/public/data/departements.json`. Remplace le plan de rues sous la maison.
- `ip5-sections.tsx` (`NumeroDepartement`) : nom du département en gros sous la question, deux cases plus grandes et seules au milieu, « Effacer » en bas à la place de « Chercher par région » pendant la saisie ; 1 s pour lire au lieu de 0,9. Aussi la carte sur ordinateur.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; les 94 départements hors Corse essayés un par un à 360 × 640 (rien ne déborde ni ne touche la pastille), Corse, recherche par région ; simulation complète sur téléphone clair et sombre et 1440 px ; 12 pages en clair et sombre ; processeur ÷4 : 17 ms par image ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « si c'est bon tu peux publier » de Jonas du 25/12, PR 568, version `ece1e1b`, déploiement n° 687 réussi. Contrôlé sur le vrai site sans envoyer de demande : département en clair et sombre, 5 simulations, 12 pages sur téléphone et ordinateur, aucune erreur.
- Même jour, retours de Jonas : la maison bougeait entre la surface et le département, la carte devait ressembler aux autres objets 3D, et les 2 chiffres choisis se confondaient avec les touches. Repère rouge retiré du toit (c'est lui qui faisait descendre la maison) ; carte refaite debout, presque de face, contours adoucis et tranche épaisse comme le calendrier (`CarteFranceSimu.tsx`, `carteFrance.ts`, `scripts/carte-france.py`) ; chiffres choisis en jaune sur fond transparent (`.ip5-chiffre-choisi`, `index.css`). Vérifié : maison à la même place au dixième de pixel de la surface à la fin (4 téléphones, 1440 px, 60 à 300 m²), 94 départements à 360 × 640, simulation complète clair et sombre, lisibilité, tsc 0 erreur, build OK, 71 tests, Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Statut : « Oui » de Jonas du 25/12, PR 569, version `45f2cc1`, déploiement n° 688 réussi. Contrôlé sur le vrai site sans envoyer de demande : maison immobile, département en clair et sombre, 5 simulations, 12 pages sur téléphone et ordinateur, aucune erreur.

### 2026-12-25 — Simulateur : même taille de maison à la question de la clé

- Remarque de Jonas (« là où il y a la clé, la maison est plus petite que les autres »). En revenant en arrière après avoir choisi une autre surface, « Vous êtes… ? » dessinait la maison à une taille fixe et « Maison ou appartement ? » la grossissait de 6 %. `IsometricStepScenes.tsx` : la maison de la clé suit la surface choisie ; porte, serrure, clé et panneau « Vendu » grandissent avec elle. `IsometricHousingTypeIllustration.tsx` : la maison garde sa taille. Le premier écran (chauffage) garde sa grande maison seule au milieu. Aussi sur ordinateur.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; même place et même taille à l'aller et au retour (100, 150, 200 m²), clé, porte ouverte et « Vendu » de 40 à 250 m² ; parcours sur 360 × 640, 390 × 664 sombre et 1440 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « Go » de Jonas du 25/12, PR 570, version `4ed9925`, déploiement n° 689 réussi. Contrôlé sur le vrai site sans envoyer de demande : 12 pages sur téléphone et ordinateur, 5 simulations, aucune erreur.

### 2026-12-25 — Simulateur : le ruban sort vraiment du mètre

- Remarque de Jonas (« le bandeau jaune du mètre sort pas du carré »). `client/src/components/ObjetsSimu.tsx` (`MetreRuban`, option `forme` de `Face`) : le boîtier a un bec en bas à gauche, avec une fente sombre d'où sort le ruban ; ruban dans le même plan que le boîtier, rond « à peu près » un peu plus petit. Le boîtier reste immobile. Aussi sur ordinateur.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; 30, 100 et 300 m² en clair, en sombre et sur ordinateur ; boîtier à la même place sur 3 téléphones, ruban qui ne touche jamais la maison ; tous les écrans à 360 × 640, 390 × 664 sombre et 1440 px, rien ne déborde ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Go » de Jonas du 25/12, PR 571, version `2d24446`, déploiement n° 690 réussi. Contrôlé sur le vrai site sans envoyer de demande : mètre en clair, en sombre et sur ordinateur, 5 simulations, 12 pages sur téléphone et ordinateur, aucune erreur.

### 2026-12-25 — Contrôle complet du site, simulateur stable sur ordinateur

- Demande de Jonas (« analyse maintenant vraiment que tout est parfait »). Vrai site mesuré écran par écran : 6 tailles de téléphone (clair et sombre), 1440 et 1920 px, 9 pages entières sur téléphone. Téléphone : dessin, titre, maison et marges à la même place à toutes les questions, rien de coupé, aucune erreur.
- Corrigé, ordinateur (`CampagnePAC.tsx`, `IP5Energie.tsx`, `CampagneSolaire.tsx`, `PacVille.tsx`, `ip5-sections.tsx`) : le texte de gauche et la carte changeaient de hauteur à chaque question, la carte de /pac rétrécissait après la première réponse, la dernière tranche de revenus sortait de l'écran à 1440 × 900. La carte et le titre restent maintenant à la même place, la carte a la même largeur partout.
- Corrigé, petits téléphones : l'étiquette du profil touchait le toit de la maison ; elle est plus courte (« Profil Jaune · 100 m² »).
- Vérifié : tsc 0 erreur, build OK, 71 tests ; parcours sur accueil, /pac, /pac/essonne, /solaire et Lyon (ordinateur), /pac sur 3 téléphones ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone, l'écran après l'envoi de la demande.
- À prévoir le 1/1/2027 : « Aides 2026 », « Simulateur d'aides 2026 » et « Barèmes 2026 » encore écrits sur le site.
- Statut : « oui mets les corrections en ligne » de Jonas du 25/12, PR 572, version `8a87567`, déploiement n° 691 réussi. Contrôlé sur le vrai site sans envoyer de demande : carte et titre immobiles sur 5 pages d'ordinateur, 5 simulations et 6 tailles de téléphone, 12 pages sur ordinateur, aucune erreur.

### 2026-12-25 — Textes du site prêts pour 2027 (préparé, pas en ligne)

- « oui prépare les textes pour 2027, sans mettre en ligne » (Jonas). `client/src/lib/anneeAides.ts` (nouveau) : l'année affichée (« Aides … : prime CEE », « Simulateur d'aides … », « Les aides en … », « Aides de l'État … », titres des pages /pac, bas de page) est celle du jour à l'heure de Paris ; elle passe seule à 2027 le 1er janvier. Peut donc être mis en ligne avant ou après.
- « Barèmes 2026, susceptibles d'évoluer » → « Barèmes susceptibles d'évoluer » ; /aides : « votre conseiller vérifie votre profil exact avec vous » au lieu de « le simulateur applique le barème 2026 ». Titre Google des pages départements sans année (`generate-og-pages.mjs`). Les dates vraies (« depuis le 9 décembre 2026 ») et les anciens articles ne changent pas.
- **Plafonds de revenus : pas changés.** Aucun plafond officiel 2027 trouvé le 25/12 ; les sites qui en donnent se contredisent. Quand ils sortent, les changer à quatre endroits : `MPR_PLAFONDS` (`ip5-sections.tsx`), `crmColumns.ts`, `BaremeCRM.tsx`, `functions/espaceClient.js`.
- Vérifié : tsc 0 erreur, build OK, 71 tests ; 7 pages sur téléphone et ordinateur avec l'horloge au 31/12 à 23 h 58 puis au 1/1 à 0 h 01 (Paris) ; simulateur sur ordinateur ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « oui mets les textes 2027 en ligne » de Jonas, PR 573, version `e9fea09`, déploiement n° 692 réussi. Contrôlé sur le vrai site sans envoyer de demande : 6 pages sur téléphone et ordinateur (2026 aujourd'hui, 2027 avec l'horloge au 1er janvier), simulations, aucune erreur.

### 2026-12-25 — Vrai envoi de test depuis /pac (« oui envoie la fausse demande TEST », Jonas)

- Raison : dernier lead le 24/12 à 8 h 47, avant les mises en ligne du simulateur ; l'envoi n'avait été essayé qu'avec une fausse base.
- Une seule demande « TEST », 06 00 00 00 00, département 75, le 25/12 vers 13 h 31 (Paris), sur le vrai site (412 px), cookies refusés, compteur d'étapes et Meta bloqués : acceptée par la vraie base en 2,5 s, écran « Demande envoyée », aucune erreur. À confirmer par l'équipe : le mail « Nouveau lead » dans contact@ et la fiche dans Pac Pac. Fiche à mettre à la corbeille ensuite.
- Effet de bord : l'alarme « pas de lead » compte cette demande et peut écrire « c'est reparti » à tort.
- Rien modifié dans le code.

- Jonas a confirmé avoir reçu le lead de test : l'envoi depuis /pac marche de bout en bout.

### 2026-12-25 — Pub vidéo « Prime CEE » (remplace « Presse »)

- Demande de Jonas : la pub dit encore de déposer un dossier MaPrimeRénov', ce qui n'est plus possible pour une pompe à chaleur seule. `pub-video/index2.html` (`ver=cee`), `music2.cjs`, `sfx2.cjs`, `build_cee.sh` (nouveau) : même accroche (4 citations de presse du 9/12), puis « Il reste une aide : la prime CEE renforcée* », « prime CEE déduite de votre devis* » à la place de « jusqu'à 100 % », « Par un artisan RGE QualiPAC », bouton « J'estime ma prime CEE », 06 de Carole, sans décor de Noël. Les pubs « Presse » et « Facture » ne changent pas.
- Vérifié : images clés de chaque scène en vertical et en carré, aucune erreur de page.
- Rendu complet vérifié (25 s, 1080 × 1920 et 1080 × 1080, avec et sans musique, 6 à 9 Mo) et envoyé à Jonas.
- Statut : branche seulement, rien publié dans Meta. À mettre par Jonas, avec un texte de pub sans MaPrimeRénov' à demander.

### 2026-12-25 — Icônes de l'application installée depuis Chrome (préparé, pas en ligne)

- Demande de Jonas : fond blanc et logo bleu pour le site, fond blanc et logo orange pour le CRM. `scripts/icones-app.cjs` (nouveau) fait les images depuis le vrai tracé du logo : `client/public/site-app-*.png` et `crm-app-*.png` (Chrome, Android, iPhone, onglet du CRM).
- `client/public/site.webmanifest` (nouveau, lié dans `client/index.html`) : le site a maintenant sa propre application « IP5 Énergie ». `crm.webmanifest` : nouvelles icônes, adresse limitée à `/admin` pour que les deux applications restent séparées. `OutilDevis.tsx` : onglet et application du CRM en orange, bleu remis en quittant. `crm-sw.js` : même icône dans les notifications. Les anciennes images `crm-icon-*` restent en place.
- Vérifié : Chrome accepte l'installation sur /, /pac et /admin (aucune erreur, bonne icône) ; tsc 0 erreur, build OK, 71 tests ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : une vraie installation sur téléphone.
- Statut : « oui mets les deux icônes en ligne » de Jonas du 25/12, PR 574, version `cd2554c`, déploiement n° 693 réussi. Contrôlé sur le vrai site : installation acceptée par Chrome et bonnes icônes sur /, /pac et /admin, aucune erreur.

### 2026-12-26 — Le CRM sur téléphone devient une vraie appli (préparé, pas en ligne)

- Demande de Jonas : « une vraie appli adaptée au téléphone, ultra simple », la version ordinateur seulement dans les trois points. Ordinateur inchangé.
- `client/src/components/AppliTelephone.tsx` (nouveau, utilisé par `AdminShell.tsx` sur téléphone) : barre fixe en bas sur toutes les pages, « Clients · Planning · + · Notifs · Plus ». « + » : client, commentaire, rappel ou formulaire de chantier. « Planning » : Rappels et Chantiers. « Plus » : toutes les autres pages en tuiles, mode sombre, **Version ordinateur** (vraie page large, bouton « Revenir à l'appli »), déconnexion. Le menu ne s'ouvre plus tout seul.
- `client/src/pages/MobileLeads.tsx` : liste avec recherche, personne et groupes en haut qui restent visibles, suite chargée toute seule ; fiche simple refaite (étiquette, Appeler, WhatsApp, Écrire, Rappel, commentaires, puis le dossier). `RappelRapide.tsx`, `FeuilleBas.tsx` (nouveaux). `NouveauLeadDialog.tsx` : plein écran, numéro, nom, ville, le reste sous « Plus de détails ».
- `client/src/lib/telephone.ts` (nouveau) : seule règle pour le bouton retour (il ferme l'écran ouvert au lieu de quitter l'appli, `useRetour`), le clavier et la version choisie. `client/src/crm-telephone.css` : style limité à `html.crm-appli`.
- Retiré sur téléphone : « Voir en tableau » et le réglage « Pac Pac sur téléphone » (remplacés par « Version ordinateur »). La carte des poseurs (1 Mo) n'est plus chargée derrière le calendrier, aussi sur ordinateur.
- Vérifié (iPhone simulé, 2 500 fiches fictives, aucune écriture réelle) : tsc 0 erreur, build OK, 71 tests ; parcours complet avec retour, rechargement, notification, clavier ; 18 pages sans débordement ; sombre, 360 × 640, 1440 px ; défilement, image la plus lente 70 → 26 ms (processeur ÷6) ; Pac Pac Tableau (vert 1) et Liste (vert 14, orange 21), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets l'appli en ligne » de Jonas du 26/12, PR 575, version `0496592`, déploiement n° 694 réussi (71 tests). Contrôlé sur le vrai site : nouvelle version publiée, connexion du CRM, /pac et accueil sans erreur ; l'intérieur du CRM n'a pas été ouvert avec un vrai compte.

### 2026-12-26 — Application Apple « CRM IP5 » (préparée, pas envoyée)

- Demande de Jonas : le CRM en vraie appli Apple. `ios-crm/` (nouveau, Swift, identifiant `fr.ip5energie.crm`) affiche `ip5energie.fr/admin` en plein écran : une mise en ligne du CRM arrive dans l'appli sans repasser par Apple. Connexion Google dans la fenêtre sécurisée de l'iPhone, notifications, téléchargements, écran « Pas de connexion internet ». Distribution prévue : TestFlight, pour l'équipe.
- `.github/workflows/ios-crm.yml` : lancé seulement quand `ios-crm/demande.json` change (`essai`, `preparer`, `testflight`). Clés Apple dans l'environnement GitHub « apple » : rien ne part chez Apple sans la validation de Jonas. Ne jamais écrire de clé dans le dépôt ni dans le chat.
- Site : `client/src/lib/appliIos.ts` (nouveau), utilisé par `OutilDevis.tsx`, `crmPush.ts`, `crmNotifs.ts` ; `functions/crmPush.js` ajoute le bloc `apns`. Sans effet dans un navigateur. À mettre en ligne avant que la connexion marche dans l'appli.
- Firebase : application iOS « CRM IP5 (iPhone) » créée dans le projet. Reste : clé des notifications Apple (APNs) à ajouter dans Firebase.
- Vérifié : compilation et ouverture dans un iPhone simulé (écran de connexion affiché), tsc 0 erreur, build OK, 71 tests, connexion simulée dans le navigateur. Non vérifié : vraie connexion Google, vraies notifications, vrai iPhone.
- Une première clé Apple a été collée dans le chat par erreur ; remplacée le jour même, jamais utilisée par nos workflows.
- Statut : branche seulement, en attente de la validation de Jonas pour Apple et de son go pour la partie site.
- Même jour, « oui mets en ligne la partie CRM pour l'appli iPhone » (Jonas) : PR 576, version `63acc88`, déploiement n° 695. Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), 70 fonctions chargées, aucune erreur.
- Même jour, demande de Jonas (« un bel accueil d'appli avec connexion Google ») : `client/src/components/AccueilCRM.tsx` et `client/src/accueil-crm.css` (nouveaux), à la place de la carte blanche de `OutilDevis.tsx`. Fond bleu nuit, arcs du logo en orange, « Bienvenue dans votre CRM », « Continuer avec Google » ; même écran pour un compte refusé. Téléphone, appli et ordinateur. Vérifié : tsc 0 erreur, build OK, 6 tailles d'écran sans défilement, connexion simulée, Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30). Statut : « oui mets en ligne le nouvel accueil du CRM » de Jonas, PR 577, version `619e217`, déploiement n° 696 réussi, contrôlé sur le vrai site (2 téléphones, ordinateur).
- Apple : identifiant `fr.ip5energie.crm` et fiche App Store Connect « IP5 CRM » créés par Jonas avec l'extension Chrome ; l'étape `preparer` n'est plus utile. Envoi TestFlight en attente du remplacement de la clé.
- Même jour, « oui c'est bon » de Jonas : envoi TestFlight préparé (`ios-crm/demande.json` = `testflight`, clé Apple remplacée). `ios-crm.yml` : archive sans signature puis signature à l'export (aucun iPhone à déclarer), contrôle des droits de notification avant l'envoi. Rien ne part tant que Jonas n'a pas validé dans GitHub. À essayer en vrai : cette signature n'a encore jamais tourné.
- Même jour : l'envoi TestFlight, validé 2 fois par Jonas, n'a jamais démarré (GitHub sans Mac Apple Silicon libre), rien n'est parti chez Apple. Passage aux Mac Intel (`macos-26-intel`, même Xcode) ; l'essai fabrique maintenant aussi l'archive, pour tout vérifier sans clé avant de redemander une validation.
- Même jour : l'essai est resté bloqué 40 min sur la configuration Google (outil firebase-tools). Remplacé par `ios-crm/scripts/config-google.mjs` (appels directs à Google, 20 s au plus chacun).
- Même jour : essai complet réussi (lancement n° 7, Mac Intel) : appli ouverte dans un iPhone simulé avec le nouvel accueil, vraie version fabriquée (`ARCHIVE SUCCEEDED`), droits de notification présents. Envoi TestFlight relancé, en attente de la validation de Jonas dans GitHub.
- Même jour : **première version envoyée à Apple** (lancement n° 8, validé par Jonas, build 8 de la version 1.0) : signature, notifications présentes, « Upload succeeded ». Reste : traitement par Apple, testeurs internes dans TestFlight, clé APNs dans Firebase, essai sur un vrai iPhone. Une version TestFlight expire après 90 jours (vers le 26/03/2027).

- Même jour, demande de Jonas (« un bel accueil d'appli avec connexion Google ») : `client/src/components/AccueilCRM.tsx` et `client/src/accueil-crm.css` (nouveaux), à la place de la carte blanche de `OutilDevis.tsx`. Fond bleu nuit, arcs du logo en orange, « Bienvenue dans votre CRM », « Continuer avec Google » ; même écran pour un compte refusé. Téléphone, appli et ordinateur. Vérifié : tsc 0 erreur, build OK, 6 tailles d'écran sans défilement, connexion simulée. Statut : en attente du go de Jonas.

### 2026-12-26 — Appli téléphone : « Appeler avec », étiquette à droite, rappels par jour, icônes des notifs

- Demandes de Jonas après essai de l'appli. **« Appeler avec »** (`client/src/lib/appel.ts`, `client/src/components/AppelTel.tsx`, nouveaux) : chacun choisit Mon téléphone, OnOff Business, WhatsApp ou « Me demander à chaque fois » ; question posée au premier appel, puis réglage dans Paramètres et en bas de la fiche. Une seule règle pour tous les liens `tel:` du CRM sur téléphone. Gardé sur l'appareil (`crm-call-app`, comme avant). OnOff n'a pas de lien connu pour composer un numéro : il est copié (et l'appli s'ouvre sur Android). Si le téléphone a OnOff comme appli d'appel par défaut, « Mon téléphone » l'ouvre aussi : réglage du téléphone.
- **Liste des clients** (`MobileLeads.tsx`) : l'étiquette est à droite, à côté du bouton d'appel ; on la touche pour la changer (toutes les étiquettes en couleur, aussi dans la fiche). Ville affichée sous le nom.
- **Planning, Rappels** : un titre par jour (« Mardi 29 décembre · dans 3 jours »), l'heure à gauche (on la touche pour changer ou enlever le rappel), étiquette et appel à droite. Rappels en retard repliés en haut. Retirés : les 3 compteurs, l'alarme et la croix de chaque rappel (« Enlever le rappel » les remplace) ; « Mettre dans l'agenda du téléphone » reste en bas.
- **Notifs** (`NotifsFeed.tsx`, aussi dans la cloche sur ordinateur) : une icône et une couleur par type, le type écrit en toutes lettres, filtre par type. Fiche : vrai logo WhatsApp, « Écrire » devient « Commenter ».
- Lien avec l'appli iPhone non touché (`appliIos.ts`, `OutilDevis.tsx`, `crmPush.ts`, `crmNotifs.ts`, `ReglagesNotifs.tsx`).
- Vérifié (iPhone simulé, fiches fictives) : tsc 0 erreur, build OK, 71 tests ; parcours complet avec retour, les 4 choix d'appel, étiquette enregistrée, 18 pages sans débordement, 360 × 640 en sombre ; ordinateur 1440 et 1920 px ; Pac Pac Tableau (vert 1) et Liste (vert 14, orange 21), aucune erreur. Non vérifié : un vrai téléphone, l'ouverture d'OnOff.
- Statut : « Mets l'appli en ligne » de Jonas du 26/12, PR 578, version `9f4e818`, déploiement n° 697 réussi. Contrôlé sur le vrai site : connexion du CRM, /pac et accueil sans erreur ; l'intérieur du CRM n'a pas été ouvert avec un vrai compte.

### 2026-12-26 — Appli téléphone : écran « Plus » rangé

- Demande de Jonas. `client/src/components/AppliTelephone.tsx` (`EcranPlus`, `RUBRIQUES`) : en haut le profil et 4 boutons ronds (Appeler avec, Mode sombre, Version ordinateur, Paramètres) ; puis les pages en icônes de couleur, comme sur un téléphone, rangées par usage : « Chantiers et dossiers », « Pub et calculs », « Entreprise », « Autres tableaux » (tableaux ajoutés par l'équipe). Une nouvelle page va seule dans « Entreprise ». En bas : Automatismes, Archives, Se déconnecter (avec confirmation). Mêmes pages et mêmes droits qu'avant.
- `AppelTel.tsx` : `FeuilleAppel`, `iconeAppel` ; le bouton « Appeler avec » prend l'icône du choix. `Parametres.tsx` : sur téléphone, plus de réglages d'ordinateur ni d'onglet « Autres pages ». Ordinateur inchangé. Lien avec l'appli iPhone non touché.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 71 tests ; 390 et 360 px, clair et sombre, rien de coupé ; comptes de Jonas et de Carole ; choix d'appel, retours, déconnexion ; parcours complet de l'appli ; Paramètres à 1440 et 1920 px ; Pac Pac Tableau (vert 1) et Liste (vert 14, orange 21), aucune erreur. Non vérifié : un vrai téléphone, un compte hors direction.
- Statut : « Mets Plus en ligne » de Jonas du 26/12, PR 579, version `2b462ce`, déploiement n° 698 réussi. Contrôlé sur le vrai site : connexion du CRM, /pac et accueil sans erreur ; l'intérieur du CRM n'a pas été ouvert avec un vrai compte.

### 2026-12-26 — Appli Apple : accès de démo et dossier pour l'App Store « non répertorié » (préparé, pas en ligne)

- Demande de Jonas (6 points avant l'envoi). **Accès démo** : lien « Accès démo » sur l'accueil du CRM (`AccueilCRM.tsx`), e-mail `demo@ip5energie.fr`, mot de passe créé dans la console Firebase (jamais dans le dépôt, un message ou un journal). `client/src/lib/demo.ts` : le compte sert à vérifier le mot de passe, puis il est déconnecté de Firebase et le CRM travaille sur 26 clients inventés, en mémoire (`client/src/demo/` : fausse base, fausses fonctions, faux fichiers). Ne jamais ajouter ce compte dans « Équipe ».
- **Tout nouveau code du CRM** passe par `crmFirestore()`, `chargerFonctions()` et `chargerFichiers()` (pas d'`import("firebase/functions")` direct), sinon la page échoue dans la démo.
- **Compte refusé** (`OutilDevis.tsx`) : le compte que Google vient de créer pour un inconnu est supprimé aussitôt ; un compte plus ancien est seulement déconnecté. On ne peut donc pas créer de compte depuis l'appli.
- **Confidentialité** : partie « Application CRM IP5 » dans `Legal.tsx` (`/confidentialite#appli`), liens sur l'accueil et dans Paramètres ; mêmes données déclarées dans `ios-crm/PrivacyInfo.xcprivacy`. `ios-crm/project.yml` : mode arrière-plan inutilisé retiré.
- Corrigé au passage : bouton « Envoyer » des formulaires de chantier à moitié caché par la barre du bas sur téléphone (`crm-telephone.css`) ; dates coupées dans la colonne « Arrivée » du tableau après le changement d'année (`ArriveeBadge.tsx`).
- Règles d'Apple lues le 26/12 : 4.8 (connexion Google seule) a une exception pour les applis d'entreprise avec un compte professionnel existant ; 4.2 (« repackaged website ») reste le plus gros risque.
- Vérifié (site compilé, connexion Firebase simulée) : tsc 0 erreur, build OK, 71 tests ; démo : mauvais e-mail, mauvais mot de passe, entrée, commentaire, formulaire envoyé, pages interdites, sortie, aucun appel vers Firebase ni nom de l'équipe ; compte inconnu supprimé, compte ancien gardé ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Captures 1320 × 2868 et 2064 × 2752 faites avec la démo dans un navigateur, à refaire dans l'iPhone simulé après la mise en ligne. Non vérifié : le vrai compte de démo (pas encore créé), un vrai iPhone ou iPad.
- Statut : « go » de Jonas du 26/12, PR 580 fusionnée dans `main` (`bb8e321`), puis mise en ligne n° 699 annulée avant toute publication, à la demande de Jonas. Le site en ligne reste la version d'avant.

### 2026-12-26 — Accès de démo : garde-fous côté serveur (préparé, pas en ligne)

- `functions/compteDemo.js` (+ `compteDemo.test.js`, lancé avant chaque déploiement) : le compte de démo est refusé par le serveur et ne peut pas être ajouté dans « Équipe ». `OutilDevis.tsx` : la suppression d'un compte inconnu ne concerne que celui créé à l'instant par le bouton Google du CRM.
- Contrôle des accès fait en lecture seule, résultat donné à Jonas directement (jamais de détail de sécurité dans ce fichier : le dépôt est public).
- Vérifié : tsc 0 erreur, build OK, 73 tests, 70 fonctions chargées. Reste : essai avec le vrai compte de démo, puis Face ID, nombre sur l'icône, raccourcis et captures dans les simulateurs.
- Même jour, « oui corrige, bloque, ferme l'espace client et mets en ligne » (Jonas), par une tâche ponctuelle retirée, relu puis essayé sur le vrai serveur : règle `gonflage_signatures` resserrée (une signature par son lien, la liste pour l'équipe seulement) ; **création de comptes fermée dans Firebase** (Google, SMS, e-mail) ; **espace client fermé** (`crm_settings/client_space` : `enabled: false`), le mail de bienvenue demande l'avis d'imposition par mail.
- Conséquence : pour ajouter quelqu'un dans « Équipe », créer d'abord son compte dans la console Firebase (Authentication → Ajouter un utilisateur). Rouvrir l'espace client demande de rouvrir la création de comptes.
- Statut : go de Jonas du 26/12, PR 581, version `211738f`, déploiement n° 700 réussi (accès de démo de la PR 580 compris). Contrôlé sur le vrai site : connexion du CRM avec « Accès démo », confidentialité, /pac, accueil. Compte de démo créé par Jonas le même jour, entrée essayée par Jonas. Essai avec ce vrai compte (tâche ponctuelle retirée) : 224 lectures, écritures, fichiers et fonctions, tout refusé sauf la page publique d'une signature par son lien (voulu).

### 2026-12-26 — Appli iPhone : Face ID, nombre sur l'icône, raccourcis (préparé, pas en ligne)

- Accord de Jonas du 26/12 (« OK aussi pour Face ID, le nombre sur l'icône et les raccourcis avant l'envoi » ; widget et scanner plus tard).
- `ios-crm/Sources/Verrou.swift` (nouveau) : ouverture par Face ID, Touch ID ou le code, choisie par chacun dans Paramètres (`client/src/components/VerrouIphone.tsx`, visible seulement dans l'appli) ; redemandé après 2 minutes hors de l'appli ; les fiches sont cachées dans la liste des applis ouvertes.
- Nombre sur l'icône : notifications non lues, par la page (`crmNotifs.ts`) et par chaque notification (`functions/crmPush.js`). Raccourcis en appui long (`project.yml`) : Nouveau client, Rappels à faire, Formulaire de chantier → `/admin?raccourci=…` (`OutilDevis.tsx`).
- Captures App Store dans l'iPhone et l'iPad simulés : action `captures` de `ios-crm.yml`, `ios-crm/scripts/captures.mjs`. À lancer après la mise en ligne de la partie CRM.
- `/mon-espace` : dit tout de suite que l'espace client est fermé, au lieu de proposer de créer un compte (`ClientSpace.tsx`).
- Vérifié : tsc 0 erreur, build OK, 73 tests, raccourcis et réglage Face ID avec une fausse appli (téléphone, iPad). Non vérifié : vrai iPhone, compilation (essai n° 9 lancé).
- Statut : go de Jonas du 26/12, PR 582, version `654ffff`, déploiement n° 701 réussi, contrôlé sur le vrai site (raccourcis, réglage Face ID, espace client, /pac).
- Même jour, contrôle avant de déclarer « pas de suivi » à Apple : aucun appel à Meta ni carte de cookies dans le CRM, même avec les cookies acceptés sur le site (connexion et 6 pages). Ajout : le site ouvert depuis l'appli (`?appli=1`) n'affiche pas la carte de cookies et ne charge pas le Pixel (`accordPub.ts`, `EcranCRM.swift`). Go de Jonas du 26/12, PR 583, version `e6c95bf`, déploiement n° 702 réussi, contrôlé sur le vrai site.
- Même jour, défaut vu dans l'iPhone simulé : le grand arc orange de l'accueil du CRM était coupé net sous l'heure. `client/src/accueil-crm.css` : arc un peu plus petit et plus bas, entier. Vérifié sur 4 téléphones et iPad, build OK. Go de Jonas du 26/12, PR 584, version `8367dcd`, déploiement n° 703 réussi, contrôlé sur le vrai site.
- Même jour, captures n° 10 en échec : erreur Swift dans la ligne `?appli=1` de `EcranCRM.swift`, corrigée, captures relancées (n° 11).
- 27/12, captures n° 11 : l'appli finale se fabrique, mais 3 images sur 9 prises trop tôt (Mac de GitHub lent) et iPad en anglais. `ios-crm/scripts/captures.mjs` et `EcranCRM.swift` (simulateur seulement) : la photo attend que la page dise qu'elle est prête, appareils en français. Relancées (n° 12), envoi TestFlight préparé (n° 13), à valider par Jonas dans GitHub.
- 27/12, pas en ligne : `client/src/index.css`, sur iPhone et iPad les cases de date gardent leur largeur (la date débordait sur « Technicien » dans la pré-visite) ; `client/src/demo/clients.ts`, texte d'une notification inventée. tsc 0 erreur, build OK.
- 27/12, captures n° 12 : les 6 iPhone sont bonnes (envoyées à Jonas). iPad à refaire après la mise en ligne de la correction des dates (une image blanche, appareil encore en anglais) : script corrigé, `demande.json` accepte `"appareils": ["ipad"]`.
- 27/12 : correction des dates mise en ligne (go de Jonas), PR 585, version `b09ca33`, déploiement n° 704. Build 13 validé par Jonas dans GitHub, envoi à Apple en cours. Captures de l'iPad relancées.
- 27/12 : **build 13 (version 1.0) envoyé à Apple** (lancement n° 13, validé par Jonas), dans le groupe « Équipe IP5 » et choisi dans la fiche. 3 captures iPad bonnes (n° 14, en français, case de date corrigée visible) et envoyées à Jonas. Reste : essai sur un vrai appareil, clé APNs dans Firebase, statut commerçant, puis envoi à Apple avec l'accord de Jonas.

### 2026-12-27 — CRM sur iPad : l'appli du téléphone par défaut 

- Demande de Jonas : sur iPad, s'ouvrir comme sur le téléphone, et choisir la version ordinateur dans les réglages. `client/src/hooks/use-mobile.tsx` et `appareilTactile` (`client/src/lib/telephone.ts`) : toutes les tablettes et tous les téléphones, debout ou couchés. Réglage « Version du CRM » (Appli / Ordinateur) dans Paramètres, dans les deux versions ; le bouton « Version ordinateur » de « Plus » reste. `postcss.config.js` : les styles « grand écran » (md, lg, xl) ne s'appliquent pas quand le CRM est en version appli ; rien à faire de plus dans les pages.
- Les captures iPad de la fiche App Store montrent la version ordinateur : gardées telles quelles (choix de Jonas).
- Vérifié : tsc 0 erreur, build OK, 73 tests ; 12 écrans en 1032 × 1352 et 1376 × 1008, rien ne déborde ; aller-retour appli / ordinateur ; 14 pages du site et du CRM comparées avant / après (téléphone, ordinateur) : identiques ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPad.
- Statut : « Oui » de Jonas du 27/12, PR 586, version `c6c236a`, déploiement n° 705, contrôlé sur le vrai site avec un iPad simulé.

### 2026-12-27 — Appli du CRM : accueil refait, tout en bleu IP5

- Demande de Jonas. `client/src/pages/MobileLeads.tsx` : l'étiquette et l'appel forment un seul bouton arrondi en deux zones (à gauche l'étiquette en couleur douce, à droite le rond vert `#0f8a5f` pour appeler, vert demandé par Jonas), dans Clients et Rappels. La note « ⭐ 95 » devient un mot : « Bon profil » (70 et plus), « À vérifier » (45 et plus), « Profil faible » ; la fiche en donne les raisons (« propriétaire, maison, chauffage fioul »). Calcul de la note inchangé.
- `AppliTelephone.tsx`, `RappelRapide.tsx`, `crm-telephone.css` : haut de l'appli bleu nuit (même bleu que la barre d'état de l'appli iPhone), bouton « + » et tous les boutons orange en bleu, titre en haut de « Notifications » et « Plus ». Ordinateur inchangé.
- Même bandeau bleu sur tous les écrans (`client/src/components/Bandeau.tsx`) : titre en gros, dessous ce que c'est. Les tableaux s'annoncent tous « Tableau » puis « Pac Pac », « PRAIMY », « BETS » ou le nom du tableau ajouté. Aussi sur la fiche, la bulle, la fiche complète, « Nouveau client », Notifications et Plus.
- Même présentation pour tous les tableaux (`client/src/components/ListeTel.tsx`, à réutiliser pour tout nouveau tableau dans l'appli) : recherche, filtres, groupes, une ligne par client. Dossiers PRAIMY et Suivi des poses étaient encore des tableaux d'ordinateur sur téléphone ; un dossier touché s'ouvre en bas de l'écran avec les étapes à cocher.
- Défaut corrigé (`client/src/index.css`) : une règle insérée au milieu d'une autre inversait les couleurs des photos en mode sombre, aussi sur ordinateur.
- Vérifié : tsc 0 erreur, build OK, 73 tests ; 390 px clair et sombre, 360 px, 12 écrans sur iPad debout et couché, étiquette changée et numéro d'appel, rien ne déborde ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai iPhone.
- Les captures de la fiche App Store montrent l'ancien style : laissées telles quelles (choix de Jonas, l'appli va encore changer).
- Statut : « Oui » de Jonas du 27/12, PR 587, version `1d95550`, déploiement n° 706 réussi, contrôlé sur le vrai site avec un téléphone et un iPad simulés.

### 2026-12-27 — Appli du CRM : nouveau style « blanc et bleu doux » sur toutes les pages (préparé, pas en ligne)

- Maquette choisie par Jonas (« 1 » : liste en cartes, menu bleu nuit qui flotte avec le « + » à part), puis sa demande : toutes les autres pages dans ce style. Téléphone et tablette seulement, l'ordinateur ne change pas.
- `client/src/crm-telephone.css` : fond bleu très doux, cartes blanches arrondies sans cadre, onglets en mots soulignés, boutons arrondis ; les règles « Toutes les autres pages » habillent chaque page sans la réécrire. Une nouvelle page qui utilise `BarrePage` et `CARTE` prend ce style toute seule.
- `client/src/components/ListeTel.tsx` : `CarteClient`, la carte unique d'un client (initiales, nom, étiquette qu'on touche pour la changer, rond vert pour appeler) : Pac Pac, BETS, PRAIMY, Suivi des poses, Rappels, Chantiers. La recherche s'ouvre avec la loupe à côté du titre. À réutiliser pour tout nouveau tableau.
- `AppliTelephone.tsx` : menu du bas ; toucher ce menu ferme la fiche ouverte (`fermer` dans `lib/telephone.ts`). `Bandeau.tsx` : petit « Tableau », grand « Pac Pac ». `MobileLeads.tsx` : fiche centrée, 4 ronds (Appeler, WhatsApp, Commenter, Rappel), « … » ouvre la fiche complète. `PlanningChantiers.tsx` : Chantiers présenté comme les rappels. `NotifsFeed.tsx` : une carte par notification.
- Appli iPhone actuelle : la barre de l'heure reste bleu nuit (elle fait partie de l'appli envoyée à Apple) ; la page en sort avec des coins arrondis.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 73 tests ; 21 pages en 390 px, claires et sombres, écrans qui s'ouvrent par-dessus en 390 et 360 px, 24 écrans d'iPad, rien ne déborde, aucune erreur ; étiquette changée, recherche, retours du téléphone ; 5 pages d'ordinateur à 1440 et 1920 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30). Non vérifié : un vrai iPhone, le clavier réel, BETS avec des clients dedans.
- Statut : « Oui » de Jonas du 27/12, PR 588, version `2bfab45`, déploiement n° 707 réussi, contrôlé sur le vrai site (téléphone clair et sombre, ordinateur, /pac, accueil).

### 2026-12-27 — CRM : un seul menu et les mêmes noms, téléphone et ordinateur (préparé, pas en ligne)

- Demande de Jonas (« arrange-moi tout ça et aussi les noms, plus homogène et compréhensible, partout, sur l'ordi aussi »).
- `client/src/lib/menuCrm.ts` (nouveau) : seule liste des noms, des explications et des rubriques. Un mot par page : PRAIMY, BETS, Planning, Poseurs, Formulaires (avant Terrain), Publicité (Pub Meta), Marges, Barème, RGE, Documents, Actualités, Activité. Quatre rubriques : Clients, Chantiers, Chiffres, Entreprise, puis « Autres tableaux » (tableaux ajoutés). Ne plus écrire un nom de page ailleurs. Les adresses (`#terrain`, `#renta`…) ne changent pas.
- Menu enregistré avant (`crm_boards/sidebar`) : les anciennes rubriques passent sur les nouvelles, les groupes créés par l'équipe restent avec leur contenu ; un tableau que l'équipe avait mis dans une ancienne rubrique va dans « Autres tableaux ». Rien n'est écrit tant que personne ne range le menu (`menuV: 2`).
- Écran « Plus » du téléphone (`AppliTelephone.tsx`) : deux pages par ligne avec une petite explication, une seule couleur, boutons du haut sur un mot. Ordinateur : Poseurs, Documents, Actualités et Activité sont maintenant dans le menu (mêmes droits qu'avant).
- Vérifié : tsc 0 erreur, build OK, 73 tests ; « Plus » en 390 et 360 px, sombre et iPad (rien de coupé) ; menu à 1440 et 1920 px avec un ancien menu enregistré, pages ouvertes depuis le menu, page glissée à la souris ; 21 pages du téléphone ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : le vrai menu enregistré de l'équipe.
- Statut : « Oui » de Jonas du 27/12, PR 589, version `3dd2e60`, déploiement n° 708 réussi, contrôlé sur le vrai site.

### 2026-12-27 — Appli du CRM : barre du bas blanche, glisser pour changer de groupe (préparé, pas en ligne)

- Demandes de Jonas : « pas fan de la barre en bas » (4 barres proposées, il choisit la 2), puis glisser le doigt à gauche ou à droite pour voir les groupes, au lieu de seulement toucher. Téléphone et tablette seulement.
- `AppliTelephone.tsx`, `crm-telephone.css` : barre blanche arrondie qui flotte, nom écrit sous chaque icône, « + » bleu au milieu ; version sombre.
- `client/src/lib/glisser.ts` (nouveau) : le glissement marche sur toute rangée d'onglets marquée `data-glisse` avec des boutons `puceTel` (groupes de Pac Pac, BETS et tableaux ajoutés, PRAIMY, types de notifications, Rappels / Chantiers). La liste suit le doigt, l'onglet choisi se place au milieu. Le bord de l'écran reste au geste « retour » du téléphone. Un bouton d'action rangé avec les onglets ne doit pas garder la classe `tel-puce`.
- `MobileLeads.tsx` : un seul onglet choisi à la fois ; les groupes restent affichés quand « À appeler » ou « À ranger » est choisi.
- Vérifié (vrais gestes tactiles simulés) : tous les groupes dans les deux sens sur 390 px clair et sombre et 360 px, petit geste, bord de l'écran et défilement vertical sans effet, notifications, Rappels / Chantiers, PRAIMY ; 21 pages en 360 px et en sombre, iPad ; tsc 0 erreur, build OK, 73 tests ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : go de Jonas du 27/12, PR 590, version `5b047d9`, déploiement n° 709 réussi.

### 2026-12-27 — Appli du CRM : nouveau style partout, liste « À appeler », avis Google par WhatsApp

- Demandes de Jonas : une appli « très très simple, très belle, très épurée », où l'on voit l'étiquette du client, comment et quand l'appeler ; « + » au milieu de la barre ; puis un bouton d'avis Google qui ouvre WhatsApp avec un petit mot. Maquette essayée sur téléphone et approuvée. Téléphone et tablette seulement, sauf le bouton d'avis, aussi sur la fiche de l'ordinateur.
- **À réutiliser pour tout nouvel écran de l'appli** (`client/src/components/appli/`) : `Pages.tsx` (onglets en titre, on glisse d'une page à l'autre), `Morceaux.tsx` (`LigneTel`, `LigneClient`, `BoutonAppel`, `EtiquetteTel`), `FeuilleBas.tsx` (feuille du bas), `actions.ts` (étiquette, rappel, résultat d'appel, toujours annulables). Haut bleu nuit `#173a5e` (la même couleur que la barre d'état de l'appli iPhone), feuille blanche arrondie. Une page de l'ordinateur prend ce style toute seule : ses `BarrePage` se rangent dans le haut bleu, ses cartes deviennent des blocs gris clair (`crm-telephone.css`).
- **« À appeler »** (`client/src/lib/fileAppel.ts`) : le client à appeler en grand, puis la file. Mêmes règles que le brief de 10 h : jamais de lead frais pour Mebarek, dossiers avancés à Carole ou Alexis, jamais de client perdu. Au retour d'un appel, l'appli demande « Alors ? » (`apresAppel.ts`) : intéressé, pas répondu, à rappeler, pas intéressé.
- **Petits mots WhatsApp** (`client/src/lib/motsWhatsApp.ts`) : le bouton WhatsApp propose des messages déjà écrits, le plus utile en premier (avis Google, pas réussi à vous joindre, documents qui manquent, proposition, confirmer un rendez-vous). Rien ne part sans que la personne l'envoie dans WhatsApp. « Demander un avis Google » (`AvisGoogle.tsx`) sur la fiche des clients signés, posés, et des anciens clients LED ; Planning → À organiser liste les posés sans demande. La trace dans la fiche évite le mail automatique d'après la pose.
- **Corrigé** : `functions/avisApresPose.js` prenait « Installation prévue » et « installer bets » pour des poses faites : la demande d'avis pouvait partir avant la pose (test ajouté). Même erreur dans Parrainage. Fiche des leads du robot : « Écouter l'appel du robot ».
- Retirés, remplacés par les morceaux ci-dessus : `ListeTel.tsx`, `Bandeau.tsx`, `RappelRapide.tsx`, `lib/glisser.ts`. « Plus » s'appelle « Menu ».
- Vérifié (2 500 fiches fictives, vraies écritures dans une fausse base) : tsc 0 erreur, build OK, 74 tests ; 320, 360, 390 et 412 px, clair et sombre, téléphone couché, iPad debout et couché ; glisser, geste retour, annuler, nouveau client, commentaire, notifications, raccourcis de l'iPhone, version ordinateur ; comptes de Jonas, Carole et Mebarek ; accès démo ; processeur ÷4 : 17 ms par image. Ordinateur 1440 et 1920 px inchangé, Pac Pac Tableau (vert 5) et Liste (vert 11), BETS (orange 12), aucune erreur. Non vérifié : un vrai téléphone, le vrai clavier, l'envoi réel dans WhatsApp.
- Statut : « tu peux envoyer ça, tu peux travailler sur la version publique du site » de Jonas du 27/12, PR 591, version `aa9ea2e`, déploiement n° 710 réussi. Contrôlé sur le vrai site avec l'accès démo : appli, messages WhatsApp, ordinateur, connexion, /pac et accueil sans erreur. Les photos de la fiche App Store montrent encore l'ancien style.

### 2026-12-27 — Appli sans chargement, nouveaux leads en premier, adresses mail visibles partout

- Demandes de Jonas : plus de chargement entre les pages, les nouveaux leads en gros en premier, « À appeler » dans Planning avec les heures exactes, faire comprendre qu'on peut glisser ; puis la colonne mail dans tous les tableaux et l'adresse dans la bulle.
- **Pages sans chargement** : `pages/pagesAPart.ts` (seule liste des pages chargées à part, préparées quand l'appareil se repose), `lib/pageAPart.ts`, `lib/garde.ts` (`useGarde` : une page s'ouvre avec ce qu'elle a lu la dernière fois, puis se met à jour ; une page qui réécrit toute sa liste attend d'avoir lu la version à jour), `components/appli/Ecran.tsx` (Clients et Planning restent prêts derrière). Nouvelle page : une ligne dans `pagesAPart.ts`, et `useGarde` si elle attend le serveur. `main.tsx` : une page préparée en arrière-plan ou un réseau coupé ne recharge plus l'écran.
- **Clients** (`MobileLeads.tsx`, `lib/fileAppel.ts` `nouveauxLeads`) : le nouveau lead à appeler en grand, puis « Pas encore appelés » et « Déjà appelés ». Mebarek s'ouvre sur ses clients (règle des leads frais). **Planning** (`components/appli/Planning.tsx`) : À appeler (heure à gauche, un titre par jour), À relancer, Chantiers, À organiser. **Glisser** (`components/appli/Glisser.tsx`) : démonstration à l'ouverture, trois fois au plus, et une flèche au bout des onglets.
- **Mails** : colonne « Email » dans tous les tableaux, à côté du téléphone (`placerMail` dans `lib/crmColumns.ts`), réaffichée une fois sur chaque appareil ; adresse dans la Liste, PRAIMY et la fiche du téléphone ; client sans adresse : on la tape dans la bulle, elle va dans sa fiche. Comptage en lecture seule : aucune adresse effacée, mais 1 883 fiches de Pac Pac sur 2 420 n'en ont pas (import Monday surtout ; le simulateur ne la demande plus depuis le 16/12).
- **1 495 adresses remises** (tous tableaux) dans des cases vides, retrouvées par le même numéro de téléphone (archive Monday, demandes du site, autres fiches) : script ponctuel autorisé par Jonas, retiré, relu 1 495 / 1 495, nombres seulement. Sauvegarde `crm_rangement/2026-12-27-mails/fiches/*`. Laissées de côté : 34 douteuses, 126 adresses partagées par plusieurs numéros, 395 introuvables.
- Vérifié (fiches fictives, processeur ÷4) : chargement visible 7,1 s sur 48 changements de page → 0,2 s ; tsc 0 erreur, build OK, 74 tests ; gestes, comptes de Jonas, Carole et Mebarek, 320 à 430 px, téléphone couché, iPad, sombre ; Pac Pac Tableau (vert 5) et Liste (vert 11), aucune erreur ; accès démo parcouru. Non vérifié : un vrai téléphone.
- Statut : « Mets tout en ligne » de Jonas du 27/12, PR 592, version `d5695bd`, déploiement n° 711 réussi, contrôlé sur le vrai site (appli et ordinateur avec l'accès démo, /pac, accueil).

### 2026-12-27 — Simulateur : case « Votre mail (facultatif) » après l'envoi

- « Ajoute la case mail » de Jonas. `client/src/pages/ip5-sections.tsx` (`MailFacultatif`) : sur l'écran « Demande envoyée », sous le choix de l'heure, donc quand la demande est déjà partie. Toutes les pages du simulateur ; pas en zone H3, comme le choix de l'heure. `pac-moderne.css` : bord de la case.
- `functions/creneauAppel.js` (action `mail`, + `creneauAppel.test.js`, lancé avant chaque déploiement) : une seule fois, dans les 2 h. L'adresse va dans la demande et dans la fiche (une adresse déjà notée n'est pas remplacée), avec une note. Le mail de bienvenue part ensuite (`functions/index.js`), une seule fois et avec le même interrupteur ⚡ qu'avant ; pas pour un client qui a refait la simulation.
- Vérifié : tsc 0 erreur, build OK, 76 tests ; parcours complets avec une fausse base (412 clair, 390 sombre, 360 depuis l'accueil, ordinateur 1440 px) : une seule demande, adresse fausse signalée, rien ne déborde, aucune erreur. Pac Pac non touché. Non vérifié : le vrai serveur et l'envoi réel du mail.
- Statut : « Mets la case en ligne » de Jonas du 27/12, PR 593, version `a379853`, déploiement n° 712 réussi. Parcours refaits sur le vrai site sans envoyer de demande.

### 2026-12-28 — Appli du CRM : fiche client plus simple

- Demande de Jonas : c'était « galère » d'entrer dans une fiche, les infos doivent être dedans, simple pour ses parents. Téléphone et tablette seulement.
- **Entrer dans la fiche** (`client/src/components/appli/Morceaux.tsx`, `crm-telephone.css`) : toucher n'importe où sur un client ouvre sa fiche, sauf l'étiquette et le rond vert d'appel (plus petit, il ne dit plus l'heure : elle est écrite à côté de l'étiquette). Le premier client en grand s'ouvre pareil, avec un bouton « Voir sa fiche ». La zone de l'étiquette débordait sur la ligne et s'ouvrait à la place de la fiche : réduite. Planning : toucher l'heure ouvre la fiche.
- **La fiche** (`Fiche.tsx`) : « Retour » écrit, Appeler en grand, quatre gestes avec leur nom (WhatsApp, Mail, Rappel, Documents), puis « Ses infos » l'une sous l'autre (« À demander » quand il manque quelque chose, on touche pour corriger), puis les commentaires. Plus de « … ».
- `Feuilles.tsx` : mail et revenus modifiables, documents dans une feuille. `LeadChat.tsx` (`ecrireMail`) : « Mail » ouvre tout de suite le mail à écrire, « retour » ramène à la fiche.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 76 tests ; gestes sur 360, 390 sombre, 412 px et iPad ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 11), aucune erreur ; accès démo. Non vérifié : un vrai téléphone.
- Statut : « Go » de Jonas du 28/12, PR 594, version `96793e1`, déploiement n° 713 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Appli : commentaires comme WhatsApp ; message de bienvenue avec la brochure

- Demandes de Jonas. Téléphone et tablette seulement, sauf le mail et la page brochure.
- **Liste** (`crm-telephone.css`, `Morceaux.tsx`) : étiquette et infos plus petites ; environ 90 % d'une ligne ouvre la fiche. Premier nouveau lead : Appeler, WhatsApp, Sa fiche.
- **Fiche** (`Fiche.tsx`) : nom et étiquette toujours en haut, deux onglets, « Ses infos » (Contact, Sa maison, Suivi) et « Commentaires » (on touche ou on glisse). La bulle et les notifications ouvrent les commentaires de la même fiche.
- **Commentaires** (`components/appli/Fil.tsx`, nouveau, aussi dans `LeadChat.tsx` sur téléphone) : date qui reste en haut, nom en couleur, heure dans chaque bulle, changements au milieu. Toucher un message : qui, quand, qui a été prévenu, répondre, copier. Une réponse garde le message d'origine sur sa première ligne (`↩ Nom : « … »`).
- **Message de bienvenue WhatsApp** : bouton dans le mail « Nouveau lead » (`functions/messageLead.js`, `mailEquipe.js` ; pas pour un numéro fixe ni « Pas éligible ») et dans l'appli (`motsWhatsApp.ts`, noté dans l'historique). Même texte aux deux endroits : les changer ensemble. Depuis le mail, rien n'est noté dans la fiche.
- **Brochure** : `client/public/brochure/` (page `ip5energie.fr/brochure`, PDF de Jonas), photo de partage `og/brochure.jpg`. WhatsApp ne permet pas de joindre un fichier depuis un lien ; « Envoyer la brochure en PDF » passe par le partage du téléphone.
- Vérifié : tsc 0 erreur, build OK, 79 tests ; 360, 390 sombre, 412 px et iPad ; gestes, réponse, retours, accès démo ; mail à 320 et 390 px ; Pac Pac Tableau (vert 5) et Liste (vert 11) à 1440 et 1920 px, aucune erreur. Non vérifié : un vrai téléphone, l'aperçu dans WhatsApp, le partage du PDF.
- Statut : « Mets tout en ligne » de Jonas du 28/12, PR 595, version `4b1c8c7`, déploiement n° 714 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Groupe « 🧪 Test » avec deux clients de test ; mail du lundi corrigé

- Demande de Jonas : les numéros de ses parents en clients de test, dans un groupe à part, tout à la fin. Écrit dans la base par un script ponctuel, retiré, relu 2 sur 2 : groupe `test` en dernier dans `crm_boards/leads`, fiches `crm_leads/test_1` et `test_2` (sans étiquette, source `test`, `vientDeMeta: "non"`). Ni mail, ni notification, ni envoi à Meta. Sauvegarde des groupes : `crm_rangement/2026-12-28-test`.
- `client/src/pages/MobileLeads.tsx` : dans l'appli, l'onglet « Test » vient après « À ranger ». Les clients de test ne comptent ni dans le mail du lundi ni dans celui de 10 h.
- **Mail du lundi** (`functions/rapportLundi.js`) : il comptait comme leads reçus les 220 fiches ajoutées à la main le 22/12 (anciens clients LED, rendez-vous de Mebarek). Semaine du 21 au 27/12 : 234 avant, 14 après. `functions/prioritesJour.js` : ces deux listes ne sont plus prises pour des nouveaux leads dans le mail de 10 h (même règle que l'appli) ; les 5 clients affichés pour chacun ne changent pas.
- **Tests avant mise en ligne** (`deploy-hosting.yml`) : il manquait une espace depuis la PR 593, donc `creneauAppel` et `metaLeads` (5 tests) n'étaient plus lancés, sans erreur. Corrigé, avec un nouveau test `rapportLundi`.
- Vérifié : 81 tests (22 fichiers sur 22), tsc 0 erreur, build OK ; appli à 360, 390 sombre et 412 px (dernier onglet, fiche, message de bienvenue vers le bon numéro, absents des listes d'appels) ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur ; chiffres comparés avant / après sur les vraies fiches, en lecture seule.
- Statut : « Mets tout en ligne » de Jonas du 28/12, PR 596, version `c7951e3`, déploiement n° 715 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Appli : demande d'avis Google pour tous les clients

- Demande de Jonas : elle manquait dans le menu WhatsApp des nouveaux leads. `client/src/lib/motsWhatsApp.ts` : proposée à tous, texte adapté si le client n'a pas signé ; grand bouton de la fiche aussi sur les clients de test. Une demande faite avant la pose empêche toujours le mail automatique d'après la pose.
- Vérifié : tsc 0 erreur, build OK, 81 tests ; 360, 390 sombre et 412 px ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur.
- Maquettes A, B, C de la page d'accueil de l'appli envoyées à Jonas (boutons mieux séparés) : rien de codé, son choix d'abord.
- Statut : en ligne avec la PR 597 (voir plus bas).

### 2026-12-28 — Appli : carte client et fiche refaites d'après les maquettes de Jonas

- Maquettes proposées, choix de Jonas : **A1** pour la liste, **F1** pour la fiche. Téléphone et tablette seulement. (Maquettes d'abord ; depuis le 28/12, le modèle P1 est validé pour toutes les pages, voir plus bas.)
- **Liste** (`components/appli/Morceaux.tsx`, `LigneTel`, donc tous les tableaux) : une carte blanche par client sur fond gris clair, son nom et le bouton « Fiche », puis un trait et deux cases séparées, l'étiquette et « Appeler ». WhatsApp n'est plus dans la liste. Premier client en grand : « Appeler » et « Voir la fiche ».
- **Fiche** (`Fiche.tsx`) : une seule page, sans onglets. « Appeler » en grand, puis WhatsApp, Gmail, Rappel et Documents avec leurs logos en couleur (`Logos.tsx`, nouveau) ; ses infos ; les 2 derniers commentaires « entre nous », la conversation entière s'ouvre par-dessus ; le suivi.
- `crm-telephone.css` : page gris clair (`--t-fond`), blocs blancs (`--t-case`), l'inverse dans les feuilles du bas. `teinte` (`lib/etiquetteTel.ts`) donne aussi la couleur en texte, toujours lisible.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 81 tests ; 360, 390 sombre, 412 px et iPad, 18 pages ; gestes, retours, étiquette, appel, commentaire, Gmail, avis Google ; accès démo ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets tout en ligne » de Jonas du 28/12, PR 597, version `f4abc37`, déploiement n° 716 réussi (avec la demande d'avis Google pour tous), contrôlé sur le vrai site avec l'accès démo.
- Suite demandée par Jonas : toutes les pages de l'appli, une par une ; à chaque fois une seule image, l'actuelle à gauche et 3 propositions. Planning envoyé (P1, P2, P3), en attente de son choix.

### 2026-12-28 — Appli : modèle « P1 » sur toutes les pages

- Choix de Jonas après les maquettes : Planning P1, puis « pour toutes les pages, c'est P1 ». Téléphone et tablette seulement. **Modèle à suivre pour tout nouvel écran** : nom de la page en haut à gauche, onglets en boutons dessous (`components/appli/Pages.tsx`, `BarrePage`), cartes blanches sur fond gris-bleu (`--t-fond`), pas de phrase d'explication dans le haut.
- **Clients** (`MobileLeads.tsx`) : les groupes tout en haut, sur deux rangées ; le gros bloc bleu du premier client est retiré.
- **Étiquette** (`MenuEtiquette` dans `Feuilles.tsx`) : une petite liste s'ouvre juste sous le bouton, de la même largeur, qu'on fait défiler. Style épuré voulu par Jonas : fond blanc, un point de la couleur exacte de l'ordinateur (`--h`), le nom dans la même teinte. **Pas de bandeau de couleur plein** (essayé, refusé).
- **Planning** (`Planning.tsx`, `lib/agendaChantiers.ts`) : « Ma journée » heure par heure, appels, pré-visites et poses ensemble, trait rouge à l'heure qu'il est ; jours en haut ; « À relancer », « À organiser ».
- **Notifs** : ce qui reste à voir en grand avec le bouton utile, puis ce qui est vu. **Menu** : une carte par rubrique.
- **Autres pages** : un tableau d'ordinateur trop large devient tout seul une carte par ligne (`lib/tableauxTel.ts` ; `data-tableau-libre` pour l'éviter). Marges : une carte par zone, réglages repliés. Barème : les quatre profils du foyer choisi. Filtres sur une seule ligne (`RangeeBarre`).
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 81 tests ; 360 sombre, 390 et 412 px, 18 pages sans débordement, iPad debout et couché ; gestes, retours, étiquette, rappel, appel, avis Google ; comptes de Jonas, Carole et Mebarek ; accès démo ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets l'appli en ligne » de Jonas du 28/12, PR 600, version `9c914c4`, déploiement n° 719 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Apple : renseignements demandés (règle 2.1), page Confidentialité corrigée

- Apple n'a signalé aucun défaut dans l'appli iPhone : il demande une vidéo sur un vrai appareil et une description. Réponse préparée pour Jonas ; pas de nouvelle version à envoyer. Demande « non répertoriée » toujours en attente.
- `client/src/pages/Legal.tsx`, partie « Application CRM IP5 » : l'assistant facultatif des fiches utilise Claude (Anthropic), pas Google Gemini (erreur du 26/12). L'assistant du site public reste Gemini.
- Statut : « go mets en ligne l'article et la correction » de Jonas du 28/12, PR 598, version `ac5d8cd`, déploiement n° 717 réussi, contrôlé sur le vrai site (téléphone et ordinateur).

### 2026-12-28 — Article « Pompe à chaleur : où poser l'unité extérieure » (préparé, pas en ligne)

- Tâche du lundi. `client/src/pages/articles-data.ts` (rubrique Pompe à chaleur, slug `pompe-a-chaleur-bruit-voisin-ou-poser-unite-exterieure`) et sa photo de couverture (photo IP5 recadrée en 16:9, en attendant une photo choisie par Jonas). Sources lues : CidB, réponse ministérielle du 19/03/2024, service-public. À retenir : les limites de 5 et 3 décibels visent les activités professionnelles, pas un particulier.
- `main` (PR 591 à 597) repris dans la branche.
- Vérifié : tsc 0 erreur, build OK, page de l'article à 390 et 1440 px, aucune erreur, rien ne déborde.
- Statut : « go mets en ligne l'article et la correction » de Jonas du 28/12, PR 598, version `ac5d8cd`, déploiement n° 717 réussi, contrôlé sur le vrai site (téléphone et ordinateur).
- Même jour, demande de Jonas : photo de couverture remplacée par la photo Pexels « pompe à chaleur au jardin » déjà utilisée sur /pac (libre de droits, « Photo d'illustration »). **Pour les prochains articles : pas de photo de chantier envoyée par l'équipe, prendre une belle photo libre de droits.** En ligne : PR 599, version `2e79c80`, déploiement n° 718 réussi, contrôlé sur le vrai site.

### 2026-12-28 — Appli : noms des groupes comme avant, groupes à la suite, barre collée en bas

- Retours de Jonas après la mise en ligne du modèle P1. **Clients** (`MobileLeads.tsx`, `Pages.tsx`) : les noms des groupes de nouveau en grand sur une seule ligne, tout en haut (les deux rangées de boutons sont retirées, refusées). Dessous, les groupes l'un sous l'autre dans le même ordre : Nouveaux leads, Anciens clients LED… (le nom du groupe reste en haut pendant qu'on le lit). Plus de « Pas encore appelés / Déjà appelés » : **l'ordre des appels est dans Planning, pas dans Clients**.
- **Barre du bas** (`Barre.tsx`, `crm-telephone.css`) : collée en bas, sur toute la largeur, pleine, **plus flottante**.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 81 tests ; ordre des 14 groupes identique en haut et dans la liste (360, 390 sombre, 412 px, iPad) ; gestes, 18 pages, accès démo ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : branche seulement, en attente du go de Jonas.

### 2026-12-28 — Captures App Store avec le design actuel, démo comparée au vrai compte

- `ios-crm/scripts/vues.mjs` (nouveau : les 6 écrans iPhone et les 3 écrans iPad, essayés d'abord dans un navigateur), `captures.mjs`, `ios-crm.yml` (iPhone et iPad en même temps, chacun sur son Mac), `EcranCRM.swift` (simulateur seulement : bulle « Glissez » cachée). Rien ne change dans le CRM ni dans l'appli envoyée à Apple.
- Points rouge, jaune et vert vus sur la vidéo de Jonas : fenêtre réduite sur son iPad, pas un défaut. Rien à corriger, pas de nouvelle version.
- Captures faites le 28/12 (lancement n° 15) : 6 iPhone 1320 × 2868 et 3 iPad 2064 × 2752, contrôlées et envoyées à Jonas, après les PR 602 et 603 (design en ligne à ce moment-là). Jonas : un petit changement ensuite n'est pas grave, ne pas refaire les captures pour ça.

### 2026-12-28 — Chantiers posés en 2026 (lecture seule, demande de Jonas)

- Pour le dossier RGE « vente et pose en sous-traitance » (CERQUAL). Script et workflow ponctuels, résultat chiffré, retirés ; aucun nom sur GitHub ni dans les journaux. Praimy : 7 poses terminées (novembre et décembre 2026), 27 dossiers signés pas encore posés. Rien modifié.
- Constat : ces 7 poses ne sont pas marquées « Installé » dans Pac Pac (elles le sont dans Praimy et dans le Suivi des poses). À corriger seulement avec le go de Jonas.

- Statut : « Mets en ligne » de Jonas du 28/12, PR 601, version `0e5fd23`, déploiement n° 720 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Appli : heure de Paris, onglet qui suit la lecture, fiche avec des titres

- Demandes de Jonas. **« + » → Commentaire ou Rappel** (`Chercher.tsx`, `question`) : « Écrire à propos de qui ? » et « Rappeler quel client ? » étaient cachés par la case de recherche ; la question est maintenant posée au-dessus et reste visible en défilant.
- **Fiche** (`Fiche.tsx`, `Theme`) : « Ses infos » rangées sous quatre titres, Contact, Maison (avec le logement), Revenus (personnes, profil d'aides, revenu fiscal) et Chantier (pré-visite, pose). Mêmes titres dans « Modifier » (`Feuilles.tsx`).
- **Clients** (`Pages.tsx`, `onLire` ; `MobileLeads.tsx`) : en descendant, le grand nom du haut suit le groupe qu'on lit ; glisser ou toucher la flèche part de ce groupe ; toucher le nom ramène à son début.
- **Heure de Paris** (`aParis` dans `lib/crm.ts`, seule règle, à utiliser au lieu de `new Date()` pour lire l'heure ou le jour) : rappels, retards, trait rouge, commentaires, notifications, calendrier, choix d'un rappel, aussi sur ordinateur. Fichier d'agenda (`lib/ics.ts`) écrit en temps universel : l'alarme sonne à la bonne heure à l'étranger.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 81 tests ; téléphones réglés sur Jérusalem, Paris et New York (même heure affichée) ; 360 sombre, 390, 412 px, iPad, gestes, 18 pages ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « tu peux mettre les améliorations de l'appli à jour » de Jonas du 28/12, PR 602, version `6fe9132`, déploiement n° 721 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Message de bienvenue WhatsApp refait

- **Message de bienvenue WhatsApp** (texte demandé par Alexis et Jonas ; `functions/messageLead.js` et `motsWhatsApp.ts`, même texte) : mêmes mots que la vidéo de la pub (demande de Jonas) : grâce à la prime CEE, jusqu'à 100 % selon les revenus et la maison, étude, pré-visite et dossier gratuits, court comme le modèle d'Alexis (ni MaPrimeRénov' ni année : le message reste bon après 2027) ; puis le lien de la brochure (image et page gardées, choix de Jonas), puis Carole appelle « dans la journée » (« très vite » après 17 h et le dimanche) ou au moment demandé par le client : jour et heure choisis, plage, « le matin », « mardi » (réponse du formulaire Facebook ; `momentSouhaite`), avec son numéro.
- Vérifié : tsc 0 erreur, 82 tests, chaque moment d'appel contrôlé dans l'appli et dans le mail.
- Statut : « Mets le message en ligne » de Jonas du 28/12, PR 603, version `7b7d3db`, déploiement n° 722 réussi, message relu sur le vrai site avec l'accès démo. À confirmer avec PRAIMY : « jusqu'à 100 % » avec la prime CEE seule.

### 2026-12-28 — Appli : page du mail façon Gmail, écrans qui ne sautent plus

- Demande de Jonas (vidéo de son téléphone). **Mail** (`components/appli/MailTel.tsx`, nouveau ; `LeadChat.tsx`) : À, De, une ligne de modèles qu'on fait glisser sur le côté, Objet, puis le message sur le reste de l'écran ; trombone et « Envoyer » en haut ; client sans adresse : on la tape sur la ligne « À » ; aperçu d'un mail libre à la demande. Même envoi et mêmes modèles qu'avant. Ordinateur inchangé.
- **Sauts corrigés** : dans WhatsApp, « Envoyer la brochure en PDF » arrivait une seconde après et poussait la feuille (la ligne est là tout de suite, `Feuilles.tsx`) ; le fond gris disparaissait d'un coup à la fermeture de toutes les feuilles (`tel-efface`, `crm-telephone.css`) ; les noms des modèles sont gardés sur l'appareil (`crm-modeles-mail`) et chargés dès l'ouverture d'une fiche.
- Vérifié (fiches fictives, aucun vrai mail) : tsc 0 erreur, build OK, 82 tests ; 360 sombre, 412 px et iPad : positions mesurées avant et après chargement, envoi, fichier joint, adresse ajoutée ; gestes et écrans de l'appli ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur ; accès démo. Non vérifié : un vrai téléphone.
- Statut : « Mets en ligne » de Jonas du 28/12, PR 604, version `9f26375`, déploiement n° 723 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Appli : couleurs des étiquettes bien différentes

- Demande de Jonas (exception au gel du design). `client/src/lib/etiquetteTel.ts` (`couleurTel`, `FAMILLES`) : une famille = une teinte (orange = nouveau lead, bleu = à appeler, violet et rose = à rappeler, jaune et brun = NRP, vert = ça avance, turquoise = documents et propositions, rouge et gris = perdu), reconnue par le nom de l'étiquette ; une étiquette inconnue garde sa couleur. `crm-telephone.css` : fond très clair de la même couleur, **plein pour « Nouveau lead »** seulement. Téléphone et tablette ; l'ordinateur et les données ne changent pas.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 82 tests ; liste, menu et fiche à 390 px clair et sombre et 360 px, rien ne déborde ; Pac Pac Tableau et Liste sur ordinateur, couleurs présentes ; aucune erreur.
- Statut : « oui mets les nouvelles couleurs en ligne » de Jonas du 28/12, PR 605, version `fe68213`, déploiement n° 724 réussi. Contrôlé sur le vrai site avec l'accès démo (téléphone, ordinateur), /pac et accueil : aucune erreur.
- Branche seulement, à joindre à la prochaine mise en ligne : une étiquette appelée « Nouveau » tout court (celle de l'accès démo) sera aussi en orange plein.

### 2026-12-28 — Appli : lumière sur les clients à rappeler, « Rappelé », « Pas avant »

- Demandes de Jonas. **Nouveau lead en bleu électrique** (`#4a2bff`, son choix parmi 3) ; « À relancer » prend l'orange.
- **Lumière** (`aRappelerLa` dans `lib/fileAppel.ts`, `[data-lumiere]` dans `crm-telephone.css`) : le jour du rappel, à partir de 20 min avant l'heure, la carte a un contour doré qui respire et un point qui scintille (Notifs, Clients, Planning). Pas sur les vieux rappels en retard, sinon tout brillerait. Coupée si le téléphone demande moins d'animations.
- **« Rappelé »** (`BoutonRappele`, `rappelFait` dans `appli/actions.ts`) : un geste, le rappel est terminé, une ligne dans la discussion, notification vue, annulable ; un rappel reposé à plus tard entre-temps reste. L'étiquette se change sur place dans Notifs et Planning.
- **« Pas avant demain à 10h »** (`pasAvant` dans `lib/rappel.ts`, seule règle) quand le client a choisi son heure lui-même (`fields.creneauAppel`) : appli (Clients, Planning, Notifs, fiche ; bouton « Appeler » gris jusque-là) et ordinateur (Tableau et Liste, en petit sous le nom).
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 82 tests ; étiquette changée et « Rappelé » dans Notifs et Planning à 390 px clair et sombre et 360 px, rien ne déborde ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, couleurs présentes, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets tout ça en ligne » de Jonas du 28/12, PR 606, version `51c0929`, déploiement n° 725 réussi. Contrôlé sur le vrai site avec l'accès démo : bleu électrique, « Rappelé », Planning, ordinateur, /pac et accueil, aucune erreur ; la lumière et « Pas avant » n'y ont pas de client pour s'afficher (vus seulement avec les fiches fictives).

### 2026-12-28 — Appli : retour partout, planning plus clair, bleu adouci (préparé, pas en ligne)

- Demandes de Jonas. **Arrondi de Clients** : le nom de groupe collé en haut passait par-dessus l'arrondi du bandeau et le coupait net (`.tel-haut` dans `crm-telephone.css`, `z-index`).
- **Nouveau lead** : bleu indigo doux `#4a63d3` (le bleu électrique faisait mal aux yeux).
- **Retour** (`AppliTelephone.tsx`, `pile`) : flèche en haut à gauche sur tous les écrans sauf l'accueil Clients ; elle ramène à l'écran d'où l'on vient, comme le bouton retour du téléphone. La barre du bas revient à un écran déjà ouvert, « Clients » remet à zéro. `PagesTel` et le haut des pages simples l'affichent seuls (`recul`) : rien à faire pour un nouvel écran, appeler `reculer()` au besoin.
- **Boutons qui mènent au bon endroit** : fiche → Maison, Revenus ou Suivi ouvre la feuille sur cette partie ; Chantier ouvre les dates de pré-visite et de pose (avant : la fiche complète) ; « Répondre » et « + → Commentaire » ouvrent la case pour écrire ; la notification « Demain : 2 poses » ouvre le planning sur ce jour-là ; « nouveaux leads à appeler » ouvre toujours ce groupe.
- **Planning** (`Planning.tsx`) : sous chaque jour, le nombre de choses à faire (au lieu des points) ; les retards à part, « À rattraper » ; icône par type ; « Maintenant » écrit sur le trait rouge ; bouton « Aujourd'hui » quand on regarde un autre jour.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 82 tests ; environ 50 trajets contrôlés sur 390 px clair et sombre et 360 px (bon écran, flèche présente, retour au bon endroit, avec la flèche et le retour du téléphone), 11 pages du menu, rien ne déborde ; Pac Pac Tableau et Liste sur ordinateur, couleurs présentes ; aucune erreur. Non vérifié : un vrai téléphone.
- Statut : branche seulement, en attente du go de Jonas.

### 2026-12-28 — Dossier RGE : nouveau Kbis rangé, étape pas cochée

- « Range le Kbis » de Jonas. Kbis à jour au 24/12/2026, avec les pompes à chaleur, déposé sur la ligne `kbis-nouveau`. Avis « à revoir » : le greffe attend encore la preuve de l'inscription comme artisan. L'étape sera cochée avec un Kbis sans cette condition. Copies et fichier chiffré retirés.

### 2026-12-28 — Appli : les cinq pages refaites d'après les maquettes choisies, barre du bas bleu nuit (en ligne)

- Maquettes choisies par Jonas : Clients C1-B, fiche F-A, Planning P-A, Notifs N-A, Menu M-A ; haut et bas : L1. Téléphone et tablette seulement. Mis en ligne avant la réponse d'Apple, avec son accord.
- **Une seule carte partout** (`LigneTel` dans `components/appli/Morceaux.tsx`) : Clients, Planning, Notifs, BETS, PRAIMY, Suivi des poses, chantiers. En haut le nom, et à droite quand l'appeler (et « Rappelé ») ; un trait ; trois cases : l'étiquette (un point et un mot de sa couleur, **jamais de fond de couleur**, nouveau lead compris), « Fiche », « Appeler ». Le nom du premier groupe n'est plus répété sous le grand titre ; les titres de groupe ne restent plus collés en haut.
- **Fiche** (`Fiche.tsx`) : ses infos en quatre petites cases (Contact, Maison, Revenus, Chantier), on touche pour corriger ; « Suivi » sur une ligne : groupe, étape, date d'arrivée et fiche complète sont dans sa feuille.
- **Planning** : « En retard » d'abord, trait rouge « Maintenant », puis la suite. Retirés : la ligne « N nouveaux leads à appeler » (ils sont dans Clients) et le titre du jour quand c'est aujourd'hui.
- **Notifs** : « À voir », puis « Déjà vu » dans une seule liste ; loupe en haut. **Menu** : une explication sous chaque page (`sousNom`), réglages en bas.
- **Haut et barre du bas** : bleu nuit, tout droits (**arrondis refusés par Jonas**, `.tel-coins` retiré), toujours collés aux bords. Le vrai logo d'IP5 en transparence (`assets/logo-symbole.svg`, tracé de `pages/ip5-logo.ts`, jamais redessiné de mémoire), en haut à droite et en bas à gauche ; force du logo : `opacity: .09` dans `crm-telephone.css` (0,17 trop visible pour Jonas).
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 82 tests ; 360, 390 et 412 px, clair et sombre, iPad ; gestes, retours, étiquette, rappel, « Rappelé », appel, commentaires, Gmail, avis Google, téléphone réglé sur un autre pays ; comptes de Carole et Mebarek ; 11 pages du menu, rien ne déborde ; accès démo ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets la nouvelle appli en ligne » de Jonas du 28/12, PR 608, version `dfd86f6`, déploiement n° 727 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Appli : logo en grand dans Clients, dégradé lumineux sur les autres pages (en ligne)

- Choix de Jonas sur maquettes : « T1 » pour Clients seulement (le vrai logo en grand, son sommet en haut, sa base dans la barre du bas), « F1 » partout ailleurs (dégradé qui s'éclaire vers la droite en haut, vers la gauche en bas). La barre du bas suit la page ouverte. Taille des bandeaux inchangée. `client/src/crm-telephone.css` seulement ; téléphone et tablette.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK ; 360, 390 et 412 px, clair et sombre, iPad ; gestes, 18 pages, rien ne déborde ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets les nouveaux bandeaux en ligne » de Jonas du 28/12, PR 609, version `53c7dc3`, déploiement n° 728 réussi, contrôlé sur le vrai site avec l'accès démo.
- Même jour, demande de Jonas après la mise en ligne : **le même dégradé partout, Clients compris**, plus de logo dans les bandeaux (`logo-symbole.svg` retiré). Mêmes vérifications refaites, aucune erreur. Statut : en ligne avec le point suivant.
- Même jour, choix de Jonas sur maquettes animées (« K1 ») : **nouvel écran de chargement de l'appli** (téléphone et tablette). À l'ouverture, bleu nuit et logo blanc traversé d'un reflet, affiché par `client/index.html` avant même le code (`crm-ouvre`, `crm-logo-blanc.svg`) ; ensuite, des cartes vides à la forme des vraies (`Attente` et `Charge` dans `components/appli/Ecran.tsx`, à réutiliser à la place de « Chargement… »). Ordinateur et site public : inchangés.
- Ouverture plus courte, aussi sur ordinateur : `vite.config.ts` (`demarrageCrm`) écrit dans la page la liste des morceaux du CRM, demandés tous en même temps. Site compilé, réseau lent simulé, première ouverture : 6,2 → 4,2 s sur téléphone.
- Vérifié : tsc 0 erreur, build OK, 82 tests ; 360 sombre, 412 px et iPad, gestes, 18 pages ; accès démo, écran de connexion, /pac ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone. Statut : « Mets le bandeau et le chargement en ligne » de Jonas du 28/12, PR 610, version `1e29df3`, déploiement n° 729 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-28 — Appli : réglages comme sur un téléphone ; messages signés « L'équipe IP5 Énergie » (en ligne)

- Demande de Jonas (captures). `components/appli/Reglages.tsx` (nouveau, **à réutiliser pour tout réglage** : `BlocReglages`, `LigneReglage`, `Inter`, `ChoixReglage`, `EcranReglage`). **Paramètres** : un seul écran, sans onglets (profil, ce téléphone, notifications avec interrupteurs, l'entreprise, assistant IA) ; Équipe et Automatismes s'ouvrent dans leur page. **Équipe** : toucher une personne ouvre sa fiche (activité, clients, accès, modifier, retirer avec confirmation). **Automatismes** : une ligne et un interrupteur chacun, l'explication en touchant la ligne, « Annuler » après un changement. Aussi : profil et réglages de la page Notifications. Téléphone et tablette seulement.
- **Signature des messages au client : « L'équipe IP5 Énergie », jamais une seule personne** (règle de Jonas du 28/12) : WhatsApp (`motsWhatsApp.ts`, `messageLead.js`), SMS de relance (`relances.ts`), modèles de mail, mail libre et mail de bienvenue. Les textes disent « nous ». « Carole vous appelle » et son numéro restent dans le message.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 83 tests ; 360 clair et sombre, 412 px, iPad ; gestes, 18 pages, rien ne déborde ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur ; messages relus un par un, aucun envoyé. Non vérifié : un vrai téléphone, les notifications activées pour de vrai, les modèles de mail ajoutés à la main par l'équipe.
- Statut : « Oui » de Jonas du 28/12, PR 611, version `dd161ec`, déploiement n° 730 réussi, contrôlé sur le vrai site avec l'accès démo (Paramètres et Équipe ; Automatismes n'y est pas visible).

### 2026-12-29 — Appli : une image par type de notification (en ligne)

- Demande de Jonas (« une vraie petite image à droite, style les notifs de Meta »), maquette « N2 » choisie. Page Notifications de l'appli : maison (nouveau lead), bulles (commentaire), arobase (pour vous), réveil (rappel), calendrier (planning), cloche (info), à droite de chaque carte et en petit dans « Déjà vu ». Images dessinées par nous dans `client/src/assets/notifs/` (environ 1 Ko chacune). « Rappelé » passe sous le texte. `Notifs.tsx`, `Morceaux.tsx` (`image` de `LigneTel`), `crm-telephone.css`. Téléphone et tablette seulement ; les notifications reçues sur l'écran du téléphone ne changent pas.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 83 tests ; 412 px, 360 px sombre et iPad ; « Rappelé » ; gestes, 18 pages, rien ne déborde ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Oui » de Jonas du 29/12, PR 612, version `d242826`, déploiement n° 731 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-29 — Notifications de l'écran du téléphone : la même image par type (en ligne)

- « Oui » de Jonas. `client/public/crm-sw.js` : l'image du type à droite de la notification (Android et ordinateur), à la place du logo ; l'émoji du début du titre est retiré quand il y a une image. Type inconnu ou ancien envoi : logo comme avant. `functions/crmPush.js` : le type (`kind`) part avec chaque notification, bloc `apns` inchangé. Images `client/public/notifs/*.png`, faites depuis les dessins de l'appli par `scripts/images-notifs.cjs` (à relancer si un dessin change).
- iPhone : pas d'image à droite. Dans l'appli Apple, il faudrait changer l'appli elle-même (dossier `ios-crm/`, autre Claude, nouvel envoi à Apple).
- Vérifié : réception simulée dans Chrome pour les 5 types, le test, un ancien envoi et un type inconnu ; contenu envoyé par le serveur avec une fausse base ; tsc 0 erreur, build OK, 83 tests. Aucune page du CRM modifiée (Pac Pac vérifié le même jour avant la PR 612). Non vérifié : un vrai téléphone.
- Statut : « Mets les images en ligne » de Jonas du 29/12, PR 613, version `1e457fa`, déploiement n° 732 réussi ; images et `crm-sw.js` relus sur le vrai site. Confirmé par Jonas sur son téléphone.

### 2026-12-29 — Appli : plus simple pour tout le monde, six changements (en ligne)

- « Fait tout » de Jonas après les six maquettes. Téléphone et tablette seulement ; rien ne change à l'ordinateur ni dans les étiquettes enregistrées.
- **Fiche** (`Parcours` dans `components/appli/Fiche.tsx`, règles dans `client/src/lib/avancement.ts`) : cinq étapes (appel, documents, devis, signé, posé) et la prochaine chose à faire avec son bouton. Rien n'est écrit : tout est lu dans l'étiquette, les papiers, le suivi PRAIMY et les dates. Pas de parcours pour un client perdu, BETS ou un ancien client LED pas encore intéressé. Le message de bienvenue est maintenant là.
- **Étiquettes** (`lib/etiquetteTel.ts`) : `nomEtiquette` donne les mots simples de l'appli (« NRP » → « Pas répondu », « Rappel demandé » → « À rappeler », « Client Perdu » → « Pas intéressé »…) ; `etiquettesUtiles` les plus utiles d'abord, puis « Toutes les étiquettes ». « Signé en <mois> » décide du barème des aides : proposé seulement pour le mois en cours, ou « Signé » tout court.
- **Documents** (`components/appli/Papiers.tsx`, envoi inchangé dans `DocumentsPanel.tsx`) : reçu ou manque, photo (on touche ensuite le papier que c'est), demande par WhatsApp.
- **Groupes** (`components/appli/Groupes.tsx`) : toucher le nom ouvert montre tous les groupes, rangés en trois parties ; glisser marche toujours. **Menu** : PRAIMY, Poseurs, Formulaires et Publicité en grand (`EN_GRAND`), le reste plié.
- **Grand texte** : réglage par appareil (`crm-grand-texte`, Menu et Paramètres). Dans `crm-telephone.css`, écrire toute taille de texte `calc(15px * var(--g, 1))`.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 83 tests ; 20 cas d'avancement ; gestes, photo et fichiers (mode démo), 390 px, 390 px grand texte, 360 px sombre, iPad, 18 pages normales et en grand texte, rien ne déborde ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone, l'appareil photo réel, les vraies étiquettes.
- Statut : « Mets l'appli en ligne » de Jonas du 29/12, PR 614, version `3e0d1e8`, déploiement n° 733 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-29 — Groupes rangés tout seuls, groupe à choisir dans la fiche, notifications toutes de la même taille (en ligne)

- Demandes de Jonas. Lecture seule d'abord (workflow ponctuel retiré, nombres seulement) : 18 NRP dans « Nouveaux leads » dont 8 arrivés depuis plus de 2 semaines ; 6 « Intéressé », dans 5 groupes différents.
- **NRP** (`functions/nrpDescendre.js`, + test lancé avant chaque déploiement) : un nouveau lead en NRP reste 2 semaines dans « Nouveaux leads » (depuis son arrivée, ou depuis qu'on l'y a remis à la main), puis descend dans « NRP », chaque matin à 8 h 40. Pas s'il a un rappel prévu. Les autres groupes ne sont pas touchés. Interrupteur dans ⚡ Automatismes.
- **« Intéressé »** : règle de `crm_automations` à créer à la mise en ligne, vers un nouveau groupe « Intéressés » (`interesses`, juste après « Nouveaux leads »). `functions/crmAutomations.js` : `trigger.sauf`, groupes que la règle ne touche pas (dossiers déjà avancés : `docs_demandes`, `docs_recus`, `previsite`, `installation`).
- **Appli, fiche** : ligne « Groupe » (`Fiche.tsx`), qui ouvre la liste des groupes (`ListeGroupes` dans `Groupes.tsx`, `poserGroupe` dans `actions.ts`) ; annulable, étiquette inchangée.
- **Notifs** (`Notifs.tsx`, `.tel-notif`) : cartes toutes de la même hauteur, à voir comme déjà vues : type, heure, nom, une ligne, image. Plus de boutons ni d'étiquette ; toucher ouvre le client. « Rappelé » reste dans Clients et Planning. Téléphone et tablette seulement.
- Vérifié (fiches fictives) : tsc 0 erreur, 85 tests ; hauteurs mesurées à 412 px, 360 px sombre, 390 px grand texte et iPad ; groupe changé puis annulé ; gestes ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone, le chargement complet des fonctions serveur.
- Statut : « Mets en ligne et range » de Jonas du 29/12, PR 615, version `92f2e67`, déploiement n° 734 réussi (85 tests, `nrpDescendre` créée), contrôlé sur le vrai site avec l'accès démo. Règle essayée avec une fausse base : 7 cas sur 7.
- Rangement fait par un script ponctuel, retiré : groupe « 👍 Intéressés » créé, règle active, 4 intéressés et 8 NRP rangés, relu 12 sur 12, étiquettes inchangées. Sauvegarde `crm_rangement/2026-12-29-groupes`.

### 2026-12-29 — Appli : « Appeler à la suite » (en ligne)

- Idée d'Alexis, demandée par Jonas : enchaîner les appels d'un groupe sans choisir ses clients, à commencer par les anciens clients LED. « + » → « Appeler à la suite » → le groupe → 10, 20, 30 ou 50 appels. Téléphone et tablette seulement.
- `client/src/lib/serieAppels.ts` (qui appeler, série gardée 12 h sur l'appareil) et `client/src/components/appli/Serie.tsx` : l'appel part après 4 secondes, avec « Pause » et « Passer » ; ensuite « Alors ? » (mêmes réponses et mêmes enregistrements qu'après un appel normal), une note si besoin, puis le client suivant ; bilan à la fin ; série reprise où on l'a laissée.
- Jamais appelés : perdus, « Pas éligibles », sans numéro, « ne plus appeler », rappel prévu plus tard, NRP de moins de 20 h ; jamais un lead frais pour Mebarek. D'abord ceux que personne n'a appelés.
- Pendant une série, « Pourquoi ce client est perdu ? » attend la fin (`LeadsCRM.tsx`).
- Limite : le téléphone demande toujours un geste pour lancer l'appel (bouton vert sur Android, « Appeler » sur iPhone).
- Vérifié (fiches fictives) : tsc 0 erreur, 85 tests ; série complète de 10 appels, pause, passer, rappel, note, fiche par-dessus, retour, reprise après rechargement ; 412 px, 360 px sombre, 390 px grand texte ; gestes ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone, les vrais appels.
- Statut : « Mets les appels en ligne » de Jonas du 29/12, PR 616, version `f075c15`, déploiement n° 735 réussi (85 tests), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-29 — Appli : WhatsApp et mail proposés après chaque appel ; dossiers rangés tout seuls (en ligne)

- Demandes de Jonas. **Après chaque appel** (`ApresMots` dans `components/appli/Feuilles.tsx`), quelle que soit la réponse : « Écrire à … ? », avec le message WhatsApp qui va avec la réponse (pas répondu → « Pas réussi à vous joindre », à rappeler → « Confirmer l'appel », intéressé → « Demander les documents », sinon la liste des messages) et « Un mail » (page Gmail). Rien ne part tout seul. Appels à la suite : proposé sous le client suivant pendant 8 secondes ; le toucher met la série en pause (`Serie.tsx`). « Pourquoi ce client est perdu ? » vient après (`LeadsCRM.tsx`). Logo WhatsApp en haut de la liste des messages (`logo` de `FeuilleBas`).
- `motsWhatsApp.ts` : un ancien client LED intéressé peut recevoir la demande de documents.
- Corrigé : le bouton « Envoyer » de la page Gmail était écrasé depuis la PR 614 (deux styles portaient le même nom, `tel-envoi`).
- **Rangement** : deux règles actives dans `crm_automations` : « Attente docs » → « Docs demandés » (sauf dossiers plus avancés), « Propal envoyée » → « Propal Envoyé » (sauf installation). 5 + 4 fiches rangées le 29/12 par un script ponctuel, retiré, relu 9 sur 9, étiquettes inchangées, sauvegarde `crm_rangement/2026-12-29-dossiers` ; les 2 de « Pas éligibles » restent ; règles essayées avec une fausse base : 9 cas sur 9.
- Vérifié (fiches fictives) : tsc 0 erreur, 85 tests, build OK ; après-appel et série sur 412, 390 et 360 px, page Gmail, documents, gestes ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets en ligne et range les 9 dossiers » de Jonas du 29/12, PR 617, version `930f71d`, déploiement n° 736 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-29 — Page « Appels » : le bilan des appels (en ligne)

- Demande de Jonas. Nouvelle page `appels` (`client/src/pages/BilanAppels.tsx`), rubrique « Chiffres », ordinateur et appli, réservée à la direction (`STATS_VIEWERS`, comme « Équipe & leads ») ; cachée dans la démo. Aujourd'hui, hier, 7 et 30 jours : appels, combien ont répondu, intéressés ; une carte par personne ; appels par jour ; liste des intéressés (un clic ouvre la fiche).
- Calcul : `client/src/lib/bilanAppels.ts`, lecture seule dans l'historique des fiches. **Un appel = une réponse notée** (étiquette changée par une personne, ou ligne « 📞 Appel »). Pas comptés : changements en masse (« Groupe → », « Statut → »), automatismes, groupe Test, corbeille ; deux réponses à moins de 10 minutes pour le même client = un appel, la dernière compte.
- Comptage en lecture seule sur les vraies fiches (script ponctuel retiré, nombres seulement) : 93 appels notés en 30 jours, dont 52 par le compte contact@, partagé : affiché « Compte contact@ », on ne sait pas qui appelle.
- Vérifié (fiches fictives) : tsc 0 erreur, 85 tests, 20 cas de calcul ; page à 412, 360 sombre, 390 grand texte, 820, 1440 et 1920 px, fermée pour Mebarek ; gestes, 18 pages sans débordement ; Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets le bilan en ligne » de Jonas du 29/12, PR 618, version `20c8bd4`, déploiement n° 737 réussi. Sur le vrai site : page publiée et refusée au compte démo ; pas ouverte avec un vrai compte.

### 2026-12-29 — Alerte « page en panne » (en ligne)

- Demande de Jonas. Quand une page du CRM plante chez quelqu'un, le CRM le signale tout seul et Jonas reçoit un mail : page, personne, appareil, heure, message technique. Un mail par jour au plus pour la même panne, 5 par jour en tout. Interrupteur dans ⚡ Automatismes (`alertePannes`).
- `client/src/lib/pannes.ts` (appelé par `ErrorBoundary.tsx`, chargé seulement sur `/admin`) : ne signale ni une coupure de réseau ni une page d'avant une mise en ligne ; sans réseau, la panne attend sur l'appareil et part à l'ouverture suivante. Rien pour le site public ni la démo. À l'écran : « Le problème est signalé, vous n'avez rien à faire. »
- `functions/pannes.js` (+ `pannes.test.js`, lancé avant chaque déploiement) : fonction `signalerPanne`, équipe seulement ; une fiche par panne dans `crm_pannes` (serveur seulement), sans mail, numéro ni lien. Modèle `htmlPanne` dans `mailEquipe.js`.
- Limite : seulement les pages qui ne s'affichent plus, pas un bouton qui ne répond pas ni une appli iPhone qui se ferme.
- Vérifié : tsc 0 erreur, 90 tests, build OK ; page plantée exprès sur téléphone et ordinateur (alerte partie une seule fois, gardée si le serveur ne répond pas puis envoyée) ; mail à 320 et 390 px ; gestes ; Pac Pac Tableau (vert 5) et Liste (vert 10) à 1440 et 1920 px, aucune erreur. Non vérifié : le vrai envoi du mail, le chargement complet des fonctions serveur.
- Statut : « Mets l'alerte en ligne » de Jonas du 29/12, PR 619, version `cd681c3`, déploiement n° 738 réussi (90 tests, `signalerPanne` créée), site contrôlé avec l'accès démo. Reste à voir en vrai : la première alerte par mail (serveur injoignable depuis la session).

### 2026-12-29 — Poses terminées marquées « Installé » (go de Jonas)

- Praimy donne 7 poses réalisées (novembre et décembre 2026), les mêmes que le Suivi des poses. Script ponctuel retiré, nombres seulement. **6 fiches de Pac Pac marquées « Installé »** (`pipeline`, vraie `datePose` lue chez Praimy, `suiviPraimy` + « installe »), étiquette et groupe inchangés, relu 6 sur 6. Sauvegarde `crm_rangement/2026-12-29-poses`. **La 7e n'a pas de fiche dans Pac Pac** : rien créé, à voir avec Jonas.
- Demande d'avis Google automatique : aucune ne part pour ces 6 fiches en l'état (5 poses d'avant le 28/11, la 6e sans e-mail).
- Défaut trouvé et corrigé : le code ne connaissait pas le mot de Praimy pour une pose faite (`installe` / `pose_realisee`). Le bouton « Mettre à jour » de la page PRAIMY aurait remis ces fiches à « PRAIMY », et la colonne Étape n'avançait pas. Corrigé dans la synchro Praimy du serveur (`mapToPipeline`) et `scripts/sync-praimy-etapes.mjs`.
- Vérifié : 90 tests (la synchro Praimy n'a pas de test à elle). Client non modifié. Statut : « Mets la correction » de Jonas du 29/12, PR 620, version `5b2282c`, déploiement n° 739 réussi, site contrôlé avec l'accès démo ; la synchro elle-même n'a pas été rejouée.
- Tâches programmées (`sync-praimy-etapes`, `purge-crm-trash`, `check-crm-integrity`) : leurs journaux n'écrivent plus que des nombres, **règle pour tout nouveau script**. Go de Jonas du 29/12, PR 621, version `b9c6521`, déploiement n° 740 réussi, site contrôlé avec l'accès démo. Anciens journaux concernés effacés avec son accord, relus un par un.
- Même changement pour `scripts/copie-fichiers-drive.mjs` et `scripts/import-monday-archive.mjs` : en ligne avec la PR 622 (go de Jonas du 29/12).

### 2026-12-29 — Appli : la loupe cherche dans tous les groupes et dit où est le client

- Demande de Jonas. `components/appli/Chercher.tsx` : tous les clients trouvés (300 au plus, avant 25), leur nombre, et **le groupe écrit au-dessus de chaque nom** (`lieu` de `LigneTel`, `ouEst` dans `lib/ficheClient.ts` ; tableau ajouté : « Appels robot · Bons »). La liste des groupes, qui faisait croire à une recherche par groupe, est retirée de la loupe : elle s'ouvre en touchant le nom du groupe en haut de Clients, avec le choix Tous / Mebarek / Carole / Alexis (`Groupes.tsx`). Téléphone et tablette seulement ; la recherche de l'ordinateur montrait déjà le groupe.
- Vérifié (fiches fictives) : tsc 0 erreur, 90 tests ; 412, 360 sombre, 390 grand texte et iPad, rien ne déborde ; gestes de l'appli ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets les deux en ligne » de Jonas du 29/12, PR 622, version `dac7926`, déploiement n° 741 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-29 — Le projet travaille maintenant dans le dépôt privé `ip5-energie`

- « Bascule maintenant » de Jonas. **Tout se fait dans `Jonasranana/ip5-energie`** : branches, fusions, mises en ligne, tâches programmées (sauvegarde, étapes Praimy, corbeille, copies Drive), Dossier RGE et chiffres Meta. Une fusion dans l'ancien dépôt `firebase-framework-tools` ne met plus rien en ligne.
- Arrêtés dans l'ancien dépôt (désactivés, rien d'effacé) : `deploy-hosting`, `sauvegarde-crm`, `sync-praimy-etapes`, `purge-crm-trash`, `copie-drive`, `copie-fichiers-drive`. **Y restent pour l'instant** : l'application iPhone (`ios-crm.yml`, à ne pas lancer dans le dépôt privé : trop cher) et l'actualité du jour (`publier-actu.yml`).
- Minutes GitHub limitées dans le dépôt privé (environ 2 000 par mois) : pas de workflow programmé inutile.
- Vérifié : mise en ligne lancée depuis le dépôt privé (90 tests, réussie), site et CRM contrôlés avec l'accès démo ; essais à blanc réussis pour la sauvegarde, Praimy et la corbeille. À vérifier : le premier passage de nuit, dont les copies Drive.

### 2026-12-29 — Appli : menu en haut à gauche, flèche « retour » seulement dans ce qu'on ouvre (préparé, pas en ligne)

- Demande de Jonas du 28/12, préparée dans l'ancien dépôt (commit `3ce0139`), reportée ici sur la version actuelle de l'appli. **Règle : la flèche « retour » seulement dans ce qu'on ouvre** (fiche, commentaires, mail). Clients, Planning, Notifs, Menu et les pages du menu ont à la place le bouton du menu, tout en haut à gauche ; les toucher deux fois ne change pas d'écran. L'historique des écrans (`pile`, `reculer`) est retiré de `AppliTelephone.tsx` ; sur une page du menu, le bouton retour du téléphone ramène à l'écran d'où on l'a ouverte.
- `client/src/components/appli/Tiroir.tsx` (nouveau) : le menu glisse depuis la gauche, une ligne par page, par rubrique, réglages compris (grand texte, mode sombre…). Il se ferme en touchant à côté, avec la croix, en le poussant ou avec le retour du téléphone. L'onglet « Menu » du bas ne change pas (grandes tuiles, reste plié) ; contenu commun aux deux : `useMenu` dans `Menu.tsx`. Un nouvel écran qui utilise `PagesTel` ou le haut simple a le bouton tout seul.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 90 tests ; chaque page du menu ouverte, retours, fiche depuis Planning et Clients, à 390 px clair et sombre, 360 px et iPad, grand texte à 360 px, rien ne déborde ; ordinateur 1440 px, Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets le menu en ligne » de Jonas du 29/12, PR 1 du dépôt privé, version `1072daa`, déploiement n° 3 réussi, contrôlé sur le vrai site avec l'accès démo (menu, fiche, ordinateur, /pac, accueil).

### 2026-12-29 — Plafonds de revenus 2027, qui changent tout seuls au 1er janvier (préparé, pas en ligne)

- Demande de Jonas. **Un seul endroit pour les chiffres** : `client/src/lib/plafonds.json` (une table par année) et sa copie exacte pour le serveur, `functions/plafonds.json` ; règle dans `client/src/lib/plafonds.ts`. Utilisés par le simulateur, la page Barème, la colonne « Profil aides » et l'espace client. Passage à 2027 à minuit, heure de Paris, sans nouvelle mise en ligne ; à mettre en ligne avant le 1er janvier. L'an prochain : ajouter la table 2028 dans les deux fichiers.
- **Un client qui a signé en 2026 garde les plafonds 2026** (`jourEngagement` dans `chantiers.ts` : « Devis signé le », sinon l'étiquette « Signé », sinon chantier déjà lancé ou dossier MaPrimeRénov' de 2026). Les autres passent aux plafonds 2027. Corrigé au passage : la colonne « Profil aides » ne comptait pas les personnes au-delà de 5, contrairement à la page Barème.
- Chiffres : arrêté du 17/12/2026 (JO du 27/12), devis signés à partir du 1er janvier 2027. Lus sur deux sites qui donnent exactement les mêmes 36 montants (France Épargne, Les Tutos de l'Immo) ; texte officiel non lisible d'ici.
- Vérifié : tsc 0 erreur, build OK, 92 tests (2 nouveaux, `plafonds.test.js`, ajouté avant le déploiement) ; horloge au 31/12 à 23 h 58 puis au 1/1 à 0 h 02 : simulateur /pac (Gironde, Paris) et page Barème (ordinateur, téléphone) ; 7 cas de clients ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : branche `claude/plafonds-2027`, en attente du go de Jonas.

### 2026-12-29 — Dossier RGE : dossier Qualit'EnR payé, demande de code APE reçue par l'INSEE

- Lu dans contact@ (lecture seule) : Qualit'EnR a envoyé la facture acquittée des frais d'instruction, la décision viendra plus tard ; l'INSEE a accusé réception de la demande de changement de code APE (jusqu'à 20 jours). Aucune pièce à déposer dans Pac Pac.

### 2026-12-29 — Appli : note du lead dans la fiche client

- Demande de Jonas (exception au gel du design) : le cercle des mails, qui se remplit selon la note, dans la fiche. `client/src/components/appli/Fiche.tsx` (`Note`) et `crm-telephone.css` : au-dessus des cases Contact, Maison, Revenus, Chantier ; note, « Bon profil / À vérifier / Profil faible » et les raisons. Même calcul (`noteLead`) et mêmes seuils (70 et 45) que les mails et la colonne « Note » ; rien ne s'affiche sans réponse au formulaire. Le mot du profil quitte la ligne « Suivi ».
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 92 tests ; trois couleurs et fiche sans note à 390 px clair et sombre, 360 px et iPad, rien ne déborde ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Même jour, défaut signalé par Jonas : sur iPhone, `/admin` ajouté à l'écran d'accueil depuis Safari ouvrait le site. Safari lit le manifeste à l'arrivée sur la page, or c'était celui du site, remplacé trop tard par le CRM (`OutilDevis.tsx`). `scripts/generate-og-pages.mjs` écrit maintenant `/admin/index.html` avec le manifeste, les icônes et le nom du CRM. Une icône déjà ajoutée est à supprimer puis à remettre. Non vérifié : un vrai iPhone.
- Statut : branche `claude/note-fiche`, en attente du go de Jonas.

### 2026-12-29 — Appli : plus de menu en haut à gauche, barre du bas sans ombre (préparé, pas en ligne)

- Demande de Jonas (exception au gel du design). **Le menu est seulement en bas à droite** : bouton du haut et menu qui glissait depuis la gauche retirés (`Tiroir.tsx` supprimé, `Pages.tsx`, `AppliTelephone.tsx`, `Menu.tsx`, `telephone.ts`) ; ne pas les remettre. La flèche « retour » reste seulement dans ce qu'on ouvre (fiche, commentaires, mail).
- **Barre du bas** (`crm-telephone.css`) : plus de forme claire derrière l'onglet choisi ; l'icône se remplit en blanc, la petite animation au toucher reste.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 92 tests ; 390 px clair, 360 px sombre et iPad : les 4 onglets, une page du menu, retour du téléphone, fiche, rien ne déborde ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets les deux changements de l'appli en ligne » de Jonas du 29/12, PR 4 du dépôt privé, version `e73814a`, déploiement n° 6 réussi.

### 2026-12-29 — Appli : carte client « Compacte » dans tous les tableaux (préparée, pas en ligne)

- Demande de Jonas (exception au gel du design), maquette 1 choisie parmi 4. **La même carte partout** (`LigneTel` dans `components/appli/Morceaux.tsx`, à réutiliser pour tout nouveau tableau) : nom, ville, étiquette dans un rectangle de sa couleur, ancienneté en court (« 5 j ») ; à droite, un rond pour la fiche et un rond vert pour appeler. Plus de mots « Fiche », « Dossier », « Voir », « Appeler ». Planning : « Y aller » devient un rond bleu. Les boutons qui ont besoin d'un mot (Remettre, Envoyer le SMS, Demander un avis) sont sous le nom.
- Aussi : couleurs des étiquettes des Archives comme ailleurs (`couleurTel`), flèche des onglets de BETS qui passait à la ligne.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 92 tests ; Clients, Planning (3 onglets), recherche, PRAIMY, BETS, Parrainage, Archives à 390 px, une partie aussi en sombre 360 px, grand texte et iPad ; étiquette, appel, fiche et retours ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone, Poses avec des dossiers dedans (même carte).
- Statut : « oui » de Jonas du 29/12, PR 5 du dépôt privé, version `cb2278b`, déploiement n° 7 réussi, contrôlé sur le vrai site avec l'accès démo.

### 2026-12-29 — CRM : fausse alerte « page en panne » pendant une mise en ligne (en ligne)

- Première vraie alerte par mail (page Clients, compte contact@, téléphone, 16 h) : la page était ouverte depuis avant les mises en ligne de l'après-midi. Un morceau de code avait changé de nom, `main.tsx` rechargeait bien la page, mais React affichait la panne en attendant.
- `preparation.recharge` (`lib/preparation.ts`), posé par `main.tsx` : pendant ce rechargement, `pageAPart.ts` garde l'écran d'attente, et `ErrorBoundary.tsx` n'affiche ni ne signale rien. Les vraies pannes sont toujours signalées.
- Vérifié : panne reproduite avec l'ancienne version (réseau lent simulé), disparue avec la correction, page rouverte toute seule dans les deux cas ; tsc 0 erreur, build OK, 90 tests ; Pac Pac Tableau (vert 5) et Liste (vert 10), pages et gestes de l'appli, aucune erreur.
- Statut : « Mets la correction » de Jonas du 29/12, PR 6 du dépôt privé, version `bc80478`. Le déploiement automatique ne s'est pas lancé : le texte « skip ci » d'anciens commits était repris dans le message de fusion ; déploiement n° 8 lancé à la main. **Toute fusion de cette branche : donner un `commit_message` court à la fusion**, et vérifier que le déploiement est bien parti.
- Vérifié : panne reproduite avec l'ancienne version (réseau lent simulé), disparue avec la correction, page rouverte toute seule dans les deux cas ; tsc 0 erreur, build OK, 90 tests. Pac Pac à vérifier avant la mise en ligne.
- Statut : branche seulement, en attente du go de Jonas.

### 2026-12-30 — Appli : « Ma journée »

- Demande de Jonas, maquettes choisies : le ciel de la 1 (sans maisons), la carte et les boutons de la 2. Téléphone et tablette seulement ; l'appli s'ouvre sur cette page, qui remplace « Planning » dans la barre du bas (planning en un geste depuis la page, onglet « Par jour »).
- **Le ciel** (`components/appli/Ciel.tsx`, `lib/ciel.ts`) : vrai lever et coucher du soleil à Paris, couleurs minute par minute, soleil le jour, lune et étoiles la nuit, « Bonjour / Bonsoir / Bonne nuit » et un petit mot qui change.
- **Une carte à la fois** (`components/appli/MaJournee.tsx`, calcul dans `lib/maJournee.ts`) : rappels, nouveaux leads, devis à demander, propositions à relancer, papiers, dossiers signés, avis Google, puis les autres appels. Mêmes règles que le planning (`lib/fileAppel.ts`) : jamais de lead frais pour Mebarek, jamais avant l'heure choisie par le client. Chaque bouton écrit dans la fiche (étiquette, rappel, historique) et peut être annulé ; « Voir le suivant » n'écrit rien.
- **Pour progresser** : un conseil tiré des vrais appels de chacun. Jonas voit à la place l'entreprise du jour et « Améliorer l'appli » (idées de l'équipe, automatismes en retard, pages jamais ouvertes). Plus rien à son nom (souvent Alexis) : la page propose d'aider l'équipe.
- Vérifié (fiches fictives, écritures relues dans une fausse base) : tsc 0 erreur, build OK, 92 tests ; matin, après-midi, coucher, nuit, 360 à 430 px, sombre, grand texte, iPad ; comptes de Jonas, Carole, Alexis, Mebarek et contact@ ; retours et « Annuler » ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone, les vraies fiches.
- Statut : « oui mets Ma journée en ligne » de Jonas du 30/12, PR 7 du dépôt privé, version `53383b7`, déploiement n° 9 réussi, contrôlé sur le vrai site avec l'accès démo.
- Même jour, retours de Jonas (`lib/ciel.ts`, `appli/Ciel.tsx`) : l'**heure française** écrite en haut en doré, toujours, même si le téléphone est réglé sur un autre pays (c'est elle qui compte pour appeler) ; « Bonne journée » avec l'arc du soleil du matin au soir, puis « Bonne soirée » tout simple, sans arc ni lune (du coucher du soleil, 21 h au plus tard, à 6 h). Vérifié : tsc 0 erreur, build OK, 92 tests, téléphone réglé sur Jérusalem, 360 à 430 px, sombre, grand texte, iPad, gestes ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Règle de Jonas : l'arc et le soleil passent toujours autour du texte, sans jamais le toucher (écart mesuré sur tout l'arc, de 320 px à l'iPad, normal et grand texte, prénoms et phrases les plus longs).
- « Ma journée » passe à gauche dans la barre du bas, avant « Clients ». L'appli s'ouvre toujours dessus (plus de dernière page rouverte, `initialPage`), et y revient après dix minutes d'absence, sauf si une fiche, un message ou un formulaire est ouvert ; un lien précis ou une notification ouvre toujours sa page.
- Notifs : grand bouton « Tout marquer comme lu » (avant, un petit « Tout est vu » passait inaperçu), le point rouge disparaît ; `functions/crmPush.js` écrit par paquets de 400.
- Statut des retours : « oui mets ces changements en ligne » de Jonas du 30/12, PR 8 du dépôt privé, version `25b4cc6`, déploiement n° 10 réussi, contrôlé sur le vrai site avec l'accès démo.
- Suite des retours du 30/12 : plus aucun horaire sous l'arc (« 8:44 »). « Ma journée » en **petits carrés** (`.tel-carres`, icône, nombre, un mot) au lieu de grands blocs : en haut ce qu'on choisit (à appeler, papiers, devis, planning, faits), on touche un carré pour n'avoir que ce type de clients, on retouche pour tout revoir ; puis la carte du client, plus petite, avec quatre gestes en carrés (Appeler, C'est fait, Plus tard, Suivant) ; puis l'entreprise et l'appli (Jonas) ou le conseil. Les pastilles du ciel, en double, sont retirées. Tout tient presque sans défiler. Vérifié : tsc 0 erreur, build OK, 92 tests, 320 à 430 px, sombre, grand texte, iPad, gestes, accès démo ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut de cette suite : « oui » de Jonas du 30/12, PR 9 du dépôt privé.

### 2026-12-30 — Appli : « Ma journée » plus simple, assistant « Claudio » dans la fiche (préparé, pas en ligne)

- Demandes de Jonas. **Ma journée** (`appli/MaJournee.tsx`, `appli/Ciel.tsx`) : « trop d'informations d'un coup ». Haut refait d'après une appli qu'il aime bien : ciel bleu franc, arc en petits points, « Bonjour Jonas » en grand, trois pastilles (à appeler, à avancer, faits) qui filtrent ; heure française toujours là, « Bonne soirée » sans arc le soir. Dessous : un seul client avec « Appeler » en grand, « Quoi lui dire ? » à ouvrir, puis Planning, Claudio et « L'entreprise » (repliée) en lignes. Les petits carrés sont dans « L'entreprise ».
- **Claudio** (nom choisi par Jonas ; à changer dans `lib/assistant.ts` et `functions/demandesClaude.js`) : « Demander à Claudio » dans la fiche, sur téléphone et ordinateur (`components/Assistant.tsx`). On écrit ou on touche « Parler » (`lib/dictee.ts`, reconnaissance vocale du téléphone, aucun son gardé) ; sans micro possible (appli iPhone), le micro du clavier sert. Un seul bouton arrête et enregistre.
- **Aucune API payante** : la question est une note « claude » de la fiche ; notification à Jonas et à la personne. Claude y répond depuis la session de Jonas : `.github/assistant/` + `scripts/claude-questions.mjs` (tout chiffré, nombres seulement dans les journaux ; jamais le téléphone ni le mail du client) ; la réponse se range dans la fiche avec une notification. Marche aussi pour une question posée directement dans la session.
- Nouvelle clé d'échange pour `rge-lire`, `rge-ecrire` et `assistant-questions` (l'ancienne clé de la session avait disparu).
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 97 tests ; tout ouvert puis « retour » (Ma journée, 13 gestes de la fiche, « + », notifs, 16 pages du menu) : aucun retour au mauvais endroit ; voix simulée, micro refusé, sombre, grand texte, 320 à 430 px, iPad ; arc à 19 px au moins du texte ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai micro, les vraies notifications, l'échange avec le vrai serveur (après la mise en ligne).
- Statut : « Mets Claudio en ligne » de Jonas du 30/12, PR 10 du dépôt privé, version `a9469b0`, déploiement n° 12 réussi (97 tests, 73 fonctions à jour, `demanderClaude` et `claudeARepondu` créées), contrôlé sur le vrai site avec l'accès démo. Pour lire les questions : écrire la date dans `.github/assistant/demande.txt` et pousser sur la branche.

### 2026-12-30 — « Appeler maintenant » en haut de Ma journée (en ligne)

- Demande de Jonas. `enCeMoment` (`lib/maJournee.ts`, seule règle) : un rappel à une heure donnée est affiché de **10 minutes avant à 10 minutes après**, à l'heure française, puis redevient un rappel en retard ; **tous les nouveaux leads** pas encore appelés restent là, les plus récents d'abord (celui qui a choisi son heure l'attend). Déjà appelé pour ce rendez-vous : il disparaît. Client qui a choisi son heure lui-même : « Pas avant », pas de bouton avant l'heure. Direction : toute l'équipe ; Mebarek : ses rappels, jamais les leads frais.
- Carte blanche avec une lumière dorée qui respire (**rouge refusé par Jonas** : rester dans les couleurs de l'appli), 5 clients puis « Voir les autres », vibration et retour en haut à chaque arrivée, nombre doré sur l'onglet Ma journée. De 20 h à 9 h, les nouveaux leads restent affichés sans clignoter (« À appeler dès 9 h »).
- Vérifié (fiches fictives) : 17 cas de la règle avec le téléphone réglé sur Paris, Jérusalem et New York ; écran suivi minute par minute ; 320 à 412 px, sombre, grand texte ; allers-retours de Ma journée et de la fiche ; tsc 0 erreur, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets Appeler maintenant en ligne » de Jonas du 30/12, PR 11 du dépôt privé, version `6bc0cf1`, déploiement n° 13 réussi (97 tests), contrôlé sur le vrai site avec l'accès démo (9 h, 18 h 25 et 18 h 45, téléphone réglé sur Jérusalem).

### 2026-12-30 — Première nuit du dépôt privé (lecture seule)

- Sauvegarde du 30/12 réussie (5 453 documents, 15 738 fichiers comptés), étapes Praimy réussies deux fois le 29/12 au soir ; journaux sans nom de client. GitHub lance ces tâches avec plusieurs heures de retard, comme dans l'ancien dépôt : `copie-fichiers-drive` (10 h 48, Paris) et `purge-crm-trash` (11 h 55) réussies aussi, contrôlées à 13 h 40. `copie-drive` : le dimanche seulement.
- Ancien dépôt : plus aucune de ces tâches depuis la bascule. Minutes utilisées dans le dépôt privé : environ 59 pour les 26 premiers lancements, dont 13 mises en ligne.

### 2026-12-30 — Appli : fiche client et « Ma journée » épurées (préparé, pas en ligne)

- Demande de Jonas : une appli « plus saine », simple pour ses parents, **fermée par défaut, on ouvre si on veut**. Téléphone et tablette seulement. **Règle : un ajout va derrière une flèche, pas directement sur la page.**
- **Fiche** (`appli/Fiche.tsx`) : Claudio tout en haut, puis Appeler et ses quatre gestes, la prochaine chose à faire (cinq petits traits à la place des cinq ronds), « Infos du client » fermé (`data-infos`, le petit rond de la note dedans ; ouvert : raisons de la note, Contact, Maison, Revenus, Chantier, Groupe, Suivi, appel du robot), dernier commentaire.
- **Ma journée** (`appli/MaJournee.tsx`) : « Appeler maintenant » montre un seul client, « Voir les N autres » ouvre le reste ; un rappel à son heure n'est jamais caché. S'il y a des appels à faire tout de suite, la carte suivante est fermée sous « Ensuite » ; sinon elle reste ouverte. « 8 leads à appeler vite » en double retiré de « L'entreprise ».
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 97 tests ; tous les boutons des deux pages puis « retour » (32 et 31 contrôles, 412 px et 360 px sombre) ; 320 px, grand texte, iPad, rien ne déborde ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Oui » de Jonas du 30/12, PR 12 du dépôt privé, version `ede11a8`, déploiement n° 14 réussi (97 tests), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Appli : les autres pages épurées (préparé, pas en ligne)

- Demande de Jonas. Téléphone et tablette seulement, ordinateur inchangé. **`components/appli/Repli.tsx` : une ligne, une flèche, fermée au départ ; à réutiliser pour tout ce qui n'est pas utile dès l'ouverture d'une page** (sur ordinateur, il affiche son contenu tel quel).
- Formulaires (mode d'emploi et étapes du chantier), Publicité (une ligne par sujet, le point des 7 jours reste ouvert), Parrainage (crédit et filleuls), Appels et Activité (une ligne par personne), Automatismes (une ligne par partie, tout s'ouvre en cherchant), RGE (le titre de chaque étape, une seule ouverte à la fois ; un problème signalé par Claude reste visible), Paramètres (« Choisir lesquelles » pour les notifications), Poseurs (page vide plus courte). Rien n'est supprimé. En rouge sur la ligne fermée : automatisme en retard, prime à verser, crédit SMS vide, coût par prospect trop haut.
- Non touchées, déjà simples : Clients, Planning, Notifs, Menu, PRAIMY, BETS, Barème, Marges, Documents, Actualités, Archives.
- Vérifié (fiches et chiffres Meta fictifs) : tsc 0 erreur, build OK, 97 tests ; chaque ligne ouverte puis refermée sur les 9 pages (106 contrôles) à 412 px, 360 px sombre et 390 px grand texte, iPad ; les 9 pages à 1440 et 1920 px sans flèche ; Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets les pages en ligne » de Jonas du 30/12, PR 13 du dépôt privé, version `edf9e31`, déploiement n° 15 réussi (97 tests). Contrôlé sur le vrai site avec l'accès démo : Formulaires, Parrainage et Paramètres ; les six autres pages sont fermées à la démo, vues seulement avec les fiches fictives.

### 2026-12-30 — Claudio en orange avec son logo (en ligne)

- Demande de Jonas : le logo de Claude à la place des étoiles et un fond orange transparent. **Dessin à nous** (`LogoClaudio` dans `components/appli/Logos.tsx`, petit soleil orange), pas le logo officiel d'Anthropic (marque déposée, appli en vérification chez Apple). Utilisé partout où Claudio apparaît : fiche (téléphone et ordinateur), réponses, « Ma journée », notifications de l'appli et de l'écran du téléphone (`assets/notifs/claude.svg`, `public/notifs/claude.png`). Seule exception orange dans l'appli en bleu.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 97 tests ; 412 px, 360 px sombre et grand texte ; 31 gestes de la fiche ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets l'orange en ligne » de Jonas du 30/12, PR 14 du dépôt privé, version `6b76f10`, déploiement n° 16 réussi (97 tests), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Notifications : réglages par groupe, deux notifications pour Claudio (en ligne)

- Demande de Jonas. **Réglages** (`PUSH_GROUPES` dans `client/src/lib/crmPush.ts`, seule liste ; téléphone et ordinateur) : Clients, Équipe, Chantiers, Claudio, et « Pour vous seul ». Tout nouveau type se range dans un groupe.
- **Question pour Claudio** (type `demande`) : envoyée à Jonas seulement, par le serveur (`functions/demandesClaude.js`), même à lui seul quand un autre a posé la question ; réglage montré à lui seul. **Claudio a répondu** (type `claude`) : toute l'équipe. Une seule image pour les deux.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 97 tests (destinataires contrôlés) ; comptes de Jonas et de Carole à 412 px, 360 px sombre et grand texte, ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : les vraies notifications sur un téléphone.
- Statut : « Mets les notifs en ligne » de Jonas du 30/12, PR 15 du dépôt privé, version `4d6a775`, déploiement n° 17 réussi (97 tests, `demanderClaude`, `claudeARepondu` et `crmPushToken` à jour), site contrôlé avec l'accès démo. Reste à voir en vrai : une question posée par quelqu'un d'autre que Jonas.

### 2026-12-30 — Lead « nouveau » pendant 3 jours seulement, étiquette oubliée signalée le soir (en ligne)

- Remarque de Jonas : un client arrivé il y a 8 jours était encore dans « Appeler maintenant » comme « Nouveau », parce que personne n'avait changé son étiquette.
- **« Appeler maintenant »** (`encoreNeuf` dans `client/src/lib/maJournee.ts`) : un lead y reste 3 jours au plus (un week-end). Après, il est dans la carte « Ensuite », titre « Étiquette à vérifier », avec « Appeler » et « Déjà appelé » (qui demande ce qu'il a répondu et change l'étiquette). Un client en « À appeler » : titre « Jamais appelé ».
- **Commentaire du soir** (`functions/etiquetteOubliee.js`, + test, lancé avant chaque déploiement) : du lundi au samedi à 18 h 30, un client encore en « Nouveau lead » reçoit un commentaire dans sa fiche et l'équipe une notification. Le premier soir, puis tous les 3 jours, 3 fois au plus ; pas un lead de moins de 3 h ni avec un rappel prévu ; plus de 3 clients le même soir : une seule notification. Interrupteur dans ⚡ Automatismes. Ce commentaire (id `etq_…`, signé « automation ») s'affiche avec ceux de l'équipe (`isChat` dans `LeadChat.tsx`).
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 100 tests ; règle sur 3 fuseaux horaires ; carte, fiche et commentaire à 412 px et 360 px sombre grand texte ; gestes de Ma journée et de la fiche ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : la vraie notification du soir, le chargement complet des fonctions serveur.
- Statut : « Mets les deux en ligne » de Jonas du 30/12, PR 16 du dépôt privé, version `4cacdd4`, déploiement n° 18 réussi (100 tests, `etiquetteOubliee` créée ; 7 fonctions refusées une fois par Google pour quota, repassées ensuite), contrôlé sur le vrai site avec l'accès démo. Reste à voir en vrai : le premier commentaire, ce soir à 18 h 30.

### 2026-12-30 — « Je m'en occupe », parrainage par WhatsApp, « Installé par… » (en ligne)

- Demandes de Jonas. **« Je m'en occupe »** (`client/src/lib/prisEnCharge.ts`, `components/appli/JeMenOccupe.tsx`) sur un nouveau lead, dans Ma journée et la fiche : le lead quitte « Ma journée » des autres pendant 30 minutes, puis revient si rien n'est noté. Bouton aussi sur la notification (Android et ordinateur ; pas possible sur iPhone). `functions/relanceLead.js` (+ test, lancé avant chaque déploiement) : 2e notification au bout de 10 minutes si personne ne l'a pris, appelé ou commenté ; lundi–samedi 9 h–20 h, une seule fois, jamais à Mebarek. Interrupteur dans ⚡ Automatismes.
- **Parrainage** : message WhatsApp « Remercier et parrainer » (`motsWhatsApp.ts`, `lib/parrainage.ts`) pour les signés, installés, anciens clients LED et le groupe Test. Lien court `ip5energie.fr/parrainage?c=<code>` (`client/public/parrainage/`), image `og/parrainage.jpg` faite par `scripts/image-parrainage.cjs`. Code des fiches « led_… » et « fb_… » corrigé : il était le même pour plusieurs clients (aussi dans `functions/parrainageSms.js`).
- **« Installé par BETS / PRAIMY »** affiché dans la fiche (`installePar`) ; l'étiquette « Signé en… » ne change pas, elle décide du barème des aides.
- **Groupes : rien changé, choix de Jonas attendu.** Comptage en lecture seule (outil retiré, nombres seulement) : 2 426 fiches, 14 groupes. Installés marqués : 6 (tous PRAIMY, rangés dans « Propal Envoyé ») ; BETS : 10 fiches, aucune marquée installée, 4 « installer bets » dont 1 à la date de pose passée. PRAIMY : 7 poses faites, la 7e sans fiche.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 102 tests ; 412 px, 360 px sombre et grand texte, rien ne déborde ; gestes de Ma journée (32) et de la fiche (31) ; Pac Pac Tableau et Liste à 1440 et 1920 px, aucune erreur. Non vérifié : les vraies notifications, l'aperçu de l'image dans WhatsApp.
- Statut : « Mets tout en ligne » de Jonas du 30/12, PR 17 du dépôt privé, version `9028693`, déploiement n° 19 réussi (102 tests, `relanceLead` créée), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Clients : 6 groupes au lieu de 14 (en ligne)

- « Oui, prépare les 6 groupes dans Clients » de Jonas : Nouveaux leads, Dossiers en cours, Installés, À appeler, NRP, Pas éligibles (« Test » tout en bas), sur téléphone et dans Pac Pac (Tableau et Liste). **Seule règle : `client/src/lib/familles.ts`. Aucune fiche déplacée** : chacune garde son groupe d'origine (`group`), lu par les automatisations, le brief et « Appeler à la suite », il est seulement rangé sous l'un des 6 à l'affichage. Un groupe ajouté par l'équipe s'affiche sous son nom.
- « Installés » se remplit tout seul (`estInstalle` : pose faite chez PRAIMY, BETS ou nous), l'étiquette « Signé en… » reste. « Pas éligibles » réunit tous les pas bons (`estPerdu`), même ceux d'une autre liste.
- Téléphone : dans un groupe qui en réunit plusieurs, « Tout voir » permet de n'en voir qu'un (anciens clients LED, contacts…) ; Mebarek s'ouvre sur ses clients. Fiche : on range dans l'un des 6 (`rangerDans`), annulable ; choisir « Installés » note la pose faite ; reprendre un pas bon change aussi son étiquette.
- Ordinateur : menu « Groupes », les groupes d'origine à cocher, et « Voir le tableau avec tous les groupes » pour les renommer ou les déplacer (choix par appareil). `Pages.tsx` : le nom du groupe ouvert ne touche plus le bord gauche de l'écran.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 102 tests, 368 cas de rangement ; 412 px, 360 px sombre et grand texte, glisser, descendre, annuler, compte de Mebarek ; gestes de Ma journée (32) et de la fiche (31) ; Pac Pac Tableau (vert 5) et Liste (vert 10) à 1440 et 1920 px, aucune erreur. Non vérifié : un vrai téléphone, les vraies fiches. En attente de Jonas : les 4 clients « installer bets » sont-ils posés ?
- Statut : « Mets tout en ligne » de Jonas du 30/12, PR 17 du dépôt privé, version `9028693`, déploiement n° 19 réussi (102 tests, `relanceLead` créée), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Appli : « NRP » et « NRP2 », « Nouveau lead » en couleur pleine (en ligne)

- Demande de Jonas. Dans l'appli, « Pas répondu » s'appelle « NRP », puis « NRP2 » (`MOTS` dans `lib/etiquetteTel.ts`) (noms confirmés par Jonas : pas de « NRP 1 ») ; la petite explication reste dessous, aussi sur le bouton après un appel (`NomReponse` dans `appli/Feuilles.tsx`, appels à la suite compris). Page « Appels » : « NRP ». Étiquettes enregistrées inchangées.
- « Nouveau lead » : même bleu, mais en couleur pleine avec le texte blanc (`data-neuve`, `crm-telephone.css`), la seule étiquette pleine. Téléphone et tablette seulement.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK ; liste, menu des étiquettes, fiche et retour d'appel à 412 px et 360 px sombre et grand texte ; Pac Pac Tableau (vert 5) et Liste (vert 10) à 1440 px, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Oui » de Jonas du 30/12, PR 18 du dépôt privé, version `5dfb36e`, déploiement n° 20 réussi (102 tests), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Appli : chaque groupe s'arrête à son dernier client (en ligne)

- Demande de Jonas (remplace celle du 28/12, groupes l'un sous l'autre) : en descendant dans Clients, on ne voit que le groupe ouvert. Pour un autre groupe, on glisse ou on touche le nom du haut. `MobileLeads.tsx` ; `Pages.tsx` : l'onglet qui suivait la lecture (`onLire`) est retiré. Aussi BETS et les tableaux ajoutés. Téléphone et tablette seulement.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK ; trois groupes descendus jusqu'au bout, glisser, choix par le nom du haut, à 412 px, 360 px sombre et grand texte, tablette ; gestes de Ma journée et de la fiche ; Pac Pac Tableau et Liste à 1440 px, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets la liste en ligne » de Jonas du 30/12, PR 19 du dépôt privé, version `85a19b1`, déploiement n° 21 réussi (102 tests), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Les 4 poses BETS marquées « Installé » (confirmé par Jonas)

- « Oui » de Jonas : les 4 clients « installer bets » sont posés. Script ponctuel retiré, nombres seulement. `pipeline` = « Installé », `suiviPraimy` + « installe », une ligne dans l'historique ; étiquette et groupe inchangés, relu 4 sur 4. Sauvegarde `crm_rangement/2026-12-30-poses-bets`. Trois n'ont pas de date de pose : laissée vide.
- Demande d'avis Google automatique **retenue pour les 4** (repère `avis_demande/<id>` avec `retenu: true`), Jonas a répondu non le 30/12 : elle reste bloquée.

### 2026-12-30 — Appli : nouvel accueil, petit journal et Claudio (en ligne)

- Demandes de Jonas, modèle choisi sur maquettes. « Ma journée » (`appli/MaJournee.tsx`, `Bloc` ; `.tel-acc` dans `crm-telephone.css`) : **une ligne, deux carrés, une ligne, deux carrés, tous de la même hauteur**. « Appeler maintenant » (premier client et bouton vert, contour doré, la liste s'ouvre dessous), Petit journal, Planning, Ensuite, Claudio, L'entreprise (Jonas) ou Un conseil (les autres). **Rien ne prend plus de place que le reste ; tout est fermé au départ.**
- Dessins mignons faits par nous (`appli/Dessins.tsx`), **pas de photo**. « Actualités » s'appelle maintenant « Petit journal » partout ; son titre du jour est sur l'accueil (direction seulement, comme la page).
- **Claudio** : on le touche, « Une question sur quel client ? » (`avant` de `Recherche` : les questions en attente, pour Jonas), puis la fiche s'ouvre sur la question ; tout reste dans la fiche.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 102 tests ; 320 à 412 px, sombre, grand texte, iPad, le soir ; comptes de Jonas, Carole et Mebarek ; gestes de l'accueil (46, sur deux tailles), de la fiche (31), des 16 pages du menu (65) ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone, le vrai titre du journal.
- Statut : « oui » de Jonas du 30/12, PR 20 du dépôt privé, version `7aa66ab`, déploiement n° 22 réussi (102 tests), contrôlé sur le vrai site avec l'accès démo.
- Même jour, demande de Jonas : l'onglet « Ma journée » s'appelle **« Accueil »**, avec une petite maison à la place du soleil (`appli/Barre.tsx`). Vérifié : tsc 0 erreur, build OK, gestes de l'accueil et du menu, sombre, grand texte, iPad, ordinateur 1440 px, aucune erreur. Statut : « Mets Accueil en ligne » de Jonas, PR 21, version `dd04c25`, déploiement n° 23 réussi, contrôlé sur le vrai site.

### 2026-12-30 — Appli : mêmes dessins partout, journal plein écran, retour partout, notif Gmail (en ligne)

- Demandes de Jonas. **Un seul dessin par chose dans tout le CRM** : `client/src/components/appli/Dessins.tsx` (`DESSINS`, `DESSIN_PAGE`, `DESSIN_RUBRIQUE`, `DESSIN_NOTIF`), utilisé à l'accueil, dans le menu, sous le « + », dans les notifs, la fiche, le menu et la cloche de l'ordinateur, et sur l'écran du téléphone (`scripts/images-notifs.cjs`). **Nouvelle page ou nouveau type : ajouter son dessin là, jamais une autre icône.** `LogoClaudio` et `assets/notifs` retirés.
- **Le bloc** (`appli/Bloc.tsx`, grille `tel-acc`) : le même à l'accueil, dans le menu et sous le « + ».
- **Accueil** : nombres « à appeler / à avancer / faits » retirés. Il change selon l'heure : « Appels à la suite » de 9 h à 20 h du lundi au samedi ; le petit journal monte quand il sort, reste jusqu'à 9 h du matin, heure d'Israël (demande de Jonas), puis s'en va (toujours dans le menu).
- **Petit journal** (`appli/Journal.tsx`, téléphone et tablette) : une page de journal sur tout l'écran ; l'écriture suit deux doigts, ou les deux A ; taille gardée sur l'appareil.
- **Règle (changée le même jour, voir l'entrée suivante) : flèche « retour » en haut à gauche partout, sauf sur l'accueil, et elle ramène à l'accueil** (remplace celle du 28/12). Dans ce qu'on ouvre par-dessus (fiche, commentaires, mail), elle ramène à l'écran d'où l'on vient.
- **Notification « mail reçu »** (type `mails`, logo Gmail) : `functions/crmMail.js` (`notifMail`, + test lancé avant chaque déploiement). Seulement si l'adresse est dans une fiche client, et pour un mail de moins de 24 h. Réglage dans les notifications.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 103 tests ; retour contrôlé sur 21 écrans ; deux doigts simulés ; chaque texte à au moins 9 px du bord, de 320 à 430 px et en grand texte ; accueil à 10 h, 20 h 30, 23 h 30 et le dimanche ; fiche, menu ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone, un vrai mail reçu, les vraies notifications.
- Statut : « Mets tout en ligne » de Jonas du 30/12, PR 22 du dépôt privé, version `fde368b`, déploiement n° 24 réussi (103 tests), contrôlé sur le vrai site avec l'accès démo. Reste à voir en vrai : un mail reçu d'un client.

### 2026-12-30 — Appli : retour = l'écran d'avant, « Fermer », accueil que chacun range (en ligne)

- Demandes de Jonas. **Règle du retour : la flèche et le bouton du téléphone ramènent à l'écran d'avant, tout simplement** (une page du menu ramène au menu). **Pas de flèche sur les quatre pages de la barre du bas** : Accueil, Clients, Notifs, Menu. `FlecheRetour` (`Morceaux.tsx`) s'affiche toute seule (`recul`) ; les écrans par où on est passé sont dans `pile` (`AppliTelephone.tsx`).
- **Accueil** : ce qu'on ouvre a un bouton « Fermer » qui reste en vue (`Ouvert` dans `Bloc.tsx`) ; toucher de nouveau le bloc ou le retour du téléphone ferme aussi.
- **Ranger l'accueil** (`appli/Disposition.tsx`) : appui long sur un bloc, comme sur un iPhone ; glisser pour déplacer, « − » pour retirer, l'autre bouton pour ligne ou carré, « Terminer ». Blocs retirés à remettre en bas, « Comme au début ». Gardé sur l'appareil (`crm-accueil-rangement`). « Appeler maintenant » ne se retire pas.
- Vérifié (fiches fictives, vrais gestes tactiles simulés) : tsc 0 erreur, 103 tests ; rangement à 412 px, 360 px sombre grand texte et iPad ; retours (17 pages du menu, deux pages de suite), accueil, fiche, menu ; ordinateur 1440 et 1920 px, Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « Mets les trois en ligne » de Jonas du 30/12, PR 23 du dépôt privé, version `21a6296`, déploiement n° 25 réussi (103 tests), contrôlé sur le vrai site avec l'accès démo.

### 2026-12-30 — Appli : choix du WhatsApp (Android), message « Pas réussi à vous joindre » avec image (préparé, pas en ligne)

- Demandes de Jonas (ses messages s'ouvraient dans WhatsApp Business, sans pouvoir changer). **« WhatsApp avec »** (`client/src/lib/whatsapp.ts`, `WhatsAppTel` dans `components/AppelTel.tsx`) : question au premier message, puis choix gardé sur l'appareil (`crm-whatsapp-app`), à changer dans Menu → Réglages ou Paramètres. Seule règle pour tous les liens `wa.me` de l'appli : un nouveau bouton WhatsApp n'a rien à faire de plus ; par le code, `ouvrirWhatsApp(url)`. Android seulement ; iPhone et ordinateur inchangés.
- **« Pas réussi à vous joindre »** (`motsWhatsApp.ts`) : texte refait, lien `ip5energie.fr/rappel` (`client/public/rappel/`) dont l'image s'affiche dans la conversation (`og/rappel.jpg`, faite par `scripts/image-rappel.cjs`), numéro de Carole. La brochure reste seulement dans le message de bienvenue (Jonas).
- Vérifié (fiches fictives) : tsc 0 erreur, 103 tests ; Android 412 px (question, choix gardé, changement, bonne appli demandée) et iPhone 360 px sombre (rien ne change) ; gestes de l'accueil et de la fiche ; ordinateur 1440 et 1920 px, Pac Pac Tableau et Liste, aucune erreur. Non vérifié : l'ouverture réelle de chaque WhatsApp et l'aperçu de l'image dans WhatsApp.
- Statut : branche seulement, en attente du go de Jonas.

### 2026-12-30 — WhatsApp « Pas réussi à vous joindre » : ton du message de bienvenue, avec la brochure

- Demande de Jonas (remplace « la brochure seulement dans le message de bienvenue » du même jour). `client/src/lib/motsWhatsApp.ts` : même construction que le message de bienvenue, lien de la brochure (sa photo s'affiche dans la conversation), étude / pré-visite / dossier gratuits, puis « Quand pouvons-nous vous rappeler ? » et le numéro de Carole. La page `ip5energie.fr/rappel` reste en ligne pour les messages déjà envoyés. SMS automatique d'après le 2e NRP et mails de relance non touchés.
- Vérifié : tsc 0 erreur, build OK, tests, message relu dans l'appli.
- Statut : « oui mets le nouveau message en ligne » de Jonas du 30/12.


### 2026-12-30 — WhatsApp ouvert depuis le CRM : noté dans les commentaires, équipe prévenue

- Demande de Jonas. **Commentaire** : `client/src/components/SuiviWhatsApp.tsx`, posé une fois, téléphone et ordinateur. Toucher un lien `wa.me` vers un client écrit une ligne « WhatsApp » au nom de la personne, une seule fois : nom du message déjà écrit, début du texte libre, ou « conversation ouverte ». Un nouveau bouton WhatsApp n'a rien à faire de plus (`data-wa-client` = sa fiche, sinon retrouvée par le numéro). Ces lignes se lisent maintenant comme des commentaires (`isWhatsApp` dans `LeadChat.tsx`), les anciennes aussi. Pas noté : un appel par WhatsApp. On sait que WhatsApp s'est ouvert, pas que le message est parti.
- **Notification** (type `whatsapp`) : `functions/whatsappNotif.js` (`pushWhatsApp`, + test lancé avant chaque déploiement), pour tous sauf celui qui écrit. Plusieurs WhatsApp à moins de 30 min d'écart : une seule notification, mise à jour sans sonner (`feedId` et `silencieux` dans `crmPush.js`). Réglage dans les notifications, interrupteur dans ⚡ Automatismes. Suite en cours dans `crm_notifs_suites` (serveur seulement).
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 106 tests, 77 fonctions chargées ; iPhone, Android et ordinateur : une seule ligne par appui ; page Notifs et cloche, la notification ouvre la fiche ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : un vrai téléphone, la vraie notification.
- Statut : « oui mets les WhatsApp et la notif en ligne » de Jonas du 30/12.

### 2026-12-30 — Commentaires : photo de la personne, logo de WhatsApp ou de Gmail collé dessus

- Demande de Jonas (les WhatsApp et les mails s'affichaient en petit). Téléphone et ordinateur : chaque WhatsApp, mail et SMS est une grande bulle parmi les commentaires, avec la photo de profil de la personne (page Équipe ; sinon ses initiales) et le logo de l'envoi collé en bas à droite. Mail parti de contact@ : le logo de Gmail à la place de la photo. Les commentaires écrits ont aussi la photo.
- `client/src/lib/envois.ts` (`envoiDe`, seule règle pour reconnaître un envoi dans l'historique ; `reunirMails` : un mail envoyé depuis le CRM était écrit deux fois, une seule bulle), `client/src/components/PhotoAuteur.tsx` (photo + logo, à réutiliser), `BulleAuteur` dans `appli/Fil.tsx` (la même dans la conversation et la fiche), `LeadChat.tsx` (ordinateur). Fiche : le dernier message, et le dernier commentaire de l'équipe si c'est un envoi. Rien n'est écrit dans la base.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 106 tests ; 390 px, 360 px sombre, 320 px grand texte, 1440 px : rien ne déborde ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur. Non vérifié : les vraies photos de l'équipe.
- Statut : « oui mets les grandes bulles avec les photos en ligne » de Jonas du 30/12.

### 2026-12-30 — Notifications : photo de la personne et petit logo

- Demande de Jonas. `PhotoNotif` (`client/src/components/PhotoAuteur.tsx`), dans la page Notifs de l'appli et la cloche de l'ordinateur : photo de la personne avec le dessin du type collé en bas à droite (WhatsApp, commentaire, « Pour vous », question pour Claudio) ; mail d'un client : ses initiales et le logo de Gmail. Rappel, nouveau lead, planning : le dessin seul, comme avant. Le nom du client n'est plus répété dans un commentaire. Les notifications de l'écran du téléphone ne changent pas.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 106 tests ; 390 px, 360 px sombre, 320 px grand texte, 1440 px ; Pac Pac Tableau (vert 7) et Liste (vert 20, orange 30), aucune erreur.
- Statut : « oui mets les photos dans les notifs en ligne » de Jonas du 30/12.

### 2026-12-30 — Notification de l'écran du téléphone : photo de la personne et petit logo (Android, ordinateur)

- Demande de Jonas. `functions/crmPush.js` (`photoDe`) joint la photo de profil de la personne qui a écrit ; `client/public/crm-sw.js` (`photoAvecLogo`) la dessine en rond avec l'image du type collée en bas à droite. Pas de photo, photo illisible ou plus de 4 s : l'image du type, comme avant. Pour WhatsApp envoyés, commentaires, « Pour vous », questions pour Claudio. **iPhone : impossible sans une nouvelle version de l'appli Apple** (il montre l'icône de l'appli) ; à prévoir après la réponse d'Apple.
- Vérifié : 106 tests, notification reçue dans un navigateur (photo, photo cassée, trop lente, sans photo), build OK, Pac Pac Tableau et Liste sans erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets la photo sur l'écran du téléphone en ligne » de Jonas du 30/12.

### 2026-12-30 — Vrai logo dans la barre des notifications Android

- Remarque de Jonas : le petit logo des notifications Android était un simple « C ». `client/public/crm-notif-logo-96.png` (vrai tracé, en blanc : Android n'en garde que la forme), fait par `scripts/icones-app.cjs`, utilisé par `client/public/crm-sw.js`. Android et ordinateur ; l'iPhone montre l'icône de l'appli.
- Vérifié : lisible de 24 à 96 px, notification reçue dans un navigateur, build OK, 106 tests, Pac Pac Tableau et Liste sans erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets le vrai logo en ligne » de Jonas du 30/12.

### 2026-12-31 — Appli : accueil plus simple, planning en calendrier, page « L'entreprise »

- Demandes de Jonas, avec ses captures comme modèle. **Accueil** (`appli/MaJournee.tsx`, `appli/Disposition.tsx`) : à appeler, planning, l'entreprise (Jonas), Claudio, et le petit journal quand il sort. « Le prochain client », « Appels à la suite » et « Un conseil » n'y sont plus au départ (`enPlus`) : on les ajoute avec le nouveau bouton **« Modifier l'accueil »**, en bas (même chose que l'appui long). Une série d'appels commencée revient toute seule.
- **Planning** (`appli/Calendrier.tsx`, nouveau ; `appli/Planning.tsx`) : le mois en grand, qu'on fait glisser ; un point par sorte (bleu à appeler, orange à rappeler, violet rendez-vous). Dessous, le jour touché : en retard, à appeler, à rappeler, rendez-vous ; on glisse aussi d'un jour à l'autre. « Ajouter un rappel ce jour-là » : le client, puis l'heure. En bas d'aujourd'hui : à relancer, chantiers à organiser, fiches à ranger, agenda. La bande des jours, le trait rouge « Maintenant » et les onglets sont retirés.
- **L'entreprise** (`appli/Entreprise.tsx`, nouveau) : une page entière ; chaque chiffre a une phrase qui l'explique, on touche pour voir le détail et « retour » y ramène. Prix d'un lead de la pub comparé à la semaine d'avant.
- Vérifié (fiches fictives) : tsc 0 erreur, build OK, 106 tests ; glisser, retours, ajout d'un rappel, chaque ligne de L'entreprise à 412 px, 360 px sombre et 320 px grand texte ; compte de Carole ; tablette ; Pac Pac Tableau et Liste, aucune erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets l'accueil, le planning et l'entreprise en ligne » de Jonas du 31/12.

### 2026-12-31 — Accueil de l'appli : « Bonjour » dès 5 h

- Entre 5 h et 6 h, l'accueil disait « Bonne soirée » au-dessus d'un petit mot du matin. `client/src/lib/ciel.ts` (`estLeSoir`) : le matin commence à 5 h, heure de Paris, pour les deux.
- Vérifié : tsc 0 erreur, build OK, 106 tests, accueil à 4 h 50, 5 h 44, 8 h et 21 h 30, Pac Pac Tableau et Liste sans erreur.
- Statut : « Oui mets le bonjour en ligne » de Jonas du 31/12.

### 2026-12-31 — Appli : le jour et l'heure sur chaque notification

- Demande de Jonas (capture : seulement « Hier »). `client/src/components/appli/Notifs.tsx` (`quand`) : « Aujourd'hui 09:12 », « Hier 17:42 », « Lun. 28 · 17:42 », heure de Paris. La cloche de l'ordinateur les montrait déjà.
- Vérifié : tsc 0 erreur, build OK, 106 tests, 390, 360 sombre et 320 px grand texte, notifications du jour et de lundi, Pac Pac Tableau et Liste sans erreur.
- Statut : « oui mets le jour et l'heure des notifs en ligne » de Jonas du 31/12.

### 2026-12-31 — Publicité : les chiffres suivent la période choisie

- Remarque de Jonas (capture) : « 7 jours », « 30 jours »… ne changeaient pas les chiffres. `client/src/pages/RentaMeta.tsx`, onglet « Pubs et dépense » : le bloc bleu restait toujours sur 7 jours, « Jour par jour » sur 30, « Semaine par semaine » sur 12 semaines. Tout suit maintenant la période, téléphone et ordinateur.
- Les chiffres s'arrêtent au dernier jour reçu de Meta (écrit à côté des dates) et se comparent au même nombre de jours juste avant ; pas de comparaison si on n'a pas ces jours-là. Au-delà de deux mois, une barre par semaine. « En ce moment » et « En route » parlent toujours du dernier jour reçu, même sur « Mois dernier ».
- Vérifié : tsc 0 erreur, build OK, 106 tests ; les 5 périodes comparées à un calcul fait à part (chiffres inventés) à 412 px, 360 px sombre et 1440 px ; Pac Pac Tableau et Liste sans erreur. Non vérifié : les vrais chiffres.
- Statut : « oui mets la page Publicité en ligne » de Jonas du 31/12.

### 2026-12-31 — Appli : notifications plus aérées, photo à gauche

- Demande de Jonas (bandeaux « trop oppressés », texte du bas trop gros), 4 maquettes, il choisit la 2. `client/src/components/appli/Notifs.tsx`, `crm-telephone.css` (`.tel-notif`) : photo à gauche, le nom et l'heure à droite, le type en couleur avec « Pas avant 10h » à côté, le texte en petit. Toutes à la même hauteur (104 px au lieu de 88). « Aujourd'hui » s'écrit « Auj. » pour laisser la place au nom.
- WhatsApp : « Carole », puis « 12 WhatsApp envoyés ». Un client qui a choisi son heure n'affiche plus « Appelez-le maintenant ».
- Vérifié : tsc 0 erreur, build OK, 106 tests ; 390, 360 sombre et 320 px grand texte ; cloche de l'ordinateur inchangée ; Pac Pac Tableau et Liste sans erreur. Non vérifié : un vrai téléphone.
- Statut : « oui mets les notifications et le bouton en ligne » de Jonas du 31/12, les deux ensemble.

### 2026-12-31 — Bouton « Mettre à jour » au milieu de l'écran, pour toute l'équipe

- Demande de Jonas. `client/src/components/BoutonMaj.tsx`, `client/src/bouton-maj.css` (nouveaux), affiché par `AdminShell.tsx` (téléphone, tablette, ordinateur). `vite.config.ts` garde dans l'appli le numéro de `client/public/maj.json` ; l'appli ouverte relit ce fichier à l'ouverture, au retour dessus et toutes les 5 minutes. Numéro différent : le bouton apparaît, recharge la page et la nouvelle version arrive. Pas de « Plus tard » (Jonas : « qu'ils aient pas le choix »), le bouton retour du téléphone ne le ferme pas.
- Il attend que la personne ait fini d'écrire ou fermé sa fenêtre ou son formulaire de chantier. Sans réseau, il le dit au lieu de recharger. Jamais dans l'accès démo. Pour le regarder : `/admin?maj=voir`.
- Il ne peut apparaître que chez ceux qui ont déjà une version avec ce bouton : la mise en ligne du 31/12 l'installe (numéro 1), il se verra à la prochaine où Jonas le demande (numéro 2).
- Vérifié : tsc 0 erreur, build OK, 106 tests ; 412 px, 360 px sombre et 1440 px (saisie en cours, formulaire ouvert, retour, sans réseau, rechargement sans boucle) ; Pac Pac Tableau et Liste sans erreur. Non vérifié : un vrai téléphone, l'appli iPhone.
- Statut : « oui mets les notifications et le bouton en ligne » de Jonas du 31/12, les deux ensemble.

### 2026-12-31 — Une flamme qui sourit pour les nouveaux leads

- Demande de Jonas (« la maison c'est pas ouf »), 8 dessins proposés, il choisit la flamme. `client/src/components/appli/Dessins.tsx` (`flamme`, remplace `maison`), `client/public/notifs/leads.png` refait par `scripts/images-notifs.cjs` : notifications de l'appli, cloche de l'ordinateur et écran du téléphone.
- Vérifié : tsc 0 erreur, build OK, 106 tests ; appli à 390, 360 sombre et 320 px, cloche de l'ordinateur, Pac Pac Tableau et Liste sans erreur. Non vérifié : la notification sur un vrai téléphone.
- Statut : « oui mets la flamme en ligne, avec le bouton » de Jonas du 31/12 (`maj.json` numéro 2 : premier affichage du bouton « Mettre à jour »).

### 2026-12-31 — /pac sur téléphone : d'où viennent les visites, deux écrans refaits (pas en ligne)

- Demande de Jonas (premier écran et étape du téléphone). Branche `claude/pac-deux-ecrans`. Lecture seule, outil ponctuel retiré, nombres seulement.
- **Pourquoi les visites montent** : les emplacements « Audience Network » de Meta (jeux et autres applis, vidéos à récompense). Du 25 au 30/12 : 787 clics pour 91 €, contre 73 clics pour 125 € sur Facebook et Instagram (du 17 au 23/12 : 287 et 131). Visites ouvertes dans les applis Facebook / Instagram : environ 1 sur 4 répond ; dans le navigateur du téléphone : environ 1 sur 14. Robots : peu nombreux. Meta attribue quand même 4 demandes à Audience Network et 3 à Facebook / Instagram sur la période (peu de visiteurs acceptent le suivi) : rien à conclure, rien changé dans Meta.
- Proposé : compter « page vraiment regardée », « a commencé son téléphone » et les visites venues des applis Facebook / Instagram, à côté de l'ancien compteur.
- Six maquettes faites sur la vraie page (carte des cookies comprise), envoyées à Jonas. « Vos données restent chez IP5 » et « rappel sous 24 h » (sans « ouvrées » sur téléphone) sont à corriger : pas toujours vrais.
- **Choix de Jonas : le devis (premier écran) et l'appel de Carole (étape du téléphone).** Téléphone seulement, ordinateur identique au pixel près. Aussi sur l'accueil, les villes, les départements et /solaire (même simulateur).
- Premier écran (`IsometricDevisIllustration`, `Devis` dans `ObjetsSimu.tsx`) : la maison est déjà à la place qu'elle garde aux questions suivantes, à côté d'un devis « Prime CEE* déduite du devis », avec « *Selon vos revenus et votre logement, sous conditions ». Les 4 choix se voient au-dessus de la carte des cookies.
- Étape du téléphone (`CarteAppel`) : photo réaliste demandée par Jonas (`images/illustration/conseillere.jpg`, Pexels 6535381, libre de droits), « Appel de 5 min », bouton « Être appelé(e) par Carole », « Numéro jamais revendu · Sans engagement », accord plus court avec un lien vers la page Confidentialité. **Ce n'est pas Carole : pas de prénom sur la photo, et garder « Photo d'illustration »** tant qu'on n'a pas une vraie photo d'elle. Zone à vérifier d'abord (H3) : pas de photo ni de promesse d'appel.
- Compteurs (`functions/compteurEtapes.js`, + test lancé avant chaque déploiement) : `page_vue` (3 secondes ou page touchée), `tel_commence`, et `fb_…` pour les visites ouvertes dans Facebook ou Instagram. Anciens compteurs inchangés. Affichés dans Publicité, onglet « Page /pac ».
- Vérifié (fausse base, aucune demande envoyée) : tsc 0 erreur, build OK, 109 tests ; parcours complets sur 360 × 640, 390 × 664 sombre, 412 × 736 clair et sombre, 430 × 932 : rien ne déborde, maison et titre à la même place ; électrique avec et sans radiateurs, locataire, appartement, questions passées, reprise, retour du téléphone, numéro faux, H3 ; accueil, Lyon, Essonne, /solaire ; ordinateur 1440 et 1920 px identique ; Publicité avec de faux chiffres ; Pac Pac Tableau (vert 5) et Liste (vert 10), aucune erreur. Non vérifié : un vrai téléphone et son vrai clavier, le vrai serveur du compteur.
- Statut : branche seulement, en attente du go de Jonas. À comparer 7 jours après la mise en ligne.
