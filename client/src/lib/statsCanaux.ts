// ─────────────────────────────────────────────────────────────────────────
// « Landing ou formulaire : qui décroche, qui va jusqu'au devis » (page Pub Meta).
// Pour chaque canal (landing du site, demande pas finie, formulaire Facebook) et les leads arrivés
// sur la période : appelés, ont décroché, NRP seulement, pas bons, intéressés, propositions, signés.
// « A décroché » = au moins une étiquette posée par quelqu'un qui suppose une conversation
// (tout sauf À appeler / Nouveau lead / NRP / Mauvais numéro).
// Même calcul que l'analyse du 30/11 demandée par Alexis et Jonas.
// ─────────────────────────────────────────────────────────────────────────
import { statusInfo, type Lead } from "@/lib/crm";

export type StatCanal = { canal: string; leads: number; jamaisAppeles: number; appeles: number; repondu: number; nrpSeulement: number; pasBons: number; interesses: number; propals: number; signes: number };

const sans = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const PAS_REPONDU = /^(nrp|nrp 2|lead nrp|a appeler|nouveau lead|mauvais numero|whattapp envoye|🔁 a rappeler \(nrp\)|vide|)$/;
const PROPAL = /propal|proposition|sign|devis en signature|mandat|audit|pose programmee/;

export const CANAUX_STATS = ["Landing du site", "Formulaire Facebook", "Site (demande pas finie)"] as const;

export function canalStats(l: Lead): (typeof CANAUX_STATS)[number] | null {
  const s = String(l.source ?? "");
  if (/^formulaire-facebook/.test(s)) return "Formulaire Facebook";
  if (/^site \(incomplet\)/i.test(s) && !/whatsapp|reactivation/i.test(s)) return "Site (demande pas finie)";
  if (/^(landing-pac-meta|simulateur-landing)/.test(s)) return "Landing du site";
  return null;
}

export function statsCanaux(leads: Lead[], from: number, to: number, etapeLabel: (v: string) => string = (v) => v): StatCanal[] {
  const out = new Map<string, StatCanal>(CANAUX_STATS.map((c) => [c, { canal: c, leads: 0, jamaisAppeles: 0, appeles: 0, repondu: 0, nrpSeulement: 0, pasBons: 0, interesses: 0, propals: 0, signes: 0 }]));
  for (const l of leads) {
    if (l.deletedAt || (l.board || "leads") !== "leads") continue;
    const c = canalStats(l);
    const t = Date.parse(l.createdAt);
    if (!c || !(t >= from && t < to)) continue;
    const r = out.get(c)!;
    r.leads++;
    const hum = (l.notes ?? []).filter((n) => n?.kind === "statut" && /@/.test(String(n.by ?? "")) && /→/.test(String(n.text ?? "")) && !/^(Groupe|Attribué|Rangement|Importé|Restauration|🔔|🔕)/.test(String(n.text ?? "")));
    const actuel = sans(statusInfo(l.status).label).replace(/^🆕\s*/, "");
    const etats = [actuel, ...hum.map((n) => sans(String(n.text).split("→").pop()).trim().replace(/^🆕\s*/, ""))];
    if (!hum.length && /^(a appeler|nouveau lead|vide|)$/.test(actuel)) { r.jamaisAppeles++; continue; }
    r.appeles++;
    if (etats.some((e) => !PAS_REPONDU.test(e))) r.repondu++;
    else r.nrpSeulement++;
    if (etats.some((e) => /pas bon|pas eligible|pas interesse|pas adapte|ne donne pas suite/.test(e))) r.pasBons++;
    if (etats.some((e) => /interesse|qualifie|rdv|rappel demande|me rappel/.test(e) && !/pas interesse/.test(e))) r.interesses++;
    const et = sans(etapeLabel(String(l.fields?.c_sxgefs ?? "")));
    if (etats.some((e) => PROPAL.test(e)) || PROPAL.test(et)) r.propals++;
    if (etats.some((e) => /sign/.test(e))) r.signes++;
  }
  return Array.from(out.values()).filter((r) => r.leads > 0);
}
