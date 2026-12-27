// ─────────────────────────────────────────────────────────────────────────
// Créneau d'appel choisi par le client sur l'écran « Merci » de /pac (facultatif) :
//  - enregistré sur la demande (ip5_leads) et dans la fiche Pac Pac (colonne Rappel :
//    date + heure, et une note « 📅 … ») ;
//  - signalé à l'équipe par une réponse dans la même conversation Gmail que le mail
//    « Nouveau lead » (fil enregistré par notifyNewLead dans ip5_leads.notifThreadId).
// Une seule fois par demande, seulement dans les 2 h qui suivent la demande.
// Ce n'est pas un envoi au client : seulement l'équipe est prévenue.
// Sur le même écran, le client peut laisser son mail (action « mail », 27/12) : il va dans sa demande et sa fiche,
// puis le mail de bienvenue part (« bienvenue », functions/index.js : une seule fois par demande).
// ─────────────────────────────────────────────────────────────────────────
module.exports = ({ db, logger, FieldValue, onRequest, google, buildRawMessage, secrets, bienvenue }) => {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL } = secrets;
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

  // Heure de Paris : { ymd, h, jourSemaine } maintenant, et date d'un autre jour.
  const paris = (d = new Date()) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
    return { ymd: `${p.year}-${p.month}-${p.day}`, h: Number(p.hour) + Number(p.minute) / 60, dim: /^dim/i.test(p.weekday) };
  };
  const plusJours = (n) => {
    let d = new Date(Date.now() + n * 86400000);
    if (paris(d).dim) d = new Date(d.getTime() + 86400000); // pas d'appel le dimanche
    return paris(d).ymd;
  };
  const jourFr = (ymd) => {
    const auj = paris().ymd;
    if (ymd === auj) return "aujourd'hui";
    if (ymd === plusJours(1) && !paris(new Date(Date.now() + 86400000)).dim) return "demain";
    return new Date(`${ymd}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" });
  };

  // ── Créneaux précis (go de Jonas du 5/12) : demi-heures des 3 prochains jours ouvrés,
  // lundi–vendredi 9 h – 19 h, samedi 9 h – 12 h, au plus tôt dans 45 min. Un créneau est
  // complet quand l'équipe a déjà PLACES rappels programmés à cette heure-là (toutes fiches).
  const PLACES = 2;
  const heureTxt = (hm) => hm.replace(":00", " h").replace(":30", " h 30").replace(/^0/, "");
  function grille(now = Date.now()) {
    const out = [];
    for (let i = 0, jours = 0; i < 7 && jours < 3; i++) {
      const d = new Date(now + i * 86400000);
      const p = paris(d);
      if (p.dim) continue;
      const sam = /^sam/i.test(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short" }).format(d));
      const fin = sam ? 12 : 19;
      const heures = [];
      for (let h = 9; h < fin; h += 0.5) {
        if (i === 0 && h < paris(new Date(now)).h + 0.75) continue;
        heures.push(`${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`);
      }
      if (heures.length) {
        out.push({ ymd: p.ymd, heures });
        jours++;
      }
    }
    return out;
  }
  async function disponibles(now = Date.now()) {
    const g = grille(now);
    const pris = {};
    if (g.length) {
      const snap = await db.collection("crm_leads").where("rappelLe", "in", g.map((x) => x.ymd)).select("rappelLe", "fields.rappelHeure", "deletedAt").get();
      for (const d of snap.docs) {
        if (d.get("deletedAt")) continue;
        const k = `${d.get("rappelLe")}T${String(d.get("fields.rappelHeure") ?? "").slice(0, 5)}`;
        pris[k] = (pris[k] ?? 0) + 1;
      }
    }
    return g.map((x) => ({ ymd: x.ymd, jour: jourFr(x.ymd), heures: x.heures.filter((h) => (pris[`${x.ymd}T${h}`] ?? 0) < PLACES) })).filter((x) => x.heures.length);
  }

  function calcul(creneau) {
    const n = paris();
    const precis = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(creneau);
    if (precis) {
      const [, ymd, heure] = precis;
      if (!grille().some((x) => x.ymd === ymd && x.heures.includes(heure))) return null;
      const j = jourFr(ymd);
      return { ymd, heure, libelle: `${j[0].toUpperCase()}${j.slice(1)} à ${heureTxt(heure)}`, texte: `${j} à ${heureTxt(heure)}` };
    }
    const aujOk = !n.dim;
    if (creneau === "asap") return { ymd: "", heure: "", libelle: "Dès que possible", texte: "dès que possible" };
    if (creneau === "midi") {
      const ymd = aujOk && n.h < 12.5 ? n.ymd : plusJours(1);
      return { ymd, heure: "12:00", libelle: `${jourFr(ymd) === "aujourd'hui" ? "Ce midi" : `${jourFr(ymd)[0].toUpperCase()}${jourFr(ymd).slice(1)} midi`} (12 h – 14 h)`, texte: `${jourFr(ymd)} entre 12 h et 14 h` };
    }
    if (creneau === "soir") {
      const ymd = aujOk && n.h < 17.5 ? n.ymd : plusJours(1);
      return { ymd, heure: "17:00", libelle: `${jourFr(ymd) === "aujourd'hui" ? "Ce soir" : `${jourFr(ymd)[0].toUpperCase()}${jourFr(ymd).slice(1)} soir`} (17 h – 19 h)`, texte: `${jourFr(ymd)} entre 17 h et 19 h` };
    }
    if (creneau === "demain") {
      const ymd = plusJours(1);
      return { ymd, heure: "09:00", libelle: `${jourFr(ymd)[0].toUpperCase()}${jourFr(ymd).slice(1)} matin (9 h – 12 h)`, texte: `${jourFr(ymd)} entre 9 h et 12 h` };
    }
    return null;
  }

  const choisirCreneau = onRequest(
    { region: "europe-west9", cors: true, maxInstances: 3, secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL], timeoutSeconds: 60 },
    async (req, res) => {
      try {
        if (req.method !== "POST") return void res.status(204).send("");
        let b = req.body;
        if (typeof b === "string") b = JSON.parse(b || "{}");
        else if (Buffer.isBuffer(b)) b = JSON.parse(b.toString("utf8") || "{}");
        if (b?.action === "dispos") return void res.status(200).json({ jours: await disponibles() });
        // Lien personnel envoyé par SMS après 2 NRP (functions/smsNrp.js) : crm_creneau/<jeton>, 7 jours, un seul choix.
        if (b?.jeton !== undefined) {
          const jeton = String(b.jeton ?? "");
          const c = calcul(String(b?.creneau ?? ""));
          if (!/^[A-Za-z0-9]{24}$/.test(jeton)) return void res.status(200).json({ expire: true });
          const lien = db.doc(`crm_creneau/${jeton}`);
          if (b?.action === "verifier") {
            const s = await lien.get();
            const valable = s.exists && !s.get("creneau") && Date.now() - Date.parse(s.get("creeLe") || "") < 7 * 86400000;
            return void res.status(200).json(valable ? { ok: true, origine: s.get("origine") || "nrp" } : { expire: true, deja: !!s.get("creneau") });
          }
          if (!c) return void res.status(400).json({});
          const lu = await db.runTransaction(async (tx) => {
            const s = await tx.get(lien);
            if (!s.exists || s.get("creneau") || Date.now() - Date.parse(s.get("creeLe") || "") > 7 * 86400000) return null;
            tx.update(lien, { creneau: c.libelle, choisiLe: new Date().toISOString() });
            return { leadId: s.get("leadId"), origine: s.get("origine") || "nrp" };
          });
          if (!lu?.leadId) return void res.status(200).json({ expire: true });
          const { leadId } = lu;
          const par = { bienvenue: "lien du mail de bienvenue", espace: "espace client" }[lu.origine] ?? "lien du SMS après NRP";
          const note = { id: Math.random().toString(36).slice(2, 10), text: `📅 Le client a choisi (${par}) d'être rappelé ${c.texte}.`, by: "Site", at: new Date().toISOString(), kind: "note" };
          await db.doc(`crm_leads/${leadId}`).update({ ...(c.ymd ? { rappelLe: c.ymd, "fields.rappelHeure": c.heure } : { rappelLe: paris().ymd }), "fields.creneauAppel": c.libelle, notes: FieldValue.arrayUnion(note) });
          return void res.status(200).json({ libelle: c.libelle });
        }
        const leadId = String(b?.leadId ?? "");
        if (b?.action === "mail") {
          const mail = String(b.email ?? "").trim().toLowerCase();
          if (!/^[A-Za-z0-9]{10,40}$/.test(leadId) || mail.length > 120 || !/^[^\s@<>",;]+@[^\s@<>",;]+\.[a-z]{2,}$/.test(mail)) return void res.status(400).json({});
          const ref = db.doc(`ip5_leads/${leadId}`);
          // Une seule fois, dans les 2 h qui suivent la demande.
          const lu = await db.runTransaction(async (tx) => {
            const s = await tx.get(ref);
            const cree = s.exists ? (s.get("createdAt")?.toMillis?.() ?? 0) : 0;
            if (!cree || Date.now() - cree > 2 * 3600000 || s.get("email")) return null;
            tx.update(ref, { email: mail });
            return s.data();
          });
          if (!lu) return void res.status(200).json({});
          const racine = await require("./leadsSuivi").chercherDoublon(db, leadId, lu).catch(() => "");
          const note = { id: Math.random().toString(36).slice(2, 10), text: "📧 Le client a laissé son adresse mail sur le site.", by: "Site", at: new Date().toISOString(), kind: "note" };
          // La fiche peut être créée quelques secondes après la demande. Une adresse déjà notée n'est pas remplacée.
          for (let i = 0; i < 6; i++) {
            const f = db.doc(`crm_leads/${racine || leadId}`);
            const s = await f.get();
            if (s.exists) {
              if (!s.get("email")) await f.update({ email: mail, notes: FieldValue.arrayUnion(note) });
              break;
            }
            await attendre(2500);
          }
          const creneau = lu.creneau ? { libelle: lu.creneau, texte: lu.creneauTexte || "", ymd: lu.creneauYmd || "", heure: lu.creneauHeure || "" } : null;
          if (!racine && bienvenue) await bienvenue({ leadId, lead: lu, email: mail, creneau }).catch((e) => logger.warn("Mail de bienvenue (mail laissé après la demande)", { leadId, error: e.message }));
          return void res.status(200).json({ ok: true });
        }
        const c = calcul(String(b?.creneau ?? ""));
        if (!/^[A-Za-z0-9]{10,40}$/.test(leadId) || !c) return void res.status(400).json({});
        const ref = db.doc(`ip5_leads/${leadId}`);
        // Une seule fois, dans les 2 h qui suivent la demande.
        const ok = await db.runTransaction(async (tx) => {
          const s = await tx.get(ref);
          if (!s.exists || s.get("creneau")) return null;
          const cree = s.get("createdAt")?.toMillis?.() ?? 0;
          if (!cree || Date.now() - cree > 2 * 3600000) return null;
          tx.update(ref, { creneau: c.libelle, creneauTexte: c.texte, creneauYmd: c.ymd || "", creneauHeure: c.heure || "", creneauLe: FieldValue.serverTimestamp() });
          return s.data();
        });
        if (!ok) return void res.status(200).json({ libelle: c.libelle });

        // Client qui a refait la simulation (même téléphone, moins de 3 jours) : tout va sur la 1re demande.
        const S = require("./leadsSuivi");
        let racine = "";
        try {
          racine = await S.chercherDoublon(db, leadId, ok);
        } catch (e) {
          logger.warn("Créneau : recherche de doublon impossible", { leadId, error: e.message });
        }
        const ficheId = racine || leadId;

        // Fiche Pac Pac (même identifiant ; elle peut être créée quelques secondes après la demande).
        const note = { id: Math.random().toString(36).slice(2, 10), text: `📅 Le client a choisi d'être rappelé ${c.texte}${c.heure ? " : ne pas appeler avant" : ""}.`, by: "Site", at: new Date().toISOString(), kind: "note" };
        for (let i = 0; i < 6; i++) {
          try {
            await db.doc(`crm_leads/${ficheId}`).update({ ...(c.ymd ? { rappelLe: c.ymd, "fields.rappelHeure": c.heure } : {}), "fields.creneauAppel": c.libelle, notes: FieldValue.arrayUnion(note) });
            break;
          } catch {
            await attendre(2500);
          }
        }

        // Équipe : le mail « Nouveau lead » attend le créneau (functions/index.js, notifyNewLead) et
        // l'affiche en gros. Il n'y a un mail ici que si ce mail est déjà parti sans ce créneau
        // (créneau choisi tard, ou client qui a refait la simulation) : réponse dans la même conversation.
        try {
          const base = await db.doc(`ip5_leads/${ficheId}`).get();
          const thread = base.get("notifThreadId") || "";
          if (thread && (racine || base.get("notifCreneau") !== c.libelle)) {
            const o = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
            o.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
            const gmail = google.gmail({ version: "v1", auth: o });
            const moi = GMAIL_SENDER_EMAIL.value();
            const nom = ok.name || "sans nom";
            const raw = buildRawMessage({
              to: moi,
              from: moi,
              subject: base.get("notifSujet") ? `Re: ${base.get("notifSujet")}` : `📅 Créneau choisi — ${nom}`,
              html: require("./mailEquipe").htmlCreneauApres({
                creneau: { libelle: c.libelle, texte: c.texte, ymd: c.ymd, heure: c.heure }, nom, tel: ok.phone || "",
                ficheUrl: `https://ip5energie.fr/admin?lead=${encodeURIComponent(ficheId)}`,
                icsUrl: `https://europe-west9-kachoto-7554c.cloudfunctions.net/agendaRdv?lead=${encodeURIComponent(leadId)}`,
              }),
            });
            await gmail.users.messages.send({ userId: "me", requestBody: { raw, threadId: thread } });
            if (!racine) await base.ref.update({ notifCreneau: c.libelle }).catch(() => {});
          }
        } catch (e) {
          logger.warn("Créneau d'appel : mail équipe non envoyé", { leadId, error: e.message });
        }
        res.status(200).json({ libelle: c.libelle });
      } catch (e) {
        logger.warn("choisirCreneau", { error: e.message });
        res.status(200).json({});
      }
    },
  );
  return { choisirCreneau };
};
