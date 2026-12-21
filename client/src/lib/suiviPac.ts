// ─────────────────────────────────────────────────────────────────────────
// Suivi des dossiers PAC bien avancés (demande de Jonas du 21/12) : le fichier
// « Kanban PAC » d'Alexis (feuilles « Dossiers » et « Installé ») importé dans le CRM.
// Les données restent dans Firestore (crm_boards/suivi_pac), jamais dans le code.
// ─────────────────────────────────────────────────────────────────────────

export type EtapeSuivi = "signature" | "resigner" | "refaire" | "mpr" | "previsite" | "pose" | "installe" | "autre";

export type DossierSuivi = {
  ref: string;
  nom: string;
  ville: string;
  cp: string;
  surface: number | null;
  puissance: number | null;
  cee: number | null;
  zone: string; // H1, H2, H3
  profil: string; // « Modeste », « Intermédiaire »… tel qu'écrit dans le fichier
  materiel: string;
  marge: number | null;
  paye: boolean;
  commentaire: string;
  etape: EtapeSuivi;
  modifie?: boolean; // étape ou note changée dans le CRM : gardée au prochain import
  note?: string;
  majLe?: string;
  majPar?: string;
};

export const ETAPES_SUIVI: { cle: EtapeSuivi; titre: string; court: string; couleur: string }[] = [
  { cle: "signature", titre: "En attente de signature", court: "Signature", couleur: "#f59e0b" },
  { cle: "resigner", titre: "Faire signer à nouveau", court: "Re-signer", couleur: "#f97316" },
  { cle: "refaire", titre: "Refaire le devis (MPR annulée)", court: "Devis à refaire", couleur: "#dc2626" },
  { cle: "mpr", titre: "En attente de MaPrimeRénov'", court: "Attente MPR", couleur: "#7c3aed" },
  { cle: "previsite", titre: "Pré-visite à fixer", court: "Pré-visite", couleur: "#2563eb" },
  { cle: "pose", titre: "Pose à fixer", court: "Pose", couleur: "#0891b2" },
  { cle: "installe", titre: "Installé", court: "Installé", couleur: "#16a34a" },
  { cle: "autre", titre: "À classer", court: "À classer", couleur: "#64748b" },
];

export const etapeInfo = (e: EtapeSuivi) => ETAPES_SUIVI.find((x) => x.cle === e) ?? ETAPES_SUIVI[ETAPES_SUIVI.length - 1];

// Étape d'après la colonne « Commentaire » du fichier.
export function etapeDe(commentaire: string): EtapeSuivi {
  const c = commentaire
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (/devis\s*a\s*refaire|annul/.test(c)) return "refaire";
  if (/refaire.*sign|re-?sign/.test(c)) return "resigner";
  if (/signature|signer/.test(c)) return "signature";
  if (/mpr|maprimerenov/.test(c)) return "mpr";
  if (/pre-?visite|previsite|\bvt\b/.test(c)) return "previsite";
  if (/instal|pose/.test(c)) return "pose";
  return "autre";
}

const nombre = (v: string): number | null => {
  const t = String(v ?? "")
    .replace(/\s|€/g, "")
    .replace(",", ".");
  if (!t || !/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
};

// « H2 MODESTE », « H1 intermadiaire », « Profil … » → zone + profil lisible.
export function zoneProfil(v: string): { zone: string; profil: string } {
  const t = String(v ?? "").trim();
  const zone = /\bH([123])\b/i.exec(t)?.[0].toUpperCase() ?? "";
  let reste = t
    .replace(/\bH[123]\b/i, "")
    .replace(/^profil\s*/i, "")
    .trim()
    .toLowerCase();
  reste = reste.replace("intermadiaire", "intermédiaire").replace("intermediaire", "intermédiaire").replace(/^tres/, "très");
  return { zone, profil: reste ? reste.charAt(0).toUpperCase() + reste.slice(1) : "" };
}

// Une ligne de la feuille : Référence, Nom, Ville (CP), Ville, CP, Surface, Puissance, Prime CEE, Profil, Matériel, Marge, Commentaire.
function ligneVersDossier(r: string[], installe: boolean): DossierSuivi | null {
  const ref = String(r[0] ?? "").trim();
  if (!/^IC-\d{4}-\d{2}-\d+$/i.test(ref)) return null;
  const margeTxt = String(r[10] ?? "").trim();
  const { zone, profil } = zoneProfil(r[8] ?? "");
  const commentaire = String(r[11] ?? "").trim();
  return {
    ref: ref.toUpperCase(),
    nom: String(r[1] ?? "").trim(),
    ville: String(r[3] ?? "").trim() || String(r[2] ?? "").replace(/\s*\(.*\)\s*$/, "").trim(),
    cp: String(r[4] ?? "").trim().padStart(5, "0"),
    surface: nombre(r[5]),
    puissance: nombre(r[6]),
    cee: nombre(r[7]),
    zone,
    profil,
    materiel: String(r[9] ?? "").trim(),
    marge: nombre(margeTxt),
    paye: /pay/i.test(margeTxt),
    commentaire,
    etape: installe ? "installe" : etapeDe(commentaire),
  };
}

// Classeur → dossiers. Feuille « Installé » (avec ou sans ligne de titres) : étape « Installé ».
// Une même référence en double : la première ligne est gardée.
export function depuisClasseur(feuilles: { nom: string; lignes: string[][] }[]): { dossiers: DossierSuivi[]; doublons: number } {
  const vus = new Map<string, DossierSuivi>();
  let doublons = 0;
  const ordre = [...feuilles.filter((f) => !/install/i.test(f.nom)), ...feuilles.filter((f) => /install/i.test(f.nom))];
  for (const f of ordre) {
    if (/kanban/i.test(f.nom)) continue; // vue imprimable du fichier : mêmes dossiers que « Dossiers »
    const installe = /install/i.test(f.nom);
    for (const r of f.lignes) {
      const d = ligneVersDossier(r, installe);
      if (!d) continue;
      const deja = vus.get(d.ref);
      if (deja) {
        doublons++;
        // Un dossier en cours qui apparaît aussi dans « Installé » : il est installé.
        if (installe && deja.etape !== "installe") vus.set(d.ref, { ...deja, etape: "installe", paye: deja.paye || d.paye });
        continue;
      }
      vus.set(d.ref, d);
    }
  }
  return { dossiers: Array.from(vus.values()), doublons };
}

// Nouvel import : on garde l'étape et la note changées à la main dans le CRM.
export function fusionner(avant: DossierSuivi[], nouveaux: DossierSuivi[]): DossierSuivi[] {
  const anciens = new Map(avant.map((d) => [d.ref, d]));
  return nouveaux.map((d) => {
    const a = anciens.get(d.ref);
    if (!a?.modifie) return d;
    return { ...d, etape: d.etape === "installe" ? "installe" : a.etape, note: a.note, modifie: true, majLe: a.majLe, majPar: a.majPar };
  });
}

export const euros = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} €`);
