const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// Nouveau lead que personne n'a pris (Jonas, 30/12/2026) : 10 minutes après son arrivée, une 2e notification à l'équipe.
//  - du lundi au samedi de 9 h à 20 h (Paris) ; un lead de la nuit est signalé à 9 h ;
//  - pris (« Je m'en occupe », client/src/lib/prisEnCharge.ts), appelé, commenté ou avec un rappel : rien ;
//  - une seule fois par lead (crm_relance_lead/<id>, serveur seulement) ; jamais à Mebarek (règle des leads frais).
// ─────────────────────────────────────────────────────────────────────────
const MIN = 60000;
const AUTO = /landing|simulateur|site|formulaire-facebook|facebook|contact|rappel|whatsapp|espace-client/i;
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const dateParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);

/** Leads à signaler une 2e fois (fonction pure, testable sans base). */
function choisir(leads, now) {
  const auj = dateParis(now);
  return leads.filter((l) => {
    if (l.deletedAt || (l.board || "leads") !== "leads" || l.group === "test" || l.status !== "nouveau_lead" || !l.phone || !AUTO.test(String(l.source ?? ""))) return false;
    const age = now - ms(l.createdAt);
    // 40 heures : un lead du samedi soir ou du dimanche est encore signalé le lundi matin.
    if (age < 10 * MIN || age > 40 * 60 * MIN) return false;
    if (String(l.rappelLe || "").slice(0, 10) >= auj || l.fields?.prisPar) return false;
    return !(l.notes ?? []).some((n) => String(n?.by ?? "").includes("@") && ms(n.at) > ms(l.createdAt));
  });
}

/** `pasPour` : adresses qui n'appellent pas les leads frais (rappelMails.js). */
module.exports = ({ db, logger, onSchedule, sendPush, pasPour = [] }) => {
  async function lancer(now = Date.now()) {
    const snap = await db.collection("crm_leads").where("status", "==", "nouveau_lead").get();
    let envoyes = 0;
    for (const l of choisir(snap.docs.map((d) => ({ ...d.data(), id: d.id })), now)) {
      const libre = await db.doc(`crm_relance_lead/${l.id}`).create({ le: new Date(now).toISOString() }).then(() => true, () => false);
      if (!libre) continue;
      await sendPush({
        kind: "leads",
        exclude: pasPour,
        title: `📥 Personne ne s'en occupe : ${String(l.name || "Nouveau client").trim()}`,
        body: "Appelez-le maintenant, ou touchez « Je m'en occupe ».",
        url: `/admin?lead=${encodeURIComponent(l.id)}`,
        tag: `lead-${l.id}`,
        leadId: l.id,
      });
      envoyes++;
    }
    if (envoyes) logger.info("Leads sans personne", { envoyes });
    return envoyes;
  }
  const relanceLead = onSchedule({ schedule: "*/5 9-19 * * 1-6", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 120 }, async () => {
    if (await estActif(db, "relanceLead", true)) await lancer();
  });
  const out = { relanceLead };
  Object.defineProperty(out, "_lancer", { value: lancer, enumerable: false });
  return out;
};
module.exports.choisir = choisir;
