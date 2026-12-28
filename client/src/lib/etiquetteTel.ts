import type { CSSProperties } from "react";

// ─────────────────────────────────────────────────────────────────────────
// Étiquettes dans l'appli : la vraie couleur du CRM, un peu foncée si besoin pour que le texte blanc se lise,
// ou un texte foncé sur les couleurs claires. « --h » : la couleur exacte de l'ordinateur (étiquettes des clients). Et un nom court : sans émoji ni numéro devant.
// ─────────────────────────────────────────────────────────────────────────
const rvb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (a: number[]) => 0.2126 * lin(a[0]) + 0.7152 * lin(a[1]) + 0.0722 * lin(a[2]);
const css = (a: number[]) => `rgb(${a.map((x) => Math.round(Math.min(255, Math.max(0, x)))).join(",")})`;
// Mode sombre : la page entière est inversée (crm-telephone.css). Voici la couleur à écrire pour qu'on voie celle-ci à l'écran.
const nuit = (a: number[]) => {
  const y = 0.213 * a[0] + 0.715 * a[1] + 0.072 * a[2];
  return a.map((x) => (242.25 - (2 * y - x)) / 0.9);
};

// La même couleur en texte, sur une carte blanche (jour) ou bleu nuit (mode sombre) : foncée ou éclaircie juste assez pour se lire (texte gras),
// pour rester proche de la couleur de l'ordinateur.
const enTexte = (a: number[], sombre: boolean) => {
  let c = a;
  for (let t = 0; t <= 0.8; t += 0.04) {
    c = a.map((x) => (sombre ? x + (255 - x) * t : x * (1 - t)));
    const l = lum(c);
    if ((sombre ? (l + 0.05) / 0.066 : 1.05 / (l + 0.05)) >= 3.3) break;
  }
  return c;
};

const memo = new Map<string, CSSProperties>();
export function teinte(hex?: string): CSSProperties {
  const h = /^#[0-9a-f]{6}$/i.test(hex ?? "") ? hex!.toLowerCase() : "#7b8898";
  let s = memo.get(h);
  if (!s) {
    const a = rvb(h);
    let fond = a;
    let texte = a.map((x, k) => x * 0.2 + [6, 20, 38][k] * 0.7);
    for (let t = 0; t <= 0.17; t += 0.02) {
      const d = a.map((x) => x * (1 - t));
      if (1.05 / (lum(d) + 0.05) >= 3.4) {
        fond = d;
        texte = [255, 255, 255];
        break;
      }
    }
    s = { "--b": css(fond), "--t": css(texte), "--bn": css(nuit(fond)), "--tn": css(nuit(texte)), "--h": h, "--c": css(enTexte(a, false)), "--cn": css(nuit(enTexte(a, true))) } as CSSProperties;
    memo.set(h, s);
  }
  return s;
}

const DEVANT = new RegExp("^(?:[\\p{Extended_Pictographic}\\uFE0F\\u200D\\s]+|\\d+\\s*(?:bis|ter)?\\s*/\\s*)+", "u");
/** « 1/ Leads Mebarek » → « Leads Mebarek », « 🆕 Nouveau lead » → « Nouveau lead ». */
export const nomCourt = (t: string) => {
  const n = t.replace(DEVANT, "").trim();
  return n ? n[0].toUpperCase() + n.slice(1) : t.trim();
};
