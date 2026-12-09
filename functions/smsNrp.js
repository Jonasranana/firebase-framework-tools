const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// SMS après 2 NRP (« ça aussi » de Jonas, 6/12) : quand une fiche venue du site ou du
// formulaire Facebook passe en « NRP 2 », le client reçoit UN SMS avec un lien personnel
// ip5energie.fr/creneau/<jeton> pour choisir lui-même l'heure de l'appel. Son choix
// programme le rappel dans Pac Pac (colonne Rappel + note), comme sur l'écran « Merci ».
// Règles : du lundi au samedi, 9 h – 19 h (Paris) ; passage en NRP 2 depuis moins de 48 h ;
// portable seulement ; une seule fois par fiche (repère crm_sms_nrp/<id>) ; jamais pour une
// fiche à la corbeille, un rappel déjà prévu, une consigne « ne plus appeler », les contacts
// importés ou de réactivation (ils n'ont pas fait de demande).
// Twilio sans crédit : l'envoi échoue, le repère est retiré, on réessaie au passage suivant.
// Jeton : crm_creneau/<jeton> (serveur seulement), valable 7 jours, un seul choix.
// ACTIF = false pour couper.
// ─────────────────────────────────────────────────────────────────────────
const crypto = require("crypto");
const ACTIF = true;
const H = 3600000;
const ms = (v) => v?.toMillis?.() || Date.parse(v || "") || 0;
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const DEMANDE = /landing|simulateur|site|formulaire-facebook|facebook|contact|rappel/i;
const dateParis = (t) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t);

// Fiches à qui envoyer le SMS (fonction pure, testée dans smsNrp.test.js).
function choisirSmsNrp(leads, now, estPortable) {
  const out = [];
  for (const l of leads) {
    if (l.deletedAt || (l.board || "leads") !== "leads" || l.status !== "nrp2") continue;
    const src = String(l.source ?? "");
    if (!DEMANDE.test(src) || /reactivation|whatsapp|import|monday/i.test(src)) continue;
    const depuis = now - ms(l.statusChangedAt);
    if (!ms(l.statusChangedAt) || depuis > 48 * H) continue;
    if (String(l.rappelLe || "").slice(0, 10) >= dateParis(now)) continue;
    const notes = l.notes ?? [];
    const txt = sans(notes.filter((n) => n?.kind === "note").map((n) => n.text).join(" "));
    if (/ne (plus|pas) (l')?(appeler|rappeler|contacter|deranger)|\bstop\b|ne veut plus|plus interesse/.test(txt)) continue;
    if (notes.some((n) => /SMS « choisissez un créneau »/.test(String(n?.text ?? "")))) continue;
    if (!estPortable(l.phone)) continue;
    out.push(l.id);
  }
  return out;
}

module.exports = ({ db, logger, FieldValue, onSchedule, toE164French, sendTwilioSms, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN }) => {
  const portable = (p) => /^\+33[67]/.test(toE164French(p) || "");
  const texte = (prenom, jeton) =>
    `IP5 Énergie : bonjour${prenom ? ` ${prenom}` : ""}, nous avons essayé de vous joindre pour votre projet de pompe à chaleur. Choisissez le moment où vous préférez être appelé : https://ip5energie.fr/creneau/${jeton}`;

  const smsApresNrp = onSchedule(
    { schedule: "*/30 9-18 * * 1-6", timeZone: "Europe/Paris", region: "europe-west9", secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN], timeoutSeconds: 120 },
    async () => {
      if (!(await estActif(db, "smsApresNrp", ACTIF))) return;
      const now = Date.now();
      const snap = await db.collection("crm_leads").where("status", "==", "nrp2").get();
      const leads = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      const ids = choisirSmsNrp(leads, now, portable);
      let envoyes = 0;
      for (const id of ids) {
        const l = leads.find((x) => x.id === id);
        const marker = db.doc(`crm_sms_nrp/${id}`);
        try {
          await marker.create({ at: new Date().toISOString() });
        } catch (e) {
          if (e.code === 6) continue;
          throw e;
        }
        const jeton = crypto.randomBytes(18).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 24).padEnd(24, "x");
        const lien = db.doc(`crm_creneau/${jeton}`);
        await lien.create({ leadId: id, creeLe: new Date().toISOString() });
        const p = String(l.name ?? "").trim().split(/\s+/)[0] ?? "";
        const body = texte(p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : "", jeton);
        const ok = await sendTwilioSms({ to: toE164French(l.phone), body, accountSid: TWILIO_ACCOUNT_SID.value(), authToken: TWILIO_AUTH_TOKEN.value() });
        if (!ok) {
          await Promise.all([marker.delete().catch(() => {}), lien.delete().catch(() => {})]);
          logger.warn("SMS après NRP : non envoyé (crédit Twilio ?)", { id });
          continue;
        }
        envoyes++;
        await db.doc(`crm_leads/${id}`).update({
          notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 10), text: "💬 SMS « choisissez un créneau » envoyé au client (2e NRP) : il peut choisir l'heure de l'appel, le rappel se programmera tout seul ici.", by: "automation", at: new Date().toISOString(), kind: "message" }),
        });
      }
      if (ids.length) logger.info("SMS après NRP", { candidats: ids.length, envoyes });
    },
  );
  return { smsApresNrp };
};
module.exports.choisirSmsNrp = choisirSmsNrp;
