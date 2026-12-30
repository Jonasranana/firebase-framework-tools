import { signalerNote } from "@/lib/whatsapp";
import { aParis, CRM_LEADS_COLLECTION, LEAD_STATUSES, statusInfo, type Lead, type LeadNote, type LeadStatus } from "@/lib/crm";
import { crmFirestore } from "@/lib/crmDb";
import { markRappelsVus } from "@/lib/crmNotifs";
import { estEngage, rappelDu } from "@/lib/fileAppel";
import { groupesDe } from "@/lib/ficheClient";
import { aFamilles, famillesDe, nomFamille, rangerDans } from "@/lib/familles";
import { nomCourt, nomEtiquette } from "@/lib/etiquetteTel";
import type { Mot } from "@/lib/motsWhatsApp";
import { RAPPEL_HEURE_KEY, ymdOf } from "@/lib/rappel";
import { dire, vibrer } from "@/lib/telephone";
import { newId, patchLead, rappelNote } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// Ce qu'on fait d'un geste dans l'appli : changer l'étiquette, poser un rappel, noter le résultat d'un appel.
// Chaque geste est enregistré comme dans le tableau (même trace dans la discussion) et peut être annulé.
// ─────────────────────────────────────────────────────────────────────────
export type Moment = { d: string; h: string };
/** De quoi revenir en arrière : la fiche d'avant, et les lignes ajoutées à la discussion. */
export type Retour = { avant: Lead; notes: LeadNote[]; /** Autres cases changées, à remettre si on annule. */ cases?: string[] };

export const heureDuRappel = (l: Lead) => l.fields[RAPPEL_HEURE_KEY] ?? "";

async function enregistrer(l: Lead, c: { status?: string; group?: string; /** Le nom à écrire quand on range dans l'un des 6 groupes. */ range?: { de: string; vers: string; fields: Record<string, string> }; rappel?: Moment; note?: string }, email: string, suite?: Retour): Promise<Retour> {
  const { m } = await crmFirestore();
  const patch: Record<string, unknown> = {};
  const notes: LeadNote[] = [];
  const ligne = (text: string) => notes.push({ id: newId(), text, by: email, at: new Date().toISOString(), kind: "statut" });
  if (c.note) ligne(c.note);
  if (c.status) {
    patch.status = c.status;
    ligne(`${statusInfo(l.status).label} → ${statusInfo(c.status).label}`);
  }
  if (c.group && c.range) {
    if (c.group !== l.group) patch.group = c.group;
    for (const [k, v] of Object.entries(c.range.fields)) patch[`fields.${k}`] = v;
    ligne(`Groupe : ${c.range.de} → ${c.range.vers}`);
  } else if (c.group) {
    const g = groupesDe(l.board || "leads");
    const titre = (id: string) => (g.find((x) => x.id === id) ?? g[0])?.title ?? id;
    patch.group = c.group;
    ligne(`Groupe : ${titre(l.group)} → ${titre(c.group)}`);
  }
  if (c.rappel && (c.rappel.d !== l.rappelLe || c.rappel.h !== heureDuRappel(l))) {
    patch.rappelLe = c.rappel.d;
    patch[`fields.${RAPPEL_HEURE_KEY}`] = c.rappel.d ? c.rappel.h : "";
    // L'appel vient d'être fait : son rappel est terminé, sans ligne en plus.
    if (c.rappel.d || !(c.status || c.note)) notes.push(rappelNote(c.rappel.d, c.rappel.h, email));
  }
  if (notes.length || Object.keys(patch).length) await patchLead(l.id, email, notes.length ? { ...patch, notes: m.arrayUnion(...notes) } : patch);
  return { avant: suite?.avant ?? l, notes: [...(suite?.notes ?? []), ...notes], ...(c.range ? { cases: Object.keys(c.range.fields) } : {}) };
}

async function remettre({ avant, notes, cases }: Retour, email: string) {
  const { m, db } = await crmFirestore();
  const ref = m.doc(db, CRM_LEADS_COLLECTION, avant.id);
  const signe = { updatedAt: m.serverTimestamp(), updatedBy: email };
  await m.updateDoc(ref, {
    status: avant.status,
    group: avant.group,
    ...Object.fromEntries((cases ?? []).map((k) => [`fields.${k}`, avant.fields[k] ?? ""])),
    rappelLe: avant.rappelLe,
    [`fields.${RAPPEL_HEURE_KEY}`]: heureDuRappel(avant),
    statusChangedAt: avant.statusChangedAt ? m.Timestamp.fromDate(new Date(avant.statusChangedAt)) : m.deleteField(),
    ...(notes.length ? { notes: m.arrayRemove(...notes) } : {}),
    ...signe,
  });
  // Un automatisme (« Client Perdu » → « Pas éligibles ») a pu ranger la fiche entre-temps : on la remet dans son groupe.
  setTimeout(async () => {
    const d = (await m.getDoc(ref).catch(() => null))?.data();
    if (d && d.status === avant.status && d.group !== avant.group) m.updateDoc(ref, { group: avant.group, ...signe }).catch(() => {});
  }, 9000);
}

const rate = () => dire("Pas enregistré. Vérifiez la connexion et réessayez.");
const direAnnulable = (t: string, r: Retour, email: string) => dire(t, () => void remettre(r, email).then(() => dire("C'est annulé"), rate));

const jourPhrase = (d: string) => {
  const n = Math.round((Date.parse(`${d}T12:00:00`) - Date.parse(`${ymdOf(aParis())}T12:00:00`)) / 86400000);
  return n === 0 ? "aujourd'hui" : n === 1 ? "demain" : new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
};
export const phraseMoment = ({ d, h }: Moment) => `${jourPhrase(d)}${h ? ` à ${h}` : ""}`;

export async function poserEtiquette(l: Lead, status: string, email: string) {
  if (status === l.status) return;
  vibrer();
  try {
    direAnnulable(`Étiquette : ${nomEtiquette(statusInfo(status).label) || "aucune"}`, await enregistrer(l, { status }, email), email);
  } catch {
    rate();
  }
}

/** Range le client dans un autre groupe. L'étiquette ne change pas. */
export async function poserGroupe(l: Lead, group: string, email: string) {
  const tous = groupesDe(l.board || "leads");
  // Clients : l'un des 6 groupes. Les autres tableaux gardent leurs groupes à eux.
  if (aFamilles(l.board)) {
    const r = rangerDans(l, group, tous);
    if (!r) return;
    vibrer();
    try {
      const vers = nomCourt(famillesDe(tous).find((g) => g.id === group)?.title ?? "");
      direAnnulable(`Rangé dans ${vers}`, await enregistrer(l, { group: r.group || group, status: r.status, range: { de: nomFamille(l, tous).nom, vers, fields: r.fields } }, email), email);
    } catch {
      rate();
    }
    return;
  }
  if (group === l.group) return;
  vibrer();
  try {
    const titre = groupesDe(l.board || "leads").find((g) => g.id === group)?.title ?? "";
    direAnnulable(`Rangé dans ${nomCourt(titre)}`, await enregistrer(l, { group }, email), email);
  } catch {
    rate();
  }
}

export async function poserRappel(l: Lead, rappel: Moment, email: string, suite?: Retour) {
  vibrer();
  try {
    direAnnulable(rappel.d ? `Rappel ${phraseMoment(rappel)}` : "Rappel enlevé", await enregistrer(l, { rappel }, email, suite), email);
  } catch {
    rate();
  }
}

let moi = "";
export const poserMoi = (email: string) => void (moi = email);
/** « Rappelé » : le rappel est terminé, une ligne le dit dans la discussion. L'étiquette ne change pas. */
export async function rappelFait(l: Lead) {
  vibrer(14);
  try {
    // Reprogrammé plus tard entre-temps : ce nouveau rappel reste.
    if (rappelDu(l)) direAnnulable("Rappelé, c'est noté", await enregistrer(l, { rappel: { d: "", h: "" }, note: "📞 Appel : client rappelé" }, moi), moi);
    markRappelsVus(l.id);
  } catch {
    rate();
  }
}

// ── Après l'appel ──
export type Resultat = "oui" | "pasrep" | "rappeler" | "non";
const visible = (k: string) => LEAD_STATUSES.some((s) => s.key === k && !(s as { off?: boolean }).off);
const PERDU = /perdu|pas int[ée]ress|pas [ée]ligible|pas bon/i;
/** Étiquette posée par chaque réponse ; vide : le client garde la sienne (un dossier qui avance ne redevient pas « NRP »). */
export function etiquetteApres(l: Lead, r: Resultat): string {
  if (r === "non") return visible("pas_interesse") ? "pas_interesse" : LEAD_STATUSES.find((s) => !(s as { off?: boolean }).off && PERDU.test(s.label))?.key ?? "pas_interesse";
  if (estEngage(l)) return "";
  if (r === "pasrep") return l.status === "nrp" || l.status === "nrp2" ? "nrp2" : "nrp";
  return r === "oui" ? "interesse" : "rappel_demande";
}

/** Enregistre la réponse. Rend de quoi annuler (et enchaîner sur « Quand rappeler ? »), ou rien si ça a échoué. */
export async function noterResultat(l: Lead, r: Resultat, email: string): Promise<Retour | null> {
  vibrer();
  const status = etiquetteApres(l, r);
  // Pas de réponse sur un dossier engagé : on réessaie demain. Sinon la file d'appel ramène le NRP toute seule
  // (4 h après le premier, 24 h après le deuxième), et le SMS « choisissez un créneau » peut partir.
  const demain = aParis(Date.now() + 86400000);
  const rappel: Moment | undefined = r === "pasrep" && !status ? { d: ymdOf(demain), h: "10:00" } : r === "rappeler" ? undefined : { d: "", h: "" };
  try {
    const retour = await enregistrer(l, { status, rappel, note: status ? "" : `📞 Appel : ${r === "pasrep" ? "pas de réponse" : r === "rappeler" ? "à rappeler" : "client joint"}` }, email);
    if (r !== "rappeler") markRappelsVus(l.id);
    if (r === "pasrep") direAnnulable(rappel?.d ? `Rappel ${phraseMoment(rappel)}` : `${nomEtiquette(statusInfo(status).label)} : il reviendra dans la liste`, retour, email);
    else if (r === "non") direAnnulable(`Étiquette : ${nomEtiquette(statusInfo(status).label)}`, retour, email);
    return retour;
  } catch {
    rate();
    return null;
  }
}

/** Un commentaire écrit pendant une série d'appels. */
export async function ajouterNote(l: Lead, text: string, email: string) {
  try {
    const { m } = await crmFirestore();
    await patchLead(l.id, email, { notes: m.arrayUnion({ id: newId(), text, by: email, at: new Date().toISOString(), kind: "note" } satisfies LeadNote) });
  } catch {
    rate();
  }
}

/** Un mot WhatsApp vient d'être ouvert : une ligne dans la discussion (la demande d'avis ne part ainsi qu'une fois). */
export async function noterMot(l: Lead, mot: Pick<Mot, "trace">, email: string) {
  signalerNote(l.id);
  try {
    const { m } = await crmFirestore();
    await patchLead(l.id, email, { notes: m.arrayUnion({ id: newId(), text: mot.trace, by: email, at: new Date().toISOString(), kind: "message" } satisfies LeadNote) });
  } catch (e) {
    console.error(e);
  }
}
export const estStatut = (k: string): k is LeadStatus => LEAD_STATUSES.some((s) => s.key === k);

/** « C'est fait » de Ma journée, quand ce n'est pas un appel (devis demandé, papiers demandés…) : une ligne dans l'historique. */
export async function tacheFaite(l: Lead, note: string, email: string) {
  vibrer(14);
  try {
    direAnnulable("C'est noté dans la fiche", await enregistrer(l, { note }, email), email);
  } catch {
    rate();
  }
}
