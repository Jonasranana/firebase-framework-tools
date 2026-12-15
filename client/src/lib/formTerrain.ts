// ─────────────────────────────────────────────────────────────────────────
// Formulaires de terrain (pré-visite, PV de pose…) : un formulaire = une
// description (sections, champs, photos, signatures, effet sur la fiche).
// L'écran (components/FormulaireTerrain.tsx) et le PDF au nom d'IP5
// (construirePdf, ci-dessous) sont communs à tous les formulaires.
// ─────────────────────────────────────────────────────────────────────────
import { LOGO_FULL_D, LOGO_FULL_VIEWBOX } from "@/pages/ip5-logo";
import type { Lead } from "@/lib/crm";

export type Valeurs = Record<string, string>;

export type ChampDef = {
  key: string;
  label: string;
  type: "texte" | "nombre" | "date" | "choix" | "ouinon" | "long";
  options?: string[];
  obligatoire?: boolean;
  unite?: string;
  placeholder?: string;
  majuscules?: boolean;
  demi?: boolean; // demi-largeur (deux champs côte à côte)
  si?: (v: Valeurs) => boolean; // affiché seulement si…
};
export type SectionDef = { titre: string; champs: ChampDef[]; toutOui?: boolean };
export type GroupePhoto = { key: string; label: string; court: string; obligatoire: boolean };
export type PhotoForm = { id: string; groupe: string; dataUrl: string; w: number; h: number };

export type FormDef = {
  id: string;
  nom: string; // « PV de pose »
  titrePdf: string; // « PROCÈS-VERBAL DE RÉCEPTION »
  sousTitrePdf: string; // « Installation d'une pompe à chaleur »
  categoriePdf: string;
  sections: SectionDef[];
  photos: GroupePhoto[];
  signatureClient: "obligatoire" | "facultative";
  // Valeurs de départ tirées de la fiche.
  prefill: (lead: Lead, email: string) => Valeurs;
  // Phrases ajoutées au PDF juste avant les signatures.
  texteFinal?: (v: Valeurs) => string[];
  // Ligne d'historique de la fiche.
  note: (v: Valeurs, nbPhotos: number) => string;
  // Champs de la fiche mis à jour à chaque envoi.
  patch?: (v: Valeurs, lead: Lead) => Record<string, unknown>;
  // Case à cocher en bas du formulaire (cochée par défaut).
  caseFinale?: { label: string; aide?: string; patch: (v: Valeurs, lead: Lead) => Record<string, unknown> };
};

export const visible = (c: ChampDef, v: Valeurs) => !c.si || c.si(v);

// Ce qui manque avant de pouvoir envoyer (liste lisible par le technicien).
export function manques(def: FormDef, v: Valeurs, photos: PhotoForm[], sigClient: string | null, sigTech: string | null): string[] {
  const m: string[] = [];
  for (const s of def.sections) {
    const nonRep = s.toutOui ? s.champs.filter((c) => visible(c, v) && c.obligatoire && !v[c.key]).length : 0;
    for (const c of s.champs) {
      if (s.toutOui) continue;
      if (visible(c, v) && c.obligatoire && !String(v[c.key] ?? "").trim()) m.push(c.label.charAt(0).toLowerCase() + c.label.slice(1));
    }
    if (nonRep) m.push(`${nonRep} réponse${nonRep > 1 ? "s" : ""} manquante${nonRep > 1 ? "s" : ""} dans « ${s.titre} »`);
  }
  for (const g of def.photos) if (g.obligatoire && !photos.some((p) => p.groupe === g.key)) m.push(`une photo : ${g.label.toLowerCase()}`);
  if (def.signatureClient === "obligatoire" && !String(v.signataire ?? "").trim()) m.push("le nom de la personne qui signe");
  if (def.signatureClient === "obligatoire" && !sigClient) m.push("la signature du client");
  if (!sigTech) m.push("la signature du technicien");
  return m;
}

// Réduit une photo (côté max 1 600 px, JPEG) : envoi rapide et PDF léger.
export async function reduirePhoto(file: File): Promise<{ dataUrl: string; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = ko;
      i.src = url;
    });
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s);
    c.height = Math.round(img.naturalHeight * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return { dataUrl: c.toDataURL("image/jpeg", 0.8), w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const dataUrlVersBlob = async (u: string) => (await fetch(u)).blob();
export const dateFr = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
// Helvetica (jsPDF) n'a pas les espaces fines : on les remplace.
const propre = (s: string) => String(s ?? "").replace(/[  ]/g, " ").trim();

// Valeur affichée d'un champ (unité comprise).
export function valeurTexte(c: ChampDef, v: Valeurs): string {
  const x = propre(v[c.key] ?? "");
  if (!x) return "";
  if (c.type === "date") return dateFr(x);
  return c.unite ? `${x} ${c.unite}` : x;
}

function logoBlanc(width: number): string {
  const [, , vbW, vbH] = LOGO_FULL_VIEWBOX.split(" ").map(Number);
  const s = width / vbW;
  const c = document.createElement("canvas");
  c.width = width;
  c.height = vbH * s;
  const ctx = c.getContext("2d")!;
  ctx.scale(s, s);
  ctx.fillStyle = "#ffffff";
  ctx.fill(new Path2D(LOGO_FULL_D), "evenodd");
  return c.toDataURL("image/png");
}

export async function construirePdf(
  def: FormDef,
  v: Valeurs,
  photos: PhotoForm[],
  sigClient: string | null,
  sigTech: string,
): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const logo = logoBlanc(400);
  const NAVY: [number, number, number] = [15, 43, 74];
  const BLEU: [number, number, number] = [31, 75, 127];

  const entete = (titre: string) => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, 210, 30, "F");
    doc.addImage(logo, "PNG", 15, 5, 36, (387 / 865) * 36);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(titre, 195, 13, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(200, 220, 240);
    doc.text("IP5 Énergie · IP5 CONSEILS · SIREN 890 293 277", 195, 19, { align: "right" });
    doc.text("45 rue de Maubeuge, 75009 Paris · 07 49 52 52 67", 195, 24, { align: "right" });
    doc.setTextColor(20, 20, 20);
  };
  let y = 0;
  const saut = (h: number) => {
    if (y + h > 282) {
      doc.addPage();
      entete(`${def.nom} (suite)`);
      y = 40;
    }
  };
  const titreSection = (t: string) => {
    saut(16);
    doc.setFillColor(235, 241, 249);
    doc.rect(15, y - 5, 180, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...BLEU);
    doc.text(t, 18, y);
    doc.setTextColor(20, 20, 20);
    y += 8;
  };
  const paire = (k: string, val: string) => {
    const lignes = doc.splitTextToSize(propre(val) || "—", 122);
    saut(5.5 * lignes.length + 1.5);
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 110, 110);
    doc.text(doc.splitTextToSize(k, 56), 15, y);
    doc.setTextColor(20, 20, 20);
    doc.setFont("helvetica", "bold");
    doc.text(lignes, 73, y);
    y += 5.5 * Math.max(lignes.length, doc.splitTextToSize(k, 56).length);
  };
  const ouiNon = (label: string, r: string) => {
    saut(7);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text(doc.splitTextToSize(label, 150)[0], 18, y);
    doc.setFont("helvetica", "bold");
    if (r === "Oui") doc.setTextColor(3, 127, 76);
    else if (r === "Non") doc.setTextColor(200, 40, 40);
    doc.text(r ? r.toUpperCase() : "—", 192, y, { align: "right" });
    doc.setTextColor(20, 20, 20);
    doc.setDrawColor(230, 233, 240);
    doc.line(18, y + 2, 192, y + 2);
    y += 6.5;
  };

  entete(def.titrePdf);
  y = 40;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(def.sousTitrePdf, 15, y);
  y += 10;

  for (const s of def.sections) {
    const champs = s.champs.filter((c) => visible(c, v));
    if (!champs.length) continue;
    titreSection(s.titre);
    for (const c of champs) {
      if (c.type === "ouinon" && s.toutOui) ouiNon(c.label, v[c.key] ?? "");
      else paire(c.label, valeurTexte(c, v));
    }
    y += 3;
  }

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  for (const phrase of def.texteFinal?.(v) ?? []) {
    for (const l of doc.splitTextToSize(propre(phrase), 178)) {
      saut(6);
      doc.text(l, 15, y);
      y += 5;
    }
    y += 1;
  }
  y += 3;

  saut(48);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  const ville = propre(v.ville);
  doc.text(`Fait${ville ? ` à ${ville}` : ""}, le ${dateFr(v.date)}.`, 15, y);
  y += 7;
  doc.setFont("helvetica", "bold");
  doc.text("Le client", 15, y);
  doc.text("Le technicien (IP5 Énergie)", 110, y);
  doc.setFont("helvetica", "normal");
  doc.text(sigClient ? propre(v.signataire) : "Client absent ou n'a pas signé", 15, y + 5);
  doc.text(propre(v.technicien), 110, y + 5);
  doc.setDrawColor(210, 214, 222);
  doc.rect(15, y + 8, 80, 30);
  doc.rect(110, y + 8, 80, 30);
  if (sigClient) doc.addImage(sigClient, "PNG", 17, y + 9, 76, 28);
  doc.addImage(sigTech, "PNG", 112, y + 9, 76, 28);
  y += 42;

  // Photos : deux par page, avec leur légende.
  if (photos.length) {
    const ordre = def.photos.map((g) => g.key);
    const triees = [...photos].sort((a, b) => ordre.indexOf(a.groupe) - ordre.indexOf(b.groupe));
    triees.forEach((p, i) => {
      if (i % 2 === 0) {
        doc.addPage();
        entete("Photos");
      }
      const haut = i % 2 === 0 ? 38 : 162;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...BLEU);
      doc.text(def.photos.find((g) => g.key === p.groupe)?.label ?? "Photo", 15, haut);
      doc.setTextColor(20, 20, 20);
      const r = Math.min(180 / p.w, 112 / p.h);
      doc.addImage(p.dataUrl, "JPEG", 15 + (180 - p.w * r) / 2, haut + 3, p.w * r, p.h * r);
    });
  }

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`${def.nom} · ${propre(v.clientNom)} · page ${i}/${n}`, 105, 292, { align: "center" });
  }
  return doc.output("blob");
}

// Champs « client » communs à tous les formulaires (tirés de la fiche).
export const SECTION_CLIENT: SectionDef = {
  titre: "Le client",
  champs: [
    { key: "clientNom", label: "Nom", type: "texte", obligatoire: true },
    { key: "adresse", label: "Adresse du chantier", type: "texte", placeholder: "N° et rue" },
    { key: "codePostal", label: "Code postal", type: "texte", demi: true },
    { key: "ville", label: "Ville", type: "texte", demi: true },
    { key: "telephone", label: "Téléphone", type: "texte" },
  ],
};

export const prefillClient = (lead: Lead): Valeurs => ({
  clientNom: lead.name,
  adresse: lead.details?.Adresse || lead.details?.adresse || lead.fields?.adresse || "",
  codePostal: lead.postalCode,
  ville: lead.city,
  telephone: lead.phone,
  signataire: lead.name,
  date: new Date().toISOString().slice(0, 10),
});
