import { aParis } from "@/lib/crm";
import { ymdOf } from "@/lib/rappel";

// ─────────────────────────────────────────────────────────────────────────
// Le ciel de « Ma journée » (choix de Jonas du 30/12, idée venue de son appli de Téhilim) : ses couleurs suivent le vrai
// soleil de Paris, minute par minute, du lever à la nuit. Le soleil avance sur un arc le jour, la lune la nuit.
// Ici : l'heure du lever et du coucher, les couleurs, le bonjour et le petit mot. Rien n'est lu ni écrit.
// ─────────────────────────────────────────────────────────────────────────
const RAD = Math.PI / 180;
const LAT = 48.86 * RAD;
const LON = 2.35;

/** Déclinaison du soleil et midi solaire (en minutes, heure de Paris) ce jour-là. */
function soleilDe(paris: Date, decalage: number) {
  const n = Math.round((Date.UTC(paris.getFullYear(), paris.getMonth(), paris.getDate()) - Date.UTC(paris.getFullYear(), 0, 0)) / 86400000);
  const b = ((2 * Math.PI) / 365) * (n - 81);
  const decl = 23.45 * RAD * Math.sin(b);
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  return { decl, midi: 720 - 4 * LON - eot + decalage };
}
const hauteur = (min: number, decl: number, midi: number) => Math.asin(Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(((min - midi) / 4) * RAD)) / RAD;

type Couleurs = [number, number, number][];
const rgb = (...h: string[]): Couleurs => h.map((x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)) as [number, number, number]);
// Hauteur du soleil → haut, milieu et bas du ciel. Assez foncé partout pour que le texte blanc se lise bien.
const MATIN: [number, Couleurs][] = [
  [-14, rgb("#081428", "#0d2140", "#1a3560")],
  [-7, rgb("#0c1c38", "#1d3763", "#4a4f86")],
  [-1, rgb("#143055", "#3d5688", "#a9687f")],
  [5, rgb("#173a5e", "#2c6399", "#bd8168")],
  [14, rgb("#173a5e", "#1f63a3", "#4a8fc9")],
];
const SOIR: [number, Couleurs][] = [
  [-14, rgb("#081428", "#0d2140", "#1a3560")],
  [-7, rgb("#0e1a38", "#2c2f63", "#6b4579")],
  [-1, rgb("#152c50", "#574a7c", "#b8604f")],
  [5, rgb("#173a5e", "#35619a", "#c07a48")],
  [14, rgb("#173a5e", "#1f63a3", "#4a8fc9")],
];
function couleurs(h: number, matin: boolean): string[] {
  const l = matin ? MATIN : SOIR;
  const i = l.findIndex(([x]) => h < x);
  const [a, b] = i < 0 ? [l[l.length - 1], l[l.length - 1]] : [l[Math.max(0, i - 1)], l[i]];
  const t = a[0] === b[0] ? 0 : (h - a[0]) / (b[0] - a[0]);
  return a[1].map((c, k) => `rgb(${c.map((v, j) => Math.round(v + (b[1][k][j] - v) * t)).join(" ")})`);
}

export type Ciel = {
  nuit: boolean;
  /** Place du soleil (ou de la lune) sur son arc, de 0 à 1. */
  place: number;
  debut: string;
  fin: string;
  couleurs: string[];
  /** De 0 à 1 : étoiles visibles. */
  etoiles: number;
};
const enHeure = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`;
};
export function cielDe(now: number): Ciel {
  const p = aParis(now);
  const min = p.getHours() * 60 + p.getMinutes();
  const u = new Date(now);
  const ecart = min - (u.getUTCHours() * 60 + u.getUTCMinutes());
  const decalage = ecart < -720 ? ecart + 1440 : ecart > 720 ? ecart - 1440 : ecart;
  const { decl, midi } = soleilDe(p, decalage);
  // Le soleil se lève quand son bord touche l'horizon (−0,83°).
  const demi = (Math.acos((Math.sin(-0.83 * RAD) - Math.sin(LAT) * Math.sin(decl)) / (Math.cos(LAT) * Math.cos(decl))) / RAD) * 4;
  const lever = midi - demi;
  const coucher = midi + demi;
  const nuit = min < lever || min >= coucher;
  const h = hauteur(min, decl, midi);
  const duree = 1440 - (coucher - lever);
  return {
    nuit,
    place: nuit ? ((min - coucher + 1440) % 1440) / duree : (min - lever) / (coucher - lever),
    debut: enHeure(nuit ? coucher : lever),
    fin: enHeure(nuit ? lever : coucher),
    couleurs: couleurs(h, min < midi),
    etoiles: Math.min(1, Math.max(0, (-h - 3) / 8)),
  };
}

const NUIT = ["Les clients dorment, repose-toi aussi.", "Demain sera une belle journée.", "On éteint tout, à demain."];
const AUBE = ["Un petit café et c'est parti.", "La journée commence en douceur.", "Une belle journée devant toi."];
const MATINEE = ["Un client à la fois, tout va bien.", "On commence par le plus important.", "Un sourire au téléphone, ça s'entend."];
const MIDI = ["Bon appétit !", "Une petite pause, ça compte aussi.", "On souffle un peu, puis on reprend."];
const APREM = ["On tient le bon bout.", "Un client rappelé, un client content.", "Encore un petit effort, ça avance."];
const SOIREE = ["Belle journée de travail, merci.", "Un dernier petit tour, puis on souffle.", "Le reste peut attendre demain."];
const REPOS = ["C'est le week-end, profite bien.", "Aujourd'hui, on se repose.", "Du temps pour toi, ça fait du bien."];

/** Le soir et la nuit, plus d'arc : juste « Bonne soirée » (Jonas, 30/12). Le matin commence à 5 h, comme le petit mot, même s'il fait encore nuit. */
export function estLeSoir(now: number): boolean {
  const h = aParis(now).getHours();
  return h < 5 || h >= 21 || (h >= 12 && cielDe(now).nuit);
}
/** L'heure de Paris, celle des clients, même si le téléphone est réglé sur un autre pays. */
export function heureFrancaise(now: number): string {
  const p = aParis(now);
  return `${p.getHours()}:${String(p.getMinutes()).padStart(2, "0")}`;
}

/** Le bonjour, et un petit mot qui change chaque jour, avec l'heure et avec ce qui est déjà fait. */
export function bonjourDe(now: number, faits: number, reste: number): { bonjour: string; mot: string } {
  const p = aParis(now);
  const h = p.getHours() + p.getMinutes() / 60;
  const j = p.getDay();
  const graine = Array.from(ymdOf(p)).reduce((x, c) => x + c.charCodeAt(0), 0);
  const un = (l: string[]) => l[graine % l.length];
  const nuit = h >= 21.5 || h < 5;
  const salut = estLeSoir(now) ? "Bonne soirée" : "Bonjour";
  const mot = nuit
    ? un(NUIT)
    : j === 0 || (j === 6 && h >= 13)
      ? un(REPOS)
      : !reste && faits
        ? "Tout est fait, bravo !"
        : faits >= 5 && h >= 14
          ? `Déjà ${faits} clients vus, bravo !`
          : un(h < 9 ? AUBE : h < 12 ? MATINEE : h < 13.75 ? MIDI : h < 18 ? APREM : SOIREE);
  return { bonjour: salut, mot };
}
