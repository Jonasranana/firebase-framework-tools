import { useEffect, useLayoutEffect, useRef } from "react";
import { nomCourt } from "@/lib/etiquetteTel";
import { DEFAULT_LEAD_GROUPS, NEWS_VIEWERS, STATS_VIEWERS, type Lead, type LeadGroup } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// Un client s'ouvre de partout dans le CRM, par-dessus la page affichée (demande
// de Jonas du 24/12 : « que tout soit relié »). N'importe quel écran appelle
// ouvrirClient(id) ; la fiche et la bulle sont affichées par components/ClientHote.tsx.
// ─────────────────────────────────────────────────────────────────────────
// « complete » : téléphone, la fiche détaillée (sinon la fiche simple de l'appli).
export type DemandeClient = { id: string; bulle?: boolean; updates?: boolean; complete?: boolean; /** Avec la bulle : on écrit tout de suite un commentaire. */ ecrire?: boolean; /** Avec la bulle : le mail à écrire, tout de suite. */ mail?: boolean; /** Appli : la page des mails et des SMS (sinon « bulle » ouvre les commentaires de la fiche). */ echanges?: boolean; /** Sa fiche, avec l'assistant ouvert (notification « a répondu »). */ assistant?: boolean };

export const ouvrirClient = (id: string, o: Omit<DemandeClient, "id"> = {}) =>
  window.dispatchEvent(new CustomEvent<DemandeClient>("crm-client", { detail: { id, ...o } }));

// Aller sur une page du CRM ; « recherche » y filtre tout de suite sur le client.
export const allerPage = (page: string, recherche = "", board = "") => {
  try {
    if (recherche) sessionStorage.setItem("crm-recherche", JSON.stringify({ page, q: recherche }));
  } catch {
    /* non essentiel */
  }
  window.dispatchEvent(new CustomEvent("crm-aller", { detail: { page, board } }));
};

// Tableau (LeadsCRM) affiché en ce moment. Les étiquettes et colonnes sont une liste commune, réglée par
// le tableau à l'écran : la fiche d'un client doit s'ouvrir avec les réglages de SON tableau (voir ClientHote).
const tableaux: string[] = [];
export const tableauAffiche = () => tableaux[tableaux.length - 1] ?? null;
export function useTableauAffiche(board: string) {
  useLayoutEffect(() => {
    tableaux.push(board);
    window.dispatchEvent(new Event("crm-tableau"));
    return () => {
      const i = tableaux.lastIndexOf(board);
      if (i >= 0) tableaux.splice(i, 1);
      window.dispatchEvent(new Event("crm-tableau"));
    };
  }, [board]);
}

// Page qui a une recherche : reprend le nom du client demandé depuis une autre page.
export function useRechercheDemandee(page: string | null, poser: (q: string) => void) {
  const ref = useRef(poser);
  ref.current = poser;
  useEffect(() => {
    const lire = () => {
      try {
        const d = JSON.parse(sessionStorage.getItem("crm-recherche") ?? "null");
        if (!d?.q || d.page !== page) return;
        sessionStorage.removeItem("crm-recherche");
        ref.current(String(d.q));
      } catch {
        /* non essentiel */
      }
    };
    lire();
    window.addEventListener("crm-aller", lire);
    return () => window.removeEventListener("crm-aller", lire);
  }, [page]);
}

// Derniers clients ouverts sur cet appareil (identifiants seulement).
const RECENTS = "crm-clients-recents";
export const clientsRecents = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(RECENTS) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
export const noterRecent = (id: string) => {
  try {
    localStorage.setItem(RECENTS, JSON.stringify([id, ...clientsRecents().filter((x) => x !== id)].slice(0, 8)));
  } catch {
    /* non essentiel */
  }
};

// Groupes de Pac Pac, tels que déjà gardés sur l'appareil par le tableau.
export const groupesDe = (board: string): LeadGroup[] => {
  try {
    const c = JSON.parse(localStorage.getItem(`crm-groupes-${board}`) ?? "null");
    if (Array.isArray(c) && c.length) return c as LeadGroup[];
  } catch {
    /* pas de copie */
  }
  return board === "leads" ? DEFAULT_LEAD_GROUPS : [];
};
export const groupesPacPac = () => groupesDe("leads");

/** Le groupe où se trouve ce client ; pour un tableau ajouté, son nom d'abord (« Appels robot · Bons »). */
export const ouEst = (l: Lead): { nom: string; couleur: string } => {
  const board = l.board || "leads";
  const gs = groupesDe(board);
  const g = gs.find((x) => x.id === l.group) ?? (board === "leads" ? gs[0] : undefined);
  if (board === "leads") return { nom: nomCourt(g?.title ?? ""), couleur: g?.color ?? "#94a3b8" };
  let tableau = "";
  try {
    const c = JSON.parse(localStorage.getItem("crm-menu") ?? "null") as { folders?: { items?: { board?: string; title?: string }[] }[] } | null;
    tableau = c?.folders?.flatMap((f) => f.items ?? []).find((i) => i.board === board)?.title ?? "";
  } catch {
    /* pas de copie du menu */
  }
  return { nom: [nomCourt(tableau) || "Autre tableau", g && nomCourt(g.title)].filter(Boolean).join(" · "), couleur: g?.color ?? "#94a3b8" };
};

export const STATUTS_BETS = ["en_cours_bets", "vt_faite_bets", "installer_bets"];
export const estBets = (l: Lead) =>
  !l.deletedAt &&
  (l.board || "leads") === "leads" &&
  (STATUTS_BETS.includes(l.status) || l.fields.poseur === "BETS" || l.fields.pipeline === "BETSALEL");

// Où se trouve ce client dans le CRM : un bouton par page, seulement celles que la personne peut ouvrir.
export type Lieu = { label: string; page: string; recherche: string };
export function lieuxDe(l: Lead, email: string, groupes: LeadGroup[] = groupesPacPac()): Lieu[] {
  const mail = email.toLowerCase();
  const direction = STATS_VIEWERS.includes(mail);
  const out: Lieu[] = [];
  if ((l.board || "leads") === "leads") {
    const g = groupes.find((x) => x.id === l.group) ?? groupes[0];
    out.push({ label: `Pac Pac · ${g?.title ?? ""}`, page: "leads", recherche: l.name || l.phone });
  }
  if (direction && (String(l.fields.refPraimy ?? "").trim() || l.praimyClientId)) out.push({ label: "PRAIMY", page: "praimy", recherche: String(l.fields.refPraimy ?? "").trim() || l.name });
  if (direction && estBets(l)) out.push({ label: "BETS", page: "bets", recherche: l.name || l.phone });
  if (NEWS_VIEWERS.includes(mail)) {
    const jour = (v: unknown) => {
      const m = String(v ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? `${m[3]}/${m[2]}` : "";
    };
    const pose = jour(l.fields.datePose);
    const vt = jour(l.fields.dateVt);
    if (pose) out.push({ label: `Pose le ${pose}`, page: "planning", recherche: "" });
    else if (vt) out.push({ label: `Pré-visite le ${vt}`, page: "planning", recherche: "" });
  }
  return out;
}
