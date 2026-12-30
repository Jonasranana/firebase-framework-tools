const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// Étiquette oubliée (demande de Jonas, 30/12/2026) : en fin de journée, un client encore en « Nouveau lead » reçoit un
// commentaire dans sa fiche, et l'équipe une notification. Du lundi au samedi à 18 h 30 (Paris).
//  - le premier soir, puis tous les 3 jours, 3 commentaires au plus : un rappel, pas du bruit ;
//  - pas un lead arrivé il y a moins de 3 heures, ni un client avec un rappel prévu aujourd'hui ou plus tard ;
//  - plus de 3 clients le même soir : une seule notification pour tous ;
//  - l'étiquette, le groupe et la personne attribuée ne changent pas ; écriture signée « automation ».
// ─────────────────────────────────────────────────────────────────────────
const H = 3600000;
const J = 24 * H;
const MAX = 3;
const PREFIXE = "etq_"; // client/src/pages/LeadChat.tsx (isChat) : montré avec les commentaires de l'équipe
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const dateParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);
const jours = (a, b) => Math.round((Date.parse(dateParis(b)) - Date.parse(dateParis(a))) / J);

/** Fiches à signaler ce soir, les plus récentes d'abord (fonction pure, testable sans base). */
function choisir(leads, now) {
  const auj = dateParis(now);
  return leads
    .filter((l) => {
      if (l.deletedAt || (l.board || "leads") !== "leads" || l.group === "test" || l.status !== "nouveau_lead") return false;
      if (String(l.rappelLe || "").slice(0, 10) >= auj) return false;
      const arrive = ms(l.createdAt);
      if (!arrive || now - arrive < 3 * H) return false;
      const deja = (l.notes ?? []).filter((n) => String(n?.id ?? "").startsWith(PREFIXE)).map((n) => ms(n.at));
      return deja.length < MAX && (!deja.length || jours(Math.max(...deja), now) >= 3);
    })
    .sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
}
const texte = (l, now) => {
  const n = jours(ms(l.createdAt), now);
  return `Toujours en « Nouveau lead »${n < 1 ? " ce soir" : n === 1 ? " depuis hier" : ` depuis ${n} jours`}. Appelez-le, ou changez son étiquette.`;
};

module.exports = ({ db, logger, FieldValue, onSchedule, sendPush }) => {
  async function lancer(now = Date.now()) {
    const snap = await db.collection("crm_leads").where("status", "==", "nouveau_lead").get();
    const l = choisir(snap.docs.map((d) => ({ ...d.data(), id: d.id })), now).slice(0, 100);
    if (l.length) {
      const w = db.batch();
      for (const x of l)
        w.update(db.doc(`crm_leads/${x.id}`), {
          notes: FieldValue.arrayUnion({ id: `${PREFIXE}${Math.random().toString(36).slice(2, 12)}`, text: texte(x, now), by: "automation", at: new Date(now).toISOString(), kind: "note" }),
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: "automation",
        });
      await w.commit();
      const nom = (x) => String(x.name || "Client").trim();
      if (l.length > 3)
        await sendPush({ kind: "messages", title: `💬 ${l.length} clients toujours en « Nouveau lead »`, body: `${l.slice(0, 3).map(nom).join(", ")} et ${l.length - 3} autre${l.length > 4 ? "s" : ""}. Appelez-les, ou changez leur étiquette.`, url: "/admin", tag: `etiquettes-${dateParis(now)}` });
      else for (const x of l) await sendPush({ kind: "messages", title: `💬 Étiquette à changer : ${nom(x)}`, body: texte(x, now), url: `/admin?lead=${encodeURIComponent(x.id)}&bulle=1`, tag: `msg-${x.id}`, leadId: x.id });
    }
    logger.info("Étiquettes oubliées", { fiches: l.length });
    return l.map((x) => x.id);
  }
  const etiquetteOubliee = onSchedule({ schedule: "30 18 * * 1-6", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 120 }, async () => {
    if (await estActif(db, "etiquetteOubliee", true)) await lancer();
  });
  const out = { etiquetteOubliee };
  Object.defineProperty(out, "_lancer", { value: lancer, enumerable: false });
  return out;
};
Object.assign(module.exports, { choisir, texte });
