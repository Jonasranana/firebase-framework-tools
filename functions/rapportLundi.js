const { estActif } = require("./automatismes");
// ─────────────────────────────────────────────────────────────────────────
// Rapport du lundi matin (pour Jonas seulement) : les chiffres de la semaine passée
// (lundi → dimanche) en un mail : leads reçus, pub Meta, appels, propositions, signés,
// raisons de perte, ce qui attend, et l'activité de chacun.
// Envoyé chaque lundi vers 8 h (Paris) à jonassitbon8@gmail.com.
// Activé le 28/11/2026 par Jonas (« Active »). ACTIF = false pour couper.
// ─────────────────────────────────────────────────────────────────────────
const ACTIF = true;
const DESTINATAIRE = "jonassitbon8@gmail.com";

module.exports = ({ db, logger, onSchedule, google, buildRawMessage, buildBrandedEmailShell, escapeHtmlText, secrets }) => {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL } = secrets;
  const J = 86400000;
  const ms = (v) => (v?.toMillis ? v.toMillis() : Date.parse(String(v ?? "")) || 0);

  async function libelles() {
    const out = {};
    try {
      const cfg = (await db.doc("crm_boards/leads_columns").get()).data()?.config ?? {};
      const visit = (v) => {
        if (Array.isArray(v)) for (const o of v) { if (o && typeof o === "object" && o.key && o.label) out[o.key] = o.label; visit(o); }
        else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x);
      };
      visit(cfg);
    } catch {
      /* noms d'origine */
    }
    return out;
  }

  // Lundi 0 h (heure de Paris, approximée en UTC+1) de la semaine écoulée.
  function semainePassee(now = Date.now()) {
    const d = new Date(now + 3600000);
    const jour = (d.getUTCDay() + 6) % 7; // 0 = lundi
    const lundiCourant = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - jour * J - 3600000;
    return { de: lundiCourant - 7 * J, a: lundiCourant };
  }

  // Calcule les chiffres (fonction pure, testable sans base).
  function calculer({ leads, jours, depenses, noms, de, a }) {
    const lab = (k) => String(noms[k] ?? k ?? "");
    const dans = (t) => t >= de && t < a;
    const metaSrc = (l) => /^(landing-pac-meta|simulateur-landing|formulaire-facebook)/.test(String(l.source ?? "")) && String(l.fields?.pubSource ?? "").toLowerCase() !== "parrainage";
    const actifs = leads.filter((l) => !l.deletedAt && (l.board ?? "leads") === "leads");
    const recus = actifs.filter((l) => dans(ms(l.createdAt)));
    const notesSemaine = actifs.flatMap((l) => (l.notes ?? []).filter((n) => /@/.test(n?.by ?? "") && dans(Date.parse(n.at))).map((n) => ({ l, n })));
    const versStatut = (re) => new Set(notesSemaine.filter(({ n }) => n.kind === "statut" && re.test(String(n.text ?? "").split("→").pop() ?? "")).map(({ l }) => l.id)).size;
    const pub = jours.filter((j) => j.canal !== "autre" && dans(Date.parse(`${j.jour}T12:00:00Z`))).reduce((x, j) => x + (j.depense || 0), 0) +
      depenses.filter((d) => dans(Date.parse(`${d.du}T12:00:00Z`))).reduce((x, d) => x + (d.montant || 0), 0) * (jours.length ? 0 : 1);
    const leadsMeta = jours.filter((j) => j.canal !== "autre" && dans(Date.parse(`${j.jour}T12:00:00Z`))).reduce((x, j) => x + (j.leads || 0), 0);
    const parPersonne = {};
    for (const { n } of notesSemaine) {
      const p = String(n.by).toLowerCase();
      parPersonne[p] = parPersonne[p] ?? { actions: 0, nrp: 0, interesses: 0, propals: 0 };
      parPersonne[p].actions++;
      const vers = String(n.text ?? "").split("→").pop() ?? "";
      if (n.kind === "statut" && /nrp/i.test(vers)) parPersonne[p].nrp++;
      if (n.kind === "statut" && /int[ée]ress|rdv/i.test(vers)) parPersonne[p].interesses++;
      if (n.kind === "statut" && /propal|proposition/i.test(vers)) parPersonne[p].propals++;
    }
    const raisons = {};
    for (const l of actifs) {
      const r = String(l.fields?.raisonPerte ?? "").trim();
      if (r && dans(ms(l.statusChangedAt))) raisons[r.startsWith("Autre") ? "Autre" : r] = (raisons[r.startsWith("Autre") ? "Autre" : r] ?? 0) + 1;
    }
    const pasAppeles = actifs.filter((l) => ms(l.createdAt) > Date.now() - 3 * J && (!l.status || l.status === "nouveau_lead" || l.status === "a_appeler") && !(l.notes ?? []).some((n) => /@/.test(n?.by ?? ""))).length;
    return {
      recus: recus.length,
      recusMeta: recus.filter(metaSrc).length,
      recusParrainage: recus.filter((l) => String(l.fields?.pubSource ?? "").toLowerCase() === "parrainage").length,
      creneaux: recus.filter((l) => l.fields?.creneauAppel).length,
      pub: Math.round(pub),
      leadsMeta,
      cpl: leadsMeta ? Math.round(pub / leadsMeta) : null,
      nrp: versStatut(/nrp/i),
      interesses: versStatut(/int[ée]ress|rdv/i),
      propals: versStatut(/propal|proposition/i),
      signes: new Set(notesSemaine.filter(({ n }) => n.kind === "statut" && /sign/i.test(String(n.text ?? "").split("→").pop() ?? "")).map(({ l }) => l.id)).size,
      installes: new Set(notesSemaine.filter(({ n }) => n.kind === "statut" && /install/i.test(String(n.text ?? "").split("→").pop() ?? "")).map(({ l }) => l.id)).size,
      raisons: Object.entries(raisons).sort((x, y) => y[1] - x[1]).slice(0, 4),
      pasAppeles,
      parPersonne: Object.entries(parPersonne).sort((x, y) => y[1].actions - x[1].actions),
      lab,
    };
  }

  function html(c, de, a) {
    const d = (t) => new Date(t + 3600000).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
    const tuile = (t, v, s = "") => `<td style="padding:10px 12px;background:#f3f6fb;border-radius:10px;"><div style="font-size:12px;color:#6b7280;">${t}</div><div style="font-size:22px;font-weight:bold;color:#173a5e;">${v}</div>${s ? `<div style="font-size:11px;color:#6b7280;">${s}</div>` : ""}</td>`;
    const nom = (e) => ({ "jonassitbon8@gmail.com": "Jonas", "alexis.sitbon@gmail.com": "Alexis", "carol.sitbon05@gmail.com": "Carole", "mebarouk2012@gmail.com": "Mebarek" })[e] ?? e.split("@")[0];
    return buildBrandedEmailShell({
      bodyHtml: `
      <p style="margin:0 0 4px 0;font-size:18px;font-weight:bold;">📊 Ta semaine IP5 Énergie</p>
      <p style="margin:0 0 14px 0;color:#6b7280;font-size:13px;">Du lundi ${d(de)} au dimanche ${d(a - J)}</p>
      <table role="presentation" cellspacing="6" style="width:100%;border-collapse:separate;">
        <tr>${tuile("Leads reçus", c.recus, `dont ${c.recusMeta} des pubs Meta${c.recusParrainage ? ` · ${c.recusParrainage} parrainage` : ""}`)}${tuile("Pub Meta", `${c.pub.toLocaleString("fr-FR")} €`, c.cpl !== null ? `${c.cpl} € par lead (selon Meta)` : "export Meta non importé")}</tr>
        <tr>${tuile("Intéressés / RDV", c.interesses)}${tuile("Propositions envoyées", c.propals)}</tr>
        <tr>${tuile("✅ Signés", c.signes, c.installes ? `${c.installes} installé${c.installes > 1 ? "s" : ""}` : "")}${tuile("NRP", c.nrp, "leads passés en NRP")}</tr>
      </table>
      ${c.pasAppeles ? `<p style="margin:14px 0 0 0;padding:10px 12px;background:#fef2f2;border-left:4px solid #dc2626;color:#991b1b;font-size:14px;">📞 <b>${c.pasAppeles} lead${c.pasAppeles > 1 ? "s" : ""} pas encore appelé${c.pasAppeles > 1 ? "s" : ""}</b> en ce moment.</p>` : ""}
      ${c.creneaux ? `<p style="margin:8px 0 0 0;font-size:13px;color:#374151;">📅 ${c.creneaux} client${c.creneaux > 1 ? "s ont choisi leur" : " a choisi son"} créneau d'appel sur le site.</p>` : ""}
      ${c.raisons.length ? `<p style="margin:16px 0 6px 0;font-weight:bold;">❌ Pourquoi on a perdu des leads</p><p style="margin:0;font-size:14px;color:#374151;">${c.raisons.map(([r, n]) => `${escapeHtmlText(r)} : <b>${n}</b>`).join(" · ")}</p>` : ""}
      ${c.parPersonne.length ? `<p style="margin:16px 0 6px 0;font-weight:bold;">👥 Qui a fait quoi</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;"><tr style="color:#6b7280;text-align:left;"><th style="padding:4px 6px;">Personne</th><th style="padding:4px 6px;">Actions</th><th style="padding:4px 6px;">Intéressés</th><th style="padding:4px 6px;">Propals</th><th style="padding:4px 6px;">NRP</th></tr>
      ${c.parPersonne.map(([e, p]) => `<tr style="border-top:1px solid #e5e7eb;"><td style="padding:5px 6px;font-weight:bold;">${escapeHtmlText(nom(e))}</td><td style="padding:5px 6px;">${p.actions}</td><td style="padding:5px 6px;">${p.interesses}</td><td style="padding:5px 6px;">${p.propals}</td><td style="padding:5px 6px;">${p.nrp}</td></tr>`).join("")}</table>` : ""}
      <p style="margin:18px 0 0 0;"><a href="https://ip5energie.fr/admin#renta" style="display:inline-block;background:#173a5e;color:#fff;text-decoration:none;padding:10px 18px;border-radius:999px;font-weight:bold;font-size:13px;">Ouvrir Pub Meta</a></p>`,
    });
  }

  async function envoyer(now = Date.now()) {
    const { de, a } = semainePassee(now);
    const [leadsSnap, joursSnap, depSnap, noms] = await Promise.all([db.collection("crm_leads").get(), db.collection("crm_meta_jours").get(), db.collection("crm_meta_depenses").get(), libelles()]);
    const c = calculer({ leads: leadsSnap.docs.map((x) => ({ id: x.id, ...x.data() })), jours: joursSnap.docs.map((x) => x.data()), depenses: depSnap.docs.map((x) => x.data()), noms, de, a });
    const o = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    o.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    const gmail = google.gmail({ version: "v1", auth: o });
    const raw = buildRawMessage({ to: DESTINATAIRE, from: GMAIL_SENDER_EMAIL.value(), subject: `📊 Ta semaine IP5 : ${c.recus} leads, ${c.signes} signé${c.signes > 1 ? "s" : ""}`, html: html(c, de, a) });
    await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
    logger.info("Rapport du lundi envoyé", { recus: c.recus, signes: c.signes });
  }

  const rapportLundi = onSchedule(
    { schedule: "7 8 * * 1", timeZone: "Europe/Paris", region: "europe-west9", secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL], timeoutSeconds: 120 },
    async () => {
      if (!(await estActif(db, "rapportLundi", ACTIF))) return;
      await envoyer();
    },
  );
  // ── Brief commercial du jour (functions/prioritesJour.js) : contact@ip5energie.com, chaque jour à 10 h (Paris). ──
  // Un seul mail par jour : crm_priorites_jour/<date> sert de verrou ; si un envoi a été interrompu juste après
  // l'acceptation par Gmail, la reprise cherche la référence du jour dans Gmail avant de renvoyer.
  // BRIEF_ACTIF = false pour couper l'envoi.
  const BRIEF_ACTIF = true; // activé le 30/11/2026 par Jonas (« go brief »)
  const BRIEF_A = "contact@ip5energie.com";
  const { priorites, render, dateParis } = require("./prioritesJour");
  async function envoyerBrief(now = Date.now()) {
    const date = dateParis(now);
    const ref = db.doc(`crm_priorites_jour/${date}`);
    let refMail = `IP5PRIO${date.replace(/-/g, "")}`;
    const etat = await db.runTransaction(async (tx) => {
      const s = (await tx.get(ref)).data();
      if (s?.etat === "envoye") return null;
      if (s?.etat === "envoi" && now - (s.debut ?? 0) < 10 * 60000) return null; // un autre envoi est en cours
      // « a_renvoyer » (posé à la main, sur demande de Jonas) : nouvel envoi du jour, avec une nouvelle référence.
      const version = (s?.version ?? 1) + (s?.etat === "a_renvoyer" ? 1 : 0);
      tx.set(ref, { etat: "envoi", date, debut: now, version, tentatives: (s?.tentatives ?? 0) + 1 }, { merge: true });
      return { reprise: !!s && s.etat !== "a_renvoyer", version };
    });
    if (!etat) return;
    if (etat.version > 1) refMail += `V${etat.version}`;
    const o = new google.auth.OAuth2(GMAIL_CLIENT_ID.value(), GMAIL_CLIENT_SECRET.value());
    o.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN.value() });
    const gmail = google.gmail({ version: "v1", auth: o });
    if (etat.reprise) {
      const deja = await gmail.users.messages.list({ userId: "me", q: `"${refMail}" newer_than:2d`, maxResults: 1, includeSpamTrash: true });
      if ((deja.data?.messages ?? []).length) {
        await ref.update({ etat: "envoye", retrouveDansGmail: true });
        return;
      }
    }
    const [snap, noms, optSnap] = await Promise.all([db.collection("crm_leads").get(), libelles(), db.collection("email_optouts").select().get()]);
    const res = priorites(snap.docs.map((d) => ({ ...d.data(), id: d.id })), noms, now, new Set(optSnap.docs.map((d) => d.id)));
    const total = Object.values(res.sections).reduce((x, l) => x + l.length, 0);
    const raw = buildRawMessage({ to: BRIEF_A, from: GMAIL_SENDER_EMAIL.value(), subject: `☀️ IP5 · Les appels du jour (${date.slice(8, 10)}/${date.slice(5, 7)})`, html: render(res, escapeHtmlText, refMail) });
    try {
      const r = await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
      await ref.update({ etat: "envoye", messageId: r.data?.id ?? "", clients: total, envoyeLe: new Date().toISOString() });
      logger.info("Brief du jour envoyé", { date, clients: total });
    } catch (e) {
      await ref.update({ etat: "echec", erreur: String(e?.message ?? e).slice(0, 300) });
      throw e;
    }
  }
  const prioritesCommerciales = onSchedule(
    { schedule: "0 10 * * *", timeZone: "Europe/Paris", region: "europe-west9", timeoutSeconds: 180, retryCount: 2, memory: "512MiB",
      secrets: [GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, GMAIL_SENDER_EMAIL] },
    async () => {
      if (!(await estActif(db, "prioritesCommerciales", BRIEF_ACTIF))) return;
      await envoyerBrief();
    },
  );
  const out = { rapportLundi, prioritesCommerciales };
  // Outils de test (non exportés vers Firebase : propriété non énumérable).
  Object.defineProperty(out, "_rapport", { value: { calculer, html, semainePassee }, enumerable: false });
  return out;
};
