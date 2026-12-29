# Pub vidéo animée IP5 Énergie (Facebook / Instagram)

Projet de la vidéo publicitaire animée. Tout est fait en HTML/CSS/JS, rendu image par image avec Playwright, puis monté avec ffmpeg. La musique et les bruitages sont synthétisés par les scripts : aucun son extérieur, donc aucun problème de droits.

## Fichiers

- `index2.html` : toute l'animation (scènes, mises en page vertical/carré, fond, décor de Noël avec branches de sapin givrées, houx, boules rouge et or, micro-lumières dorées et flocons).
  - Paramètres d'adresse :
    - `?f=v` (1080×1920) ou `?f=s` (1080×1080) ;
    - `&ver=presse` (25 s) ou `&ver=y27` (pub « Facture », 24 s) ;
    - `&noel=0` pour retirer le décor de Noël (version de janvier).
  - `window.seek(t)` dessine l'image à l'instant t ; aucune animation CSS, tout est calculé.
- `music2.cjs` : musique pop-soul (120 BPM environ), intro « bande-annonce » pour `presse`, grelots de Noël (`NOEL=0` pour les couper). Variable `VER=presse|y27`. Sortie : `music_<ver>.wav`.
- `sfx2.cjs` : bruitages discrets (ding au 100 %, petits clics, carillons). Sortie : `sfx_<ver>.wav`.
- `render2.cjs <v|s> <dossier>` (avec `VER=...`) : produit les images PNG (30 i/s).
- `shots2.cjs <v|s> <dossier> t1 t2 ...` (avec `VER=...`) : captures d'images clés pour vérifier.
- `build3.sh` : fait tout (musique, bruitages, mixage, images, MP4 H.264), pour `presse` et `y27`, en vertical, carré et muet. Sortie dans `out3/`.
- `logo.svg` : logo IP5 en blanc, tiré des tracés officiels de `client/src/pages/ip5-logo.ts`.
- `fonts/` : Poppins 500/700/800 (licence SIL OFL, via @fontsource).
- `img/pac.jpg` : photo Atlantic Alféa Excellia fournie par Jonas (accord d'Atlantic confirmé par Jonas). Cadrage `FRAME.C` réglé dans `index2.html` pour vertical et carré.
- `img/couple.jpg` : photo Unsplash « Elderly couple smiling together on a couch », par Vitaly Gariev (https://unsplash.com/photos/elderly-couple-smiling-together-on-a-couch-wiibVZwx0oQ, licence Unsplash).

## Rendu

Il faut Node, `playwright` avec Chromium, et ffmpeg.

    cd pub-video && bash build3.sh     # environ 25 min sur 4 cœurs

Vérifier avec `shots2.cjs` avant le rendu complet (images clés).

## Déroulé de la pub « Presse » (25 s)

| Temps | Scène |
|---|---|
| 0 – 4,6 s | 4 vraies citations de presse du 9/12/2026, apparition façon bande-annonce, puis « Bonne nouvelle : les primes CEE sont toujours là* ». |
| 4,6 – 8 s | Maison sous la neige avec une vieille chaudière qui fume (« Chaudière fioul / gaz »), remplacée par la pompe à chaleur (« Pompe à chaleur »). La maison se réchauffe et les lumières de Noël s'allument. Texte : « Vous êtes propriétaire ? ». |
| 8 – 11,3 s | Photo de la pompe à chaleur, « jusqu'à 100 % financée grâce aux aides* ». |
| 11,3 – 15,5 s | Photo du couple, « On s'occupe de tout » (étude gratuite, primes CEE, pro RGE). |
| 15,5 – 18,3 s | « Chauffé au fioul ou au gaz ? », facture qui baisse, « Payez moins chaque mois ». |
| 18,3 – 21,5 s | Démo du formulaire sur un téléphone (Fioul → Oui → « C'est noté ! »). |
| 21,5 – 25 s | Logo, ip5energie.fr, bouton « Je vérifie mon éligibilité », 07 49 52 52 67, « Joyeuses fêtes ». |

La pub « Facture » (`y27`, 24 s) commence par « Chauffé au fioul ou au gaz ? » : facture « Fioul / Gaz · par mois » qui grimpe de 120 € à 240 € en rouge (halo rouge, flèche), puis « soit 2 880 € par an » et « Vous payez trop cher ? » (0 à 4,2 s). Sans logo de fournisseur d'énergie (refus du logo EDF : marque, Meta). `build_facture.sh` refait seulement cette pub.

## Pub « Prime CEE » (`cee`, 25 s, 25/12/2026)

Remplace « Presse » depuis que MaPrimeRénov' ne prend plus de dossier pour une pompe à chaleur seule. Même déroulé et mêmes citations, puis « Il reste une aide : la prime CEE renforcée* », « prime CEE déduite de votre devis* » (plus de « 100 % »), bouton « J'estime ma prime CEE », 06 95 92 04 09, sans décor de Noël. `build_cee.sh` refait seulement cette pub.

## Pub « 2027 » (`index27.html`, 25 s, 29/12/2026)

Demandée par Jonas d'après une vidéo modèle, « en mieux ». Page à part, au style du site : ciel clair, bleu nuit, orange, maison en 3D du simulateur et vrais écrans de /pac (`img/ecran-*.jpg`). `build_a27.sh` fait tout (vertical, carré, avec et sans musique) ; `PAGE=index27.html VER=a27` pour `shots2.cjs`.
0 s : deux coupures de presse surlignées (Sud Radio, Moneyvox, 9/12/2026) ; 2,75 s : « Et pourtant… La prime CEE est toujours là en 2027* » ; 5,4 s : « Vous êtes propriétaire ? », la pompe à chaleur s'allume ; 9,4 s : « Prime CEE déduite de votre devis* » ; 13,5 s : « On s'occupe de tout » ; 17,5 s : le simulateur ; 21,5 s : bouton, 06 de Carole. Ni « 100 % » ni MaPrimeRénov'.
Version courte de 15 s : `bash build_a27.sh a15` (`VER=a15`), sans « On s'occupe de tout », fichiers `IP5_2027_15s_*`.

## Règles à respecter (Meta et décisions de Jonas)

- « *Sous conditions de ressources et d'éligibilité » chaque fois qu'on parle de 100 % ou d'aides.
- Aucun logo officiel (État, Marianne, MaPrimeRénov', Anah, EDF), aucun logo ni capture de journal : seulement des citations courtes, avec le nom du média et la date.
- Pas de faux avis, ni d'étoiles. Seule l'étude est gratuite.
- Ne plus promettre MaPrimeRénov' pour une pompe à chaleur : l'aide aux « petits travaux » s'arrête au 9/12/2026 (Moneyvox, Sud Radio).
- Jonas veut des sons discrets : pas de « pop » ni de « whoosh » à chaque apparition. Il aime l'animation actuelle.
- Aucune publication, aucun paiement, aucune connexion à un compte sans l'accord de Jonas.

## Suite possible

- ~~Remplacer `img/pac.jpg` par la photo Atlantic~~ (fait le 10/12 avec la photo Alféa Excellia ; aperçus vérifiés, rendu complet à lancer après accord de Jonas).
- Version de janvier : `noel=0` dans `render2.cjs` (adresse de la page) et `NOEL=0` pour `music2.cjs`.
- Fichiers lourds (45 à 57 Mo, à cause du grain) : réencoder avec un `-crf` plus élevé pour WhatsApp.
