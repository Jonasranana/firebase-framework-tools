const { estActif } = require("./automatismes");
const { prenom } = require("./bulleMail");
// ─────────────────────────────────────────────────────────────────────────
// 🟢 « Jonas a envoyé un WhatsApp » (demande de Jonas, 30/12/2026). Le CRM note dans les commentaires de la fiche chaque
// WhatsApp ouvert (client/src/components/SuiviWhatsApp.tsx) ; ici, les autres personnes de l'équipe sont prévenues.
//  - on sait que WhatsApp a été ouvert sur ce client, pas que le message est vraiment parti ;
//  - plusieurs WhatsApp de suite par la même personne (moins de 30 min entre deux) : une seule notification, mise à jour
//    sans sonner, pour ne pas noyer les nouveaux leads ;
//  - pas de notification pour celui qui écrit.
// ─────────────────────────────────────────────────────────────────────────
const SUITE = 30 * 60000;
const VIEUX = 3600000; // une note recopiée (fusion de fiches…) ne prévient personne

/** Les WhatsApp notés par une personne dans cette modification de fiche (fonction pure). */
function nouveauxWhatsApp(avant, apres, now) {
  const vus = new Set((avant?.notes ?? []).map((n) => n?.id));
  return (apres?.notes ?? []).filter((n) => n && n.id && !vus.has(n.id) && n.kind === "message" && /@/.test(String(n.by)) && /whatsapp/i.test(String(n.text)) && Math.abs(now - Date.parse(n.at)) < VIEUX);
}

/** La suite en cours de cette personne, avec ce WhatsApp en plus ; null s'il est déjà compté (fonction pure). */
function ajouter(suite, { note, id, nom, now }) {
  const enCours = suite && now - suite.dernier < SUITE ? suite : { debut: now, n: 0, clients: [], notes: [] };
  if (enCours.notes.includes(note.id)) return null;
  return {
    debut: enCours.debut,
    dernier: now,
    n: enCours.n + 1,
    // Le plus récent d'abord, un client une seule fois.
    clients: [{ id, nom }, ...enCours.clients.filter((c) => c.id !== id)].slice(0, 200),
    notes: [...enCours.notes, note.id].slice(-200),
  };
}

function phrase(suite, qui, note) {
  const noms = suite.clients.map((c) => c.nom);
  if (suite.n === 1) {
    const mot = String(note.text).match(/« [\s\S]* »/)?.[0];
    return { title: `${qui} a envoyé un WhatsApp`, body: mot ? `${noms[0]} : ${mot}` : noms[0] };
  }
  const reste = noms.length - 3;
  return { title: `${qui} a envoyé ${suite.n} WhatsApp`, body: `${noms.slice(0, 3).join(", ")}${reste > 0 ? ` et ${reste} autre${reste > 1 ? "s" : ""}` : ""}` };
}

module.exports = ({ db, logger, onDocumentUpdated, sendPush }) => ({
  pushWhatsApp: onDocumentUpdated({ document: "crm_leads/{leadId}", region: "europe-west9" }, async (event) => {
    const now = Date.now();
    const x = event.data?.after?.data();
    const notes = nouveauxWhatsApp(event.data?.before?.data(), x, now);
    if (!notes.length || x.deletedAt || !(await estActif(db, "pushWhatsApp"))) return;
    const note = notes[notes.length - 1];
    const email = String(note.by).toLowerCase();
    const leadId = event.params.leadId;
    const ref = db.doc(`crm_notifs_suites/whatsapp_${email}`);
    const suite = await db.runTransaction(async (t) => {
      const s = ajouter((await t.get(ref)).data(), { note, id: leadId, nom: String(x.name || "Client").trim(), now });
      if (s) t.set(ref, s);
      return s;
    });
    if (!suite) return;
    const [profil, equipe] = await Promise.all([db.doc(`crm_profiles/${email}`).get(), db.doc(`crm_team/${email}`).get()]);
    const nom = profil.get("name") || equipe.get("name") || email.split(/[@.\d]/)[0].replace(/^./, (c) => c.toUpperCase());
    const cle = `wa-${suite.debut}-${email.replace(/[^a-z0-9]/g, "")}`.slice(0, 60);
    await sendPush({ kind: "whatsapp", exclude: [email], ...phrase(suite, prenom(nom), note), url: `/admin?lead=${encodeURIComponent(leadId)}&bulle=1`, tag: cle, feedId: cle, silencieux: suite.n > 1, by: email, leadId });
    logger.info("WhatsApp noté : équipe prévenue", { suite: suite.n });
  }),
});
Object.assign(module.exports, { nouveauxWhatsApp, ajouter, phrase });
