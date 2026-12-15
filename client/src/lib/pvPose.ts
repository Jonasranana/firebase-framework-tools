// ─────────────────────────────────────────────────────────────────────────
// PV de pose (procès-verbal de réception d'une pompe à chaleur).
// Rempli sur le téléphone du poseur depuis la fiche du client (PvPose.tsx),
// puis transformé ici en PDF au nom d'IP5 (jsPDF, chargé seulement à l'envoi).
// ─────────────────────────────────────────────────────────────────────────
import { LOGO_FULL_D, LOGO_FULL_VIEWBOX } from "@/pages/ip5-logo";

export const MARQUES_PAC = ["Atlantic", "Daikin", "Mitsubishi Electric", "Panasonic", "Hitachi", "Toshiba", "Autre"];
export const ANCIENS_CHAUFFAGES = ["Fioul", "Gaz", "Électrique", "Bois", "Autre"];
export const DEVENIR_ANCIEN = ["Déposé", "Conservé en appoint", "Neutralisé (laissé en place, hors service)"];

export const CONTROLES: { key: string; label: string }[] = [
  { key: "miseEnService", label: "Mise en service effectuée" },
  { key: "etancheite", label: "Étanchéité du circuit frigorifique vérifiée" },
  { key: "electrique", label: "Raccordements électriques et protections conformes" },
  { key: "hydraulique", label: "Circuit d'eau rempli, purgé et sans fuite" },
  { key: "regulation", label: "Régulation réglée (température, programmation)" },
  { key: "essaiChauffage", label: "Essai de chauffage concluant" },
  { key: "essaiEau", label: "Essai de l'eau chaude concluant (si ballon)" },
  { key: "formation", label: "Client formé à l'utilisation" },
  { key: "notices", label: "Notices et garanties remises au client" },
  { key: "proprete", label: "Chantier propre, déchets évacués" },
];

// « court » sert au nom du fichier de chaque photo dans les Documents.
export const GROUPES_PHOTOS: { key: string; label: string; court: string; obligatoire: boolean }[] = [
  { key: "ext", label: "Unité extérieure posée", court: "Unité extérieure", obligatoire: true },
  { key: "plaque", label: "Plaque signalétique (n° de série)", court: "Plaque signalétique", obligatoire: true },
  { key: "int", label: "Unité intérieure / module hydraulique", court: "Unité intérieure", obligatoire: false },
  { key: "ancien", label: "Ancien chauffage (déposé ou neutralisé)", court: "Ancien chauffage", obligatoire: false },
  { key: "autres", label: "Autres photos", court: "Photo", obligatoire: false },
];

export type Reponse = "oui" | "non" | "";
export type PhotoPv = { id: string; groupe: string; dataUrl: string; w: number; h: number };
export type PvData = {
  clientNom: string;
  adresse: string;
  codePostal: string;
  ville: string;
  telephone: string;
  datePose: string; // AAAA-MM-JJ
  technicien: string;
  marque: string;
  modele: string;
  puissance: string;
  serieExt: string;
  serieInt: string;
  ballon: Reponse;
  ballonLitres: string;
  ancien: string;
  devenirAncien: string;
  controles: Record<string, Reponse>;
  reserves: Reponse; // "non" = sans réserve, "oui" = avec réserves
  reservesTexte: string;
  observations: string;
  signataire: string;
};

export const pvVide = (): PvData => ({
  clientNom: "",
  adresse: "",
  codePostal: "",
  ville: "",
  telephone: "",
  datePose: new Date().toISOString().slice(0, 10),
  technicien: "",
  marque: "",
  modele: "",
  puissance: "",
  serieExt: "",
  serieInt: "",
  ballon: "",
  ballonLitres: "",
  ancien: "",
  devenirAncien: "",
  controles: {},
  reserves: "",
  reservesTexte: "",
  observations: "",
  signataire: "",
});

// Ce qui manque avant de pouvoir envoyer (liste lisible par le poseur).
export function manquesPv(
  d: PvData,
  photos: PhotoPv[],
  sigClient: string | null,
  sigTech: string | null,
): string[] {
  const m: string[] = [];
  if (!d.clientNom.trim()) m.push("le nom du client");
  if (!d.datePose) m.push("la date de pose");
  if (!d.technicien.trim()) m.push("le nom du technicien");
  if (!d.marque) m.push("la marque de la pompe à chaleur");
  if (!d.serieExt.trim()) m.push("le n° de série de l'unité extérieure");
  for (const g of GROUPES_PHOTOS)
    if (g.obligatoire && !photos.some((p) => p.groupe === g.key)) m.push(`une photo : ${g.label.toLowerCase()}`);
  const sansReponse = CONTROLES.filter((c) => !d.controles[c.key]).length;
  if (sansReponse) m.push(`${sansReponse} contrôle${sansReponse > 1 ? "s" : ""} sans réponse`);
  if (!d.reserves) m.push("avec ou sans réserve");
  if (d.reserves === "oui" && !d.reservesTexte.trim()) m.push("le détail des réserves");
  if (!d.signataire.trim()) m.push("le nom de la personne qui signe");
  if (!sigClient) m.push("la signature du client");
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

const dateFr = (iso: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
// Helvetica (jsPDF) n'a pas les espaces fines : on les remplace.
const propre = (s: string) => String(s ?? "").replace(/[  ]/g, " ").trim();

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

export async function construirePvPdf(
  d: PvData,
  photos: PhotoPv[],
  sigClient: string,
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
      entete("PV de réception (suite)");
      y = 40;
    }
  };
  const titreSection = (t: string) => {
    saut(14);
    doc.setFillColor(235, 241, 249);
    doc.rect(15, y - 5, 180, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...BLEU);
    doc.text(t, 18, y);
    doc.setTextColor(20, 20, 20);
    y += 8;
  };
  const ligne = (k: string, v: string, x = 15, largeur = 180) => {
    const val = propre(v) || "—";
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(110, 110, 110);
    doc.text(k, x, y);
    doc.setTextColor(20, 20, 20);
    doc.setFont("helvetica", "bold");
    const lignes = doc.splitTextToSize(val, largeur - 58);
    doc.text(lignes, x + 58, y);
    return lignes.length;
  };
  const paire = (k: string, v: string) => {
    saut(7);
    const n = ligne(k, v);
    y += 5.5 * n;
  };

  entete("PROCÈS-VERBAL DE RÉCEPTION");
  y = 40;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Installation d'une pompe à chaleur", 15, y);
  y += 10;

  titreSection("Le client");
  paire("Nom", d.clientNom);
  paire("Adresse du chantier", [d.adresse, [d.codePostal, d.ville].filter(Boolean).join(" ")].filter((s) => propre(s)).join(", "));
  paire("Téléphone", d.telephone);
  y += 3;

  titreSection("L'installation");
  paire("Date de pose", dateFr(d.datePose));
  paire("Technicien", d.technicien);
  paire("Pompe à chaleur", [d.marque, d.modele].filter((s) => propre(s)).join(" "));
  paire("Puissance", d.puissance ? `${propre(d.puissance)} kW` : "");
  paire("N° de série (extérieure)", d.serieExt);
  paire("N° de série (intérieure)", d.serieInt);
  paire("Ballon d'eau chaude", d.ballon === "oui" ? `Oui${d.ballonLitres ? ` (${propre(d.ballonLitres)} L)` : ""}` : d.ballon === "non" ? "Non" : "");
  paire("Ancien chauffage", [d.ancien, d.devenirAncien].filter(Boolean).join(" · "));
  y += 3;

  titreSection("Contrôles à la mise en service");
  for (const c of CONTROLES) {
    saut(7);
    const r = d.controles[c.key];
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.text(c.label, 18, y);
    doc.setFont("helvetica", "bold");
    if (r === "oui") doc.setTextColor(3, 127, 76);
    else if (r === "non") doc.setTextColor(200, 40, 40);
    doc.text(r === "oui" ? "OUI" : r === "non" ? "NON" : "—", 192, y, { align: "right" });
    doc.setTextColor(20, 20, 20);
    doc.setDrawColor(230, 233, 240);
    doc.line(18, y + 2, 192, y + 2);
    y += 6.5;
  }
  y += 3;

  titreSection("Réception des travaux");
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  const phrase =
    d.reserves === "oui"
      ? `Le client, ${propre(d.signataire)}, déclare réceptionner les travaux AVEC LES RÉSERVES suivantes :`
      : `Le client, ${propre(d.signataire)}, déclare réceptionner les travaux SANS RÉSERVE.`;
  for (const l of doc.splitTextToSize(phrase, 175)) {
    saut(6);
    doc.text(l, 18, y);
    y += 5;
  }
  if (d.reserves === "oui") {
    doc.setFont("helvetica", "bold");
    for (const l of doc.splitTextToSize(propre(d.reservesTexte), 170)) {
      saut(6);
      doc.text(l, 22, y);
      y += 5;
    }
    doc.setFont("helvetica", "normal");
  }
  if (propre(d.observations)) {
    y += 2;
    saut(6);
    doc.setTextColor(110, 110, 110);
    doc.text("Observations :", 18, y);
    doc.setTextColor(20, 20, 20);
    y += 5;
    for (const l of doc.splitTextToSize(propre(d.observations), 170)) {
      saut(6);
      doc.text(l, 22, y);
      y += 5;
    }
  }
  y += 4;

  saut(48);
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(`Fait${d.ville ? ` à ${propre(d.ville)}` : ""}, le ${dateFr(d.datePose)}.`, 15, y);
  y += 7;
  doc.setFont("helvetica", "bold");
  doc.text("Le client", 15, y);
  doc.text("Le technicien (IP5 Énergie)", 110, y);
  doc.setFont("helvetica", "normal");
  doc.text(propre(d.signataire), 15, y + 5);
  doc.text(propre(d.technicien), 110, y + 5);
  doc.setDrawColor(210, 214, 222);
  doc.rect(15, y + 8, 80, 30);
  doc.rect(110, y + 8, 80, 30);
  doc.addImage(sigClient, "PNG", 17, y + 9, 76, 28);
  doc.addImage(sigTech, "PNG", 112, y + 9, 76, 28);
  y += 42;

  // Photos : deux par page, avec leur légende.
  if (photos.length) {
    const ordre = GROUPES_PHOTOS.map((g) => g.key);
    const triees = [...photos].sort((a, b) => ordre.indexOf(a.groupe) - ordre.indexOf(b.groupe));
    triees.forEach((p, i) => {
      if (i % 2 === 0) {
        doc.addPage();
        entete("Photos du chantier");
      }
      const haut = i % 2 === 0 ? 38 : 162;
      const legende = GROUPES_PHOTOS.find((g) => g.key === p.groupe)?.label ?? "Photo";
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...BLEU);
      doc.text(legende, 15, haut);
      doc.setTextColor(20, 20, 20);
      const maxW = 180;
      const maxH = 112;
      const r = Math.min(maxW / p.w, maxH / p.h);
      const w = p.w * r;
      const h = p.h * r;
      doc.addImage(p.dataUrl, "JPEG", 15 + (maxW - w) / 2, haut + 3, w, h);
    });
  }

  // Pied de page : numéro de page.
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text(`PV de réception · ${propre(d.clientNom)} · page ${i}/${n}`, 105, 292, { align: "center" });
  }
  return doc.output("blob");
}
