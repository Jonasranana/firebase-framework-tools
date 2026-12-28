// Données de la rubrique « Conseils & actus » d'IP5 Énergie (/conseils et /conseils/:slug).
// Les anciennes adresses /articles et /articles/:slug redirigent vers la nouvelle rubrique.
//
// FORMAT : chaque article est un objet Article (voir le type ci-dessous), écrit comme un article
// de presse : un chapeau (`excerpt`), « L'essentiel » en 3 points (`keyPoints`), puis des blocs
// simples — "p" paragraphe, "h2" intertitre, "list" liste à puces, "box" encadré à puces,
// "tip" encadré « Bon à savoir », "faq" questions / réponses (reprises aussi pour Google).
//
// RÈGLES DE FOND (à respecter pour tout nouvel article) :
// - Informations générales et publiques uniquement (fonctionnement technique, dispositifs
//   d'aide, réglementation) : jamais de montant d'aide présenté comme garanti pour un cas
//   personnel, jamais de ville/client/chantier/témoignage/citation inventé. Les vrais chiffres
//   du barème MaPrimeRénov' vivent dans IP5Energie.tsx (MPR_PLAFONDS) : renvoyer vers le
//   simulateur plutôt que de dupliquer des seuils qui peuvent changer.
// - Terminer chaque article par une invitation au simulateur ou au 06 95 92 04 09.
// - `slug` unique, format kebab-case, jamais réutilisé pour un autre sujet.
// - `date` au format ISO (YYYY-MM-DD), `readMinutes` une estimation honnête.
// - `image` : photo de couverture en 16:9 dans client/public/images/articles/<slug>.jpg —
//   photo réelle d'IP5 Énergie, photo fournie par le propriétaire, ou illustration dessinée.
//   `imageCredit` dit honnêtement ce que c'est (« Photo IP5 Énergie », « Illustration »…).
//   Jamais une image prise sur internet sans licence.
// - Catégories : « Actualités », « Aides & subventions », « Pompe à chaleur », « Solaire »,
//   « Certification & confiance ». Une actualité peut citer des chiffres publics officiels
//   (ex. prix repère de la CRE) à condition d'en indiquer la source en fin d'article.

export type ContentBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[] }
  | { type: "box"; title: string; items: string[] }
  | { type: "tip"; title?: string; text: string }
  | { type: "faq"; items: { q: string; a: string }[] };

export type Article = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  readMinutes: number;
  image?: string;
  imageAlt?: string;
  imageCredit?: string;
  keyPoints?: string[];
  content: ContentBlock[];
};

const img = (slug: string) => `/images/articles/${slug}.jpg`;

export const ARTICLES: Article[] = [
  {
    slug: "pompe-a-chaleur-bruit-voisin-ou-poser-unite-exterieure",
    title: "Pompe à chaleur : où poser l'unité extérieure pour ne gêner ni vous, ni vos voisins",
    excerpt:
      "Une pompe à chaleur air/eau a besoin d'une unité installée dehors, avec un ventilateur et un compresseur. Bien placée, elle se fait oublier. Mal placée, elle peut gâcher les nuits et fâcher le voisinage. Ce que dit la loi sur le bruit, quand prévenir la mairie, et les questions à régler avant la pose.",
    category: "Pompe à chaleur",
    date: "2026-12-28",
    readMinutes: 5,
    image: img("pompe-a-chaleur-bruit-voisin-ou-poser-unite-exterieure"),
    imageAlt: "Unité extérieure d'une pompe à chaleur posée sur des supports, sur des dalles, le long du mur d'une maison",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "Chez un particulier, la loi ne fixe pas de nombre de décibels à respecter : le bruit ne doit pas troubler la tranquillité du voisinage, de jour comme de nuit.",
      "L'emplacement compte autant que l'appareil : loin de la limite du terrain et de la terrasse du voisin, pas sous une chambre, pas dans une cour fermée.",
      "Une unité visible de la rue ou d'un immeuble voisin demande une déclaration préalable en mairie. Si elle ne se voit pas, il y a dispense, sauf en secteur protégé.",
    ],
    content: [
      { type: "p", text: "C'est l'une des premières questions que l'on se pose avant de remplacer une chaudière : « Est-ce que ça fait du bruit ? » L'unité extérieure d'une pompe à chaleur contient un ventilateur et un compresseur : elle n'est donc jamais totalement silencieuse. Selon le Centre d'information sur le bruit (CidB), la plupart des appareils émettent entre 50 et 60 décibels. Mais ce chiffre ne dit pas tout : ce qui compte, c'est ce que l'on entend depuis la chambre ou depuis le jardin d'à côté. Et cela se décide avant la pose." },
      { type: "h2", text: "Bruit : ce que dit vraiment la loi" },
      { type: "p", text: "On lit souvent qu'une pompe à chaleur ne doit pas dépasser le bruit ambiant de plus de 5 décibels le jour et 3 décibels la nuit. Ces limites existent, mais elles visent les activités professionnelles. Le ministère de la Transition écologique l'a rappelé en mars 2024, en réponse à une question d'une députée. Pour un particulier, la règle est plus simple et plus large : le bruit ne doit pas, par sa durée, sa répétition ou son intensité, porter atteinte à la tranquillité du voisinage ou à la santé (article R. 1336-5 du code de la santé publique)." },
      { type: "p", text: "Conséquence pratique : aucune mesure au sonomètre n'est nécessaire pour constater la gêne, et l'heure n'y change rien. L'amende peut atteindre 450 €. Un voisin peut aussi saisir le juge pour trouble anormal du voisinage, même si l'installateur a respecté les règles de pose. Mieux vaut donc choisir le bon endroit dès le départ que déplacer l'appareil ensuite." },
      { type: "h2", text: "Le bon emplacement, point par point" },
      { type: "p", text: "Le CidB le dit clairement : l'emplacement est un choix crucial. Deux maisons équipées du même appareil peuvent donner deux résultats très différents, selon les murs qui l'entourent et la distance avec les pièces de nuit." },
      { type: "box", title: "À vérifier avec l'installateur avant la pose", items: [
        "Éloigner l'unité de la limite du terrain et de la terrasse du voisin.",
        "Éviter de la placer sous la fenêtre d'une chambre, la vôtre comprise.",
        "Éviter les cours fermées et les angles de murs : le son rebondit et paraît plus fort.",
        "Prévoir un support stable, adapté au poids, avec des plots qui absorbent les vibrations.",
        "Laisser l'air circuler librement autour de l'appareil et prévoir l'écoulement de l'eau qu'il rejette en hiver.",
      ] },
      { type: "p", text: "Si le terrain est petit, il existe des solutions : un modèle plus silencieux, un écran antibruit ou un capotage. Attention, un écran ou un coffrage mal conçu peut gêner le passage de l'air et faire baisser le rendement. Il doit être prévu avec l'installateur, pas ajouté au hasard après coup." },
      { type: "tip", title: "Bon à savoir", text: "Pour comparer deux appareils, regardez bien la même donnée. La « puissance acoustique » décrit le bruit émis par la machine ; la « pression acoustique » décrit ce que l'on entend à une distance donnée. La seconde est toujours plus basse : comparer l'une avec l'autre n'a pas de sens." },
      { type: "h2", text: "Faut-il prévenir la mairie ?" },
      { type: "p", text: "Tout dépend de ce qui se voit. D'après service-public.gouv.fr (fiche vérifiée le 30 mars 2026), une pompe à chaleur qui modifie l'aspect extérieur de la maison et qui se voit depuis la rue ou depuis un immeuble voisin demande une déclaration préalable de travaux. Si elle n'est visible ni de l'un ni de l'autre, vous êtes dispensé d'autorisation d'urbanisme. Cette dispense ne vaut pas en secteur protégé, par exemple aux abords d'un monument historique ou dans un site patrimonial remarquable : la déclaration y reste nécessaire." },
      { type: "p", text: "Dans tous les cas, l'installation doit respecter le plan local d'urbanisme (PLU) de votre commune, qui peut imposer ses propres règles. Un appel au service urbanisme de la mairie avant de signer évite les mauvaises surprises." },
      { type: "faq", items: [
        { q: "Mon voisin se plaint du bruit : que faire ?", a: "Commencez par en parler et par écouter depuis chez lui, de préférence le soir. Demandez ensuite à l'installateur de contrôler les supports, le ventilateur et les réglages : une vibration se corrige souvent. Si la gêne persiste, un écran ou un déplacement de l'unité peut être étudié." },
        { q: "Une pompe à chaleur fait-elle plus de bruit en hiver ?", a: "Oui, cela peut arriver. Quand il fait froid, elle travaille davantage, et elle fait régulièrement fondre le givre qui se forme sur l'unité extérieure. Le son change alors pendant quelques minutes : c'est normal. Un bruit nouveau qui dure, lui, doit être signalé à votre installateur." },
        { q: "Et à l'intérieur de la maison ?", a: "Le module intérieur fait peu de bruit, mais il contient une pompe qui tourne. On l'installe de préférence dans un garage, une buanderie ou un cellier, plutôt que contre le mur d'une chambre." },
      ] },
      { type: "p", text: "Vous vous demandez si votre maison a la place pour une pompe à chaleur ? Estimez vos aides en 1 minute avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09 : l'emplacement de l'unité extérieure se choisit avec vous pendant la pré-visite, gratuite et sans engagement." },
      { type: "p", text: "Sources : Centre d'information sur le bruit, « Bruits des pompes à chaleur » (bruit.fr, mars 2023) ; Assemblée nationale, question écrite n° 15154, réponse du ministère de la Transition écologique publiée au Journal officiel du 19 mars 2024 ; service-public.gouv.fr, « Quelle autorisation d'urbanisme faut-il déposer pour installer un boîtier extérieur de climatisation ou une pompe à chaleur ? » (vérifiée le 30 mars 2026) ; code de la santé publique, article R. 1336-5." },
    ],
  },
  {
    slug: "dpe-2027-electricite-mieux-notee-pompe-a-chaleur",
    title: "DPE : l'électricité mieux notée au 1er janvier 2027, ce que ça change si vous passez à la pompe à chaleur",
    excerpt:
      "À partir du 1er janvier 2027, le diagnostic de performance énergétique (DPE) compte l'électricité de façon plus favorable. Aucune étiquette ne baisse, et les logements chauffés à l'électricité peuvent gagner une classe sans travaux. Pour une maison au fioul ou au gaz, l'écart avec une pompe à chaleur se creuse. Explications.",
    category: "Actualités",
    date: "2026-12-21",
    readMinutes: 5,
    image: img("dpe-2027-electricite-mieux-notee-pompe-a-chaleur"),
    imageAlt: "Tableau électrique dédié à une pompe à chaleur, avec ses disjoncteurs étiquetés à la main (générale, groupe intérieur, groupe extérieur, ballon)",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "Le DPE convertit l'électricité consommée en « énergie primaire » avec un coefficient : 2,3 jusqu'en 2025, 1,9 depuis le 1er janvier 2026, puis 1,7 pour les DPE et audits réalisés à partir du 1er janvier 2027.",
      "Les seuils des classes A à G ne changent pas : aucun logement ne perd de classe, et ceux chauffés à l'électricité peuvent en gagner une sans travaux.",
      "Pour une maison chauffée au fioul ou au gaz, le changement ne joue presque pas : c'est le remplacement du chauffage, par exemple par une pompe à chaleur, qui fait vraiment bouger l'étiquette.",
    ],
    content: [
      { type: "p", text: "Le diagnostic de performance énergétique classe chaque logement de A à G. Il compte pour vendre, pour louer et pour accéder à certaines aides. Depuis deux ans, sa méthode de calcul évolue pour mieux refléter le fait que l'électricité produite en France est très peu carbonée. Une nouvelle étape entre en vigueur le 1er janvier 2027." },
      { type: "h2", text: "Ce qui change dans le calcul" },
      { type: "p", text: "Le DPE ne regarde pas seulement l'énergie que vous consommez chez vous (l'« énergie finale »), mais l'énergie qu'il a fallu produire en amont (l'« énergie primaire »). Pour l'électricité, on passe de l'une à l'autre avec un coefficient de conversion. Il était de 2,3 jusqu'à fin 2025. Le ministère de la Transition écologique l'a abaissé à 1,9 au 1er janvier 2026, pour l'aligner sur la valeur européenne actualisée. Il passe à 1,7 pour les DPE et audits énergétiques réalisés à partir du 1er janvier 2027." },
      { type: "box", title: "Les points à retenir", items: [
        "Les seuils des sept classes du DPE ne bougent pas : seul le calcul de la consommation d'électricité change.",
        "Aucune étiquette ne se dégrade avec ce changement.",
        "Un logement chauffé à l'électricité peut gagner une classe sans faire de travaux ; un logement chauffé au fioul ou au gaz ne gagne presque rien.",
        "Un DPE déjà réalisé reste valable jusqu'à sa date de fin de validité.",
      ] },
      { type: "h2", text: "Pourquoi c'est important pour une maison au fioul ou au gaz" },
      { type: "p", text: "Une pompe à chaleur fonctionne à l'électricité, mais elle restitue plusieurs kilowattheures de chaleur pour chaque kilowattheure d'électricité consommé, car elle puise l'essentiel de son énergie dans l'air extérieur ou dans le sol. Avec un coefficient de l'électricité plus bas, cet avantage pèse encore plus lourd dans le DPE. Autrement dit, remplacer une chaudière au fioul ou au gaz par une pompe à chaleur fait gagner davantage de points sur l'étiquette qu'avant 2026." },
      { type: "p", text: "Ce gain n'est pas seulement théorique. Depuis le 1er janvier 2025, les logements classés G ne peuvent plus être proposés à la location comme nouveau bail ; ce sera le cas des logements classés F en 2028, puis des logements classés E en 2034 (loi Climat et résilience). Pour un propriétaire bailleur, ou pour un propriétaire qui pense à vendre, l'étiquette DPE a donc un vrai poids." },
      { type: "tip", title: "Bon à savoir", text: "Si votre maison est chauffée au fioul ou au gaz, attendre 2027 pour refaire un DPE ne changera presque rien à votre étiquette. Si vous prévoyez de changer de chauffage, mieux vaut faire réaliser le DPE après les travaux : c'est lui qui reflétera la nouvelle installation." },
      { type: "h2", text: "Et les aides pour passer à la pompe à chaleur ?" },
      { type: "p", text: "Le changement du DPE ne modifie pas directement les aides. Pour une pompe à chaleur installée seule, l'aide principale est désormais la prime des certificats d'économies d'énergie (CEE), renforcée depuis le 11 décembre 2026 pour les ménages aux revenus très modestes, modestes et intermédiaires. Son montant dépend de votre situation (revenus, zone climatique, surface, équipement) : aucun chiffre trouvé en ligne ne remplace une estimation sur votre propre dossier." },
      { type: "faq", items: [
        { q: "Dois-je refaire mon DPE en 2027 ?", a: "Non, ce n'est pas obligatoire. Un DPE déjà réalisé reste valable jusqu'à sa date de fin de validité. Le nouveau coefficient s'applique aux DPE et audits réalisés à partir du 1er janvier 2027." },
        { q: "Mon logement chauffé au gaz peut-il perdre une classe ?", a: "Non. Le changement porte uniquement sur la façon de compter l'électricité, et aucune étiquette ne se dégrade. Pour un logement chauffé au gaz ou au fioul, l'effet est très faible." },
        { q: "Une pompe à chaleur améliore-t-elle toujours le DPE ?", a: "Remplacer une chaudière au fioul ou au gaz par une pompe à chaleur bien dimensionnée améliore en général nettement l'étiquette. Le gain exact dépend aussi de l'isolation, de la ventilation et de la production d'eau chaude : seul un DPE réalisé après les travaux le mesure." },
      ] },
      { type: "p", text: "Vous voulez savoir ce qu'une pompe à chaleur changerait pour votre maison et à quelles aides vous avez droit ? Estimez vos aides en 1 minute avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09. L'étude est gratuite et sans engagement." },
      { type: "p", text: "Sources : ministère de la Transition écologique, « Évolution du calcul du DPE au 1er janvier 2026 » (ecologie.gouv.fr) ; service-public.fr (DPE, coefficient de l'électricité au 1er janvier 2027) ; loi Climat et résilience du 22 août 2021 (calendrier de location des logements classés G, F et E)." },
    ],
  },
  {
    slug: "pompe-a-chaleur-nouveau-coup-de-pouce-cee-decembre-2026",
    title: "Pompe à chaleur : ce que change la nouvelle prime CEE depuis le 11 décembre",
    excerpt:
      "Un arrêté publié au Journal officiel du 10 décembre 2026 renforce le « Coup de pouce Chauffage » pour les pompes à chaleur air/eau et géothermiques. Dans le même temps, MaPrimeRénov' ne finance plus de nouveaux petits travaux. Qui est concerné, à quelles conditions, et quels pièges éviter : le point.",
    category: "Aides & subventions",
    date: "2026-12-14",
    readMinutes: 5,
    image: img("pompe-a-chaleur-nouveau-coup-de-pouce-cee-decembre-2026"),
    imageAlt: "Module intérieur d'une pompe à chaleur air/eau et son vase d'expansion rouge, installés contre un mur en pierre",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "L'arrêté du 8 décembre 2026 modifie les bonifications CEE des pompes à chaleur air/eau (fiche BAR-TH-171) et eau/eau ou géothermiques (BAR-TH-172), pour les opérations engagées à partir du 11 décembre 2026.",
      "Un forfait supplémentaire est prévu pour les ménages aux revenus très modestes, modestes et, c'est nouveau, intermédiaires.",
      "Pour en bénéficier, il ne faut pas avoir déposé de demande MaPrimeRénov' pour la même pompe à chaleur avant le 1er janvier 2027 (sauf refus de l'Anah) : l'ordre des démarches compte plus que jamais.",
    ],
    content: [
      { type: "p", text: "Fin novembre, nous faisions le point sur l'annonce du gouvernement : à partir de 2027, les pompes à chaleur ne seraient plus aidées par MaPrimeRénov', mais par la seule prime des certificats d'économies d'énergie (CEE). Mi-décembre, les choses se sont précisées, et plus vite que prévu. Un arrêté du 8 décembre 2026, publié au Journal officiel du 10 décembre, renforce le « Coup de pouce Chauffage » pour les pompes à chaleur dès le 11 décembre. Et le 9 décembre, le conseil d'administration de l'Anah a voté un budget 2027 dans lequel le parcours MaPrimeRénov' « par geste » n'accepte plus de nouveaux dossiers." },
      { type: "h2", text: "Ce que dit le nouvel arrêté" },
      { type: "p", text: "Le texte modifie les bonifications associées à deux fiches du dispositif CEE : BAR-TH-171, pour les pompes à chaleur air/eau, et BAR-TH-172, pour les pompes à chaleur eau/eau ou eau glycolée/eau (géothermie). Concrètement, la prime « Coup de pouce » est complétée par un forfait supplémentaire, plus élevé qu'auparavant, pour trois profils de ménages : très modestes, modestes et revenus intermédiaires. C'est la première fois que les revenus intermédiaires sont ciblés de cette façon par les CEE." },
      { type: "box", title: "Les conditions à retenir", items: [
        "L'opération doit être engagée à partir du 11 décembre 2026 : selon les professionnels du secteur, l'engagement écrit du financeur CEE (le « délégataire » ou le fournisseur d'énergie) doit dater de ce jour ou après.",
        "Aucune demande MaPrimeRénov' ne doit avoir été déposée pour cette même pompe à chaleur avant le 1er janvier 2027, sauf si l'Anah l'a refusée.",
        "Le logement doit être la résidence principale, et l'installateur doit être certifié RGE (qualification QualiPAC pour une pompe à chaleur).",
        "La pompe à chaleur air/air (climatisation réversible) n'est pas concernée par le Coup de pouce Chauffage.",
      ] },
      { type: "h2", text: "Et MaPrimeRénov' dans tout ça ?" },
      { type: "p", text: "Le budget 2027 voté par l'Anah le 9 décembre recentre MaPrimeRénov' sur les rénovations d'ampleur, c'est-à-dire les projets qui combinent plusieurs travaux (isolation, chauffage, ventilation…) avec un accompagnement. Le parcours « par geste », qui finançait une pompe à chaleur seule, ne prend plus de nouveaux dossiers : les crédits restants servent à solder les demandes déjà déposées. Le budget de l'État pour 2027 n'est toutefois pas encore définitivement adopté à la date de cet article, et certains montants peuvent encore évoluer." },
      { type: "tip", title: "Bon à savoir", text: "Un devis déjà signé avant le 11 décembre n'est pas recalculé automatiquement avec le nouveau barème. Si vous êtes dans ce cas, ou si vous aviez prévu de déposer un dossier MaPrimeRénov' pour votre pompe à chaleur, parlez-en à votre installateur avant toute nouvelle démarche : déposer une demande au mauvais moment peut vous faire perdre la prime renforcée." },
      { type: "h2", text: "Combien peut-on toucher ?" },
      { type: "p", text: "Le montant dépend de plusieurs éléments : les revenus et la composition du foyer, la zone climatique, la surface chauffée et la performance de la pompe à chaleur installée. Le prix auquel le financeur valorise les certificats compte aussi. Les chiffres qui circulent en ligne sont des exemples, pas des montants garantis : seule une estimation sur votre situation, puis l'offre écrite du financeur CEE avant la signature, font foi." },
      { type: "faq", items: [
        { q: "La nouvelle prime est-elle cumulable avec MaPrimeRénov' ?", a: "Pour bénéficier du nouveau Coup de pouce, il ne faut pas avoir déposé de demande MaPrimeRénov' pour la même pompe à chaleur avant le 1er janvier 2027, sauf refus de l'Anah. Pour une pompe à chaleur seule, la prime CEE devient donc l'aide principale." },
        { q: "Les ménages aux revenus élevés sont-ils concernés ?", a: "Le forfait supplémentaire vise les ménages très modestes, modestes et aux revenus intermédiaires. Les autres ménages peuvent toujours prétendre à une prime CEE, sans ce forfait renforcé." },
        { q: "Peut-on cumuler la prime d'une pompe à chaleur et celle d'un chauffe-eau thermodynamique ?", a: "D'après les premières analyses du texte, les primes d'une pompe à chaleur air/eau et d'un chauffe-eau thermodynamique installés ensemble ne s'additionnent pas avec ce nouveau Coup de pouce. Une pompe à chaleur air/eau peut souvent produire l'eau chaude elle-même, avec un ballon adapté." },
      ] },
      { type: "p", text: "Vous envisagez de remplacer votre chaudière au fioul ou au gaz par une pompe à chaleur ? Estimez vos aides en 1 minute avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09 : nous vérifions avec vous l'ordre des démarches avant toute signature. L'étude est gratuite et sans engagement." },
      { type: "p", text: "Sources : arrêté du 8 décembre 2026 portant modification des bonifications associées aux fiches BAR-TH-171 et BAR-TH-172 (Journal officiel du 10 décembre 2026, Légifrance) ; vote du budget 2027 par le conseil d'administration de l'Anah du 9 décembre 2026 (dépêche AFP)." },
    ],
  },
  {
    slug: "chauffe-eau-solaire-ou-thermodynamique",
    title: "Chauffe-eau solaire ou chauffe-eau thermodynamique : lequel choisir ?",
    excerpt:
      "Pour produire l'eau chaude sans gaspiller d'électricité, deux solutions reviennent souvent : le chauffe-eau solaire, qui capte la chaleur du soleil, et le chauffe-eau thermodynamique, qui puise les calories de l'air. Fonctionnement, atouts, limites : le comparatif pour bien choisir.",
    category: "Solaire",
    date: "2026-12-07",
    readMinutes: 5,
    image: img("chauffe-eau-solaire-ou-thermodynamique"),
    imageAlt: "Ballon d'eau chaude installé contre un mur en pierre dans un sous-sol",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "Le chauffe-eau solaire utilise des capteurs sur le toit ou au sol ; le chauffe-eau thermodynamique fonctionne comme une petite pompe à chaleur qui chauffe l'eau du ballon.",
      "Le solaire dépend de l'ensoleillement et d'un appoint en hiver ; le thermodynamique consomme un peu d'électricité toute l'année, mais s'installe plus simplement.",
      "Les deux peuvent ouvrir droit à des aides selon les conditions du moment : le plus simple est de vérifier sa situation avec un simulateur ou un conseiller.",
    ],
    content: [
      { type: "p", text: "L'eau chaude sanitaire représente une part importante de la consommation d'énergie d'une maison, juste après le chauffage. Remplacer un vieux cumulus électrique ou une production d'eau chaude au fioul ou au gaz est souvent un bon moyen de réduire la facture. Deux technologies sont particulièrement répandues : le chauffe-eau solaire individuel (CESI) et le chauffe-eau thermodynamique. Elles ne fonctionnent pas du tout de la même manière." },
      { type: "h2", text: "Deux façons de chauffer l'eau" },
      { type: "p", text: "Le chauffe-eau solaire capte l'énergie du soleil grâce à des panneaux thermiques posés sur le toit, en façade ou au sol. Un liquide circule dans ces capteurs et transmet la chaleur à l'eau du ballon. Les jours peu ensoleillés, un appoint (électrique ou raccordé au chauffage) prend le relais." },
      { type: "p", text: "Le chauffe-eau thermodynamique, lui, est une petite pompe à chaleur associée à un ballon. Il puise les calories dans l'air, celui de la pièce où il est installé, de l'extérieur ou d'une gaine, et les transfère à l'eau. Il consomme de l'électricité, mais nettement moins qu'un cumulus classique pour la même quantité d'eau chaude." },
      { type: "box", title: "En résumé", items: [
        "Chauffe-eau solaire : énergie gratuite du soleil, très peu de consommation l'été, mais des capteurs à installer et un appoint indispensable en hiver.",
        "Chauffe-eau thermodynamique : installation plus simple (pas de capteurs), production régulière toute l'année, mais une consommation électrique et un léger bruit de ventilateur.",
        "Dans les deux cas, un ballon bien dimensionné pour le nombre de personnes du foyer est essentiel.",
      ] },
      { type: "h2", text: "Comment choisir selon sa maison" },
      { type: "list", items: [
        "Un toit ou un terrain bien orienté vers le sud, sans ombre, est un atout pour le solaire.",
        "Une pièce non chauffée d'au moins une dizaine de m³ (garage, cellier, sous-sol) convient bien au thermodynamique, qui refroidit légèrement l'air autour de lui.",
        "Dans une région très ensoleillée, le solaire couvre une plus grande partie des besoins de l'année ; dans une région plus fraîche, l'appoint travaille davantage.",
        "Si vous remplacez aussi votre chauffage par une pompe à chaleur air/eau, celle-ci peut souvent produire l'eau chaude avec un ballon dédié : un chauffe-eau séparé n'est alors pas toujours nécessaire.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Pour être aidé, l'équipement doit respecter des critères de performance et être posé par un professionnel certifié RGE. Comme pour tous les travaux aidés, la demande d'aide se fait avant de signer le devis." },
      { type: "h2", text: "Et les aides ?" },
      { type: "p", text: "Les chauffe-eau solaires et les chauffe-eau thermodynamiques font partie des équipements pour lesquels des aides existent, comme la prime CEE et, selon les conditions en vigueur, MaPrimeRénov'. Les règles et les montants évoluent régulièrement, notamment pour 2027 : plutôt que de se fier à un chiffre lu ailleurs, mieux vaut faire une estimation à jour pour sa propre situation." },
      { type: "faq", items: [
        { q: "Un chauffe-eau solaire fonctionne-t-il en hiver ?", a: "Oui, mais il produit moins. L'appoint prend le relais quand le soleil ne suffit pas, pour avoir de l'eau chaude toute l'année." },
        { q: "Un chauffe-eau thermodynamique fait-il du bruit ?", a: "Il émet un léger bruit de ventilation, comparable à celui d'un réfrigérateur un peu plus sonore. C'est pourquoi on l'installe souvent dans un garage ou un cellier." },
        { q: "Peut-on avoir les deux ?", a: "C'est rarement utile. On choisit généralement l'une ou l'autre solution selon le logement, l'ensoleillement et le budget." },
      ] },
      { type: "p", text: "Vous hésitez entre les deux, ou vous pensez aussi à remplacer votre chauffage ? Estimez vos aides en 2 minutes avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09 : l'étude est gratuite et sans engagement." },
      { type: "p", text: "Sources : ADEME / France Rénov' (fiches « Chauffe-eau solaire » et « Chauffe-eau thermodynamique »), fiches CEE BAR-TH-101 et BAR-TH-148." },
    ],
  },
  {
    slug: "maprimerenov-pompe-a-chaleur-2027-ce-qui-change",
    title: "MaPrimeRénov' et pompe à chaleur en 2027 : ce qui est annoncé, ce qui est déjà sûr",
    excerpt:
      "Le gouvernement a annoncé que les pompes à chaleur ne seraient plus aidées par MaPrimeRénov' à partir du 1er janvier 2027, mais seulement par la prime CEE. Où en est-on vraiment, et que faire si vous avez un projet ? Le point, sans affolement.",
    category: "Actualités",
    date: "2026-11-30",
    readMinutes: 5,
    image: img("maprimerenov-pompe-a-chaleur-2027-ce-qui-change"),
    imageAlt: "Unité extérieure d'une pompe à chaleur air/eau posée sur une dalle au pied d'une maison",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "Le gouvernement a annoncé en octobre 2026 que les pompes à chaleur air/eau et géothermiques seraient financées uniquement par la prime CEE à partir du 1er janvier 2027.",
      "À la date de cet article, le décret qui mettrait fin au forfait MaPrimeRénov' pour les pompes à chaleur n'est pas encore publié, et le budget 2027 est toujours en discussion au Parlement.",
      "En 2026, le forfait MaPrimeRénov' pour une pompe à chaleur reste ouvert, et il se cumule toujours avec la prime CEE.",
    ],
    content: [
      { type: "p", text: "C'est l'une des annonces les plus commentées de l'automne : à partir de 2027, les pompes à chaleur ne seraient plus financées par MaPrimeRénov', mais seulement par la prime des certificats d'économies d'énergie (CEE). Pour les ménages qui envisagent de remplacer leur chaudière au fioul ou au gaz, la question est simple : faut-il se dépêcher, ou attendre ? Voici ce qui est annoncé, ce qui est déjà acté et ce qui reste à confirmer." },
      { type: "h2", text: "Ce qui a été annoncé" },
      { type: "p", text: "Le gouvernement a annoncé à la mi-octobre 2026 que les pompes à chaleur air/eau et géothermiques ne seraient plus aidées par MaPrimeRénov' à partir du 1er janvier 2027. Elles seraient alors soutenues uniquement par la prime CEE, versée par les fournisseurs d'énergie. Cette orientation figure dans le projet de loi de finances pour 2027." },
      { type: "box", title: "Où en est-on fin novembre 2026 ?", items: [
        "Le projet de budget 2027 a été rejeté par l'Assemblée nationale le 4 novembre, puis transmis au Sénat, qui l'examine jusqu'à début décembre.",
        "La fin du forfait MaPrimeRénov' pour les pompes à chaleur passe par un décret : le gouvernement peut le prendre indépendamment du vote du budget.",
        "À la date de cet article, ce décret n'est pas publié au Journal officiel. Le montant de la future aide CEE seule n'est pas non plus officiellement fixé.",
      ] },
      { type: "h2", text: "Ce qui ne change pas, et ce qui a déjà changé" },
      { type: "p", text: "Jusqu'au 31 décembre 2026, le forfait MaPrimeRénov' par geste reste ouvert pour l'installation d'une pompe à chaleur, avec un montant qui dépend des revenus du foyer. Il se cumule toujours avec la prime CEE et, le cas échéant, avec l'éco-prêt à taux zéro." },
      { type: "p", text: "Côté CEE, deux textes publiés au Journal officiel du 10 novembre 2026 sont entrés en vigueur mi-novembre. L'un élargit la définition de la « précarité énergétique », ce qui permet à davantage de ménages de bénéficier des primes les plus élevées. L'autre crée une « offre intégrée » proposée par quelques groupements sélectionnés par l'État, qui n'est pas cumulable avec MaPrimeRénov'." },
      { type: "tip", title: "Bon à savoir", text: "Pour la prime CEE comme pour MaPrimeRénov', l'ordre des étapes compte : la demande d'aide doit être faite avant de signer le devis ou de commencer les travaux. Un projet lancé trop vite peut perdre ses aides." },
      { type: "h2", text: "Faut-il se décider avant la fin de l'année ?" },
      { type: "p", text: "Tant que le décret n'est pas publié et que la future aide n'est pas chiffrée officiellement, personne ne peut dire avec certitude si attendre 2027 serait plus ou moins avantageux. Ce qui est sûr, en revanche, c'est le cadre de 2026 : le cumul MaPrimeRénov' + prime CEE, avec des règles connues." },
      { type: "list", items: [
        "Si votre projet est prêt (devis, avis d'imposition, logement éligible), le cadre 2026 offre de la visibilité.",
        "Un dossier MaPrimeRénov' doit être déposé avant le début des travaux : les délais de fin d'année peuvent être serrés.",
        "Si votre projet n'est pas mûr, mieux vaut ne rien précipiter et suivre les annonces officielles de janvier.",
      ] },
      { type: "faq", items: [
        { q: "MaPrimeRénov' est-elle supprimée en 2027 ?", a: "Non. Le projet annoncé concerne le forfait MaPrimeRénov' pour les pompes à chaleur. D'autres travaux et la rénovation d'ampleur restent concernés par MaPrimeRénov', selon les règles qui seront fixées pour 2027." },
        { q: "La prime CEE va-t-elle augmenter en 2027 ?", a: "Le gouvernement a indiqué que les pompes à chaleur seraient soutenues par les CEE seules, mais le montant n'est pas officiellement fixé à la date de cet article. Méfiez-vous des chiffres présentés comme définitifs." },
        { q: "Mon dossier MaPrimeRénov' déposé en 2026 reste-t-il valable ?", a: "Les annonces portent sur 2027. Un dossier déposé et accordé selon les règles de 2026 relève des règles de 2026." },
      ] },
      { type: "p", text: "Vous avez un projet de pompe à chaleur ? Estimez en 2 minutes les aides auxquelles vous avez droit aujourd'hui avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09. L'étude est gratuite et sans engagement." },
      { type: "p", text: "Sources : annonce gouvernementale du 15 octobre 2026 et projet de loi de finances pour 2027 ; arrêtés du 5 et du 6 novembre 2026 (Journal officiel du 10 novembre 2026), Légifrance." },
    ],
  },
  {
    slug: "pompe-a-chaleur-radiateurs-existants-temperature",
    title: "Pompe à chaleur et radiateurs : faut-il tout changer ?",
    excerpt:
      "C'est l'une des premières questions quand on veut remplacer sa chaudière : mes radiateurs vont-ils fonctionner avec une pompe à chaleur ? Dans la plupart des maisons, la réponse est oui. Tout dépend de la température d'eau dont ils ont besoin. Explications.",
    category: "Pompe à chaleur",
    date: "2026-11-23",
    readMinutes: 5,
    image: img("pompe-a-chaleur-radiateurs-existants-temperature"),
    imageAlt: "Module intérieur d'une pompe à chaleur air/eau et son vase d'expansion, installés sur un mur en pierre",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "Une pompe à chaleur air/eau se raccorde au circuit de chauffage central existant : dans la plupart des maisons, les radiateurs sont conservés.",
      "Ce qui compte, c'est la température de l'eau dont les radiateurs ont besoin pour chauffer la maison : plus elle est basse, plus la pompe à chaleur est économe.",
      "Une étude sur place (déperditions de la maison, taille des radiateurs, isolation) permet de choisir le bon modèle et la bonne puissance.",
    ],
    content: [
      { type: "p", text: "Remplacer une chaudière au fioul ou au gaz par une pompe à chaleur air/eau ne veut pas dire refaire tout son chauffage. La pompe à chaleur produit de l'eau chaude, comme la chaudière, et l'envoie dans le même circuit : les mêmes tuyaux, les mêmes radiateurs, ou le même plancher chauffant. La vraie question n'est donc pas « mes radiateurs sont-ils compatibles ? », mais « à quelle température faut-il chauffer l'eau pour que la maison reste confortable ? »." },
      { type: "h2", text: "Tout est une question de température d'eau" },
      { type: "p", text: "Une vieille chaudière envoie souvent de l'eau très chaude dans les radiateurs, parfois autour de 70 °C ou plus. Une pompe à chaleur, elle, est d'autant plus performante que l'eau qu'elle produit est tiède : elle consomme moins d'électricité pour fournir la même chaleur. C'est pour cela que l'on parle de pompes à chaleur « basse », « moyenne » ou « haute » température." },
      { type: "box", title: "Les grands repères", items: [
        "Basse température (environ 35 à 45 °C) : idéale pour un plancher chauffant ou des radiateurs larges, c'est là que le rendement est le meilleur.",
        "Moyenne température (jusqu'à environ 55 °C) : convient à la plupart des radiateurs en acier ou en fonte d'une maison correctement isolée.",
        "Haute température (jusqu'à 65 °C, voire plus selon les modèles) : pour les maisons qui ont besoin d'une eau très chaude, au prix d'une consommation plus élevée.",
      ] },
      { type: "p", text: "Dans les faits, beaucoup de radiateurs sont surdimensionnés : installés à une époque où les maisons étaient moins bien isolées, ils chauffent souvent très bien avec une eau moins chaude qu'on ne le pense, surtout si des travaux d'isolation (combles, fenêtres) ont été faits depuis." },
      { type: "h2", text: "Comment savoir si vos radiateurs conviennent ?" },
      { type: "p", text: "Il n'y a pas de réponse au doigt mouillé : il faut une étude du logement. Le professionnel calcule les déperditions de la maison (la chaleur qu'elle perd par grand froid), puis vérifie que les radiateurs existants peuvent la restituer avec une température d'eau raisonnable. C'est ce calcul qui permet de choisir le bon modèle et la bonne puissance, ni trop faible (inconfort), ni trop forte (appareil qui s'use et consomme plus)." },
      { type: "list", items: [
        "La surface et la hauteur de chaque pièce, l'isolation des murs, des combles et des fenêtres.",
        "Le nombre, la taille et le type des radiateurs (fonte, acier, aluminium).",
        "La zone climatique : on ne dimensionne pas de la même façon en Alsace et en Bretagne.",
        "Les besoins en eau chaude sanitaire, si la pompe à chaleur la produit aussi.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Il arrive qu'il suffise de remplacer un ou deux radiateurs trop petits, dans une pièce difficile à chauffer, pour que toute l'installation puisse fonctionner à plus basse température. C'est souvent bien plus économique que de choisir une pompe à chaleur haute température." },
      { type: "h2", text: "Et pour les aides ?" },
      { type: "p", text: "Pour ouvrir droit aux aides, MaPrimeRénov' et la prime CEE, la pompe à chaleur doit atteindre un niveau minimal d'efficacité énergétique saisonnière, et être posée par un professionnel certifié RGE. Les exigences sont plus élevées pour les modèles basse température, qui sont aussi les plus économes. Le choix du modèle se fait donc en tenant compte à la fois de vos radiateurs et des critères des aides." },
      { type: "faq", items: [
        { q: "Dois-je changer mes radiateurs en fonte pour installer une pompe à chaleur ?", a: "Pas forcément. Les radiateurs en fonte, souvent volumineux, fonctionnent généralement bien avec une eau moins chaude. L'étude sur place permet de le vérifier pièce par pièce." },
        { q: "Une pompe à chaleur haute température consomme-t-elle plus ?", a: "Oui, à confort égal, produire une eau plus chaude demande plus d'électricité. C'est une bonne solution quand les radiateurs l'exigent, mais pas un choix par défaut." },
        { q: "Et si j'ai un plancher chauffant ?", a: "C'est la situation idéale : un plancher chauffant fonctionne à basse température, ce qui permet à la pompe à chaleur d'atteindre ses meilleures performances." },
        { q: "Mes radiateurs électriques peuvent-ils être raccordés ?", a: "Non. Une pompe à chaleur air/eau a besoin d'un circuit d'eau chaude. Sans chauffage central, il faut créer un réseau de radiateurs à eau, ou envisager une autre solution." },
      ] },
      { type: "p", text: "Vous vous demandez si votre maison est adaptée ? Estimez en 2 minutes vos aides avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09 : l'étude sur place est gratuite et sans engagement." },
      { type: "p", text: "Sources : ADEME / France Rénov' (guide « Se chauffer avec une pompe à chaleur »), fiche CEE BAR-TH-171." },
    ],
  },
  {
    slug: "eco-ptz-pompe-a-chaleur-financer-reste-a-charge",
    title: "Éco-prêt à taux zéro : comment financer le reste à charge d'une pompe à chaleur",
    excerpt:
      "Même avec MaPrimeRénov' et la prime CEE, il reste souvent une part à payer pour remplacer sa chaudière par une pompe à chaleur. L'éco-prêt à taux zéro permet de l'étaler sans payer d'intérêts. Montants, conditions, démarches : voici l'essentiel.",
    category: "Aides & subventions",
    date: "2026-11-16",
    readMinutes: 5,
    image: img("eco-ptz-pompe-a-chaleur-financer-reste-a-charge"),
    imageAlt: "Module intérieur de pompe à chaleur et ballon d'eau chaude installés dans une cave",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "L'éco-PTZ est un prêt sans intérêts, accordé sans condition de ressources, pour financer des travaux de rénovation énergétique dans une résidence principale de plus de 2 ans.",
      "Pour une seule action de travaux comme une pompe à chaleur, il peut atteindre 15 000 €, remboursables sur 15 ans au maximum.",
      "Il se cumule avec MaPrimeRénov' et la prime CEE : il sert alors à financer ce qui reste à votre charge.",
    ],
    content: [
      { type: "p", text: "Remplacer une chaudière au fioul ou au gaz par une pompe à chaleur air/eau représente un investissement important. Les aides de l'État, MaPrimeRénov' et la prime CEE, en couvrent une partie, parfois une grande partie selon vos revenus. Mais il reste souvent un « reste à charge » à financer. C'est précisément le rôle de l'éco-prêt à taux zéro, ou éco-PTZ : étaler cette somme dans le temps, sans payer d'intérêts." },
      { type: "h2", text: "Qu'est-ce que l'éco-PTZ ?" },
      { type: "p", text: "L'éco-PTZ est un prêt proposé par les banques ayant signé une convention avec l'État. Les intérêts sont pris en charge par l'État : vous ne remboursez que la somme empruntée. Il est attribué sans condition de ressources, mais la banque reste libre d'étudier votre capacité de remboursement, comme pour tout crédit." },
      { type: "box", title: "Les montants maximum (rénovation ponctuelle)", items: [
        "7 000 € pour une action de travaux sur les parois vitrées (fenêtres).",
        "15 000 € pour une action de travaux d'une autre nature, comme l'installation d'un chauffage utilisant une énergie renouvelable.",
        "25 000 € pour un lot de 2 travaux, 30 000 € pour un lot de 3 travaux ou plus.",
        "Jusqu'à 50 000 € dans le cadre d'une rénovation globale, remboursables sur 20 ans.",
      ] },
      { type: "p", text: "Pour une rénovation ponctuelle, comme le remplacement d'une chaudière par une pompe à chaleur, la durée de remboursement est de 15 ans au maximum. Vous pouvez bien sûr choisir une durée plus courte avec votre banque." },
      { type: "h2", text: "Les conditions à remplir" },
      { type: "list", items: [
        "Être propriétaire occupant ou propriétaire bailleur (certaines copropriétés et sociétés civiles peuvent aussi en bénéficier).",
        "Le logement est une résidence principale, construite depuis plus de 2 ans au début des travaux. S'il est mis en location, il doit être loué dans les 6 mois suivant la fin des travaux.",
        "Les travaux sont réalisés par une entreprise certifiée RGE : c'est impératif.",
        "Les travaux sont terminés dans un délai de 3 ans après l'attribution du prêt.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Pour une maison individuelle, les éco-PTZ « rénovation globale » émis depuis le 1er septembre 2026 doivent financer un chauffage décarboné : pompe à chaleur non hybride, réseau de chaleur, biomasse ou solaire." },
      { type: "h2", text: "L'éco-PTZ et MaPrimeRénov' se complètent" },
      { type: "p", text: "L'éco-PTZ se cumule avec MaPrimeRénov', la prime CEE et les aides des collectivités. Lorsque vos travaux bénéficient de MaPrimeRénov', la banque peut s'appuyer sur la notification de l'Anah, qui indique le montant de l'aide et votre reste à charge. Dans ce cas, le montant de l'éco-PTZ ne peut pas dépasser ce reste à charge." },
      { type: "p", text: "Concrètement, le bon ordre est donc le suivant : faire réaliser un devis par une entreprise RGE, déposer la demande d'aide, puis présenter à votre banque le devis et la notification pour obtenir le prêt correspondant à ce qui reste à payer." },
      { type: "h2", text: "Comment faire la demande" },
      { type: "list", items: [
        "Demandez un devis détaillé à une entreprise RGE, qui remplit avec vous le formulaire « devis » de l'éco-PTZ.",
        "Présentez ce dossier à une banque partenaire du dispositif (la plupart des grands réseaux le proposent).",
        "Une fois les travaux terminés, transmettez à la banque les factures et le formulaire « factures » signé par l'entreprise, dans les délais prévus.",
      ] },
      { type: "faq", items: [
        { q: "Faut-il des revenus minimum pour obtenir un éco-PTZ ?", a: "Non, il n'y a pas de condition de ressources. La banque vérifie seulement, comme pour tout prêt, que vous pouvez le rembourser." },
        { q: "Peut-on obtenir un éco-PTZ pour une résidence secondaire ?", a: "Non, le logement doit être une résidence principale, occupée par vous ou par un locataire." },
        { q: "Peut-on cumuler l'éco-PTZ avec MaPrimeRénov' et la prime CEE ?", a: "Oui. Lorsque vous bénéficiez de MaPrimeRénov', le montant du prêt est limité au reste à charge indiqué par l'Anah." },
        { q: "Peut-on demander un deuxième éco-PTZ plus tard ?", a: "Oui, un éco-PTZ complémentaire est possible jusqu'au 31 décembre 2027, dans les 5 ans suivant l'offre du premier prêt, à condition que le total ne dépasse pas les plafonds." },
      ] },
      { type: "p", text: "Vous voulez savoir quelles aides vous pouvez obtenir pour votre pompe à chaleur, et ce qu'il resterait à financer ? Faites le point en 2 minutes avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09. L'étude est gratuite et sans engagement." },
      { type: "p", text: "Sources : service-public.fr (fiche « Éco-prêt à taux zéro », vérifiée le 1er septembre 2026) et ministère de la Transition écologique (page éco-PTZ, mise à jour le 25 août 2026)." },
    ],
  },
  {
    slug: "demarchage-renovation-energetique-ce-que-dit-la-loi",
    title: "Démarchage pour une pompe à chaleur : ce que la loi interdit, et les bons réflexes",
    excerpt:
      "Appels, SMS, messages sur les réseaux sociaux : depuis juillet 2025, la prospection non sollicitée est interdite dans la rénovation énergétique. Voici ce que dit la loi, comment reconnaître une démarche douteuse et ce que vous pouvez faire si vous avez déjà signé.",
    category: "Certification & confiance",
    date: "2026-11-09",
    readMinutes: 5,
    image: img("demarchage-renovation-energetique-ce-que-dit-la-loi"),
    imageAlt: "Unité extérieure d'une pompe à chaleur posée sur une dalle contre le mur d'une maison",
    imageCredit: "Photo IP5 Énergie",
    keyPoints: [
      "Depuis le 1er juillet 2025, la prospection non demandée par téléphone, SMS, e-mail ou réseaux sociaux est interdite pour les travaux de rénovation énergétique.",
      "Après une signature à domicile, vous disposez de 14 jours pour vous rétracter, et aucun paiement ne peut être exigé pendant les 7 premiers jours.",
      "Ni l'Anah ni France Rénov' n'appellent pour vendre des travaux : en cas de doute, raccrochez et vérifiez par vous-même.",
    ],
    content: [
      { type: "p", text: "« Bonjour, je vous appelle de la part du programme d'État pour les pompes à chaleur… » Beaucoup de propriétaires ont déjà reçu ce genre d'appel. Les aides à la rénovation énergétique ont attiré des entreprises sérieuses, mais aussi des pratiques abusives : devis gonflés, travaux bâclés, dossiers d'aides montés à l'insu des ménages. Le législateur a donc durci les règles à plusieurs reprises." },
      { type: "h2", text: "Ce que dit la loi depuis juillet 2025" },
      { type: "p", text: "Le démarchage téléphonique était déjà interdit dans la rénovation énergétique depuis la loi du 24 juillet 2020. La loi n° 2025-594 du 30 juin 2025 contre toutes les fraudes aux aides publiques va plus loin : depuis le 1er juillet 2025, toute sollicitation commerciale non demandée par téléphone, SMS, courriel ou réseaux sociaux est interdite pour les travaux de rénovation énergétique et d'adaptation du logement au vieillissement ou au handicap. Seule exception prévue : un contrat déjà en cours avec l'entreprise." },
      { type: "p", text: "La même loi impose aux publicités pour des travaux de rénovation énergétique de mentionner France Rénov', le service public gratuit d'information, et aux sites internet concernés de proposer un lien vers lui. Elle renforce aussi les contrôles et les sanctions contre les fraudes aux aides." },
      { type: "tip", title: "Un rappel que vous avez demandé n'est pas du démarchage", text: "Si vous avez vous-même rempli un formulaire, utilisé un simulateur en ligne ou laissé votre numéro pour être rappelé, l'entreprise qui vous recontacte répond à votre demande. Ce qui est interdit, c'est l'appel ou le message que vous n'avez pas sollicité." },
      { type: "h2", text: "Les signaux qui doivent vous alerter" },
      { type: "box", title: "Méfiance si l'on vous dit…", items: [
        "« Nous travaillons pour l'État, l'Anah ou France Rénov' » : ces organismes ne vendent pas de travaux et ne démarchent pas.",
        "« L'offre n'est valable qu'aujourd'hui » : une pression pour signer vite est un mauvais signe.",
        "« Tout est gratuit, vous n'aurez rien à payer » : le reste à charge dépend de vos revenus et du projet, il ne se promet pas au téléphone.",
        "« Donnez-moi vos codes de connexion, je m'occupe de tout » : ne confiez jamais vos identifiants personnels.",
      ] },
      { type: "p", text: "Autre vérification simple : l'entreprise doit être certifiée RGE pour les travaux proposés (QualiPAC pour une pompe à chaleur), sinon les aides de l'État ne sont pas accessibles. L'annuaire officiel est consultable gratuitement sur france-renov.gouv.fr." },
      { type: "h2", text: "Vous avez signé trop vite ? Vos droits" },
      { type: "p", text: "Un contrat signé à votre domicile, sur un salon ou à la suite d'un démarchage est un contrat « hors établissement ». Le Code de la consommation vous donne alors 14 jours pour changer d'avis, sans avoir à vous justifier (article L221-18). Pendant les 7 jours qui suivent la signature, le professionnel ne peut exiger aucun paiement ni acompte (article L221-10)." },
      { type: "list", items: [
        "Envoyez votre rétractation par lettre recommandée avec accusé de réception, en utilisant le formulaire joint au contrat s'il y en a un.",
        "Gardez une copie du contrat, du devis et de tous les échanges.",
        "Signalez les pratiques douteuses sur SignalConso (signal.conso.gouv.fr), le site de la répression des fraudes.",
        "Pour un avis neutre sur votre projet, contactez un conseiller France Rénov' : c'est gratuit.",
      ] },
      { type: "faq", items: [
        { q: "Une entreprise peut-elle m'appeler si je n'ai rien demandé ?", a: "Non, pas pour des travaux de rénovation énergétique, sauf si vous avez déjà un contrat en cours avec elle. Depuis le 1er juillet 2025, l'interdiction vise aussi les SMS, les e-mails et les réseaux sociaux." },
        { q: "L'Anah peut-elle m'appeler pour me proposer une pompe à chaleur ?", a: "Non. L'Anah gère MaPrimeRénov' et France Rénov' informe gratuitement, mais aucun de ces organismes ne vend de travaux. Un appel qui s'en réclame pour vous vendre une installation doit vous alerter." },
        { q: "J'ai signé chez moi hier, puis-je annuler ?", a: "Oui. Pour un contrat signé hors établissement, vous avez 14 jours pour vous rétracter, sans frais ni justification. Faites-le par écrit, de préférence en recommandé avec accusé de réception." },
      ] },
      { type: "p", text: "Chez IP5 Énergie, nous ne rappelons que les personnes qui nous l'ont demandé, et nous prenons le temps d'expliquer chaque aide avant toute signature. Pour une première estimation sans engagement, utilisez notre simulateur ou appelez le 06 95 92 04 09." },
      { type: "p", text: "Sources : loi n° 2025-594 du 30 juin 2025 contre toutes les fraudes aux aides publiques (economie.gouv.fr, ANIL) ; Code de la consommation, articles L221-10 et L221-18 ; annuaire RGE de france-renov.gouv.fr." },
    ],
  },
  {
    slug: "hausse-prix-gaz-chauffage-novembre-2026",
    title: "Gaz : +52 % en un an ! Quel impact sur la facture de chauffage de votre maison ?",
    excerpt:
      "Au 1er novembre 2026, le prix repère du gaz pour le chauffage atteint 0,1576 € le kWh, contre 0,1035 € un an plus tôt. Pour une maison chauffée au gaz, la facture annuelle peut augmenter de plusieurs centaines d'euros. Voici nos calculs et les solutions pour reprendre la main.",
    category: "Actualités",
    date: "2026-11-01",
    readMinutes: 5,
    image: img("hausse-prix-gaz-chauffage-novembre-2026"),
    imageAlt: "Flammes bleues d'un brûleur à gaz",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Le prix repère du gaz « chauffage » passe à 0,1576 € le kWh TTC au 1er novembre 2026 (+8,3 % en un mois, +52 % en un an).",
      "Pour une maison consommant 12 000 kWh par an, le budget gaz passerait d'environ 1 572 € à 2 252 € sur un an : 680 € de plus.",
      "Seuls les contrats indexés sur le prix repère suivent cette hausse ; à long terme, la pompe à chaleur divise la quantité d'énergie achetée.",
    ],
    content: [
      { type: "p", text: "La saison de chauffe commence mal pour les foyers chauffés au gaz. Au 1er novembre 2026, le prix repère publié chaque mois par la Commission de régulation de l'énergie (CRE) fixe le kWh de gaz destiné au chauffage à 0,1576 € toutes taxes comprises. C'est 8,3 % de plus qu'en octobre, et surtout environ 52 % de plus qu'en novembre 2025, quand ce même kWh s'affichait autour de 0,1035 €." },
      { type: "p", text: "Le prix repère sert de référence à de nombreuses offres du marché : les contrats « indexés » le suivent mois après mois. La hausse tombe au pire moment, au début des mois les plus froids, quand la chaudière tourne le plus." },
      { type: "h2", text: "Notre calcul pour une maison de 12 000 kWh par an" },
      { type: "p", text: "Prenons une maison individuelle chauffée au gaz qui consomme 12 000 kWh par an, un niveau courant pour une maison familiale. Nous avons appliqué les prix repère de novembre 2025 et de novembre 2026 comme s'ils restaient valables toute l'année. C'est un ordre de grandeur, pas une prévision : le prix repère change chaque mois." },
      { type: "box", title: "Budget gaz sur un an, au prix repère « chauffage »", items: [
        "Novembre 2025 : 12 000 kWh × 0,1035 € ≈ 1 241 €, plus l'abonnement (≈ 331 €), soit environ 1 572 € par an.",
        "Novembre 2026 : 12 000 kWh × 0,1576 € ≈ 1 891 €, plus l'abonnement (≈ 361 €), soit environ 2 252 € par an.",
        "Écart : environ 680 € de plus sur l'année, soit +43 % sur le budget total.",
      ] },
      { type: "p", text: "Le budget total augmente un peu moins vite que le prix du kWh, car l'abonnement, lui, a moins progressé. Pour estimer votre propre cas, une règle simple : comptez environ 54 € de plus par tranche de 1 000 kWh consommés, auxquels s'ajoutent une trentaine d'euros d'abonnement." },
      { type: "tip", title: "Qui est concerné ?", text: "Seules les offres indexées sur le prix repère, ou qui évoluent avec lui, répercutent cette hausse. Les offres à prix fixe ne bougent pas pendant leur durée, même si les taxes et le coût d'acheminement peuvent, eux, évoluer. Votre dernière facture indique le type de contrat et votre consommation annuelle." },
      { type: "h2", text: "Cet hiver : limiter la hausse" },
      { type: "list", items: [
        "Faire entretenir sa chaudière : c'est obligatoire chaque année, et une chaudière bien réglée consomme moins.",
        "Baisser la consigne : chaque degré en moins sur le thermostat réduit sensiblement la consommation de chauffage.",
        "Programmer le chauffage en fonction des heures de présence et des pièces réellement occupées.",
        "Vérifier son contrat et comparer, en gardant en tête qu'un prix fixe protège de la hausse mais pas d'une éventuelle baisse.",
      ] },
      { type: "h2", text: "Sur le long terme : la pompe à chaleur change la donne" },
      { type: "p", text: "Ces gestes limitent la facture, mais ne changent pas le fond du problème : une chaudière gaz restera exposée aux variations du marché. Une pompe à chaleur air/eau fonctionne autrement. Elle ne brûle rien : elle capte les calories de l'air extérieur et restitue en moyenne 3 à 4 kWh de chaleur pour 1 kWh d'électricité consommé." },
      { type: "p", text: "Concrètement, pour notre maison de 12 000 kWh de gaz, la chaleur réellement utile tourne autour de 10 800 kWh, en tenant compte du rendement d'une chaudière. Une pompe à chaleur bien dimensionnée fournirait cette même chaleur avec environ 2 700 à 3 600 kWh d'électricité. La quantité d'énergie achetée est donc divisée par trois à quatre. L'économie exacte dépend ensuite du prix de votre électricité, de l'isolation et du réglage de l'installation." },
      { type: "tip", title: "Les aides réduisent la facture d'installation", text: "Remplacer une chaudière gaz par une pompe à chaleur peut ouvrir droit à MaPrimeRénov' (selon vos revenus) et aux primes CEE, cumulables, à condition de passer par un installateur certifié RGE. Une nouvelle chaudière gaz, elle, n'est plus aidée par l'État." },
      { type: "faq", items: [
        { q: "Pourquoi le prix du gaz augmente-t-il autant ?", a: "Le prix repère suit les prix du gaz sur les marchés de gros, qui varient selon la demande, la saison et le contexte international. Il est mis à jour chaque mois par la CRE." },
        { q: "Ma facture va-t-elle augmenter de 52 % ?", a: "Non : ce chiffre concerne le prix du kWh sur un an. Votre facture dépend de votre type de contrat (indexé ou fixe), de votre consommation et de l'abonnement. Dans notre exemple, le budget total augmente d'environ 43 %." },
        { q: "Une pompe à chaleur convient-elle à ma maison chauffée au gaz ?", a: "Dans la plupart des cas, oui : elle se raccorde souvent aux radiateurs existants. Une étude gratuite sur place permet de le vérifier et de chiffrer le projet aides déduites." },
      ] },
      { type: "p", text: "Votre maison est chauffée au gaz et la facture vous inquiète ? Calculez en 2 minutes les aides auxquelles vous avez droit pour passer à la pompe à chaleur avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09. L'étude est gratuite et sans engagement." },
      { type: "p", text: "Source des prix : prix repère de vente de gaz naturel, usage chauffage, TTC, publiés par la Commission de régulation de l'énergie (CRE). Calculs IP5 Énergie, arrondis à l'euro." },
    ],
  },
  {
    slug: "maprimerenov-2026-quatre-profils",
    title: "MaPrimeRénov' : bleu, jaune, violet ou rose, quel profil êtes-vous ?",
    excerpt:
      "Derrière les quatre couleurs de MaPrimeRénov' se cache une règle simple : votre revenu fiscal de référence. Comprendre son profil, c'est savoir en quelques minutes à quel niveau d'aide prétendre pour une pompe à chaleur.",
    category: "Aides & subventions",
    date: "2026-06-01",
    readMinutes: 5,
    image: img("maprimerenov-2026-quatre-profils"),
    imageAlt: "Un couple étudie ses documents administratifs à la table de la cuisine",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Votre profil dépend du revenu fiscal de référence du foyer, pas du salaire.",
      "Quatre profils : Bleu, Jaune, Violet et Rose, du plus aidé au moins aidé.",
      "Les plafonds changent selon la région (Île-de-France ou non) et la taille du foyer.",
    ],
    content: [
      { type: "p", text: "C'est souvent la première question posée lorsqu'un foyer envisage de changer de chauffage : « À combien d'aide ai-je droit ? » Pour MaPrimeRénov', l'aide phare de l'État en matière de rénovation énergétique, la réponse commence toujours par une couleur. Bleu, Jaune, Violet ou Rose : ce code, devenu familier, classe chaque foyer selon ses ressources et détermine le niveau de soutien public." },
      { type: "h2", text: "Tout part de l'avis d'imposition" },
      { type: "p", text: "Le critère décisif n'est ni le salaire mensuel ni le patrimoine, mais le revenu fiscal de référence (RFR). Ce montant figure en première page de l'avis d'imposition et concerne l'ensemble du foyer fiscal. Il est ensuite rapporté au nombre de personnes qui composent le foyer et au lieu de résidence." },
      { type: "box", title: "Les quatre profils en un coup d'œil", items: [
        "Bleu — revenus très modestes : le niveau d'aide le plus élevé.",
        "Jaune — revenus modestes : une aide élevée, cumulable avec les primes CEE.",
        "Violet — revenus intermédiaires : une aide intermédiaire, elle aussi cumulable avec les CEE.",
        "Rose — revenus supérieurs : pas de MaPrimeRénov' pour une pompe à chaleur, mais les primes CEE restent accessibles.",
      ] },
      { type: "h2", text: "Île-de-France ou province : des seuils différents" },
      { type: "p", text: "Les plafonds de revenus ne sont pas identiques sur tout le territoire. Ils sont plus élevés en Île-de-France, où le coût de la vie est supérieur, et augmentent avec chaque personne supplémentaire dans le foyer. Deux familles aux revenus identiques peuvent donc se retrouver dans deux profils différents selon leur adresse." },
      { type: "tip", title: "Bon à savoir", text: "Le profil se calcule sur l'avis d'imposition le plus récent disponible au moment de la demande. Un changement de situation (naissance, départ d'un enfant, baisse de revenus) peut faire changer de couleur." },
      { type: "h2", text: "Comment connaître son profil sans se perdre dans les tableaux" },
      { type: "p", text: "Les barèmes officiels se présentent sous forme de tableaux à double entrée, peu lisibles. Notre simulateur en ligne fait le calcul à votre place en tenant compte de votre département et de la taille de votre foyer, en une trentaine de secondes. Le montant précis de l'aide est ensuite confirmé lors de l'étude gratuite réalisée par un conseiller IP5 Énergie." },
      { type: "faq", items: [
        { q: "Mon profil peut-il changer d'une année à l'autre ?", a: "Oui. Il dépend de votre revenu fiscal de référence et de la composition du foyer, qui évoluent d'une année sur l'autre." },
        { q: "Le profil Rose donne-t-il droit à une aide pour une pompe à chaleur ?", a: "Pas à MaPrimeRénov' pour une pompe à chaleur seule, mais les primes CEE restent accessibles quel que soit le niveau de revenus." },
      ] },
      { type: "p", text: "Vous voulez connaître votre couleur ? Testez notre simulateur gratuit ou appelez-nous au 06 95 92 04 09." },
    ],
  },
  {
    slug: "certificats-economie-energie-cee-fonctionnement",
    title: "Primes CEE : ces aides financées par les fournisseurs d'énergie",
    excerpt:
      "Moins connues que MaPrimeRénov', les primes liées aux Certificats d'Économie d'Énergie financent pourtant une part importante des pompes à chaleur installées en France. Elles ne viennent pas de l'État, mais des fournisseurs d'énergie eux-mêmes.",
    category: "Aides & subventions",
    date: "2026-06-08",
    readMinutes: 4,
    image: img("certificats-economie-energie-cee-fonctionnement"),
    imageAlt: "Une conseillère présente un projet de rénovation à un propriétaire, dans sa maison",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Les primes CEE sont financées par les fournisseurs d'énergie, pas par l'État.",
      "Elles se cumulent dans la plupart des cas avec MaPrimeRénov'.",
      "Tous les profils de revenus y ont accès, y compris les foyers « Rose ».",
    ],
    content: [
      { type: "p", text: "Le mécanisme est méconnu du grand public, et pourtant il pèse lourd dans le financement des travaux de rénovation. Les Certificats d'Économie d'Énergie (CEE) reposent sur une obligation légale imposée aux fournisseurs d'électricité, de gaz et de carburants : faire réaliser chaque année un volume donné d'économies d'énergie chez leurs clients." },
      { type: "h2", text: "Une obligation qui se transforme en prime" },
      { type: "p", text: "Pour remplir cette obligation, et éviter des pénalités financières, les fournisseurs d'énergie financent une partie des travaux qui réduisent la consommation des ménages. Le remplacement d'une vieille chaudière par une pompe à chaleur fait partie des opérations les plus encouragées." },
      { type: "box", title: "Ce qu'il faut retenir des primes CEE", items: [
        "Elles se cumulent dans la majorité des cas avec MaPrimeRénov'.",
        "Leur montant dépend aussi des revenus, selon un barème propre au dispositif.",
        "Les foyers aux revenus supérieurs (profil Rose) y restent éligibles.",
        "La prime est le plus souvent déduite directement du devis, sans avance de frais.",
      ] },
      { type: "h2", text: "Qui s'occupe du dossier ?" },
      { type: "p", text: "La demande doit être engagée avant la signature du devis, et les travaux réalisés par une entreprise certifiée RGE. En pratique, un installateur comme IP5 Énergie monte le dossier CEE en parallèle de la demande MaPrimeRénov', afin que les deux aides apparaissent sur la facture finale." },
      { type: "tip", title: "Attention à l'ordre des étapes", text: "Signer un devis avant que la demande de prime ne soit enregistrée peut faire perdre le droit à l'aide. C'est l'une des erreurs les plus fréquentes : mieux vaut se faire accompagner dès le départ." },
      { type: "faq", items: [
        { q: "Les primes CEE sont-elles imposables ?", a: "Pour un particulier, les primes CEE liées à des travaux sur sa résidence principale ne sont pas considérées comme un revenu imposable." },
        { q: "Faut-il avancer l'argent ?", a: "Dans la plupart des cas, non : la prime est déduite directement du montant à payer." },
      ] },
      { type: "p", text: "Pour savoir ce que les CEE pourraient représenter dans votre projet, utilisez notre simulateur ou contactez-nous au 06 95 92 04 09." },
    ],
  },
  {
    slug: "pompe-a-chaleur-air-eau-fonctionnement",
    title: "Pompe à chaleur air/eau : comment elle chauffe une maison avec l'air extérieur",
    excerpt:
      "Elle ne brûle rien et chauffe pourtant toute la maison. La pompe à chaleur air/eau puise les calories de l'air, même en hiver, pour alimenter radiateurs et plancher chauffant. Explications sur une technologie devenue incontournable.",
    category: "Pompe à chaleur",
    date: "2026-06-15",
    readMinutes: 6,
    image: img("pompe-a-chaleur-air-eau-fonctionnement"),
    imageAlt: "Unité extérieure d'une pompe à chaleur air/eau devant une maison, en hiver dans la neige",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "La pompe à chaleur déplace la chaleur de l'air vers l'eau du chauffage, sans combustion.",
      "Pour 1 kWh d'électricité, elle restitue en moyenne 3 à 4 kWh de chaleur.",
      "Le prix dépend de la maison : seule une étude sur place permet un chiffre fiable.",
    ],
    content: [
      { type: "p", text: "Le principe a de quoi surprendre : chauffer une maison en hiver grâce à l'air extérieur. C'est pourtant ce que font chaque jour des centaines de milliers de pompes à chaleur en France. Contrairement à une chaudière, l'appareil ne produit pas de chaleur en brûlant un combustible : il la récupère dehors et la transporte à l'intérieur." },
      { type: "h2", text: "Un réfrigérateur qui fonctionnerait à l'envers" },
      { type: "p", text: "Un fluide frigorigène circule en circuit fermé entre l'unité extérieure et le module installé dans la maison. Il capte les calories présentes dans l'air, même par temps froid. Un compresseur élève ensuite sa température, et cette chaleur est transmise à l'eau qui circule dans les radiateurs ou le plancher chauffant. C'est le principe du réfrigérateur, utilisé dans l'autre sens." },
      { type: "h2", text: "Le COP, l'indicateur à surveiller" },
      { type: "p", text: "Le coefficient de performance (COP) mesure l'efficacité de l'appareil. Pour 1 kWh d'électricité consommé par le compresseur, une pompe à chaleur air/eau restitue en moyenne 3 à 4 kWh de chaleur. C'est ce rapport qui explique la baisse de la facture par rapport à un chauffage électrique classique ou à une vieille chaudière." },
      { type: "box", title: "Les éléments d'une installation", items: [
        "L'unité extérieure, posée sur un socle contre la maison, qui capte les calories de l'air.",
        "Le module hydraulique intérieur, qui transmet la chaleur au circuit d'eau.",
        "Le ballon d'eau chaude, souvent couplé pour l'eau chaude sanitaire.",
        "Un tableau électrique dédié, indispensable pour une installation aux normes.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Une pompe à chaleur air/eau peut le plus souvent se raccorder aux radiateurs existants. Le plancher chauffant, qui fonctionne à plus basse température, permet d'en tirer le meilleur rendement." },
      { type: "h2", text: "Combien ça coûte ?" },
      { type: "p", text: "Le prix varie fortement selon la puissance nécessaire, la surface à chauffer, l'isolation et la configuration du logement. Ces éléments, propres à chaque maison, ne peuvent être évalués sérieusement qu'après une visite. C'est pourquoi IP5 Énergie réalise une étude gratuite avant tout devis, en tenant compte des aides auxquelles le foyer a droit." },
      { type: "faq", items: [
        { q: "Une pompe à chaleur fonctionne-t-elle quand il gèle ?", a: "Oui. Les modèles actuels continuent de chauffer par temps froid ; leur rendement baisse quand la température extérieure chute, d'où l'importance d'un bon dimensionnement." },
        { q: "Peut-on garder ses radiateurs ?", a: "Dans la plupart des cas, oui. L'étude sur place permet de vérifier qu'ils sont adaptés." },
      ] },
      { type: "p", text: "Envie d'une première estimation ? Notre simulateur en ligne vous donne un ordre de grandeur des économies possibles en 2 minutes, ou appelez le 06 95 92 04 09." },
    ],
  },
  {
    slug: "fioul-gaz-ou-pompe-a-chaleur-comparatif",
    title: "Fioul, gaz ou pompe à chaleur : quel chauffage choisir en 2026 ?",
    excerpt:
      "Changer de chauffage engage pour quinze à vingt ans. Entre la fin programmée du fioul, un gaz qui n'est plus aidé et une pompe à chaleur largement subventionnée, le comparatif s'impose avant de décider.",
    category: "Pompe à chaleur",
    date: "2026-06-22",
    readMinutes: 5,
    image: img("fioul-gaz-ou-pompe-a-chaleur-comparatif"),
    imageAlt: "Ancienne chaudière au fioul et ballon d'eau chaude dans une chaufferie, avant remplacement",
    imageCredit: "Photo IP5 Énergie — avant travaux",
    keyPoints: [
      "Les chaudières neuves au fioul ne peuvent plus être installées en France depuis 2022.",
      "Le gaz reste répandu, mais une nouvelle chaudière gaz n'est plus aidée par l'État.",
      "La pompe à chaleur cumule rendement élevé et aides publiques.",
    ],
    content: [
      { type: "p", text: "Dans de nombreuses maisons, la question revient au moment où la vieille chaudière montre des signes de fatigue : faut-il la remplacer à l'identique ou changer d'énergie ? Les règles ont beaucoup évolué ces dernières années, et le choix d'hier n'est plus forcément celui d'aujourd'hui." },
      { type: "h2", text: "Le fioul, une filière en fin de parcours" },
      { type: "p", text: "Depuis 2022, il n'est plus possible d'installer une chaudière neuve au fioul, que ce soit dans le neuf ou en remplacement. Les appareils existants peuvent continuer à fonctionner, mais leur remplacement devra se faire vers une autre énergie. Le prix du fioul, lié aux cours du pétrole, reste par ailleurs difficile à anticiper." },
      { type: "h2", text: "Le gaz, un confort connu mais plus d'aide" },
      { type: "p", text: "Le gaz reste un mode de chauffage courant. Mais l'installation d'une nouvelle chaudière gaz n'ouvre plus droit aux aides de l'État à la rénovation énergétique. Son coût dépend, lui aussi, des marchés de l'énergie." },
      { type: "box", title: "La pompe à chaleur en quatre arguments", items: [
        "Aucune combustion, donc pas d'émissions directes de CO2 dans la maison.",
        "Un rendement de 3 à 4 kWh de chaleur pour 1 kWh d'électricité consommé.",
        "La seule des trois solutions éligible à MaPrimeRénov' pour un remplacement.",
        "Des primes CEE accessibles quel que soit le niveau de revenus.",
      ] },
      { type: "tip", title: "Le bon réflexe", text: "Le meilleur choix dépend avant tout du logement : surface, isolation, radiateurs ou plancher chauffant existants. Une étude gratuite permet de comparer ce que chaque option coûterait réellement chez vous." },
      { type: "faq", items: [
        { q: "Puis-je garder ma chaudière fioul actuelle ?", a: "Oui, une chaudière fioul existante peut continuer à fonctionner et être entretenue. C'est son remplacement par une chaudière fioul neuve qui n'est plus possible." },
        { q: "La pompe à chaleur convient-elle à une vieille maison ?", a: "Souvent, oui, à condition d'être bien dimensionnée. L'étude sur place vérifie l'isolation et les émetteurs de chaleur." },
      ] },
      { type: "p", text: "Pour une estimation personnalisée, utilisez notre simulateur ou appelez le 06 95 92 04 09." },
    ],
  },
  {
    slug: "rge-qualipac-pourquoi-choisir-installateur-certifie",
    title: "RGE QualiPAC : pourquoi le choix de l'installateur change tout",
    excerpt:
      "Sans certification RGE, pas d'aides de l'État. Derrière ce sigle se cachent aussi des compétences vérifiées et des contrôles réguliers, dans un secteur où les pratiques douteuses n'ont pas disparu.",
    category: "Certification & confiance",
    date: "2026-06-29",
    readMinutes: 4,
    image: img("rge-qualipac-pourquoi-choisir-installateur-certifie"),
    imageAlt: "Un technicien chauffagiste intervient sur le module d'une installation de chauffage",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "RGE veut dire « Reconnu Garant de l'Environnement » : une qualification contrôlée.",
      "Sans entreprise RGE, ni MaPrimeRénov' ni primes CEE.",
      "La certification se vérifie gratuitement sur france-renov.gouv.fr.",
    ],
    content: [
      { type: "p", text: "Avant de comparer les marques ou les prix, une vérification s'impose : l'entreprise est-elle certifiée RGE ? Cette mention, pour « Reconnu Garant de l'Environnement », est délivrée par des organismes indépendants. Pour les pompes à chaleur, la qualification s'appelle QualiPAC et elle est attribuée par Qualit'EnR." },
      { type: "h2", text: "La condition pour toucher les aides" },
      { type: "p", text: "C'est la règle la plus importante : MaPrimeRénov' et les primes CEE exigent que les travaux soient réalisés par une entreprise certifiée RGE pour le type de travaux concerné. Une pompe à chaleur posée par une entreprise non certifiée, même de bonne qualité, fait perdre le droit à ces aides." },
      { type: "h2", text: "Un garde-fou dans un secteur sensible" },
      { type: "p", text: "La rénovation énergétique attire régulièrement des démarchages agressifs, des devis gonflés ou des installations bâclées. La certification ne règle pas tout, mais elle impose une formation, un audit des compétences et des contrôles de chantiers par l'organisme certificateur." },
      { type: "box", title: "Les bons réflexes avant de signer", items: [
        "Vérifier la certification RGE sur l'annuaire officiel france-renov.gouv.fr.",
        "Contrôler que la qualification correspond bien aux travaux (QualiPAC pour une pompe à chaleur).",
        "Se méfier des offres pressantes au téléphone ou au porte-à-porte.",
        "Ne rien signer le jour même d'un démarchage.",
      ] },
      { type: "tip", title: "Notre engagement", text: "Chez IP5 Énergie, la pose est faite par un artisan RGE QualiPAC : nos installations ouvrent droit aux aides de l'État et nous nous chargeons de tout le dossier administratif." },
      { type: "p", text: "Pour vérifier votre éligibilité, appelez le 06 95 92 04 09 ou utilisez notre simulateur." },
    ],
  },
  {
    slug: "aides-cumulables-renovation-energetique-france",
    title: "Rénovation énergétique : comment cumuler les aides en France",
    excerpt:
      "MaPrimeRénov', primes CEE, éco-prêt à taux zéro, TVA réduite… Bien combinés, ces dispositifs peuvent réduire fortement le reste à payer d'une pompe à chaleur. Encore faut-il savoir comment ils s'articulent.",
    category: "Aides & subventions",
    date: "2026-07-06",
    readMinutes: 5,
    image: img("aides-cumulables-renovation-energetique-france"),
    imageAlt: "Calculatrice et billets en euros pour estimer le financement d'un projet",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Quatre dispositifs nationaux se combinent : MaPrimeRénov', CEE, éco-PTZ et TVA à 5,5 %.",
      "Des aides locales s'ajoutent parfois, selon la région ou le département.",
      "Chaque aide a ses propres conditions : une vérification au cas par cas s'impose.",
    ],
    content: [
      { type: "p", text: "Le paysage des aides à la rénovation énergétique a la réputation d'être complexe. Il l'est, en partie. Mais derrière la multiplication des sigles, une logique simple se dessine : la plupart des dispositifs nationaux ont été conçus pour se compléter sur un même projet." },
      { type: "box", title: "Les quatre dispositifs principaux", items: [
        "MaPrimeRénov' : aide directe de l'État, calculée selon les revenus et le type de travaux.",
        "Les primes CEE : financées par les fournisseurs d'énergie, cumulables avec MaPrimeRénov'.",
        "L'éco-prêt à taux zéro (éco-PTZ) : un prêt sans intérêts pour financer le reste à charge.",
        "La TVA à 5,5 % : appliquée directement sur la facture des travaux au lieu de 20 %.",
      ] },
      { type: "h2", text: "Des coups de pouce locaux" },
      { type: "p", text: "Certaines régions, départements ou intercommunalités proposent des aides complémentaires. Leur existence, leurs montants et leurs critères varient d'un territoire à l'autre, et peuvent changer d'une année sur l'autre." },
      { type: "h2", text: "Le cumul, mode d'emploi" },
      { type: "p", text: "MaPrimeRénov', les CEE, l'éco-PTZ et la TVA réduite peuvent se combiner sur un même projet de pompe à chaleur. Chacun conserve pourtant ses propres critères : revenus, ancienneté du logement, nature des travaux. Un dossier mal monté peut faire perdre une partie des aides." },
      { type: "tip", title: "Bon à savoir", text: "Les aides se demandent avant la signature du devis. Commencer les travaux trop tôt est l'erreur la plus coûteuse." },
      { type: "faq", items: [
        { q: "Les aides peuvent-elles couvrir 100 % des travaux ?", a: "Cela dépend des revenus, du projet et des règles en vigueur : seul un calcul sur votre situation permet de le dire." },
        { q: "Qui monte le dossier ?", a: "Un installateur RGE peut s'en charger. Chez IP5 Énergie, le dossier d'aides est préparé de A à Z." },
      ] },
      { type: "p", text: "IP5 Énergie calcule vos droits réels et monte l'ensemble du dossier. Testez notre simulateur ou appelez le 06 95 92 04 09." },
    ],
  },
  {
    slug: "chauffe-eau-solaire-individuel-fonctionnement",
    title: "Chauffe-eau solaire : produire son eau chaude grâce au soleil",
    excerpt:
      "L'eau chaude pèse lourd dans la facture d'un foyer. Le chauffe-eau solaire individuel (CESI) capte la chaleur du soleil pour en couvrir une grande partie, avec un appoint qui prend le relais les jours gris.",
    category: "Solaire",
    date: "2026-08-17",
    readMinutes: 5,
    image: img("chauffe-eau-solaire-individuel-fonctionnement"),
    imageAlt: "Chauffe-eau solaire à tubes sous vide surmonté de son ballon de stockage",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Le chauffe-eau solaire capte la chaleur du soleil, pas sa lumière.",
      "Un ballon stocke l'eau chaude ; un appoint prend le relais en hiver.",
      "L'installation peut être aidée par MaPrimeRénov' et les primes CEE.",
    ],
    content: [
      { type: "p", text: "Douches, vaisselle, lessive : la production d'eau chaude représente une part importante de la consommation d'énergie d'un foyer. Le chauffe-eau solaire individuel, ou CESI, propose une réponse simple et éprouvée : utiliser la chaleur gratuite du soleil pour la produire." },
      { type: "h2", text: "Capter la chaleur, pas la lumière" },
      { type: "p", text: "Des capteurs solaires thermiques posés sur le toit absorbent le rayonnement du soleil et réchauffent un liquide qui circule à l'intérieur. Ce liquide transporte la chaleur jusqu'à un ballon de stockage, où elle est transmise à l'eau sanitaire. Contrairement aux panneaux photovoltaïques, aucun courant électrique n'est produit." },
      { type: "box", title: "Les éléments d'une installation", items: [
        "Des capteurs thermiques sur une toiture bien exposée.",
        "Un liquide caloporteur en circuit fermé, qui résiste au gel.",
        "Un ballon de stockage à échangeur qui garde l'eau chaude disponible.",
        "Un appoint (électrique, chaudière ou pompe à chaleur) pour les jours peu ensoleillés.",
      ] },
      { type: "h2", text: "Quelle part de l'eau chaude est couverte ?" },
      { type: "p", text: "Un chauffe-eau solaire bien dimensionné couvre une grande partie des besoins annuels en eau chaude. La proportion dépend de la région, de l'ensoleillement et de la taille du foyer. En hiver, l'appoint prend automatiquement le relais pour garantir de l'eau chaude toute l'année." },
      { type: "tip", title: "Bon à savoir", text: "L'orientation et l'inclinaison du toit jouent beaucoup. Une étude sur place vérifie l'exposition et l'absence d'ombre avant tout projet." },
      { type: "p", text: "Envie de savoir si votre maison s'y prête ? Utilisez notre simulateur ou appelez le 06 95 92 04 09 pour une étude gratuite." },
    ],
  },
  {
    slug: "panneaux-solaires-thermiques-ou-photovoltaiques",
    title: "Solaire thermique ou photovoltaïque : ne plus confondre les deux",
    excerpt:
      "Sur les toits, ils se ressemblent. Pourtant, les uns produisent de la chaleur et les autres de l'électricité. Avant d'investir, mieux vaut savoir quelle technologie répond vraiment à votre besoin.",
    category: "Solaire",
    date: "2026-08-24",
    readMinutes: 4,
    image: img("panneaux-solaires-thermiques-ou-photovoltaiques"),
    imageAlt: "Panneaux solaires photovoltaïques sur un toit en tuiles",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Le thermique produit de la chaleur : eau chaude et chauffage.",
      "Le photovoltaïque produit de l'électricité.",
      "Les deux peuvent cohabiter sur un même toit.",
    ],
    content: [
      { type: "p", text: "« Mettre des panneaux solaires » : l'expression revient souvent, mais elle recouvre deux technologies très différentes. Les confondre, c'est risquer d'investir dans un équipement qui ne répond pas à son besoin." },
      { type: "h2", text: "Le thermique, pour la chaleur" },
      { type: "p", text: "Les capteurs solaires thermiques transforment le rayonnement du soleil en chaleur. Celle-ci sert à produire l'eau chaude sanitaire et, dans certains systèmes, à participer au chauffage de la maison. C'est la solution la plus directe pour réduire la facture liée à l'eau chaude." },
      { type: "h2", text: "Le photovoltaïque, pour l'électricité" },
      { type: "p", text: "Les panneaux photovoltaïques convertissent la lumière en électricité grâce à des cellules en silicium. Cette électricité peut être consommée sur place ou revendue. Ils ne produisent pas d'eau chaude directement." },
      { type: "box", title: "Lequel choisir ?", items: [
        "Besoin d'eau chaude ou de chauffage : le solaire thermique est la réponse la plus efficace.",
        "Besoin de réduire sa facture d'électricité : le photovoltaïque est adapté.",
        "Les deux technologies peuvent coexister selon la place disponible sur le toit.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Les aides ne sont pas les mêmes : le solaire thermique peut être financé par MaPrimeRénov' et les primes CEE, ce qui n'est pas le cas du photovoltaïque." },
      { type: "p", text: "IP5 Énergie installe des solutions solaires thermiques pour l'eau chaude et le chauffage. Pour savoir ce qui convient à votre logement, testez notre simulateur ou appelez le 06 95 92 04 09." },
    ],
  },
  {
    slug: "systeme-solaire-combine-chauffage-eau-chaude",
    title: "Système solaire combiné : quand le soleil chauffe aussi la maison",
    excerpt:
      "Plus ambitieux que le chauffe-eau solaire, le système solaire combiné (SSC) produit l'eau chaude et participe au chauffage. Une solution intéressante dans les maisons bien exposées, à condition d'être bien dimensionnée.",
    category: "Solaire",
    date: "2026-08-31",
    readMinutes: 5,
    image: img("systeme-solaire-combine-chauffage-eau-chaude"),
    imageAlt: "Maison individuelle équipée de panneaux solaires sur le toit",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Le SSC chauffe l'eau sanitaire et participe au chauffage.",
      "Il s'appuie sur un ballon tampon et un appoint pour les jours sans soleil.",
      "Il est idéal avec un plancher chauffant et une toiture bien orientée.",
    ],
    content: [
      { type: "p", text: "Le système solaire combiné, ou SSC, pousse plus loin la logique du chauffe-eau solaire. En plus de l'eau chaude, la même surface de capteurs contribue au chauffage du logement. Une façon de valoriser au maximum l'énergie gratuite du soleil." },
      { type: "h2", text: "Comment ça marche" },
      { type: "p", text: "Des capteurs thermiques, en surface plus importante que pour un simple chauffe-eau, réchauffent un liquide relié à un ballon tampon. Ce ballon alimente à la fois l'eau chaude sanitaire et le circuit de chauffage. Un appoint complète la production quand l'ensoleillement ne suffit pas." },
      { type: "h2", text: "Quelle part du chauffage ?" },
      { type: "p", text: "Un SSC couvre une partie des besoins de chauffage sur l'année. La proportion dépend fortement de la région, de l'isolation et du type d'émetteurs. Il ne remplace généralement pas tout le chauffage, mais réduit d'autant la consommation du système d'appoint." },
      { type: "box", title: "Les maisons qui en tirent le meilleur parti", items: [
        "Celles équipées d'émetteurs basse température, comme un plancher chauffant.",
        "Une toiture bien exposée, idéalement plein sud, sans ombre importante.",
        "Une surface de toit suffisante pour accueillir les capteurs.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Un SSC mal dimensionné peut surchauffer en été et manquer de puissance en hiver. L'étude préalable est indispensable." },
      { type: "p", text: "Seule une étude sur place permet de dire si un SSC est pertinent chez vous. Pour une première estimation, utilisez notre simulateur ou appelez le 06 95 92 04 09." },
    ],
  },
  {
    slug: "aides-solaire-thermique-maprimerenov-cee",
    title: "Solaire thermique : quelles aides pour financer son installation ?",
    excerpt:
      "Chauffe-eau solaire et système solaire combiné ouvrent droit, sous conditions, à MaPrimeRénov' et aux primes CEE. Mode d'emploi pour ne pas passer à côté.",
    category: "Aides & subventions",
    date: "2026-09-05",
    readMinutes: 5,
    image: img("aides-solaire-thermique-maprimerenov-cee"),
    imageAlt: "Panneaux solaires installés sur le toit en tuiles d'une maison",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Le solaire thermique est éligible à MaPrimeRénov' et aux primes CEE.",
      "L'installateur doit être certifié RGE QualiSol.",
      "Aucun montant n'est garanti à l'avance : il dépend de votre foyer et du projet.",
    ],
    content: [
      { type: "p", text: "Un chauffe-eau solaire ou un système solaire combiné représente un investissement. Mais comme pour une pompe à chaleur, plusieurs dispositifs publics peuvent en prendre en charge une partie, dans le cadre de la politique de réduction des énergies fossiles." },
      { type: "h2", text: "MaPrimeRénov' et CEE, aussi pour le solaire" },
      { type: "p", text: "Le solaire thermique fait partie des travaux éligibles à MaPrimeRénov' et aux primes CEE. Ces deux aides, souvent cumulables, suivent la même logique que pour une pompe à chaleur : leur montant dépend des revenus, de la composition du foyer et du type d'installation." },
      { type: "h2", text: "La condition : un installateur RGE QualiSol" },
      { type: "p", text: "Pour ouvrir droit aux aides, les travaux doivent être réalisés par une entreprise certifiée RGE pour le solaire thermique, avec la qualification QualiSol. La vérification se fait gratuitement sur l'annuaire officiel france-renov.gouv.fr." },
      { type: "box", title: "Les étapes dans le bon ordre", items: [
        "Faire étudier son projet et vérifier son éligibilité.",
        "Déposer les demandes d'aides avant de signer le devis.",
        "Faire réaliser les travaux par une entreprise RGE.",
        "Recevoir les aides, souvent déduites directement de la facture.",
      ] },
      { type: "tip", title: "Bon à savoir", text: "Méfiez-vous des montants « garantis » vus en ligne : chaque aide se calcule sur votre revenu fiscal de référence et votre projet précis." },
      { type: "p", text: "IP5 Énergie évalue vos droits et prépare votre dossier d'aides de A à Z. Estimez votre situation avec notre simulateur ou appelez le 06 95 92 04 09." },
    ],
  },
  {
    slug: "entretien-pompe-a-chaleur-obligatoire",
    title: "Entretien de la pompe à chaleur : ce que dit la loi et ce que vous pouvez faire vous-même",
    excerpt:
      "Depuis 2020, l'entretien des pompes à chaleur de maison est obligatoire au moins tous les deux ans. Une visite qui protège votre installation, ses performances et votre garantie. Voici ce que prévoit la réglementation, ce que contrôle le professionnel et les gestes simples à faire entre deux visites.",
    category: "Pompe à chaleur",
    date: "2026-11-02",
    readMinutes: 5,
    image: img("entretien-pompe-a-chaleur-obligatoire"),
    imageAlt: "Un technicien contrôle l'unité extérieure d'une pompe à chaleur dans le jardin d'une maison",
    imageCredit: "Photo libre de droits",
    keyPoints: [
      "Les pompes à chaleur d'une puissance comprise entre 4 et 70 kW doivent être entretenues au moins tous les deux ans par un professionnel (décret n° 2020-912 du 28 juillet 2020).",
      "La visite contrôle le circuit frigorifique, les réglages, l'état de l'unité extérieure et les performances de l'appareil.",
      "Entre deux visites, quelques gestes simples suffisent : dégager l'unité extérieure, surveiller la pression du circuit et signaler tout bruit inhabituel.",
    ],
    content: [
      { type: "p", text: "On l'oublie souvent une fois l'installation terminée : une pompe à chaleur, comme une chaudière, doit être entretenue. Depuis le décret du 28 juillet 2020, c'est même une obligation pour la grande majorité des pompes à chaleur installées dans les maisons. L'objectif est double : garder un appareil performant, et éviter les fuites de fluide frigorigène, néfastes pour le climat." },
      { type: "h2", text: "Ce que prévoit la réglementation" },
      { type: "p", text: "Le décret n° 2020-912 impose un entretien au moins tous les deux ans pour les pompes à chaleur dont la puissance nominale est comprise entre 4 et 70 kW, ce qui couvre la quasi-totalité des pompes à chaleur air/eau des maisons individuelles. Au-delà de 70 kW, ce sont des installations plus importantes, soumises à une inspection périodique distincte." },
      { type: "p", text: "L'entretien doit être réalisé par un professionnel qualifié." },
      { type: "box", title: "Ce que contrôle le professionnel", items: [
        "Le circuit frigorifique : absence de fuite et bon fonctionnement du compresseur.",
        "L'unité extérieure : propreté de l'échangeur, ventilateur, évacuation des condensats.",
        "Le circuit de chauffage : pression, filtres, purge de l'air si nécessaire.",
        "Les réglages : courbe de chauffe, température de l'eau chaude, programmation.",
        "La sécurité électrique et l'état général de l'installation.",
      ] },
      { type: "tip", title: "Gardez une trace", text: "Après chaque visite, conservez le compte rendu remis par le professionnel. Il peut vous être demandé par le fabricant au titre de la garantie, par votre assureur, ou lors de la vente de la maison." },
      { type: "h2", text: "Pourquoi c'est utile, au-delà de l'obligation" },
      { type: "p", text: "Une pompe à chaleur mal entretenue continue souvent de chauffer, mais elle consomme davantage pour le même confort. Un échangeur encrassé, une pression trop basse ou une courbe de chauffe mal réglée suffisent à dégrader son rendement. L'entretien permet aussi de repérer tôt une pièce fatiguée, avant la panne en plein hiver." },
      { type: "p", text: "Bien entretenue, une pompe à chaleur air/eau dure en général entre 15 et 20 ans. C'est aussi une condition fréquente des garanties constructeur : un défaut d'entretien peut conduire le fabricant à refuser une prise en charge." },
      { type: "h2", text: "Les bons gestes entre deux visites" },
      { type: "list", items: [
        "Dégager l'unité extérieure : feuilles, herbe, neige ou objets ne doivent pas gêner le passage de l'air.",
        "Ne pas coffrer l'unité extérieure ni la couvrir, même en hiver.",
        "Jeter un œil à la pression du circuit de chauffage sur le manomètre, et prévenir votre installateur si elle baisse régulièrement.",
        "Vérifier que l'eau de condensation s'évacue bien, sans former de plaque de glace sous l'appareil.",
        "Signaler tout bruit inhabituel, toute alarme ou toute baisse de confort sans attendre la prochaine visite.",
      ] },
      { type: "faq", items: [
        { q: "L'entretien de ma pompe à chaleur est-il vraiment obligatoire ?", a: "Oui, pour les pompes à chaleur d'une puissance comprise entre 4 et 70 kW, soit la grande majorité des installations de maison. Il doit avoir lieu au moins tous les deux ans." },
        { q: "Puis-je faire l'entretien moi-même ?", a: "Non pour l'entretien obligatoire, qui doit être réalisé par un professionnel qualifié. Vous pouvez en revanche faire les gestes simples du quotidien, comme dégager l'unité extérieure." },
        { q: "Un chauffe-eau thermodynamique est-il concerné ?", a: "Les petits appareils de moins de 4 kW, comme la plupart des chauffe-eau thermodynamiques, ne sont pas soumis à cette obligation. Un entretien régulier reste conseillé." },
      ] },
      { type: "p", text: "Vous envisagez de remplacer votre chaudière par une pompe à chaleur ? Estimez en 2 minutes les aides auxquelles vous avez droit avec notre simulateur, ou appelez un conseiller IP5 Énergie au 06 95 92 04 09. L'étude est gratuite et sans engagement." },
      { type: "p", text: "Source : décret n° 2020-912 du 28 juillet 2020 (Code de l'environnement), et fiche de l'ADEME." },
    ],
  },
];
