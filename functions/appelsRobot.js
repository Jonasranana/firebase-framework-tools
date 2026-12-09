const { estActif } = require("./automatismes");
// ── 🤖 Appels robot (demande de Jonas du 8/12) ──
// Le robot d'appel (« Élodie », Callia) remplit le Google Sheets « Alexi – PAC IA », onglet « alexipacia ».
// Toutes les 2 minutes, chaque nouvelle ligne « Lead » devient une fiche du tableau « 🤖 Appels robot »
// du CRM (menu de gauche, à côté de Pac Pac ; tableau à part : board « appels_robot », jamais dans Pac Pac,
// le brief, les SMS ou les relances). Chaque fiche dit tout de suite si le lead est bon (propriétaire,
// chauffage gaz ou fioul), pas bon (chauffage électrique, pas propriétaire, chauffage collectif) ou à
// vérifier (réponse pas claire), avec un bouton pour écouter l'enregistrement. Bons en haut, pas bons
// dans le groupe « ❌ Pas bons » en bas.
// Accès : le Google Sheets doit être partagé (lecteur) avec le compte des fonctions
// 930806777855-compute@developer.gserviceaccount.com. État : crm_boards/appels_robot_import
// (références déjà importées : une fiche mise à la corbeille ne revient pas). ACTIF = false pour couper.
const ACTIF = true;
const SHEET_ID = "14YxdZjK4mJ9FW9YBWFul87PxPY1YTVCmMd7XxuyMwR0";
const ONGLET = "alexipacia";
const BOARD = "appels_robot";

const GROUPES = [
  { id: "robot_bons", title: "✅ Bons — à écouter", color: "#00c875" },
  { id: "robot_verifier", title: "⚠️ À vérifier", color: "#fdab3d" },
  { id: "robot_pas_bons", title: "❌ Pas bons", color: "#df2f4a" },
];
const GROUPE_DE = { bon: "robot_bons", verifier: "robot_verifier", pas_bon: "robot_pas_bons" };

const VERDICTS = [
  { key: "bon", label: "✅ Bon", hex: "#00c875" },
  { key: "verifier", label: "⚠️ À vérifier", hex: "#fdab3d" },
  { key: "pas_bon", label: "❌ Pas bon", hex: "#df2f4a" },
];

// Colonnes du tableau (écrites une seule fois : l'équipe peut ensuite les modifier depuis le tableau).
const COLONNES = {
  baseOnly: ["name", "status", "rappelRdv", "phone"],
  custom: [
    { key: "r_verdict", title: "🤖 Bon ou pas ?", type: "status", width: 150, options: VERDICTS },
    { key: "r_ecouter", title: "🎧 Enregistrement", type: "link", width: 140 },
    { key: "r_chauffage", title: "🔥 Chauffage", type: "text", width: 150 },
    { key: "r_raison", title: "Pourquoi", type: "text", width: 210 },
    { key: "r_creneau", title: "🕐 Créneau demandé", type: "text", width: 160 },
    { key: "r_reponses", title: "💬 Réponses au robot", type: "longtext", width: 320 },
    { key: "r_duree", title: "⏱️ Durée", type: "text", width: 80 },
  ],
  order: ["name", "r_verdict", "r_ecouter", "status", "rappelRdv", "phone", "r_chauffage", "r_raison", "r_creneau", "r_reponses", "r_duree"],
};

const sansAccent = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// « Question ? → Réponse » par ligne.
function lireReponses(texte) {
  return String(texte ?? "")
    .split(/\n+/)
    .map((l) => l.split("→"))
    .filter((p) => p.length >= 2)
    .map(([q, ...r]) => ({ q: sansAccent(q), r: sansAccent(r.join("→")).trim(), brut: r.join("→").trim() }));
}

// Décision pure (testée dans appelsRobot.test.js). Renvoie { verdict, chauffage, raison }.
function classer(reponsesTexte) {
  const rep = lireReponses(reponsesTexte);
  const proprio = rep.find((x) => /proprietaire/.test(x.q));
  const chauf = rep.find((x) => /gaz|fioul|electri|chauff/.test(x.q) && !/proprietaire/.test(x.q));
  const raisons = [];
  let pasBon = false;
  let aVerifier = false;

  if (!proprio) {
    aVerifier = true;
    raisons.push("propriétaire : pas de réponse");
  } else if (/locataire|\bloue\b|\bhlm\b|\bcdc\b|bailleur|habitat|appartement/.test(proprio.r) || (/\bnon\b|\bno\b/.test(proprio.r) && !/\boui\b|ouais/.test(proprio.r))) {
    pasBon = true;
    raisons.push("pas propriétaire");
  } else if (!/\boui\b|ouais|proprietaire|je le suis|bien sur|\byes\b|\bsi\b|propriete/.test(proprio.r)) {
    aVerifier = true;
    raisons.push("propriétaire : réponse pas claire");
  }

  let chauffage = "";
  if (!chauf) {
    aVerifier = true;
    raisons.push("chauffage : pas de réponse");
  } else {
    const r = chauf.r;
    const gaz = /\bgaz\b/.test(r);
    const fioul = /fioul|fuel|mazout/.test(r);
    const elec = /electri/.test(r);
    const bois = /\bbois\b|granule|pellet|poele|chemin/.test(r);
    const collectif = /collectif/.test(r);
    const negation = /\bno\b|\bnon\b|\bpas\b/.test(r);
    chauffage = [gaz && "gaz", fioul && "fioul", elec && "électricité", bois && "bois"].filter(Boolean).join(" + ");
    if (collectif) {
      pasBon = true;
      raisons.push("chauffage collectif");
    } else if (gaz || fioul) {
      // Gaz ou fioul (même avec de l'électricité en plus) : bon.
    } else if (elec && !negation && !/\?/.test(chauf.brut)) {
      pasBon = true;
      raisons.push("chauffage électrique");
    } else {
      aVerifier = true;
      raisons.push(`chauffage pas clair : « ${chauf.brut.slice(0, 60)} »`);
    }
  }

  const verdict = pasBon ? "pas_bon" : aVerifier ? "verifier" : "bon";
  return { verdict, chauffage, raison: verdict === "bon" ? `propriétaire, ${chauffage}` : raisons.join(" ; ") };
}

// En-têtes du Google Sheets → clés (les colonnes ne sont pas au même endroit selon l'onglet).
const ENTETES = {
  date: /^date$/,
  heure: /^heure$/,
  resultat: /^resultat$/,
  numero: /^numero$/,
  cp: /departement|code postal/,
  creneau: /creneau/,
  reponses: /reponses/,
  duree: /^duree$/,
  ref: /ref/,
  enregistrement: /enregistrement/,
};
function lireLignes(valeurs) {
  const [tete = [], ...lignes] = valeurs ?? [];
  const idx = {};
  tete.forEach((h, i) => {
    const n = sansAccent(h).trim();
    for (const [k, re] of Object.entries(ENTETES)) if (idx[k] === undefined && re.test(n)) idx[k] = i;
  });
  return lignes
    .map((l) => Object.fromEntries(Object.entries(idx).map(([k, i]) => [k, String(l[i] ?? "").trim()])))
    .filter((x) => x.ref && /lead/i.test(x.resultat ?? ""));
}

// « 2026-12-08 » + « 10:58 » (heure de Paris) → ISO.
function dateParis(date, heure) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
  if (!m) return new Date().toISOString();
  const [h, mi] = String(heure ?? "").split(":").map((n) => parseInt(n, 10) || 0);
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], h, mi);
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(utc))
      .map((x) => [x.type, x.value]),
  );
  const decalage = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - utc;
  return new Date(utc - decalage).toISOString();
}

function ficheDe(x, now = new Date().toISOString()) {
  const c = classer(x.reponses);
  const tel = /\d/.test(x.numero ?? "") ? x.numero : "";
  const [, mo, j] = /^\d{4}-(\d{2})-(\d{2})/.exec(x.date ?? "") ?? [];
  const lien = /^https:\/\//.test(x.enregistrement ?? "") ? x.enregistrement : "";
  const verdictTexte = VERDICTS.find((v) => v.key === c.verdict).label;
  return {
    name: `Lead ${j && mo ? `${j}/${mo} ` : ""}${x.heure ?? ""}`.trim(),
    phone: tel,
    email: "",
    postalCode: x.cp ?? "",
    city: "",
    type: "",
    source: "robot-appel",
    projet: "",
    board: BOARD,
    status: c.verdict === "pas_bon" ? "pas_eligible_pac" : "rappel_demande",
    group: GROUPE_DE[c.verdict],
    rappelLe: "",
    fields: {
      r_verdict: c.verdict,
      r_ecouter: lien,
      r_chauffage: c.chauffage,
      r_raison: c.raison,
      r_creneau: (x.creneau ?? "").slice(0, 120),
      r_reponses: (x.reponses ?? "").slice(0, 3000),
      r_duree: x.duree ?? "",
      r_ref: x.ref,
    },
    details: {},
    notes: [
      {
        id: Math.random().toString(36).slice(2, 10),
        text: `🤖 Appel robot : ${verdictTexte} — ${c.raison}${x.creneau ? ` · rappel : ${x.creneau.slice(0, 60)}` : ""}`,
        by: "automation",
        at: now,
      },
    ],
    createdAt: dateParis(x.date, x.heure),
    updatedAt: now,
    updatedBy: "automation",
  };
}

module.exports = ({ db, logger, onSchedule, google }) => {
  const importerAppelsRobot = onSchedule(
    { schedule: "every 2 minutes", timeZone: "Europe/Paris", region: "europe-west1", memory: "256MiB", timeoutSeconds: 120 },
    async () => {
      if (!(await estActif(db, "importerAppelsRobot", ACTIF))) return;
      // Groupes et colonnes du tableau : posés une seule fois (create échoue s'ils existent déjà).
      await db.doc(`crm_boards/${BOARD}`).create({ groups: GROUPES, updatedBy: "automation" }).catch(() => {});
      await db.doc(`crm_boards/${BOARD}_columns`).create({ config: COLONNES, updatedBy: "automation" }).catch(() => {});

      let valeurs;
      try {
        const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"] });
        const sheets = google.sheets({ version: "v4", auth });
        const r = await sheets.spreadsheets.values.get({ spreadsheetId: SHEET_ID, range: `${ONGLET}!A1:Z2000` });
        valeurs = r.data.values ?? [];
      } catch (err) {
        logger.error("Appels robot : Google Sheets illisible (partagé avec le compte des fonctions ?)", { error: err.message });
        return;
      }
      const lignes = lireLignes(valeurs);
      const etatRef = db.doc(`crm_boards/${BOARD}_import`);
      const vus = new Set((await etatRef.get()).data()?.vus ?? []);
      const nouvelles = lignes.filter((x) => !vus.has(x.ref));
      if (!nouvelles.length) return;
      let crees = 0;
      for (const x of nouvelles) {
        const id = `robot_${x.ref.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60)}`;
        try {
          await db.doc(`crm_leads/${id}`).create(ficheDe(x));
          crees++;
        } catch (err) {
          if (err.code !== 6) {
            logger.error("Appels robot : fiche non créée", { error: err.message });
            continue;
          }
        }
        vus.add(x.ref);
      }
      await etatRef.set({ vus: [...vus], derniereLecture: new Date().toISOString(), lignes: lignes.length }, { merge: true });
      logger.info("Appels robot importés", { crees, lignes: lignes.length });
    },
  );
  return { importerAppelsRobot };
};

module.exports.classer = classer;
module.exports.lireLignes = lireLignes;
module.exports.dateParis = dateParis;
module.exports.ficheDe = ficheDe;
module.exports.BOARD = BOARD;
