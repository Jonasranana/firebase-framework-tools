// ─────────────────────────────────────────────────────────────────────────
// Application du poseur (demande de Jonas du 23/12) : ip5energie.fr/poseur#<jeton>.
// Le lien est personnel : il ouvre directement les poses de CE poseur, sans mot de passe. Le jeton
// (24 caractères au hasard) est le secret ; il est après le « # », donc jamais envoyé dans les
// adresses visitées. « Changer le lien » coupe l'ancien tout de suite.
//  - poseurLien (équipe du CRM) : donne ou change le lien d'un poseur ;
//  - poseurPlan (application)   : « voir » ses poses, « statut » (en route, arrivé, terminé).
// Le poseur voit : nom, adresse, téléphone, date, note de l'équipe pour lui, PDF de la pré-visite.
// Jamais : marges, coûts, prix, notes internes, autres clients ou autres poseurs.
// Données : crm_boards/poseurs_planning (`programme`, écrit par la page « Nos poseurs ») ;
// jetons dans crm_poseurs_acces et crm_poseurs (serveur seulement).
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("node:crypto");
const PLANNING = "crm_boards/poseurs_planning";
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const nouveauJeton = () => Array.from(crypto.randomBytes(24), (b) => ALPHA[b % ALPHA.length]).join("");
const JETON = /^[A-Za-z0-9]{24}$/;
const STATUTS = { route: "en route", arrive: "arrivé sur place", termine: "pose terminée" };
const jourParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);
const plusJours = (s, n) => new Date(Date.parse(`${s}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const txt = (v, max = 300) => String(v ?? "").trim().slice(0, max);
const nb = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);

// Ce que voit le poseur pour une pose (liste blanche : rien d'autre ne sort).
function vuePose(p, lead, statut) {
  const f = lead?.fields ?? {};
  const fixee = /^\d{4}-\d{2}-\d{2}/.test(String(f.datePose ?? "")) ? String(f.datePose).slice(0, 10) : "";
  return {
    ref: txt(p.ref, 120),
    client: txt(lead?.name || p.client, 120),
    telephone: txt(lead?.phone, 30),
    adresse: txt(p.adresse || f.adresse || lead?.details?.Adresse, 200),
    ville: txt(p.ville || lead?.city, 100),
    cp: txt(p.cp || lead?.postalCode, 10),
    lat: nb(p.lat),
    lng: nb(p.lng),
    precis: p.precis === true,
    date: fixee || txt(p.date, 10),
    confirmee: !!fixee,
    heure: txt(f.heurePose, 20),
    jours: Math.max(1, Math.min(5, Number(p.jours) || 1)),
    note: txt(p.note, 600),
    statut: STATUTS[statut?.statut] ? statut.statut : f.pipeline === "Installé" ? "termine" : "",
    previsite: "",
  };
}

function build({ db, logger, FieldValue, onCall, onRequest, HttpsError, isCrmMember, maintenant = () => Date.now() }) {
  const poseurLien = onCall({ region: "europe-west9" }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Réservé à l'équipe du CRM.");
    const { poseurId, changer } = request.data ?? {};
    if (typeof poseurId !== "string" || !/^[\w-]{1,60}$/.test(poseurId)) throw new HttpsError("invalid-argument", "Poseur inconnu.");
    const poseurs = (await db.doc(PLANNING).get()).data()?.poseurs ?? [];
    if (!poseurs.some((x) => x.id === poseurId)) throw new HttpsError("not-found", "Poseur introuvable : enregistrez-le d'abord.");
    const ref = db.doc(`crm_poseurs/${poseurId}`);
    const par = String(request.auth?.token?.email ?? "");
    const jeton = await db.runTransaction(async (t) => {
      const actuel = (await t.get(ref)).data()?.jeton ?? "";
      if (actuel && changer !== true) return actuel;
      const j = nouveauJeton();
      if (actuel) t.set(db.doc(`crm_poseurs_acces/${actuel}`), { off: true }, { merge: true });
      t.set(db.doc(`crm_poseurs_acces/${j}`), { poseurId, creeLe: new Date(maintenant()).toISOString(), creePar: par });
      t.set(ref, { jeton: j }, { merge: true });
      return j;
    });
    const vu = (await db.doc(`crm_poseurs_acces/${jeton}`).get()).data()?.vuLe ?? "";
    return { jeton, vuLe: vu };
  });

  async function acces(jeton) {
    if (!JETON.test(jeton)) return null;
    const ref = db.doc(`crm_poseurs_acces/${jeton}`);
    const a = (await ref.get()).data();
    if (!a || a.off === true) return null;
    const plan = (await db.doc(PLANNING).get()).data() ?? {};
    const poseur = (plan.poseurs ?? []).find((x) => x.id === a.poseurId);
    return poseur ? { ref, acces: a, plan, poseur } : null;
  }
  async function mesPoses({ plan, poseur }) {
    const auj = jourParis(maintenant());
    const liste = Array.isArray(plan.programme?.[poseur.id]) ? plan.programme[poseur.id].slice(0, 200) : [];
    const vues = await Promise.all(
      liste.map(async (p) => {
        const lead = p.leadId && !String(p.leadId).includes("/") ? (await db.doc(`crm_leads/${p.leadId}`).get()).data() : null;
        if (p.leadId && (!lead || lead.deletedAt)) return null;
        const v = vuePose(p, lead, plan.suivi?.[p.ref]);
        if (!v.date || v.date < plusJours(auj, -14)) return null;
        if (p.leadId) {
          const docs = await db.collection("crm_documents").where("ownerId", "==", p.leadId).get();
          const pdf = docs.docs.map((d) => d.data()).filter((d) => d.formulaire === "previsite" && !d.deletedAt && /^https:\/\//.test(String(d.url ?? "")));
          pdf.sort((a, b) => String(b.formulaireDate ?? "").localeCompare(String(a.formulaireDate ?? "")));
          v.previsite = pdf[0]?.url ?? "";
        }
        return v;
      }),
    );
    return vues.filter(Boolean).sort((a, b) => a.date.localeCompare(b.date) || a.heure.localeCompare(b.heure));
  }
  const reponse = async (a) => ({ poseur: { nom: txt(a.poseur.nom, 80), ville: txt(a.poseur.ville, 100), lat: nb(a.poseur.lat), lng: nb(a.poseur.lng), couleur: /^#[0-9a-f]{6}$/i.test(a.poseur.couleur) ? a.poseur.couleur : "#1f4b7f" }, poses: await mesPoses(a) });

  const poseurPlan = onRequest({ region: "europe-west9", cors: true, maxInstances: 5 }, async (req, res) => {
    try {
      if (req.method !== "POST") return void res.status(204).send("");
      let b = req.body;
      if (typeof b === "string") b = JSON.parse(b || "{}");
      else if (Buffer.isBuffer(b)) b = JSON.parse(b.toString("utf8") || "{}");
      const a = await acces(String(b?.jeton ?? ""));
      res.set("Cache-Control", "no-store");
      if (!a) return void res.status(404).json({ erreur: "lien" });
      if (b.action === "statut") {
        const p = (a.plan.programme?.[a.poseur.id] ?? []).find((x) => x.ref === b.ref);
        if (!p || !STATUTS[b.statut]) return void res.status(400).json({ erreur: "pose" });
        if (a.plan.suivi?.[p.ref]?.statut !== b.statut) {
          const le = new Date(maintenant()).toISOString();
          await db.doc(PLANNING).set({ suivi: { [p.ref]: { statut: b.statut, le, poseurId: a.poseur.id } } }, { merge: true });
          if (p.leadId)
            await db.doc(`crm_leads/${p.leadId}`).update({
              updatedBy: "automation",
              notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `👷 ${txt(a.poseur.nom, 80)} : ${STATUTS[b.statut]} (application du poseur)`, by: "automation", at: le, kind: "note" }),
            }).catch((e) => logger.warn("poseurPlan : note non écrite", { error: e.message }));
          a.plan.suivi = { ...a.plan.suivi, [p.ref]: { statut: b.statut } };
        }
      } else if (b.action === "voir" && b.apercu !== true) {
        a.ref.set({ vuLe: new Date(maintenant()).toISOString(), vues: FieldValue.increment(1) }, { merge: true }).catch(() => {});
      }
      res.status(200).json(await reponse(a));
    } catch (e) {
      logger.warn("poseurPlan", { error: e.message });
      res.status(500).json({ erreur: "serveur" });
    }
  });
  return { poseurLien, poseurPlan };
}
module.exports = build;
module.exports.vuePose = vuePose;
