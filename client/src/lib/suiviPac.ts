// ─────────────────────────────────────────────────────────────────────────
// Suivi des dossiers PAC bien avancés (demande de Jonas du 21/12) : le fichier
// « Kanban PAC » d'Alexis (feuilles « Dossiers » et « Installé ») importé dans le CRM.
// Les données restent dans Firestore (crm_boards/suivi_pac), jamais dans le code.
// ─────────────────────────────────────────────────────────────────────────

export type EtapeSuivi = "signature" | "resigner" | "refaire" | "mpr" | "signe" | "previsite" | "pose" | "installe" | "autre";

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
  derniereAction: string; // AAAA-MM-JJ (colonne « Dernière action » du fichier, ou changée dans le CRM)
  etape: EtapeSuivi;
  etapeFichier?: EtapeSuivi; // étape lue dans le fichier au dernier import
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
  { cle: "signe", titre: "Signé", court: "Signé", couleur: "#0d9488" },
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
  if (/\bsigne\b/.test(c)) return "signe";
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

// Date d'une cellule : nombre de jours Excel (46377 = 21/12/2026), JJ/MM/AAAA ou AAAA-MM-JJ → AAAA-MM-JJ.
export function dateCellule(v: string): string {
  const t = String(v ?? "").trim();
  if (!t) return "";
  if (/^\d{5}(\.\d+)?$/.test(t)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(t);
  if (fr) return `${fr[3].length === 2 ? `20${fr[3]}` : fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}`;
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(t);
  return iso ? iso[1] : "";
}

// Colonnes reconnues par leur titre (le fichier peut gagner ou perdre des colonnes).
type Champ = "ref" | "nom" | "villeCp" | "ville" | "cp" | "surface" | "puissance" | "cee" | "profil" | "materiel" | "action" | "marge" | "commentaire";
const TITRES: [Champ, RegExp][] = [
  ["ref", /^r[ée]f[ée]rence/],
  ["nom", /^nom/],
  ["villeCp", /^ville et code/],
  ["ville", /^ville$/],
  ["cp", /^code postal/],
  ["surface", /^surface/],
  ["puissance", /^puissance/],
  ["cee", /prime cee|^cee/],
  ["profil", /^profil/],
  ["materiel", /^mat[ée]riel/],
  ["action", /derni[eè]re action/],
  ["marge", /^marge/],
  ["commentaire", /^commentaire|^statut/],
];
// Ordre des colonnes quand la feuille n'a pas de ligne de titres (feuille « Installé »).
const SANS_TITRES: Champ[] = ["ref", "nom", "villeCp", "ville", "cp", "surface", "puissance", "cee", "profil", "materiel", "marge", "commentaire"];

function colonnesDe(lignes: string[][]): { index: Partial<Record<Champ, number>>; debut: number } {
  const i = lignes.findIndex((r) => r.some((c) => /^r[ée]f[ée]rence$/i.test(String(c ?? "").trim())));
  if (i < 0) return { index: Object.fromEntries(SANS_TITRES.map((c, k) => [c, k])), debut: 0 };
  const index: Partial<Record<Champ, number>> = {};
  lignes[i].forEach((c, k) => {
    const t = String(c ?? "").trim().toLowerCase();
    const m = TITRES.find(([champ, re]) => index[champ] === undefined && re.test(t));
    if (m) index[m[0]] = k;
  });
  return { index, debut: i + 1 };
}

function ligneVersDossier(r: string[], col: Partial<Record<Champ, number>>, installe: boolean): DossierSuivi | null {
  const v = (c: Champ) => (col[c] === undefined ? "" : String(r[col[c]!] ?? "").trim());
  const ref = v("ref");
  if (!/^IC-\d{4}-\d{2}-\d+$/i.test(ref)) return null;
  const margeTxt = v("marge");
  const { zone, profil } = zoneProfil(v("profil"));
  const commentaire = v("commentaire");
  const etape: EtapeSuivi = installe ? "installe" : etapeDe(commentaire);
  return {
    ref: ref.toUpperCase(),
    nom: v("nom"),
    ville: v("ville") || v("villeCp").replace(/\s*\(.*\)\s*$/, "").trim(),
    cp: (v("cp") || /\((\d{4,5})\)/.exec(v("villeCp"))?.[1] || "").padStart(5, "0"),
    surface: nombre(v("surface")),
    puissance: nombre(v("puissance")),
    cee: nombre(v("cee")),
    zone,
    profil,
    materiel: v("materiel"),
    marge: nombre(margeTxt),
    paye: /pay/i.test(margeTxt),
    commentaire,
    derniereAction: dateCellule(v("action")),
    etape,
    etapeFichier: etape,
  };
}

// Classeur → dossiers. Feuille « Installé » : étape « Installé ». Les feuilles « Kanban »
// (vue imprimable) et « Calcul » (aide aux formules) sont ignorées.
// Une même référence en double : la première ligne est gardée.
export function depuisClasseur(feuilles: { nom: string; lignes: string[][] }[]): { dossiers: DossierSuivi[]; doublons: number } {
  const vus = new Map<string, DossierSuivi>();
  let doublons = 0;
  const utiles = feuilles.filter((f) => !/kanban|calcul/i.test(f.nom));
  const ordre = [...utiles.filter((f) => !/install/i.test(f.nom)), ...utiles.filter((f) => /install/i.test(f.nom))];
  for (const f of ordre) {
    const installe = /install/i.test(f.nom);
    const { index, debut } = colonnesDe(f.lignes);
    if (index.ref === undefined) continue;
    for (const r of f.lignes.slice(debut)) {
      const d = ligneVersDossier(r, index, installe);
      if (!d) continue;
      const deja = vus.get(d.ref);
      if (deja) {
        doublons++;
        // Un dossier en cours qui apparaît aussi dans « Installé » : il est installé.
        if (installe && deja.etape !== "installe") vus.set(d.ref, { ...deja, etape: "installe", etapeFichier: "installe", paye: deja.paye || d.paye });
        continue;
      }
      vus.set(d.ref, d);
    }
  }
  return { dossiers: Array.from(vus.values()), doublons };
}

// Nouvel import : la note du CRM est gardée ; l'étape changée dans le CRM est gardée
// tant que le fichier n'a pas lui-même changé l'étape de ce client ; la dernière action
// la plus récente (fichier ou CRM) l'emporte.
export function fusionner(avant: DossierSuivi[], nouveaux: DossierSuivi[]): DossierSuivi[] {
  const anciens = new Map(avant.map((d) => [d.ref, d]));
  return nouveaux.map((d) => {
    const a = anciens.get(d.ref);
    if (!a) return d;
    const action = [d.derniereAction, a.derniereAction ?? ""].sort().pop() ?? "";
    if (!a.modifie) return { ...d, derniereAction: action };
    const fichierInchange = a.etapeFichier === undefined || a.etapeFichier === d.etape;
    return {
      ...d,
      etape: d.etape !== "installe" && fichierInchange ? a.etape : d.etape,
      derniereAction: action,
      note: a.note,
      modifie: true,
      majLe: a.majLe,
      majPar: a.majPar,
    };
  });
}

// Jours depuis la dernière action (null si pas de date).
export function joursDepuis(date: string, maintenant = Date.now()): number | null {
  if (!date) return null;
  const t = Date.parse(`${date}T12:00:00`);
  return Number.isFinite(t) ? Math.floor((maintenant - t) / 86400000) : null;
}

export const euros = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n).toLocaleString("fr-FR")} €`);
