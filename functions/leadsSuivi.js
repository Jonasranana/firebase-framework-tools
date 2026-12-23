// ─────────────────────────────────────────────────────────────────────────
// Suivi d'un nouveau lead du site (demande de Jonas du 21/12) :
//  - un client qui refait la simulation (même téléphone, moins de 3 jours) n'est
//    plus un 2e lead : pas de 2e mail « Nouveau lead », pas de 2e fiche, pas de
//    2e mail de bienvenue ; une réponse dans la conversation du 1er mail ;
//  - le créneau d'appel choisi par le client est dans le mail « Nouveau lead »
//    (en gros, « ne pas appeler avant »), avec un bouton « Ajouter à l'agenda ».
// Les fonctions pures sont testées par leadsSuivi.test.js.
// ─────────────────────────────────────────────────────────────────────────
const TROIS_JOURS = 3 * 86400000;

// « +33 6 48 25 39 01 », « 0648253901 » → « 648253901 » (9 derniers chiffres).
function telNorm(raw) {
  const d = String(raw ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : "";
}

const ms = (t) => (t && typeof t.toMillis === "function" ? t.toMillis() : t ? new Date(t).getTime() || 0 : 0);

// Parmi des demandes déjà reçues, la première du même client (même téléphone), arrivée
// avant celle-ci et depuis moins de 3 jours. Renvoie son identifiant (la « racine »).
function trouverDoublon(leadId, data, autres, maintenant = Date.now()) {
  const tel = telNorm(data?.phone);
  if (!tel) return "";
  const t0 = ms(data?.createdAt) || maintenant;
  const candidats = autres
    .filter((a) => a.id !== leadId && telNorm(a.data?.phone) === tel)
    .map((a) => ({ id: a.data?.doublonDe || a.id, t: ms(a.data?.createdAt) }))
    .filter((a) => a.t && (a.t < t0 || (a.t === t0 && a.id < leadId)) && t0 - a.t < TROIS_JOURS)
    .sort((a, b) => a.t - b.t);
  return candidats.length ? candidats[0].id : "";
}

async function chercherDoublon(db, leadId, data) {
  const depuis = new Date(Date.now() - TROIS_JOURS - 3600000);
  const snap = await db.collection("ip5_leads").where("createdAt", ">=", depuis).select("phone", "createdAt", "doublonDe").get();
  return trouverDoublon(leadId, data, snap.docs.map((d) => ({ id: d.id, data: d.data() })));
}

// Attend que le client choisisse son créneau sur l'écran « Merci » (au plus `maxMs`).
async function attendreCreneau(ref, maxMs = 120000, pas = 10000) {
  const fin = Date.now() + maxMs;
  for (;;) {
    const s = await ref.get();
    if (s.get("creneau")) return { libelle: s.get("creneau"), texte: s.get("creneauTexte") || "", ymd: s.get("creneauYmd") || "", heure: s.get("creneauHeure") || "" };
    if (Date.now() >= fin) return null;
    await new Promise((r) => setTimeout(r, pas));
  }
}

// Lien « Ajouter à mon agenda » (Google Agenda, rendez-vous de 15 minutes, heure de Paris).
function lienAgenda({ ymd, heure, nom = "", tel = "", ficheUrl = "" }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "") || !/^\d{2}:\d{2}$/.test(heure || "")) return "";
  const [h, m] = heure.split(":").map(Number);
  const fin = h * 60 + m + 15;
  const d = ymd.replace(/-/g, "");
  const hhmm = (x) => `${String(Math.floor(x / 60)).padStart(2, "0")}${String(x % 60).padStart(2, "0")}00`;
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: `📞 Appeler ${nom || "le client"} (lead IP5)`,
    dates: `${d}T${hhmm(h * 60 + m)}/${d}T${hhmm(fin)}`,
    ctz: "Europe/Paris",
    details: [`Rendez-vous téléphonique choisi par le client sur le site.`, tel && `Téléphone : ${tel}`, ficheUrl && `Fiche : ${ficheUrl}`].filter(Boolean).join("\n"),
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

// Un seul bouton « Ajouter à l'agenda » : appareil Apple → fichier de rendez-vous (Calendrier), sinon → Google Agenda.
function agendaPour(userAgent, rdv) {
  if (!/iPhone|iPad|iPod|Macintosh/i.test(String(userAgent ?? ""))) {
    const url = lienAgenda(rdv);
    if (url) return { url };
  }
  const ics = icsRdv(rdv);
  return ics ? { ics } : null;
}

// Heure de Paris → instant UTC (gère l'heure d'été).
function parisVersUtc(ymd, heure) {
  const [y, mo, d] = ymd.split("-").map(Number);
  const [h, mi] = heure.split(":").map(Number);
  const local = Date.UTC(y, mo - 1, d, h, mi);
  let t = local;
  for (let i = 0; i < 2; i++) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    const vu = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    t += local - vu;
  }
  return new Date(t);
}

// Fichier de rendez-vous (.ics) : un appui sur iPhone propose « Ajouter au calendrier »
// (marche aussi avec Outlook et la plupart des agendas). Rappel 10 min avant.
function icsRdv({ ymd, heure, nom = "", tel = "", ficheUrl = "", uid = "" }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd || "") || !/^\d{2}:\d{2}$/.test(heure || "")) return "";
  const debut = parisVersUtc(ymd, heure);
  const fin = new Date(debut.getTime() + 15 * 60000);
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const e = (t) => String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const details = [`Rendez-vous téléphonique choisi par le client sur le site.`, tel && `Téléphone : ${tel}`, ficheUrl && `Fiche : ${ficheUrl}`].filter(Boolean).join("\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IP5 Energie//Rendez-vous//FR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e(uid || `${ymd}-${heure}`)}@ip5energie.fr`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(debut)}`,
    `DTEND:${f(fin)}`,
    `SUMMARY:${e(`Appeler ${nom || "le client"} (lead IP5)`)}`,
    `DESCRIPTION:${e(details)}`,
    ...(tel ? [`LOCATION:${e(tel)}`] : []),
    "BEGIN:VALARM",
    "TRIGGER:-PT10M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${e(`Appeler ${nom || "le client"}`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

module.exports = { agendaPour, parisVersUtc, icsRdv, telNorm, trouverDoublon, chercherDoublon, attendreCreneau, lienAgenda, TROIS_JOURS };
