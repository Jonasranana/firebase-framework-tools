// ── 💬 Mails des bulles du CRM (demande de Jonas du 22/12) ──
// Quand quelqu'un écrit dans la bulle d'une fiche, un mail part à contact@ et aux personnes taguées.
// - Le bouton ouvre directement la bulle (/admin?lead=<id>&bulle=1).
// - On peut répondre au mail depuis Gmail : l'adresse de réponse est contact+bulle-<jeton>@…, qui arrive dans la
//   boîte contact@. Chaque minute, crmTeam.js y relève les réponses et les écrit dans la bulle.
// Ce fichier : fonctions pures (mise en page, message brut, lecture d'une réponse), testées dans bulleMail.test.js.
const crypto = require("node:crypto");

const NAVY = "#122f4d";
const BLEU = "#1f4b7f";
const GRIS = "#64748b";
const POLICE = "font-family:Helvetica,Arial,sans-serif;";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const prenom = (nom) => (/@/.test(String(nom)) ? "IP5" : String(nom ?? "").trim().split(/\s+/)[0] || "IP5");
const quand = (at) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(at));

const nouveauJeton = () => crypto.randomBytes(12).toString("hex");
const adresseReponse = (boite, jeton) => String(boite).replace("@", `+bulle-${jeton}@`);
const lienBulle = (site, id) => `${site}/admin?lead=${encodeURIComponent(id)}&bulle=1`;

// avant : derniers messages de la bulle [{ auteur, texte, at }], du plus ancien au plus récent.
function htmlBulle({ auteur, client, ville = "", tel = "", texte, at, tagues = [], avant = [], lien, site, repondable = true, estFiche = true }) {
  const qui = esc(prenom(auteur));
  const telPropre = String(tel).replace(/[^\d+]/g, "");
  const infos = [ville ? esc(ville) : "", telPropre ? `<a href="tel:${esc(telPropre)}" style="color:#cbd5e1; text-decoration:none;">${esc(tel)}</a>` : ""].filter(Boolean).join(" &nbsp;·&nbsp; ");
  const petit = (m) => `
          <tr><td style="${POLICE} padding:0 0 12px 0; font-size:14px; line-height:1.5; color:${GRIS};">
            <b style="color:#475569;">${esc(prenom(m.auteur))}</b> &nbsp;${esc(quand(m.at))}<br/>${esc(String(m.texte).slice(0, 220))}${String(m.texte).length > 220 ? "…" : ""}
          </td></tr>`;
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="margin:0; padding:0; background-color:#eef2f6; ${POLICE}">
<div style="display:none; max-height:0; overflow:hidden;">${esc(String(texte).slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef2f6" style="background-color:#eef2f6; padding:20px 0;">
<tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px; width:100%; background-color:#ffffff; border-radius:14px; overflow:hidden;">
  <tr>
    <td bgcolor="${NAVY}" style="background-color:${NAVY}; padding:22px 28px 24px 28px; ${POLICE}">
      <img src="${site}/images/email/logo-ip5-blanc.png" width="84" alt="IP5 Énergie" style="display:block; width:84px; height:auto;" />
      <p style="margin:18px 0 0 0; font-size:22px; font-weight:bold; line-height:1.25; color:#ffffff;">${esc(client)}</p>
      ${infos ? `<p style="margin:6px 0 0 0; font-size:14px; line-height:1.5; color:#cbd5e1;">${infos}</p>` : ""}
    </td>
  </tr>
  <tr>
    <td style="padding:24px 28px 26px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${avant.map(petit).join("")}
          <tr><td bgcolor="#f3f7fb" style="${POLICE} background-color:#f3f7fb; border-left:3px solid ${BLEU}; border-radius:0 10px 10px 0; padding:14px 18px;">
            <p style="margin:0; font-size:13px; line-height:1.4; color:${GRIS};"><b style="font-size:15px; color:${NAVY};">${qui}</b> &nbsp;${esc(quand(at))}</p>
            <p style="margin:6px 0 0 0; font-size:17px; line-height:1.5; color:#1e293b; white-space:pre-wrap;">${esc(texte)}</p>
            ${tagues.length ? `<p style="margin:10px 0 0 0; font-size:13px; line-height:1.4; color:${BLEU};">Pour ${esc(tagues.join(", "))}</p>` : ""}
          </td></tr>
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;"><tr>
        <td bgcolor="#f97316" style="background-color:#f97316; border-radius:8px;">
          <a href="${esc(lien)}" style="${POLICE} display:inline-block; padding:13px 24px; font-size:15px; font-weight:bold; color:#ffffff; text-decoration:none; border-radius:8px;">${estFiche ? "Ouvrir la bulle" : "Ouvrir dans le CRM"}</a>
        </td>
      </tr></table>
      ${repondable ? `<p style="${POLICE} margin:16px 0 0 0; font-size:14px; line-height:1.5; color:${GRIS};">Vous pouvez aussi <b style="color:#475569;">répondre à ce mail</b> : votre réponse s'affichera dans la bulle.</p>` : ""}
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

// En-tête avec accents (RFC 2047), découpé pour rester sous 75 caractères par morceau ; retire les sauts de ligne.
const entete = (s) => {
  const out = []; let bout = "";
  for (const c of String(s).replace(/[\r\n]+/g, " ")) {
    if (Buffer.byteLength(bout + c) > 42) { out.push(bout); bout = ""; }
    bout += c;
  }
  out.push(bout);
  return out.map((b) => `=?UTF-8?B?${Buffer.from(b).toString("base64")}?=`).join("\r\n ");
};

// Message brut : nom de l'auteur comme expéditeur, réponse vers la bulle, et un fil Gmail par fiche (même objet, même référence).
function mailBrut({ de, deNom, a, repondreA, objet, fil, html }) {
  return Buffer.from(
    [
      `From: ${entete(deNom)} <${de}>`,
      `To: ${a}`,
      ...(repondreA ? [`Reply-To: ${repondreA}`] : []),
      `Subject: ${entete(objet)}`,
      `References: <${fil}>`,
      `In-Reply-To: <${fil}>`,
      "X-IP5-Bulle: envoi",
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=utf-8",
      "Content-Transfer-Encoding: base64",
      "",
      Buffer.from(html).toString("base64").match(/.{1,76}/g).join("\r\n"),
    ].join("\r\n"),
  ).toString("base64url");
}

// ── Lecture d'une réponse (message Gmail API) ──
const enTetes = (msg, nom) => (msg.payload?.headers ?? []).filter((h) => h.name.toLowerCase() === nom.toLowerCase()).map((h) => h.value);
const adresses = (v) => Array.from(String(v ?? "").matchAll(/[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)).map((m) => m[0].toLowerCase());

// Jeton de la bulle, ou null si ce n'est pas une réponse (nos propres envois et les réponses automatiques sont écartés).
function jetonDe(msg) {
  if (enTetes(msg, "X-IP5-Bulle").length) return null;
  const auto = enTetes(msg, "Auto-Submitted")[0];
  if ((auto && auto.toLowerCase() !== "no") || /bulk|list|junk|auto_reply/i.test(enTetes(msg, "Precedence")[0] ?? "")) return null;
  const vers = ["To", "Cc", "Delivered-To", "X-Original-To"].flatMap((n) => enTetes(msg, n)).join(" ");
  return vers.match(/\+bulle-([0-9a-f]{24})@/i)?.[1].toLowerCase() ?? null;
}

// Expéditeur, seulement si Google a vérifié le mail (DMARC), ou s'il part de la boîte contact@ elle-même. Sinon "".
function expediteurVerifie(msg, boite) {
  const de = adresses(enTetes(msg, "From")[0]);
  if (de.length !== 1) return "";
  if ((msg.labelIds ?? []).includes("SENT")) return de[0] === String(boite).toLowerCase() ? de[0] : "";
  const auth = enTetes(msg, "Authentication-Results")[0] ?? ""; // la première est celle posée par Google à la réception
  return /^\s*mx\.google\.com;/i.test(auth) && /\bdmarc=pass\b/i.test(auth) ? de[0] : "";
}

const parties = (p, out = []) => { if (p) { out.push(p); (p.parts ?? []).forEach((x) => parties(x, out)); } return out; };
const decoder = (d) => Buffer.from(String(d ?? ""), "base64url").toString("utf8");
const ENTITES = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const htmlEnTexte = (h) =>
  h
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/\r?\n/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/?(p|div|li|tr|blockquote)\b[^>]*>/gi, "\u0001")
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]*(\u0001[ \t]*)+/g, "\n")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (t, c) => (c[0] === "#" ? String.fromCodePoint(/^#x/i.test(c) ? parseInt(c.slice(2), 16) : +c.slice(1)) : ENTITES[c.toLowerCase()] ?? t));

// Ce que la personne a vraiment écrit : sans le message cité ni la signature.
function texteReponse(msg) {
  const ps = parties(msg.payload);
  const html = decoder(ps.find((p) => p.mimeType === "text/html" && !p.filename && p.body?.data)?.body?.data);
  const brut = decoder(ps.find((p) => p.mimeType === "text/plain" && !p.filename && p.body?.data)?.body?.data);
  const coupe = html.search(/<[a-z]+[^>]*class="[^"]*gmail_(quote|signature)/i);
  let t = coupe >= 0 ? htmlEnTexte(html.slice(0, coupe)) : brut || htmlEnTexte(html);
  for (const re of [
    /^[ \t]*(Le|On)\s(?=[^\n]*\d)[^\n]{5,200}(\n[^\n]{0,200}){0,2}?(a\s+écrit|wrote)\s*:/m,
    /^[ \t]*-{2,}\s*(Original Message|Message d'origine|Message transféré|Forwarded message)/im,
    /^[ \t]*_{10,}/m,
    /^[ \t]*(De|From)\s*:.*@/m,
    /^>/m,
    /^-- ?$/m,
    /^[ \t]*(Envoyé (de|depuis|à partir)|Sent from|Télécharger Outlook)\b/im,
  ]) {
    const i = t.replace(/\r/g, "").search(re);
    if (i >= 0) t = t.replace(/\r/g, "").slice(0, i);
  }
  t = t.replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 3900);
  const pj = ps.filter((p) => p.filename && !/inline/i.test((p.headers ?? []).find((h) => /^content-disposition$/i.test(h.name))?.value ?? "")).length;
  return [t, pj ? `📎 ${pj} fichier${pj > 1 ? "s" : ""} joint${pj > 1 ? "s" : ""} au mail, à voir dans la boîte contact@` : ""].filter(Boolean).join("\n");
}

module.exports = { prenom, nouveauJeton, adresseReponse, lienBulle, htmlBulle, mailBrut, jetonDe, expediteurVerifie, texteReponse, enTetes };
