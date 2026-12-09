const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// NRP remis à rappeler pour Mebarek (demande de Jonas, 30/11/2026) : Mebarek ne lit pas les mails,
// donc ses rappels apparaissent directement dans Pac Pac.
// Chaque matin à 9 h (Paris), jusqu'à 30 fiches « NRP » sont remises dans « 1/ Leads Mebarek »
// avec l'étiquette « 🔁 À rappeler (NRP) », attribuées à Mebarek, avec une ligne dans l'historique.
// Règles :
//  - dernier essai sans réponse il y a au moins 2 jours, et au plus 30 jours ;
//  - au plus 3 essais : après le 3e « NRP », la fiche reste dans « NRP » (pas de boucle sans fin) ;
//  - seulement les groupes NRP, 1/ Leads Mebarek et 0/ Contacts (jamais « Nouveaux leads » ni « Pas éligibles ») ;
//  - jamais un lead frais (arrivé depuis moins de 21 jours) : Mebarek n'appelle pas les leads frais (Jonas, 5/12) ;
//  - jamais : corbeille, autre tableau, rappel prévu plus tard, consigne « ne plus appeler / stop »,
//    dossier déjà avancé (étape renseignée : c'est Carole qui s'en occupe) ;
//  - meilleures notes ⭐ d'abord, puis les essais les plus récents.
// En plus, chaque matin : 30 contacts jamais appelés (« À appeler », groupe « 0/ Contacts », non attribués,
// avec téléphone, les plus récents d'abord) sont attribués à Mebarek et rangés dans « 1/ Leads Mebarek »
// (demande de Jonas, 30/11 : « comme les 50 leads, mais 30 tous les matins »).
// Les écritures sont signées « automation » : elles ne déclenchent aucune autre automatisation (aucun envoi).
// ACTIF = false pour couper.
// ─────────────────────────────────────────────────────────────────────────
const ACTIF = false; // coupé le 8/12/2026 par Jonas : trop de fiches dans la liste de Mebarek (activé le 30/11)
const MAX_PAR_JOUR = 30;
const MAX_ESSAIS = 3;
const NOUVEAUX_PAR_JOUR = 30;
const STATUT = { key: "o_rappel_nrp", label: "🔁 À rappeler (NRP)", hex: "#f59e0b" };
const J = 86400000;
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const dateParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);
const jj = (t) => { const d = dateParis(t); return `${d.slice(8, 10)}/${d.slice(5, 7)}`; };
const { noteLead, estFrais } = require("./prioritesJour");

// Choix des fiches (fonction pure, testable sans base).
function choisir(leads, now) {
  const today = dateParis(now);
  const out = [];
  const ecartes = { autreGroupe: 0, frais: 0, essaisMax: 0, tropRecent: 0, tropVieux: 0, rappelFutur: 0, consigne: 0, dossierAvance: 0 };
  for (const l of leads) {
    if (l.deletedAt || (l.board || "leads") !== "leads") continue;
    if (!["nrp", "nrp2", "o_5pmg9"].includes(l.status)) continue;
    // Seulement les groupes d'appel : une fiche rangée dans « Pas éligibles » ou un groupe de dossier n'est jamais ressortie.
    if (!["nrp", "mebarek", "contacts"].includes(l.group ?? "")) { ecartes.autreGroupe++; continue; }
    // Mebarek n'appelle pas les leads frais (Jonas, 5/12).
    if (estFrais(l, now)) { ecartes.frais++; continue; }
    const notes = (l.notes ?? []).filter((n) => n && ms(n.at));
    if (String(l.rappelLe || "").slice(0, 10) > today) { ecartes.rappelFutur++; continue; }
    const texteNotes = sans(notes.filter((n) => n.kind === "note").map((n) => n.text).join(" "));
    if (/ne (plus|pas) (l')?(appeler|rappeler|contacter|deranger)|\bstop\b|ne veut plus|plus interesse/.test(texteNotes)) { ecartes.consigne++; continue; }
    const et = sans(l.fields?.c_sxgefs);
    if (et && !/^(rdv|e_rdv)/.test(et)) { ecartes.dossierAvance++; continue; }
    // Essais sans réponse : passages vers NRP faits par une personne, et nos remises à rappeler.
    const versNrp = notes.filter((n) => n.kind === "statut" && /@/.test(String(n.by ?? "")) && /→\s*(lead\s+)?nrp\b/i.test(String(n.text ?? "")));
    const remises = notes.filter((n) => /^🔁 Remis à rappeler/.test(String(n.text ?? "")));
    const essais = Math.max(1, versNrp.length, l.status === "nrp2" ? 2 : 1);
    if (essais >= MAX_ESSAIS) { ecartes.essaisMax++; continue; }
    const dernier = Math.max(...versNrp.map((n) => ms(n.at)), ...remises.map((n) => ms(n.at)), ms(l.statusChangedAt), 0) || ms(l.updatedAt) || ms(l.createdAt);
    const jours = Math.round((Date.parse(today) - Date.parse(dateParis(dernier || now))) / J);
    if (jours < 2) { ecartes.tropRecent++; continue; }
    if (jours > 30) { ecartes.tropVieux++; continue; }
    out.push({ id: l.id, essais, dernier, score: noteLead(l) ?? 0, groupe: l.group ?? "" });
  }
  out.sort((a, b) => b.score - a.score || b.dernier - a.dernier);
  return { choisies: out.slice(0, MAX_PAR_JOUR), disponibles: out.length, ecartes };
}

// Contacts jamais appelés à donner à Mebarek (fonction pure).
function choisirNouveaux(leads, n = NOUVEAUX_PAR_JOUR) {
  // Seulement « 0/ Contacts » (vieux contacts) : jamais un lead frais (Jonas, 5/12).
  const ok = leads.filter((l) => !l.deletedAt && (l.board || "leads") === "leads" && l.status === "a_appeler" && l.group === "contacts" && !l.fields?.attribue && String(l.phone ?? "").replace(/\D/g, ""));
  ok.sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  return { choisies: ok.slice(0, n).map((l) => l.id), disponibles: ok.length };
}

module.exports = ({ db, logger, FieldValue, onSchedule }) => {
  async function lancer(now = Date.now(), ecrire = true) {
    const snap = await db.collection("crm_leads").get();
    const leads = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
    const res = choisir(leads, now);
    const nouveaux = choisirNouveaux(leads);
    if (!ecrire) return { ...res, nouveaux };
    // L'étiquette « 🔁 À rappeler (NRP) » est ajoutée une fois à la liste des étiquettes de Pac Pac.
    const cfgRef = db.doc("crm_boards/leads_columns");
    await db.runTransaction(async (tx) => {
      const cfg = (await tx.get(cfgRef)).data()?.config ?? {};
      const opts = cfg.options?.status;
      if (Array.isArray(opts) && !opts.some((o) => o.key === STATUT.key)) {
        const vide = opts.findIndex((o) => o.key === "vide");
        const next = [...opts];
        next.splice(vide >= 0 ? vide : next.length, 0, STATUT);
        tx.update(cfgRef, { "config.options.status": next });
      }
    });
    const w = db.bulkWriter();
    const at = new Date(now).toISOString();
    for (const c of res.choisies) {
      w.update(db.doc(`crm_leads/${c.id}`), {
        status: STATUT.key,
        group: "mebarek",
        "fields.attribue": "Mebarek",
        statusChangedAt: at,
        notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🔁 Remis à rappeler : ${c.essais + 1}e essai (pas de réponse le ${jj(c.dernier)})`, by: "automation", at, kind: "statut" }),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "automation",
      });
    }
    for (const id of nouveaux.choisies) {
      w.update(db.doc(`crm_leads/${id}`), {
        group: "mebarek",
        "fields.attribue": "Mebarek",
        notes: FieldValue.arrayUnion(
          { id: Math.random().toString(36).slice(2, 12), text: "Attribué à : → Mebarek", by: "automation", at, kind: "statut" },
          { id: Math.random().toString(36).slice(2, 12), text: "Groupe : 0/ Contacts → 1/ Leads Mebarek", by: "automation", at, kind: "statut" },
        ),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "automation",
      });
    }
    await w.close();
    logger.info("Matin de Mebarek", { nrpRemis: res.choisies.length, nrpPossibles: res.disponibles, nouveauxDonnes: nouveaux.choisies.length, nouveauxRestants: nouveaux.disponibles - nouveaux.choisies.length, ecartes: res.ecartes });
    return { ...res, nouveaux };
  }
  // 512 Mo : avec 256 Mo, la lecture des ~2 500 fiches dépassait la mémoire (1/12, après les écritures).
  const recyclerNrp = onSchedule({ schedule: "0 9 * * *", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 120, memory: "512MiB" }, async () => {
    if (!(await estActif(db, "recyclerNrp", ACTIF))) return;
    await lancer();
  });
  const out = { recyclerNrp };
  Object.defineProperty(out, "_nrp", { value: { choisir, lancer }, enumerable: false });
  return out;
};
module.exports.choisir = choisir;
module.exports.choisirNouveaux = choisirNouveaux;
