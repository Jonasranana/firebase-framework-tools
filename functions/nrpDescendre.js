const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// NRP des nouveaux leads (demande de Jonas, 29/12/2026) : un nouveau lead qui ne répond pas reste en haut, dans
// « Nouveaux leads », pendant 2 semaines ; ensuite il descend tout seul dans le groupe « NRP ». Chaque matin à 8 h 40 (Paris).
//  - les 2 semaines partent de l'arrivée du lead, ou du jour où quelqu'un l'a remis à la main dans « Nouveaux leads » ;
//  - jamais un client avec un rappel prévu aujourd'hui ou plus tard ;
//  - étiquette et personne attribuée inchangées, une ligne dans l'historique ;
//  - écritures signées « automation » : aucun mail, SMS ni autre automatisation.
// L'autre moitié de la demande (« Intéressé » → groupe « Intéressés ») est une règle de crm_automations.
// ─────────────────────────────────────────────────────────────────────────
const JOURS = 14;
const NRP = ["nrp", "nrp2", "o_5pmg9", "o_rappel_nrp"];
const J = 86400000;
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const dateParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);

// Fiches à descendre (fonction pure, testable sans base).
function choisir(leads, now) {
  const today = dateParis(now);
  return leads
    .filter((l) => {
      if (l.deletedAt || (l.board || "leads") !== "leads" || l.group !== "nouveaux" || !NRP.includes(l.status)) return false;
      if (String(l.rappelLe || "").slice(0, 10) >= today) return false;
      const remis = (l.notes ?? []).filter((n) => /^Groupe : .*→.*nouveaux leads/i.test(String(n?.text ?? ""))).map((n) => ms(n.at));
      const depuis = Math.max(ms(l.createdAt), ...remis, 0);
      return !!depuis && now - depuis >= JOURS * J;
    })
    .map((l) => l.id);
}

module.exports = ({ db, logger, FieldValue, onSchedule }) => {
  async function lancer(now = Date.now()) {
    const groupes = (await db.doc("crm_boards/leads").get()).data()?.groups ?? [];
    const titre = (id) => groupes.find((g) => g.id === id)?.title;
    if (!titre("nrp")) return logger.warn("NRP des nouveaux leads : groupe « NRP » introuvable, rien n'est rangé");
    const snap = await db.collection("crm_leads").where("group", "==", "nouveaux").get();
    const ids = choisir(snap.docs.map((d) => ({ ...d.data(), id: d.id })), now);
    const w = db.batch();
    for (const id of ids.slice(0, 400)) {
      w.update(db.doc(`crm_leads/${id}`), {
        group: "nrp",
        notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `Groupe : ${titre("nouveaux") ?? "Nouveaux leads"} → ${titre("nrp")} (pas de réponse depuis 2 semaines)`, by: "automation", at: new Date(now).toISOString(), kind: "statut" }),
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: "automation",
      });
    }
    if (ids.length) await w.commit();
    logger.info("NRP des nouveaux leads", { ranges: ids.length });
    return ids;
  }
  const nrpDescendre = onSchedule({ schedule: "40 8 * * *", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 120 }, async () => {
    if (await estActif(db, "nrpDescendre", true)) await lancer();
  });
  const out = { nrpDescendre };
  Object.defineProperty(out, "_lancer", { value: lancer, enumerable: false });
  return out;
};
module.exports.choisir = choisir;
