import { Fragment, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AlarmClock, CalendarCheck, CalendarClock, Check, ChevronDown, ChevronRight, FileCheck, FileText, Gift, Hand, MessagesSquare, PhoneMissed, Star, ThumbsDown, ThumbsUp, type LucideIcon } from "lucide-react";
import { LogoGoogle } from "@/components/AvisGoogle";
import { PlanningChantiers } from "@/pages/pagesAPart";
import { WhatsAppPlein } from "@/components/appli/Morceaux";
import { LogoGmail, LogoWhatsApp } from "@/components/appli/Logos";
import FeuilleBas, { useFermerFeuille } from "@/components/FeuilleBas";
import { ChoixAppel } from "@/components/AppelTel";
import LienSuivi from "@/components/LienSuivi";
import { etiquetteApres, heureDuRappel, noterMot, noterResultat, phraseMoment, poserEtiquette, poserGroupe, poserMoi, poserRappel, type Moment, type Resultat, type Retour } from "@/components/appli/actions";
import { ListeGroupes } from "@/components/appli/Groupes";
import { aFamilles, familleDe, famillesDe } from "@/lib/familles";
import { telValide } from "@/components/NouveauLeadDialog";
import { aParis, LEADS_BOARD_ID, LEAD_STATUSES, formatPhone, statusInfo, type Lead } from "@/lib/crm";
import { ATTRIBUE_KEY, LEAD_COLUMNS, prenomAuto } from "@/lib/crmColumns";
import { useLeads } from "@/lib/crmStore";
import { couleurTel, etiquettesUtiles, nomCourt, nomEtiquette, teinte } from "@/lib/etiquetteTel";
import { equipe } from "@/lib/fileAppel";
import { groupesDe, ouvrirClient } from "@/lib/ficheClient";
import { aWhatsApp, lienMot, motsPour, type CleMot, type Mot } from "@/lib/motsWhatsApp";
import { chauffageDe } from "@/lib/essentielClient";
import { reponsesFacebook } from "@/lib/noteLead";
import { ymdOf } from "@/lib/rappel";
import { trancheInfo } from "@/lib/tranche";
import { dire, majTel, ouvrirFeuille, useRetour, useTel, type FeuilleTel } from "@/lib/telephone";
import { etapeOptions, findEtapeColumn } from "@/pages/DossiersBoard";
import DocumentsPanel from "@/pages/DocumentsPanel";
import { changerEtape, changerGroupe, modifierClient, patchLead } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// Les feuilles du bas d'un client : son étiquette, quand le rappeler, « Alors ? » au retour d'un appel, son dossier.
// Une seule ouverte à la fois, depuis n'importe quel écran : ouvrirFeuille("etiquette", id) (lib/telephone.ts).
// ─────────────────────────────────────────────────────────────────────────

const CIVILITE = /^(m\.?|mr\.?|mme\.?|mlle|monsieur|madame)\s+/i;
/** « Martine » pour « Martine Leroy » ; « Mme Leroy » reste « Mme Leroy ». */
export const prenomDe = (l: Lead) => {
  const nom = l.name.trim();
  if (!nom) return "ce client";
  if (CIVILITE.test(nom)) return nom;
  const p = prenomAuto(nom);
  return p ? p[0].toUpperCase() + p.slice(1).toLowerCase() : nom;
};

// ── Étiquette : une petite liste juste sous le bouton touché, avec les couleurs de l'ordinateur (Jonas, 28/12). D'abord
// les plus utiles, en mots simples avec ce qu'elles veulent dire (Jonas, 29/12) ; « Toutes les étiquettes » montre le reste. ──
function MenuEtiquette({ lead, email, ancre, onFermer }: { lead: Lead; email: string; ancre: NonNullable<FeuilleTel["ancre"]>; onFermer: () => void }) {
  useRetour(true, onFermer);
  const [tout, setTout] = useState(false);
  const boite = useRef<HTMLDivElement>(null);
  const toutes = LEAD_STATUSES.filter((s) => s.label && (!(s as { off?: boolean }).off || s.key === lead.status));
  const utiles = etiquettesUtiles<(typeof LEAD_STATUSES)[number]>(LEAD_STATUSES, lead.status);
  const liste: { s: (typeof toutes)[number]; aide?: string }[] = tout ? toutes.map((s) => ({ s })) : utiles;
  const plus = !tout && toutes.length > utiles.length;
  const grand = document.documentElement.classList.contains("crm-grand") ? 1.13 : 1;
  const rang = Math.round((tout ? 46 : 56) * grand);
  const pied = plus ? Math.round(50 * grand) : 0;
  const H = window.innerHeight;
  const dessous = H - ancre.bottom - 16;
  const dessus = ancre.top - 16;
  const enBas = dessous >= rang * 5 + pied || dessous >= dessus;
  const place = (enBas ? dessous : dessus) - pied;
  // Tout ne rentre pas : la dernière est coupée, on voit qu'il y en a d'autres.
  const entier = liste.length * rang;
  const haut = entier <= place && (!tout || liste.length < 8) ? entier : (Math.max(2, Math.min(tout ? 7 : 9, Math.floor(place / rang - 0.5))) + 0.5) * rang;
  // Un voile en haut ou en bas tant qu'il reste des étiquettes de ce côté.
  const [reste, setReste] = useState({ h: false, b: false });
  const voir = useCallback(() => {
    const e = boite.current;
    if (!e) return;
    const h = e.scrollTop > 4, b = e.scrollTop + e.clientHeight < e.scrollHeight - 4;
    setReste((x) => (x.h === h && x.b === b ? x : { h, b }));
  }, []);
  const large = Math.min(Math.max(ancre.width, Math.round((tout ? 224 : 268) * grand)), 340, window.innerWidth - 24);
  const gauche = Math.max(12, Math.min(ancre.left, window.innerWidth - large - 12));
  useLayoutEffect(() => {
    const e = boite.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    // L'étiquette actuelle au milieu : on descend ou on remonte pour choisir.
    if (boite.current && e) boite.current.scrollTop = e.offsetTop - (boite.current.clientHeight - rang) / 2;
    voir();
  }, [voir, tout, rang]);
  return createPortal(
    <>
      <button type="button" aria-label="Fermer" className="tel-dehors" onClick={onFermer} />
      <div dir="ltr" className={`tel-deroule ${enBas ? "" : "dessus"} ${reste.h ? "encore-haut" : ""} ${reste.b ? "encore-bas" : ""}`} style={{ left: gauche, width: large, height: haut + pied, ...({ "--pied": `${pied}px` } as CSSProperties), ...(enBas ? { top: ancre.bottom + 4 } : { bottom: H - ancre.top + 4 }) }}>
        <div ref={boite} onScroll={voir} data-menu-etiquette="" role="menu" aria-label={`Étiquette de ${prenomDe(lead)}`} style={{ height: haut }}>
          {liste.map(({ s, aide }) => (
            <button key={s.key} type="button" data-etiquette={s.key} aria-pressed={s.key === lead.status} onClick={() => (onFermer(), void poserEtiquette(lead, s.key, email))} style={{ ...teinte(couleurTel(s)), height: rang }}>
              <span>
                {nomEtiquette(s.label)}
                {aide && <small>{aide}</small>}
              </span>
              {s.key === lead.status && <Check size={17} strokeWidth={3} />}
            </button>
          ))}
        </div>
        {plus && (
          <button type="button" data-toutes="" className="pied" style={{ height: pied }} onClick={() => setTout(true)}>
            <span>Toutes les étiquettes</span>
            <ChevronRight size={18} strokeWidth={2.4} />
          </button>
        )}
      </div>
    </>,
    document.body,
  );
}

// ── Quand rappeler ? Un seul geste dans la plupart des cas. ──
const dansJours = (n: number) => {
  const d = aParis();
  d.setDate(d.getDate() + n);
  return d;
};
const heureCourte = (h: string) => h.replace(/^0/, "").replace(":00", " h").replace(":", " h ");
const HEURES = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00", "18:30", "19:00"];
const proposes = (): { t: string; m: Moment }[] => {
  const h = aParis().getHours() + aParis().getMinutes() / 60;
  const auj = ymdOf(aParis());
  const versLundi = (8 - aParis().getDay()) % 7 || 7;
  // Samedi : on n'appelle pas le dimanche, le jour suivant est lundi.
  const samedi = aParis().getDay() === 6;
  const suivant = { t: samedi ? "Lundi" : "Demain", d: ymdOf(dansJours(samedi ? 2 : 1)) };
  const l = [
    h < 12 && { t: "Cet après-midi", m: { d: auj, h: "14:00" } },
    h < 17.5 && { t: "Ce soir", m: { d: auj, h: "18:00" } },
    ...["10:00", "14:00", "18:00"].map((x) => ({ t: suivant.t, m: { d: suivant.d, h: x } })),
  ].filter((x): x is { t: string; m: Moment } => !!x);
  return [...l.slice(0, 3), versLundi > 2 ? { t: "Lundi", m: { d: ymdOf(dansJours(versLundi)), h: "10:00" } } : { t: "Dans 7 jours", m: { d: ymdOf(dansJours(7)), h: "10:00" } }];
};

export function QuandRappeler({ lead, jour, onChoisir, onSans }: { lead: Lead; /** Jour déjà choisi dans le planning : il reste l'heure. */ jour?: string; onChoisir: (m: Moment) => void; /** Lien du bas : pas de rappel, ou enlever celui qui existe. */ onSans?: () => void }) {
  // Le soir, plus d'heure libre aujourd'hui : on propose les prochains moments, comme d'habitude.
  const heure = jour && (jour > ymdOf(aParis()) ? "10:00" : HEURES.find((h) => h > aParis().toTimeString().slice(0, 5)));
  const [precis, setPrecis] = useState(!!heure);
  const [m, setM] = useState<Moment>(() => (jour && heure ? { d: jour, h: heure } : lead.rappelLe >= ymdOf(aParis()) && lead.rappelLe ? { d: lead.rappelLe, h: heureDuRappel(lead) || "10:00" } : { d: ymdOf(dansJours(1)), h: "10:00" }));
  const jours = useMemo(() => Array.from({ length: 21 }, (_, i) => dansJours(i)), []);
  // Aujourd'hui, les heures déjà passées ne se choisissent plus.
  const passee = (d: string, h: string) => d === ymdOf(aParis()) && h <= `${String(aParis().getHours()).padStart(2, "0")}:${String(aParis().getMinutes()).padStart(2, "0")}`;
  const poserJour = (d: string) => setM({ d, h: passee(d, m.h) ? HEURES.find((h) => !passee(d, h)) ?? "20:00" : m.h });
  if (!precis)
    return (
      <>
        <div className="tel-choix">
          {proposes().map(({ t, m: x }) => (
            <button key={x.d + x.h} type="button" data-moment={`${x.d} ${x.h}`} onClick={() => onChoisir(x)} className="tel-case">
              {t}
              <small>{heureCourte(x.h)}</small>
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setPrecis(true)} className="tel-lien">
          Choisir le jour et l'heure
        </button>
        {onSans && (
          <button type="button" onClick={onSans} className={`tel-lien ${lead.rappelLe ? "rouge" : ""}`} style={{ marginTop: 0 }}>
            {lead.rappelLe ? "Enlever le rappel" : "Pas de rappel"}
          </button>
        )}
      </>
    );
  const listeJours = jours.some((d) => ymdOf(d) === m.d);
  const listeHeures = HEURES.includes(m.h);
  return (
    <>
      <div className="tel-jours">
        {jours.map((d, i) => {
          const y = ymdOf(d);
          return (
            <button key={y} type="button" aria-pressed={m.d === y} onClick={() => poserJour(y)} ref={m.d === y ? (e) => e?.parentElement && e.dataset.vu !== "1" && ((e.dataset.vu = "1"), (e.parentElement.scrollLeft = e.offsetLeft - 90)) : undefined}>
              {i ? d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "").replace(/^./, (c) => c.toUpperCase()) : "Auj."}
              <b>{d.getDate()}</b>
            </button>
          );
        })}
        <label aria-pressed={!listeJours} style={{ padding: "0 14px" }}>
          {listeJours ? "Autre" : new Date(`${m.d}T12:00:00`).toLocaleDateString("fr-FR", { month: "short" })}
          <b>{listeJours ? "…" : Number(m.d.slice(8))}</b>
          <input type="date" aria-label="Autre jour" min={ymdOf(aParis())} value={m.d} onChange={(e) => e.target.value && poserJour(e.target.value)} />
        </label>
      </div>
      <div className="tel-heures">
        {HEURES.map((h) => (
          <button key={h} type="button" aria-pressed={m.h === h} disabled={passee(m.d, h)} onClick={() => setM({ ...m, h })}>
            {h}
          </button>
        ))}
        <label aria-pressed={!listeHeures}>
          {listeHeures ? "Autre" : m.h}
          <input type="time" aria-label="Autre heure" step={300} value={m.h} onChange={(e) => e.target.value && setM({ ...m, h: e.target.value })} />
        </label>
      </div>
      <button type="button" onClick={() => onChoisir(m)} className="tel-gros">
        Rappeler {phraseMoment(m)}
      </button>
    </>
  );
}

function Rappel({ lead, email, jour }: { lead: Lead; email: string; jour?: string }) {
  const fermer = useFermerFeuille();
  return <QuandRappeler lead={lead} jour={jour} onChoisir={(m) => (fermer(), void poserRappel(lead, m, email))} onSans={lead.rappelLe ? () => (fermer(), void poserRappel(lead, { d: "", h: "" }, email)) : undefined} />;
}

// ── Au retour de l'appel ──
export const REPONSES: { r: Resultat; t: string; I: typeof ThumbsUp; hex: string }[] = [
  { r: "oui", t: "Intéressé", I: ThumbsUp, hex: "#037f4c" },
  { r: "pasrep", t: "NRP", I: PhoneMissed, hex: "#ca8a04" },
  { r: "rappeler", t: "À rappeler", I: CalendarClock, hex: "#7c3aed" },
  { r: "non", t: "Pas intéressé", I: ThumbsDown, hex: "#be123c" },
];
/** Le nom sur le bouton : « NRP » au premier appel sans réponse, « NRP2 » ensuite, avec « Pas répondu » en petit. */
export const NomReponse = ({ lead, r, t }: { lead: Lead; r: Resultat; t: string }) => {
  const s = r === "pasrep" ? etiquetteApres(lead, r) : "";
  return r === "pasrep" ? (
    <span>
      {s ? nomEtiquette(statusInfo(s).label) : t} <small className="block">Pas répondu</small>
    </span>
  ) : (
    <>{t}</>
  );
};
function ApresAppel({ lead, email, onQuand, onEcrire }: { lead: Lead; email: string; onQuand: () => void; onEcrire: () => void }) {
  const [fait, setFait] = useState<Resultat | null>(null);
  const [retour, setRetour] = useState<Retour | null>(null);
  const [attend, setAttend] = useState(false);
  const choisi = useRef<Resultat>("oui");
  // À la fin de chaque appel, on propose d'écrire au client (Jonas, 29/12).
  const ecrire = (r: Resultat) => (setFait(r), onEcrire());
  const repondre = async (r: Resultat) => {
    if (attend) return;
    if (r === "pasrep" || r === "non") return void noterResultat(lead, r, email), ecrire(r);
    choisi.current = r;
    setAttend(true);
    const x = await noterResultat(lead, r, email);
    setAttend(false);
    if (!x) return;
    setRetour(x);
    onQuand();
  };
  if (fait) return <ApresMots lead={lead} r={fait} email={email} />;
  if (retour) return <QuandRappeler lead={lead} onChoisir={(m) => (void poserRappel(lead, m, email, retour), ecrire(choisi.current))} onSans={() => ecrire(choisi.current)} />;
  return (
    <div className="tel-choix">
      {REPONSES.map(({ r, t, I, hex }) => {
        const s = etiquetteApres(lead, r);
        return (
          <button key={r} type="button" data-resultat={r} disabled={attend} onClick={() => void repondre(r)} className="tel-case res">
            <i className="tel-pastille" style={teinte(s ? couleurTel(statusInfo(s)) : hex)}>
              <I size={22} strokeWidth={2.1} />
            </i>
            <NomReponse lead={lead} r={r} t={t} />
          </button>
        );
      })}
    </div>
  );
}

// ── Un petit mot sur WhatsApp : le plus utile en premier, déjà écrit (lib/motsWhatsApp.ts) ──
const ICONES: Record<CleMot, [LucideIcon, string]> = {
  avis: [Star, "#1f4b7f"],
  bienvenue: [Hand, "#16a34a"],
  injoignable: [PhoneMissed, "#ca8a04"],
  documents: [FileText, "#1f4b7f"],
  proposition: [FileCheck, "#0f8a5f"],
  pose: [CalendarCheck, "#7c3aed"],
  visite: [CalendarCheck, "#0284c7"],
  appel: [AlarmClock, "#ea580c"],
  parrainage: [Gift, "#c2410c"],
};
const LigneMot = ({ lead, email, mot, logo, onClick }: { lead: Lead; email: string; mot: Mot; /** Le logo WhatsApp au lieu de l'icône du message. */ logo?: boolean; onClick?: () => void }) => {
  const fermer = useFermerFeuille();
  const [I, hex] = ICONES[mot.k];
  return (
    <a href={lienMot(lead, mot)} target="_blank" rel="noreferrer" data-mot={mot.k} onClick={() => (onClick?.(), fermer(), void noterMot(lead, mot, email))} className="tel-rang option">
      {logo ? (
        <LogoWhatsApp />
      ) : mot.k === "avis" ? (
        <i className="tel-pastille google">
          <LogoGoogle />
        </i>
      ) : (
        <i className="tel-pastille" style={teinte(hex)}>
          <I size={21} strokeWidth={2.1} />
        </i>
      )}
      <span>
        {mot.titre}
        <small className="dessous">{mot.aide}</small>
      </span>
      <ChevronRight size={19} strokeWidth={2.2} />
    </a>
  );
};
/** À la fin d'un appel : le mot WhatsApp qui va avec la réponse, déjà écrit, ou un mail. Rien ne part tout seul. */
export function ApresMots({ lead, r, email, onOuvrir }: { lead: Lead; r: Resultat; email: string; onOuvrir?: () => void }) {
  const fermer = useFermerFeuille();
  const mots = motsPour(lead);
  const cle: CleMot[] = r === "pasrep" ? ["injoignable"] : r === "rappeler" ? ["appel"] : r === "oui" ? ["appel", "documents"] : [];
  const mot = cle.map((k) => mots.find((m) => m.k === k)).find(Boolean);
  const suite = (f: () => void) => () => (onOuvrir?.(), fermer(), f());
  return (
    <div data-apres-mots={r}>
      {aWhatsApp(lead.phone) &&
        (mot ? (
          <LigneMot logo lead={lead} email={email} mot={{ ...mot, aide: "WhatsApp, déjà écrit" }} onClick={onOuvrir} />
        ) : (
          <button type="button" data-apres="whatsapp" onClick={suite(() => setTimeout(() => ouvrirFeuille("ecrire", lead.id), 260))} className="tel-rang option">
            <LogoWhatsApp />
            <span>
              Un message WhatsApp
              <small className="dessous">Choisir le message</small>
            </span>
            <ChevronRight size={19} strokeWidth={2.2} />
          </button>
        ))}
      <button type="button" data-apres="mail" onClick={suite(() => ouvrirClient(lead.id, { bulle: true, mail: true }))} className="tel-rang option">
        <LogoGmail />
        <span>
          Un mail
          <small className="dessous">{lead.email ? "Avec un modèle ou votre texte" : "Son adresse est à demander"}</small>
        </span>
        <ChevronRight size={19} strokeWidth={2.2} />
      </button>
    </div>
  );
}
// Le vrai fichier PDF, par le partage du téléphone (un lien WhatsApp ne peut pas joindre de fichier) : on choisit
// WhatsApp, puis le client. Chargé d'avance : le téléphone refuse le partage s'il faut attendre après le toucher.
// La ligne est là dès l'ouverture (elle arrivait une seconde après et poussait tout, Jonas, 28/12).
const NOM_PDF = "Pompe-a-chaleur-IP5-Energie.pdf";
let pdfGarde: File | null = null;
let partageable: boolean | undefined;
const peutPartager = () => (partageable ??= !!navigator.canShare?.({ files: [new File(["%PDF"], NOM_PDF, { type: "application/pdf" })] }));
function JoindrePdf() {
  const fermer = useFermerFeuille();
  const [pdf, setPdf] = useState<File | null>(pdfGarde);
  useEffect(() => {
    if (pdfGarde || !peutPartager()) return;
    let la = true;
    fetch("/brochure/pompe-a-chaleur-ip5-energie.pdf")
      .then((r) => (r.ok && /pdf/.test(r.headers.get("content-type") ?? "") ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        pdfGarde = new File([b], NOM_PDF, { type: "application/pdf" });
        if (la) setPdf(pdfGarde);
      })
      .catch(() => {});
    return () => void (la = false);
  }, []);
  if (!peutPartager()) return null;
  const partager = async () => {
    if (!pdf) return dire("Le PDF se prépare, réessayez dans un instant.");
    await navigator.share({ files: [pdf] }).then(
      () => fermer(),
      (e) => e?.name !== "AbortError" && dire("Le PDF n'a pas pu être partagé."),
    );
  };
  return (
    <button type="button" data-mot="pdf" onClick={() => void partager()} className="tel-rang option">
      <i className="tel-pastille" style={teinte("#c0452b")}>
        <FileText size={21} strokeWidth={2.1} />
      </i>
      <span>
        Envoyer la brochure en PDF
        <small className="dessous">Choisissez WhatsApp, puis le client</small>
      </span>
      <ChevronRight size={19} strokeWidth={2.2} />
    </button>
  );
}

function Ecrire({ lead, email }: { lead: Lead; email: string }) {
  const fermer = useFermerFeuille();
  const mots = motsPour(lead);
  return (
    <div style={{ marginTop: 10 }}>
      {mots.map((m) => (
        <Fragment key={m.k}>
          <LigneMot lead={lead} email={email} mot={m} />
          {m.k === "bienvenue" && <JoindrePdf />}
        </Fragment>
      ))}
      {!mots.some((m) => m.k === "bienvenue") && <JoindrePdf />}
      <a href={lienMot(lead)} target="_blank" rel="noreferrer" data-mot="vide" data-wa-client={lead.id} onClick={() => fermer()} className="tel-rang option">
        <i className="tel-pastille" style={teinte("#16a34a")}>
          <WhatsAppPlein taille={24} />
        </i>
        <span>
          Ouvrir la conversation
          <small className="dessous">Sans message</small>
        </span>
        <ChevronRight size={19} strokeWidth={2.2} />
      </a>
    </div>
  );
}

// ── Le dossier : les cases qu'on corrige au téléphone, puis tout le reste ──
const Champ = ({ nom, valeur, onSave, clavier }: { nom: string; valeur: string; onSave: (v: string) => void; clavier?: "numeric" | "tel" | "email" }) => {
  const [v, setV] = useState(valeur);
  useEffect(() => setV(valeur), [valeur]);
  return (
    <label className="tel-champ">
      <span>{nom}</span>
      <input value={v} inputMode={clavier} autoComplete="off" autoCapitalize={clavier === "email" ? "none" : undefined} enterKeyHint="done" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} onBlur={() => v.trim() !== valeur && onSave(v.trim())} />
    </label>
  );
};
const Choix = ({ nom, valeur, options, onSave }: { nom: string; valeur: string; options: { k: string; t: string }[]; onSave: (v: string) => void }) => (
  <label className="tel-champ choix">
    <span>{nom}</span>
    <select value={valeur} onChange={(e) => onSave(e.target.value)}>
      {options.map((o) => (
        <option key={o.k} value={o.k}>
          {o.t}
        </option>
      ))}
    </select>
    <ChevronDown size={19} />
  </label>
);

// Les quatre profils, écrits comme le simulateur du site les enregistre.
const REVENUS = [
  { k: "Très modeste (bleu)", t: "Bleu, très modestes" },
  { k: "Modeste (jaune)", t: "Jaune, modestes" },
  { k: "Intermédiaire (violet)", t: "Violet, moyens" },
  { k: "Supérieur (rose)", t: "Rose, élevés" },
];

/** Ses papiers : ce qui manque, une photo en un geste, et la demande par WhatsApp (Jonas, 29/12). */
const Papiers = ({ lead, email }: { lead: Lead; email: string }) => {
  const mot = aWhatsApp(lead.phone) ? motsPour(lead).find((m) => m.k === "documents") : undefined;
  return (
    <DocumentsPanel
      demander={
        mot && (
          <a href={lienMot(lead, mot)} target="_blank" rel="noreferrer" data-mot="documents" onClick={() => void noterMot(lead, mot, email)} className="tel-gros whatsapp">
            <LogoWhatsApp taille={24} /> Demander ce qui manque
          </a>
        )
      }
      ownerType="lead" ownerId={lead.id} ownerName={lead.name} email={email} stored={{ docCount: lead.docCount, docCats: lead.docCats }} onSummary={(x) => void patchLead(lead.id, email, x).catch(console.error)}
    />
  );
};

function Dossier({ lead, email, ou }: { lead: Lead; email: string; /** La partie touchée dans la fiche : la feuille s'ouvre dessus. */ ou?: string }) {
  const boite = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = ou && ou !== "Contact" && boite.current?.querySelector<HTMLElement>(`[data-ou="${ou}"]`);
    const f = boite.current?.closest<HTMLElement>(".tel-feuille");
    if (e && f) f.scrollTop = e.getBoundingClientRect().top - f.getBoundingClientRect().top - 24;
  }, [ou]);
  const fermer = useFermerFeuille();
  const f = lead.fields;
  const profil = trancheInfo(f.tranche || String(reponsesFacebook(lead)["Revenus"] ?? ""))?.name.toLowerCase();
  const revenus = REVENUS.find((r) => profil && r.k.includes(profil))?.k ?? "";
  const faire = (p: Promise<unknown>) => p.catch(() => dire("Pas enregistré. Vérifiez la connexion et réessayez."));
  const poser = (patch: Record<string, unknown>) => void faire(modifierClient(lead, lead.id, patch, email));
  const col = findEtapeColumn(LEAD_COLUMNS);
  const groupes = groupesDe(lead.board || LEADS_BOARD_ID);
  const aller = (x: () => void) => (fermer(), x());
  return (
    <>
      <div ref={boite} className="tel-champs" style={{ marginTop: 6 }}>
        <h3 className="tel-section large" data-ou="Contact">Contact</h3>
        <Champ nom="Nom" valeur={lead.name} onSave={(name) => poser({ name })} />
        <Champ nom="Téléphone" clavier="tel" valeur={lead.phone ? formatPhone(lead.phone) : ""} onSave={(v) => poser({ phone: telValide(v) ?? v })} />
        <div className="large">
          <Champ nom="Mail" clavier="email" valeur={lead.email} onSave={(email) => poser({ email })} />
        </div>
        <Champ nom="Code postal" clavier="numeric" valeur={lead.postalCode} onSave={(postalCode) => poser({ postalCode })} />
        <Champ nom="Ville" valeur={lead.city} onSave={(city) => poser({ city })} />
        <h3 className="tel-section large" data-ou="Maison">Maison</h3>
        <Champ nom="Chauffage" valeur={f.chauffageSite || chauffageDe(lead)} onSave={(v) => poser({ "fields.chauffageSite": v })} />
        <Champ nom="Surface (m²)" clavier="numeric" valeur={f.surface ?? ""} onSave={(v) => poser({ "fields.surface": v })} />
        <h3 className="tel-section large" data-ou="Revenus">Revenus</h3>
        <Champ nom="Personnes au foyer" clavier="numeric" valeur={f.foyerSite ?? ""} onSave={(v) => poser({ "fields.foyerSite": v })} />
        <Choix nom="Revenus" valeur={revenus} options={[{ k: "", t: "À demander" }, ...REVENUS]} onSave={(v) => poser({ "fields.tranche": v })} />
        <h3 className="tel-section large" data-ou="Suivi">Suivi</h3>
        <Choix nom="Suivi par" valeur={f[ATTRIBUE_KEY] ?? ""} options={[{ k: "", t: "Personne" }, ...equipe().map((o) => ({ k: o.key, t: o.label }))]} onSave={(v) => poser({ [`fields.${ATTRIBUE_KEY}`]: v })} />
        {groupes.length > 1 && (aFamilles(lead.board) ? <Choix nom="Groupe" valeur={familleDe(lead, groupes)} options={famillesDe(groupes).map((g) => ({ k: g.id, t: nomCourt(g.title) }))} onSave={(v) => void poserGroupe(lead, v, email)} /> : <Choix nom="Groupe" valeur={(groupes.find((g) => g.id === lead.group) ?? groupes[0]).id} options={groupes.map((g) => ({ k: g.id, t: nomCourt(g.title) }))} onSave={(v) => void faire(changerGroupe(lead, groupes, v, email))} />)}
        {col && <Choix nom="Étape" valeur={f[col.key] ?? ""} options={[{ k: "", t: "Pas d'étape" }, ...etapeOptions(col).map((o) => ({ k: o.key, t: nomCourt(o.label) }))]} onSave={(v) => void faire(changerEtape(lead, col, v, email))} />}
      </div>
      {lead.createdAt && <p className="tel-aide">Arrivé le {new Date(lead.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}</p>}
      <div style={{ marginTop: 14 }}>
        <button type="button" onClick={() => aller(() => ouvrirClient(lead.id, { complete: true }))} className="tel-rang">
          <FileText size={22} strokeWidth={1.9} />
          <span>Fiche complète</span>
          <ChevronRight size={19} strokeWidth={2.2} />
        </button>
        <button type="button" onClick={() => aller(() => ouvrirClient(lead.id, { bulle: true, echanges: true }))} className="tel-rang">
          <MessagesSquare size={22} strokeWidth={1.9} />
          <span>Envoyer un mail ou un SMS</span>
          <ChevronRight size={19} strokeWidth={2.2} />
        </button>
        <LienSuivi appli lead={lead} />
        <ChoixAppel />
      </div>
    </>
  );
}

/** « Dans quel groupe ? » (Jonas, 29/12) : les mêmes groupes, dans le même ordre, que sous le nom en haut de Clients. */
function Ranger({ lead, email }: { lead: Lead; email: string }) {
  const { data } = useLeads();
  const board = lead.board || LEADS_BOARD_ID;
  const groupes = groupesDe(board);
  const six = aFamilles(board);
  const ou = (l: Lead) => (six ? familleDe(l, groupes) : l.group);
  const n = (id: string) => (data ?? []).filter((l) => !l.deletedAt && (l.board || LEADS_BOARD_ID) === board && ou(l) === id).length;
  return <ListeGroupes simple={six} groupes={(six ? famillesDe(groupes) : groupes).map((g) => ({ id: g.id, titre: g.title, n: n(g.id) }))} actuel={six ? ou(lead) : ((groupes.find((g) => g.id === lead.group) ?? groupes[0])?.id ?? "")} onChoisir={(id) => void poserGroupe(lead, id, email)} />;
}

const TITRES = { etiquette: "", rappel: "Quand rappeler", dossier: "Les infos de", chantier: "", documents: "Documents de", groupe: "Ranger", ecrire: "Écrire à", apres: "Alors, avec" };

/** Posé une fois dans l'appli (AppliTelephone). */
export default function FeuillesTel({ email }: { email: string }) {
  const feuille = useTel((e) => e.feuille);
  const { data } = useLeads();
  const [quand, setQuand] = useState<"" | "quand" | "mots">("");
  useEffect(() => poserMoi(email), [email]);
  useEffect(() => setQuand(""), [feuille]);
  // La fiche peut quitter la liste pendant qu'on répond (corbeille, autre tableau) : on garde la dernière lue.
  const [garde, setGarde] = useState<Lead | null>(null);
  const lue = feuille ? data?.find((l) => l.id === feuille.id) ?? null : null;
  useEffect(() => setGarde(lue), [lue]);
  const lead = lue ?? (garde && garde.id === feuille?.id ? garde : null);
  if (!feuille || !lead) return null;
  const k = feuille.k === "apres" && quand ? (quand === "mots" ? "ecrire" : "rappel") : feuille.k;
  const titre = `${TITRES[k]} ${prenomDe(lead)}${k === "groupe" ? " dans quel groupe ?" : ""}${k === "rappel" || k === "apres" || quand === "mots" ? " ?" : ""}`;
  const props = { lead, email };
  if (feuille.k === "etiquette") return feuille.ancre ? <MenuEtiquette {...props} ancre={feuille.ancre} onFermer={() => majTel({ feuille: null })} /> : null;
  // Pré-visite et pose : la même feuille que dans Planning.
  if (feuille.k === "chantier")
    return (
      <Suspense fallback={null}>
        <PlanningChantiers email={email} onOpenLead={(id) => ouvrirClient(id)} depart={{ id: lead.id }} onFermer={() => majTel({ feuille: null })} />
      </Suspense>
    );
  return (
    <FeuilleBas key={`${feuille.k}-${feuille.id}`} titre={titre} logo={feuille.k === "ecrire" ? <LogoWhatsApp /> : undefined} sousTitre={feuille.k === "ecrire" ? "WhatsApp s'ouvre, le mot est déjà écrit." : undefined} onFermer={() => majTel({ feuille: null })}>
      {feuille.k === "rappel" && <Rappel {...props} jour={feuille.ou} />}
      {feuille.k === "apres" && <ApresAppel {...props} onQuand={() => setQuand("quand")} onEcrire={() => setQuand("mots")} />}
      {feuille.k === "dossier" && <Dossier {...props} ou={feuille.ou} />}
      {feuille.k === "documents" && <Papiers {...props} />}
      {feuille.k === "groupe" && <Ranger {...props} />}
      {feuille.k === "ecrire" && <Ecrire {...props} />}
    </FeuilleBas>
  );
}
