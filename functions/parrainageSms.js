// ─────────────────────────────────────────────────────────────────────────
// Parrainage (demande de Jonas du 23/12) : bouton « Envoyer le SMS » dans la page
// Parrainage. Le SMS part par Twilio, sans copier-coller, et le crédit Twilio restant
// s'affiche en haut de la page.
//  - action « solde »   : crédit restant et nombre de SMS environ (d'après le dernier prix payé) ;
//  - action « envoyer » : envoie le SMS au client de la fiche, garde son code et trace l'envoi.
// Règles : équipe du CRM seulement ; portable français ; client signé ou installé (contrôlé par
// l'écran) ; pas de fiche à la corbeille ni de consigne « ne plus appeler » ; entre 8 h et 20 h,
// jamais le dimanche ; un 2e envoi au même client demande une confirmation (`renvoyer`).
// Le texte n'utilise que des lettres « simples » pour les SMS (pas de tiret long ni de ê) :
// sinon un SMS compte pour 4 ou 5 et coûte plus cher.
// ─────────────────────────────────────────────────────────────────────────
const PRIME = 100;
const SITE = "https://ip5energie.fr/pac";
// Même règle que client/src/lib/parrainage.ts : « led_… » ou « fb_… » ont tous le même début, leur code vient de tout l'identifiant.
const court = (id) => {
  if (!id.includes("_")) return id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase();
  let h = 5381;
  for (const c of id) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  return h.toString(36).toUpperCase().padStart(7, "0");
};
const codeDe = (id, fields) => String(fields?.codeParrain || `P${court(String(id))}`);
const lienDe = (code) => `${SITE}?utm_source=parrainage&utm_campaign=${encodeURIComponent(code)}`;

// Alphabet SMS de base (GSM 7 bits), pour ce dont on a besoin en français.
const GSM = /^[A-Za-z0-9 \r\n@£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà€[\]{}~^|\\]*$/;
function simplifier(s) {
  return Array.from(String(s ?? "").replace(/[’‘]/g, "'").replace(/[—–]/g, "-"))
    .map((c) => (GSM.test(c) ? c : c.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
    .filter((c) => GSM.test(c))
    .join("");
}
function prenomDe(nom) {
  const p = String(nom ?? "").trim().split(/\s+/)[0] ?? "";
  if (!p || /^(m|mr|mme|monsieur|madame|sarl|sas|earl|gaec|sci)\.?$/i.test(p)) return "";
  return p[0].toUpperCase() + p.slice(1).toLowerCase();
}
function texteParrainage(nom, code) {
  const p = prenomDe(nom);
  return simplifier(
    `Bonjour${p ? ` ${p}` : ""}, merci pour votre confiance ! Un proche veut une pompe à chaleur ? Envoyez-lui ce lien : ${lienDe(code)} S'il l'installe avec nous, nous vous offrons ${PRIME} €. IP5 Énergie. STOP pour ne plus recevoir`,
  );
}
// Nombre de SMS facturés pour un texte (€ et [ ] { } comptent double).
function nbSms(t) {
  if (!GSM.test(t)) return t.length <= 70 ? 1 : Math.ceil(t.length / 67);
  const n = t.length + (t.match(/[€[\]{}~^|\\]/g) ?? []).length;
  return n <= 160 ? 1 : Math.ceil(n / 153);
}
const heureParis = (t) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(t).map((x) => [x.type, x.value]));
  return { jour: p.weekday, h: Number(p.hour) };
};
const heureOk = (t) => {
  const { jour, h } = heureParis(t);
  return jour !== "Sun" && h >= 8 && h < 20;
};
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const STOP = /ne (plus|pas) (l'|le |la |les )?(r?appeler|contacter|deranger)|\bstop\b|ne veut plus/;
const dejaEnvoye = (notes) => (notes ?? []).some((n) => /Parrainage proposé \(SMS envoyé/.test(String(n?.text ?? "")));
const refuse = (notes) => STOP.test(sans((notes ?? []).filter((n) => n?.kind === "note" && !/Parrainage proposé/.test(String(n.text ?? ""))).map((n) => n.text).join(" ")));

module.exports = ({ db, logger, FieldValue, onCall, HttpsError, isCrmMember, toE164French, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, maintenant = () => Date.now() }) => {
  const twilio = async (chemin, corps) => {
    const sid = TWILIO_ACCOUNT_SID.value();
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/${chemin}`, {
      method: corps ? "POST" : "GET",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${TWILIO_AUTH_TOKEN.value()}`).toString("base64")}`,
        ...(corps ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      ...(corps ? { body: new URLSearchParams(corps).toString() } : {}),
    });
    return { ok: r.ok, statut: r.status, data: await r.json().catch(() => ({})) };
  };
  const solde = async () => {
    const [b, m] = await Promise.all([twilio("Balance.json"), twilio("Messages.json?PageSize=20").catch(() => null)]);
    const montant = Number(b.data?.balance);
    if (!b.ok || !Number.isFinite(montant)) {
      logger.warn("Crédit Twilio illisible", { statut: b.statut, code: b.data?.code });
      return null;
    }
    // Prix d'un SMS simple d'après les derniers envois facturés.
    const prix = (m?.data?.messages ?? []).map((x) => Math.abs(Number(x.price)) / Math.max(1, Number(x.num_segments) || 1)).find((x) => x > 0) ?? null;
    return { montant, devise: String(b.data.currency ?? "USD"), prixSms: prix };
  };

  const parrainageSms = onCall({ region: "europe-west9", secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN], timeoutSeconds: 60 }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Réservé à l'équipe du CRM.");
    const { action, leadId, renvoyer } = request.data ?? {};
    if (action === "solde") return { solde: await solde().catch(() => null) };
    if (action !== "envoyer") throw new HttpsError("invalid-argument", "Action inconnue.");

    if (typeof leadId !== "string" || !leadId || leadId.includes("/")) throw new HttpsError("invalid-argument", "Fiche inconnue.");
    const ref = db.doc(`crm_leads/${leadId}`);
    const l = (await ref.get()).data();
    if (!l || l.deletedAt) throw new HttpsError("not-found", "Fiche introuvable.");
    const to = toE164French(l.phone) || "";
    if (!/^\+33[67]/.test(to)) throw new HttpsError("failed-precondition", "Pas de numéro de portable dans la fiche.");
    if (refuse(l.notes)) throw new HttpsError("failed-precondition", "Ce client ne veut plus être contacté.");
    if (!heureOk(maintenant())) throw new HttpsError("failed-precondition", "Les SMS partent du lundi au samedi, de 8 h à 20 h.");
    if (dejaEnvoye(l.notes) && renvoyer !== true) throw new HttpsError("already-exists", "SMS déjà envoyé à ce client.");

    // Verrou court : deux clics (ou deux personnes) en même temps n'envoient qu'un SMS.
    const verrou = db.doc(`crm_sms_parrainage/${leadId}`);
    await db.runTransaction(async (t) => {
      const v = (await t.get(verrou)).data();
      if (v?.enCours && maintenant() - v.enCours < 60000) throw new HttpsError("already-exists", "Le SMS est déjà en train de partir.");
      t.set(verrou, { enCours: maintenant() }, { merge: true });
    });
    const code = codeDe(leadId, l.fields);
    const texte = texteParrainage(l.name, code);
    let r;
    try {
      r = await twilio("Messages.json", { To: to, From: TWILIO_FROM_NUMBER, Body: texte });
    } catch (e) {
      // Réponse perdue : on ne sait pas si le SMS est parti, on garde le verrou une minute.
      logger.error("Parrainage : Twilio injoignable", { leadId, error: e.message });
      throw new HttpsError("unavailable", "Twilio ne répond pas. Attends une minute avant de réessayer.");
    }
    if (!r.ok) {
      await verrou.set({ enCours: 0 }, { merge: true }).catch(() => {});
      logger.warn("Parrainage : SMS refusé", { leadId, statut: r.statut, code: r.data?.code });
      const s = await solde().catch(() => null);
      if (s && s.montant <= 0) throw new HttpsError("resource-exhausted", "Plus de crédit Twilio : recharge le compte pour envoyer des SMS.");
      if (r.data?.code === 21610) throw new HttpsError("failed-precondition", "Ce client a répondu STOP : il ne reçoit plus nos SMS.");
      throw new HttpsError("internal", `Twilio a refusé l'envoi${r.data?.code ? ` (code ${r.data.code})` : ""}.`);
    }
    const par = String(request.auth?.token?.email ?? "").toLowerCase();
    await Promise.all([
      ref.update({
        "fields.codeParrain": code,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: par,
        notes: FieldValue.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: `🤝 Parrainage proposé (SMS envoyé) — code ${code}`, by: par, at: new Date(maintenant()).toISOString(), kind: "message" }),
      }),
      verrou.set({ enCours: 0, envoyeLe: new Date(maintenant()).toISOString(), par, sid: String(r.data?.sid ?? "") }, { merge: true }),
    ]);
    return { ok: true, solde: await solde().catch(() => null) };
  });
  return { parrainageSms };
};
Object.assign(module.exports, { texteParrainage, nbSms, simplifier, heureOk, codeDe, refuse });
