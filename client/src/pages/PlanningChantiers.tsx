import { useMemo, useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import BrandLoader from "@/components/BrandLoader";
import FeuilleBas from "@/components/FeuilleBas";
import { BoutonAppel, Combine, EtiquetteTel, HeureChantier, LigneTel, dansCombien, jourLong } from "@/components/appli/Morceaux";
import { ChevronLeft, ChevronRight, ChevronDown, Check, X, Phone, ExternalLink, Search, Wrench, Send, Banknote, Flag, MapPin, HardHat, Clock, Hourglass, CheckCircle2, HelpCircle, AlertTriangle, CalendarCheck, Plus, PenLine, type LucideIcon } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { TOTALS_VIEWERS, type Lead } from "@/lib/crm";
import { POSEUR } from "@/lib/crmColumns";
import { useColumnsConfig } from "@/lib/crmColumnsConfig";
import { baremeOf, ceeSeule, mprRecue, isSigne, moisSigne, peutPoser } from "@/lib/chantiers";
import { quandAppeler } from "@/lib/fileAppel";
import { ouvrirClient } from "@/lib/ficheClient";
import { lienAller } from "@/lib/liensMaps";
import { LogoGoogle } from "@/components/AvisGoogle";
import { noterMot } from "@/components/appli/actions";
import { avisDemande, lienMot, motsPour, peutDonnerAvis } from "@/lib/motsWhatsApp";
import type { PrevuLoan } from "@/lib/tourneesLoan";

// ─────────────────────────────────────────────────────────────────────────
// « Planning chantiers » : tous les clients signés, dans un calendrier (mois ou
// semaine) avec les pré-visites, les poses, les dépôts MaPrimeRénov' et les
// paiements prévus (ces derniers pour les administrateurs seulement), et ce qui
// bloque : on ne pose pas tant que la CEE ne couvre pas le fourni-posé et que
// MaPrimeRénov' n'est pas reçue (on n'avance rien).
// Tout vient des colonnes du tableau Pac Pac (🗓 Date VT, 🕘 Heure VT, 🔧 Date Pose,
// 🕘 Heure Pose, 📨 Dépôt MPR, ✅ MPR reçue, 👷 Poseur, 🔧 Pipeline, 💰 Date prévue
// de paiement) : modifier ici ou dans le tableau revient au même.
// ─────────────────────────────────────────────────────────────────────────

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayIso = () => isoOf(new Date());
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return isoOf(d);
};
const lundiDe = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const JOURS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const frDate = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "");
const frJour = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const AVANT_VT = ["", "Docs demandés", "Docs reçus", "Attente conf. VT"];

const f = (l: Lead, k: string) => String(l.fields[k] ?? "").trim();
const dateVt = (l: Lead) => f(l, "dateVt").slice(0, 10);
const datePose = (l: Lead) => f(l, "datePose").slice(0, 10);
const installe = (l: Lead) => l.fields.pipeline === "Installé";
const montantsInconnus = (l: Lead) => ceeSeule(l) === null;
const poseurOf = (l: Lead) => f(l, "poseur") || "Sans poseur";

/** Peut-on installer ce client ? */
const avis = (l: Lead) =>
  montantsInconnus(l)
    ? "Zone + profil manquant : impossible de savoir si la CEE couvre la pose."
    : peutPoser(l)
      ? mprRecue(l) ? "MaPrimeRénov' reçue : on peut poser." : baremeOf(l) === "2027" ? "Barème 2027 : CEE seules, pas de MaPrimeRénov' à attendre. On peut poser." : "La CEE couvre la pose : on peut poser."
      : "La CEE ne couvre pas la pose : on attend l'octroi MaPrimeRénov' avant d'installer.";

// Case de date ou d'heure de l'appli : la valeur en toutes lettres, le calendrier du téléphone au toucher.
const ChampDate = ({ nom, valeur, heure, onChoisir }: { nom: string; valeur: string; heure?: boolean; onChoisir: (v: string) => void }) => (
  <label className="tel-champ date">
    <span>{nom}</span>
    <b className={valeur ? "" : "vide"}>{valeur ? (heure ? valeur : frDate(valeur)) : heure ? "–" : "Choisir"}</b>
    <input type={heure ? "time" : "date"} value={valeur} onChange={(e) => onChoisir(e.target.value)} />
  </label>
);

type Etape = "vt" | "mpr" | "pret" | "pose" | "fait";
const etapeOf = (l: Lead): Etape => {
  if (installe(l)) return "fait";
  if (datePose(l)) return "pose";
  if (!dateVt(l)) return "vt";
  return peutPoser(l) ? "pret" : "mpr";
};
const ETAPES: { key: Etape; titre: string; Icone: LucideIcon; aide: string; ton: string }[] = [
  { key: "vt", titre: "Pré-visite à caler", Icone: Search, aide: "Signés sans date de pré-visite.", ton: "border-sky-300 bg-sky-50" },
  { key: "mpr", titre: "Attend MaPrimeRénov'", Icone: Hourglass, aide: "Pré-visite calée, mais la CEE ne couvre pas la pose : on attend l'octroi.", ton: "border-amber-300 bg-amber-50" },
  { key: "pret", titre: "Prêt à poser", Icone: CheckCircle2, aide: "Le dossier permet d'installer : il reste à fixer la date de pose.", ton: "border-emerald-300 bg-emerald-50" },
  { key: "pose", titre: "Pose programmée", Icone: Wrench, aide: "Date de pose fixée.", ton: "border-violet-300 bg-violet-50" },
  { key: "fait", titre: "Installés", Icone: Flag, aide: "Marqués « Installé ».", ton: "border-gray-300 bg-gray-50" },
];

type TypeEv = "vt" | "pose" | "depot" | "paiement";
const TYPES: Record<TypeEv, { label: string; icone: LucideIcon; couleur: string; hex: string; date: string; heure?: string }> = {
  vt: { label: "Pré-visite", icone: Search, couleur: "bg-sky-500", hex: "#0ea5e9", date: "dateVt", heure: "heureVt" },
  pose: { label: "Pose", icone: Wrench, couleur: "bg-violet-500", hex: "#8b5cf6", date: "datePose", heure: "heurePose" },
  depot: { label: "Dépôt MPR", icone: Send, couleur: "bg-fuchsia-500", hex: "#d946ef", date: "dateDepotMpr" },
  paiement: { label: "Paiement prévu", icone: Banknote, couleur: "bg-emerald-500", hex: "#10b981", date: "datePaiementPrevue" },
};
type Ev = { l: Lead; type: TypeEv; heure: string; alerte: boolean };

export default function PlanningChantiers({ email, onOpenLead, prevusLoan, partie = "agenda" }: { email: string; onOpenLead: (id: string) => void; prevusLoan?: PrevuLoan[]; /** Appli : l'onglet du planning affiché. */ partie?: "agenda" | "organiser" }) {
  const { data: allLeads } = useLeads();
  const { version: colsVersion } = useColumnsConfig(email, "leads");
  const admin = TOTALS_VIEWERS.includes(email.toLowerCase());
  const today = todayIso();
  const [vue, setVue] = useState<"mois" | "semaine">("mois");
  const [ref, setRef] = useState(today); // jour de référence du mois / de la semaine affichés
  const [types, setTypes] = useState<Record<TypeEv, boolean>>({ vt: true, pose: true, depot: true, paiement: admin });
  const [poseur, setPoseur] = useState("tous");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [voirFaits, setVoirFaits] = useState(false);
  const [erreur, setErreur] = useState("");
  // Appli : une liste jour par jour, ou ce qu'il reste à organiser, au lieu du calendrier de 7 colonnes.
  const mobile = useIsMobile();
  const [passes, setPasses] = useState(false);
  // Jour ouvert (clic sur une case du calendrier) : ses rendez-vous, modifiables, et l'ajout d'un rendez-vous.
  const [jourOuvert, setJourOuvert] = useState<string | null>(null);
  const [ajout, setAjout] = useState<{ type: "vt" | "pose"; id: string; heure: string }>({ type: "vt", id: "", heure: "" });
  const [enregistre, setEnregistre] = useState("");
  const [voirLoan, setVoirLoan] = useState(true);
  const [prevu, setPrevu] = useState<PrevuLoan | null>(null);

  // Clients signés (étiquettes « Signé en … ») + ceux déjà passés en pose / installés.
  const tous = useMemo(
    () =>
      (allLeads ?? [])
        .filter((l) => isSigne(l) || !!datePose(l) || installe(l) || l.fields.pipeline === "Pose programmée")
        .sort((a, b) => a.name.localeCompare(b.name, "fr")),
    [allLeads, colsVersion],
  );
  const poseurs = useMemo(() => Array.from(new Set(tous.map(poseurOf))).sort(), [tous]);
  const clients = poseur === "tous" ? tous : tous.filter((l) => poseurOf(l) === poseur);
  const parEtape = (e: Etape) => clients.filter((l) => etapeOf(l) === e);

  const evenements = useMemo(() => {
    const m = new Map<string, Ev[]>();
    for (const l of clients) {
      for (const t of Object.keys(TYPES) as TypeEv[]) {
        if (!types[t] || (t === "paiement" && !admin)) continue;
        const iso = f(l, TYPES[t].date).slice(0, 10);
        if (!iso) continue;
        const ev: Ev = { l, type: t, heure: TYPES[t].heure ? f(l, TYPES[t].heure!) : "", alerte: t === "pose" && !peutPoser(l) && !installe(l) };
        m.set(iso, [...(m.get(iso) ?? []), ev]);
      }
    }
    for (const evs of Array.from(m.values())) evs.sort((a, b) => (a.heure || "99").localeCompare(b.heure || "99"));
    return m;
  }, [clients, types, admin]);

  // Poses placées dans « Poseurs » : en pointillé, tant que la fiche n'a pas cette date.
  const loanParJour = useMemo(() => {
    const m = new Map<string, PrevuLoan[]>();
    if (!voirLoan) return m;
    for (const p of prevusLoan ?? []) {
      const l = p.leadId ? (allLeads ?? []).find((x) => x.id === p.leadId) : undefined;
      if (l && (datePose(l) === p.date || installe(l))) continue;
      if (poseur !== "tous" && l && poseurOf(l) !== poseur) continue;
      m.set(p.date, [...(m.get(p.date) ?? []), p]);
    }
    return m;
  }, [prevusLoan, allLeads, voirLoan, poseur]);
  const leadDe = (p: PrevuLoan) => (p.leadId ? (allLeads ?? []).find((x) => x.id === p.leadId) : undefined);

  // Jours affichés : mois complet (semaines entières) ou une semaine.
  const jours = useMemo(() => {
    if (vue === "semaine") return Array.from({ length: 7 }, (_, i) => addDays(lundiDe(ref), i));
    const premier = `${ref.slice(0, 8)}01`;
    const d = new Date(`${premier}T12:00:00`);
    const dernier = isoOf(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
    const out: string[] = [];
    for (let x = lundiDe(premier); x <= addDays(lundiDe(dernier), 6); x = addDays(x, 1)) out.push(x);
    return out;
  }, [vue, ref]);
  const moisRef = Number(ref.slice(5, 7)) - 1;
  const titre =
    vue === "mois"
      ? `${MOIS[moisRef]} ${ref.slice(0, 4)}`
      : `Semaine du ${new Date(`${jours[0]}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au ${new Date(`${jours[6]}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;
  const deplacer = (sens: number) => {
    if (vue === "semaine") return setRef(addDays(ref, 7 * sens));
    const d = new Date(`${ref.slice(0, 8)}01T12:00:00`);
    setRef(isoOf(new Date(d.getFullYear(), d.getMonth() + sens, 1, 12)));
  };

  const enregistrer = async (l: Lead, maj: Record<string, string>) => {
    try {
      const { m, db } = await crmFirestore();
      const data: Record<string, any> = { updatedAt: m.serverTimestamp(), updatedBy: email };
      for (const [k, v] of Object.entries(maj)) data[`fields.${k}`] = v;
      await m.updateDoc(m.doc(db, "crm_leads", l.id), data);
      setErreur("");
    } catch {
      setErreur("Modification refusée.");
    }
  };
  const poserVt = (l: Lead, iso: string) =>
    enregistrer(l, { dateVt: iso, ...(iso && AVANT_VT.includes(l.fields.pipeline ?? "") ? { pipeline: "VT programmée" } : {}) });
  const poserPose = (l: Lead, iso: string) => {
    if (iso && !peutPoser(l) && !window.confirm(`${l.name} : la CEE ne couvre pas la pose et MaPrimeRénov' n'est pas reçue. Programmer la pose quand même ?`)) return;
    return enregistrer(l, { datePose: iso, ...(iso && !installe(l) ? { pipeline: "Pose programmée" } : {}) });
  };
  const marquerInstalle = (l: Lead) => enregistrer(l, { pipeline: "Installé", ...(datePose(l) ? {} : { datePose: today }) });
  const basculerMpr = (l: Lead) => enregistrer(l, { mprRecue: mprRecue(l) ? "" : "oui" });

  // Glisser sur un jour : un client de la liste reçoit sa pré-visite (ou sa pose s'il en a déjà une) ;
  // un rendez-vous du calendrier est simplement déplacé.
  const deposer = (iso: string, data: string) => {
    const [id, type] = data.split("|");
    const l = tous.find((x) => x.id === id);
    if (!l) return;
    const t = (type in TYPES ? type : dateVt(l) ? "pose" : "vt") as TypeEv;
    if (t === "vt") poserVt(l, iso);
    else if (t === "pose") poserPose(l, iso);
    else enregistrer(l, { [TYPES[t].date]: iso });
  };

  const sel = tous.find((l) => l.id === ouvert) ?? null;
  const compte = (e: Etape) => parEtape(e).length;
  // Appli : chantiers posés dont on n'a pas encore demandé l'avis Google.
  const avisADemander = clients.filter((l) => installe(l) && peutDonnerAvis(l) && !avisDemande(l));
  // Rendez-vous sur une ligne : point de la couleur du type, heure, nom. Couleur seulement pour le type et l'alerte.
  const Puce = ({ ev, grand, ville }: { ev: Ev; grand?: boolean; ville?: boolean }) => {
    const fait = ev.type === "pose" && installe(ev.l);
    return (
      <button
        draggable
        onDragStart={(e) => e.dataTransfer.setData("text/plain", `${ev.l.id}|${ev.type}`)}
        onClick={(e) => {
          e.stopPropagation();
          setOuvert(ev.l.id);
        }}
        title={`${TYPES[ev.type].label}${ev.heure ? ` à ${ev.heure}` : ""} : ${ev.l.name}${ev.l.city ? ` (${ev.l.city})` : ""}${ev.alerte ? " · MaPrimeRénov' pas reçue" : ""}`}
        className={`group flex w-full gap-1.5 rounded px-1 text-left hover:bg-gray-100 ${grand && !ville ? "items-start" : "items-center"} ${grand ? "py-1 text-[13px]" : "py-[3px] text-[12px]"} ${fait ? "text-gray-400" : ev.alerte ? "text-red-700" : "text-gray-800"}`}
      >
        <i className={`h-2 w-2 shrink-0 rounded-full ${grand && !ville ? "mt-[6px]" : ""} ${fait ? "bg-gray-300" : ev.alerte ? "bg-red-500" : TYPES[ev.type].couleur}`} />
        {ev.heure && <span className="shrink-0 tabular-nums text-gray-500">{ev.heure}</span>}
        <span className={`min-w-0 flex-1 font-medium ${grand && !ville ? "leading-snug" : "truncate"}`}>{ev.l.name}</span>
        {ville && ev.l.city && <span className="shrink-0 truncate text-[12px] text-gray-400 max-w-[45%]">{ev.l.city}</span>}
      </button>
    );
  };

  const PuceLoan = ({ p, grand, ville }: { p: PrevuLoan; grand?: boolean; ville?: boolean }) => (
    <button
      onClick={(e) => {
        e.stopPropagation();
        setJourOuvert(p.date);
        setAjout({ type: "vt", id: "", heure: "" });
      }}
      title={`Prévu avec ${p.poseur ?? "un poseur"} : ${p.client} (${p.ville}). Pas encore inscrite dans la fiche.`}
      className={`flex w-full items-center gap-1.5 rounded px-1 text-left italic text-gray-500 hover:bg-gray-100 ${grand ? "py-1 text-[13px]" : "py-[3px] text-[12px]"}`}
    >
      <i className="h-2 w-2 shrink-0 rounded-full border border-dashed border-gray-400" />
      <span className="min-w-0 flex-1 truncate">{p.client}</span>
      {ville && <span className="shrink-0 text-[12px] text-gray-400">prévu</span>}
    </button>
  );

  if (mobile) {
    const lieu = (l: Lead) => [l.postalCode, l.city].filter(Boolean).join(" ");
    const yAller = (l: Lead) =>
      lieu(l) ? (
        <a href={lienAller(lieu(l))} target="_blank" rel="noreferrer" aria-label={`Y aller : ${l.city || l.postalCode}`} className="tel-quand info">
          <MapPin size={18} strokeWidth={2.1} /> Y aller
        </a>
      ) : null;
    const choixPoseur = poseurs.length > 1 && (
      <label className="tel-choixqui">
        {poseur === "tous" ? "Tous les poseurs" : poseur} <ChevronDown size={16} strokeWidth={2.4} />
        <select value={poseur} onChange={(e) => setPoseur(e.target.value)} aria-label="Poseur">
          <option value="tous">Tous les poseurs</option>
          {poseurs.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
    );
    const jour = (iso: string, i = 1) => (
      <section key={iso}>
        <h2 className="tel-section" data-jour={iso}>
          <span>{jourLong(iso)}</span>
          {!i && choixPoseur ? choixPoseur : <small>{dansCombien(iso)}</small>}
        </h2>
        <ul className="tel-lignes">
          {(evenements.get(iso) ?? []).map((ev) => {
            const fait = ev.type === "pose" && installe(ev.l);
            return (
              <LigneTel
                key={`${ev.l.id}-${ev.type}`}
                nom={ev.l.name || "Sans nom"}
                etiquette={<EtiquetteTel texte={fait ? "Installé" : TYPES[ev.type].label} hex={fait ? "#0f8a5f" : TYPES[ev.type].hex} />}
                infos={[ev.l.city, f(ev.l, "poseur")].filter(Boolean).join(", ")}
                texte={ev.alerte ? "MaPrimeRénov' pas reçue" : undefined}
                rouge
                gauche={<HeureChantier heure={ev.heure} />}
                droite={yAller(ev.l)}
                aller="Voir"
                onOuvrir={() => setOuvert(ev.l.id)}
              />
            );
          })}
          {(loanParJour.get(iso) ?? []).map((p) => (
            <LigneTel key={`loan-${p.ref}`} gauche={<HeureChantier heure="" />} nom={p.client} etiquette={<EtiquetteTel texte="Prévu" />} infos={[p.ville, p.poseur].filter(Boolean).join(", ")} aller="Voir" onOuvrir={() => setPrevu(p)} />
          ))}
        </ul>
      </section>
    );
    const dates = Array.from(new Set([...Array.from(evenements.keys()), ...Array.from(loanParJour.keys())])).sort();
    const avant = dates.filter((d) => d < today).reverse();
    const apres = dates.filter((d) => d >= today);
    const lPrevu = prevu ? leadDe(prevu) : undefined;
    return (
      <>
        {erreur && <p className="tel-alerte rouge">{erreur}</p>}
        {!allLeads ? (
          <BrandLoader />
        ) : partie === "agenda" ? (
          <>
            {apres.length ? (
              apres.map(jour)
            ) : (
              <>
                <h2 className="tel-section">
                  <span>Aujourd'hui</span>
                  {choixPoseur}
                </h2>
                <p className="tel-rien">Aucun chantier prévu.</p>
              </>
            )}
            {avant.length > 0 && (
              <button type="button" onClick={() => setPasses(!passes)} className="tel-lien">
                {passes ? "Cacher les dates passées" : "Voir les dates passées"}
              </button>
            )}
            {passes && avant.map((iso) => jour(iso))}
          </>
        ) : (
          <>
            {ETAPES.filter((e) => e.key !== "fait" || voirFaits).map((e) => {
              const ls = parEtape(e.key).sort((a, b) => (e.key === "pose" ? datePose(a).localeCompare(datePose(b)) : 0));
              return ls.length ? (
                <section key={e.key}>
                  <h2 className="tel-section">
                    <span>
                      {e.titre} <small>{ls.length}</small>
                    </span>
                  </h2>
                  <ul className="tel-lignes">
                    {ls.map((l) => {
                      const passee = !!datePose(l) && datePose(l) < today && !installe(l);
                      const manque = [passee && "Date passée : installé ?", e.key === "mpr" && !f(l, "dateDepotMpr") && "Dépôt MaPrimeRénov' à noter", e.key === "mpr" && montantsInconnus(l) && "Zone ou profil manquant"].filter(Boolean).join(". ");
                      const date = datePose(l) ? `Pose ${frDate(datePose(l))}` : dateVt(l) ? `Pré-visite ${frDate(dateVt(l))}` : "";
                      return (
                        <LigneTel
                          key={l.id}
                          nom={l.name || "Sans nom"}
                          etiquette={date ? <EtiquetteTel texte={date} hex={datePose(l) ? TYPES.pose.hex : TYPES.vt.hex} /> : undefined}
                          infos={[l.city, f(l, "poseur")].filter(Boolean).join(", ") || (date ? "" : "Date à choisir")}
                          texte={manque || undefined}
                          rouge
                          droite={<BoutonAppel a={{ ...quandAppeler(l), quand: "libre" }} />}
                          aller="Voir"
                          onOuvrir={() => setOuvert(l.id)}
                        />
                      );
                    })}
                  </ul>
                </section>
              ) : null;
            })}
            {avisADemander.length > 0 && (
              <section>
                <h2 className="tel-section">
                  <span>
                    Avis Google à demander <small>{avisADemander.length}</small>
                  </span>
                </h2>
                <ul className="tel-lignes">
                  {avisADemander.map((l) => {
                    const mot = motsPour(l, email).find((m) => m.k === "avis")!;
                    return (
                      <LigneTel
                        key={l.id}
                        nom={l.name || "Sans nom"}
                        etiquette={<EtiquetteTel texte="Installé" hex="#0f8a5f" />}
                        infos={l.city}
                        droite={
                          <a href={lienMot(l, mot)} target="_blank" rel="noreferrer" data-avis-google="" onClick={() => void noterMot(l, mot, email)} className="tel-quand google">
                            <LogoGoogle taille={19} /> Demander
                          </a>
                        }
                        aller="Voir"
                        onOuvrir={() => setOuvert(l.id)}
                      />
                    );
                  })}
                </ul>
              </section>
            )}
            {!clients.some((l) => !installe(l)) && !avisADemander.length && <p className="tel-rien">Rien à organiser.</p>}
            {compte("fait") > 0 && (
              <button type="button" onClick={() => setVoirFaits(!voirFaits)} className="tel-lien">
                {voirFaits ? "Cacher les installés" : `Voir les ${compte("fait")} installés`}
              </button>
            )}
          </>
        )}

        {/* Pose placée dans « Poseurs », pas encore écrite dans la fiche. */}
        {prevu && (
          <FeuilleBas titre={prevu.client} sousTitre={[`Pose prévue ${jourLong(prevu.date).toLowerCase()}`, prevu.poseur && `avec ${prevu.poseur}`].filter(Boolean).join(" ")} onFermer={() => setPrevu(null)}>
            {lPrevu ? (
              <>
                <button type="button" onClick={() => (void poserPose(lPrevu, prevu.date), setPrevu(null))} className="tel-gros">
                  Fixer la pose ce jour
                </button>
                <button type="button" onClick={() => (setPrevu(null), ouvrirClient(lPrevu.id))} className="tel-lien">
                  Ouvrir la fiche
                </button>
              </>
            ) : (
              <p className="tel-rien">Client ajouté à la main, sans fiche dans Pac Pac.</p>
            )}
          </FeuilleBas>
        )}

        {sel && (
          <FeuilleBas titre={sel.name || "Sans nom"} sousTitre={[sel.city, sel.fields.zoneProfil, sel.fields.pipeline].filter(Boolean).join(", ")} onFermer={() => setOuvert(null)}>
            <p className={`tel-avis ${montantsInconnus(sel) ? "" : peutPoser(sel) ? "vert" : "orange"}`}>{avis(sel)}</p>
            <div className="tel-champs date">
              <ChampDate nom="Pré-visite" valeur={dateVt(sel)} onChoisir={(v) => void poserVt(sel, v)} />
              <ChampDate heure nom="Heure" valeur={f(sel, "heureVt")} onChoisir={(heureVt) => void enregistrer(sel, { heureVt })} />
              <ChampDate nom="Pose" valeur={datePose(sel)} onChoisir={(v) => void poserPose(sel, v)} />
              <ChampDate heure nom="Heure" valeur={f(sel, "heurePose")} onChoisir={(heurePose) => void enregistrer(sel, { heurePose })} />
            </div>
            <div className="tel-champs">
              <label className="tel-champ choix">
                <span>Poseur</span>
                <select value={f(sel, "poseur")} onChange={(e) => enregistrer(sel, { poseur: e.target.value })}>
                  <option value="">Personne</option>
                  {POSEUR.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <ChevronDown size={19} />
              </label>
              <ChampDate nom="Devis signé le" valeur={f(sel, "dateSignature").slice(0, 10)} onChoisir={(dateSignature) => void enregistrer(sel, { dateSignature })} />
              {baremeOf(sel) === "2026" && <ChampDate nom="Dépôt MaPrimeRénov'" valeur={f(sel, "dateDepotMpr").slice(0, 10)} onChoisir={(dateDepotMpr) => void enregistrer(sel, { dateDepotMpr })} />}
              {admin && <ChampDate nom="Paiement prévu" valeur={f(sel, "datePaiementPrevue").slice(0, 10)} onChoisir={(datePaiementPrevue) => void enregistrer(sel, { datePaiementPrevue })} />}
            </div>
            <div style={{ marginTop: 14 }}>
              {baremeOf(sel) === "2026" && (
                <button type="button" aria-pressed={mprRecue(sel)} onClick={() => void basculerMpr(sel)} className="tel-rang coche">
                  <i>{mprRecue(sel) && <Check size={17} strokeWidth={3} />}</i>
                  <span>MaPrimeRénov' reçue</span>
                </button>
              )}
              <button type="button" aria-pressed={installe(sel)} disabled={installe(sel)} onClick={() => void marquerInstalle(sel)} className="tel-rang coche">
                <i>{installe(sel) && <Check size={17} strokeWidth={3} />}</i>
                <span>Installé</span>
              </button>
            </div>
            <div className="tel-deux">
              {sel.phone && (
                <a href={`tel:${sel.phone.replace(/\s/g, "")}`} data-client={sel.id} className="tel-gros vert">
                  <Combine taille={19} /> Appeler
                </a>
              )}
              <button type="button" onClick={() => (setOuvert(null), onOpenLead(sel.id))} className="tel-gros doux">
                Ouvrir la fiche
              </button>
            </div>
          </FeuilleBas>
        )}
      </>
    );
  }

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {erreur && <p className="text-sm font-semibold text-red-600">{erreur}</p>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className={`self-start rounded-xl border border-[#e6eaf2] bg-white overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white text-gray-700 border-b border-gray-100 px-3 py-2">
            <div className="flex items-center gap-1">
              <button onClick={() => deplacer(-1)} className="rounded-md p-1 text-gray-500 hover:bg-gray-100" aria-label="Précédent">
                <ChevronLeft size={20} />
              </button>
              <button onClick={() => deplacer(1)} className="rounded-md p-1 text-gray-500 hover:bg-gray-100" aria-label="Suivant">
                <ChevronRight size={20} />
              </button>
              <h2 className={`ml-1.5 text-[16px] font-bold text-gray-900 ${vue === "mois" ? "capitalize" : ""}`}>{titre}</h2>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setRef(today)} className="rounded-md border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                Aujourd'hui
              </button>
              <div className="flex rounded-md border border-gray-200 p-0.5">
                {(["mois", "semaine"] as const).map((v) => (
                  <button key={v} onClick={() => setVue(v)} className={`rounded px-2.5 py-0.5 text-xs font-semibold capitalize ${vue === v ? "bg-gray-100 text-gray-900" : "text-gray-500 hover:text-gray-800"}`}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {/* Filtres : types de rendez-vous et poseur */}
          <div className={`flex items-center gap-1 px-3 py-1.5 border-b border-gray-100 text-xs flex-wrap`}>
            {(Object.keys(TYPES) as TypeEv[])
              .filter((t) => t !== "paiement" || admin)
              .map((t) => (
                <button
                  key={t}
                  onClick={() => setTypes({ ...types, [t]: !types[t] })}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-gray-50 ${types[t] ? "text-gray-700" : "text-gray-300"}`}
                >
                  <i className={`h-2 w-2 rounded-full ${types[t] ? TYPES[t].couleur : "bg-gray-200"}`} /> {TYPES[t].label}
                </button>
              ))}
            {prevusLoan && (
              <button
                onClick={() => setVoirLoan(!voirLoan)}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-gray-50 ${voirLoan ? "text-gray-700" : "text-gray-300"}`}
                title="Poses placées dans « Poseurs », pas encore inscrites dans la fiche"
              >
                <i className="h-2 w-2 rounded-full border border-dashed border-gray-400" /> Prévu (nos poseurs)
              </button>
            )}
            <span className="flex items-center gap-1.5 px-2 text-gray-400" title="Pose programmée alors que MaPrimeRénov' n'est pas reçue">
              <i className="h-2 w-2 rounded-full bg-red-500" /> Pose sans MPR
            </span>
            <span className="ml-auto flex items-center gap-1.5 text-gray-400">
              <HardHat size={14} />
              <select value={poseur} onChange={(e) => setPoseur(e.target.value)} className="rounded-md border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700">
                <option value="tous">Tous les poseurs</option>
                {poseurs.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </span>
          </div>
          <>
          <div className="grid grid-cols-7 border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            {jours.slice(0, 7).map((iso, i) => (
              <div key={iso} className={`px-2 py-1.5 ${i >= 5 ? "bg-[#e9edf3] text-gray-500" : ""}`}>
                {JOURS[i]}
                {vue === "semaine" && <span className="ml-1 text-gray-800">{Number(iso.slice(8))}</span>}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {jours.map((iso, i) => {
              const horsMois = vue === "mois" && Number(iso.slice(5, 7)) - 1 !== moisRef;
              const weekend = i % 7 >= 5;
              const evs = evenements.get(iso) ?? [];
              const lp = loanParJour.get(iso) ?? [];
              const place = vue === "mois" ? Math.max(0, 4 - evs.length) : lp.length;
              return (
                <div
                  key={iso}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    deposer(iso, e.dataTransfer.getData("text/plain"));
                  }}
                  onClick={() => {
                    setJourOuvert(iso);
                    setAjout({ type: "vt", id: "", heure: "" });
                  }}
                  title="Cliquer pour ouvrir ce jour"
                  className={`${vue === "semaine" ? "min-h-[calc(100vh-260px)]" : "min-h-[max(112px,calc((100vh-200px)/6))]"} cursor-pointer border-b border-r border-gray-100 p-1 ${weekend ? "bg-[#e9edf3] hover:bg-[#e2e7ef]" : horsMois ? "bg-gray-50/60 hover:bg-gray-100/70" : "bg-white hover:bg-gray-50/80"}`}
                >
                  {vue === "mois" && (
                    <div className={`mb-0.5 ml-0.5 text-xs font-semibold ${iso === today ? "inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1f4b7f] text-white" : horsMois ? "text-gray-300" : "text-gray-500"}`}>{Number(iso.slice(8))}</div>
                  )}
                  {vue === "semaine" && iso === today && <div className="mb-1 h-0.5 rounded bg-[#1f4b7f]" />}
                  <div>
                    {(vue === "mois" ? evs.slice(0, 4) : evs).map((ev) => (
                      <Puce key={`${ev.l.id}-${ev.type}`} ev={ev} grand={vue === "semaine"} />
                    ))}
                    {lp.slice(0, place).map((p) => (
                      <PuceLoan key={`loan-${p.ref}`} p={p} grand={vue === "semaine"} />
                    ))}
                    {vue === "mois" && evs.length + lp.length > 4 && <p className="px-1 text-[11px] font-semibold text-gray-500">+ {evs.length + lp.length - 4} de plus</p>}
                  </div>
                </div>
              );
            })}
          </div>
          </>
        </section>

        {/* Ce qu'il faut organiser */}
        <aside className={`self-start rounded-xl border border-[#e6eaf2] bg-white xl:sticky xl:top-2 xl:max-h-[calc(100vh-24px)] xl:overflow-y-auto`}>
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2.5">
            <h3 className="text-[15px] font-bold text-gray-900">À organiser</h3>
            <button onClick={() => setVoirFaits(!voirFaits)} className="text-xs font-semibold text-gray-500 hover:text-gray-800">
              {voirFaits ? "Masquer les installés" : `Installés (${compte("fait")})`}
            </button>
          </div>
          {ETAPES.filter((e) => e.key !== "fait" || voirFaits).map((e) => {
            const ls = parEtape(e.key).sort((a, b) => (e.key === "pose" ? datePose(a).localeCompare(datePose(b)) : 0));
            return (
              <section key={e.key} className="border-b border-gray-100 last:border-b-0 py-1.5">
                <h4 title={e.aide} className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                  <e.Icone size={13} />
                  {e.titre}
                  <span className="ml-auto tabular-nums text-gray-500">{ls.length}</span>
                </h4>
                {ls.length === 0 && <p className="px-3 pb-1 text-xs text-gray-300">Aucun client.</p>}
                {ls.map((l) => {
                  const passee = !!datePose(l) && datePose(l) < today && !installe(l);
                  return (
                    <button
                      key={l.id}
                      draggable
                      onDragStart={(ev) => ev.dataTransfer.setData("text/plain", l.id)}
                      onClick={() => setOuvert(l.id)}
                      className="block w-full cursor-grab px-3 py-1.5 text-left hover:bg-gray-50"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-semibold text-gray-900">{l.name}</span>
                        {moisSigne(l) !== "—" && <span className="shrink-0 text-[11px] capitalize text-gray-400">{moisSigne(l)}</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11.5px] text-gray-500">
                        {l.city && <span>{l.city}</span>}
                        {f(l, "poseur") && <span>· {f(l, "poseur")}</span>}
                        {dateVt(l) && e.key !== "pose" && <span>· VT {frDate(dateVt(l))}{f(l, "heureVt") && ` ${f(l, "heureVt")}`}</span>}
                        {datePose(l) && <span className={passee ? "font-semibold text-red-600" : ""}>· Pose {frDate(datePose(l))}{f(l, "heurePose") && ` ${f(l, "heurePose")}`}{passee ? " · passée, installé ?" : ""}</span>}
                        {e.key === "mpr" && !f(l, "dateDepotMpr") && <span className="font-semibold text-amber-700">· dépôt MPR à noter</span>}
                        {montantsInconnus(l) && <span className="text-amber-700">· zone ou profil manquant</span>}
                      </div>
                    </button>
                  );
                })}
              </section>
            );
          })}
        </aside>
      </div>

      {/* Jour ouvert : ses rendez-vous (heure, poseur, date, installé) et l'ajout d'un rendez-vous ce jour-là */}
      {jourOuvert && (() => {
        const evs = evenements.get(jourOuvert) ?? [];
        const candidats = tous.filter((l) => (ajout.type === "vt" ? !dateVt(l) : !datePose(l) && !installe(l)));
        const choisi = tous.find((l) => l.id === ajout.id);
        const ok = (msg: string) => {
          setEnregistre(msg);
          window.setTimeout(() => setEnregistre(""), 2500);
        };
        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={() => setJourOuvert(null)}>
            <div className="w-full sm:max-w-xl max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl" dir="ltr" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-gray-100 bg-white px-4 py-3 text-gray-700">
                <button onClick={() => setJourOuvert(addDays(jourOuvert, -1))} className="rounded-md p-1 text-gray-500 hover:bg-gray-100" aria-label="Jour précédent">
                  <ChevronLeft size={20} />
                </button>
                <div className="flex-1 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{jourOuvert === today ? "Aujourd'hui" : "Journée"}</p>
                  <p className="text-[17px] font-bold capitalize leading-tight text-gray-900">{frJour(jourOuvert)}</p>
                </div>
                <button onClick={() => setJourOuvert(addDays(jourOuvert, 1))} className="rounded-md p-1 text-gray-500 hover:bg-gray-100" aria-label="Jour suivant">
                  <ChevronRight size={20} />
                </button>
                <button onClick={() => setJourOuvert(null)} className="rounded-md p-1 text-gray-500 hover:bg-gray-100" aria-label="Fermer">
                  <X size={20} />
                </button>
              </div>

              <div className="p-4 space-y-3">
                {evs.length === 0 && !(loanParJour.get(jourOuvert)?.length) && <p className="text-sm text-gray-400 text-center py-3">Aucun rendez-vous ce jour-là.</p>}
                {evs.map((ev) => {
                  const T = TYPES[ev.type];
                  const fait = ev.type === "pose" && installe(ev.l);
                  return (
                    <div key={`${ev.l.id}-${ev.type}`} className="rounded-xl border border-gray-200 p-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold text-gray-500"><i className={`h-2 w-2 rounded-full ${fait ? "bg-gray-300" : ev.alerte ? "bg-red-500" : T.couleur}`} />{fait ? "Installé" : T.label}</span>
                        <span className="font-extrabold text-gray-900 truncate">{ev.l.name}</span>
                        <span className="ml-auto text-xs text-gray-500 truncate">{ev.l.city}</span>
                      </div>
                      {ev.alerte && <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-red-600"><AlertTriangle size={13} />MaPrimeRénov' pas reçue : la CEE ne couvre pas la pose.</p>}
                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs">
                        {T.heure ? (
                          <label className="block">
                            <span className="font-semibold text-gray-500">Heure</span>
                            <input type="time" value={f(ev.l, T.heure)} onChange={(e) => enregistrer(ev.l, { [T.heure!]: e.target.value }).then(() => ok("Heure enregistrée"))} className="mt-0.5 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-gray-900" />
                          </label>
                        ) : (
                          <span />
                        )}
                        <label className="block">
                          <span className="font-semibold text-gray-500">Déplacer au</span>
                          <input
                            type="date"
                            value={jourOuvert}
                            onChange={(e) => {
                              const iso = e.target.value;
                              if (!iso) return;
                              (ev.type === "vt" ? poserVt(ev.l, iso) : ev.type === "pose" ? poserPose(ev.l, iso) : enregistrer(ev.l, { [T.date]: iso }))?.then?.(() => ok("Rendez-vous déplacé"));
                            }}
                            className="mt-0.5 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-gray-900"
                          />
                        </label>
                        {ev.type === "vt" || ev.type === "pose" ? (
                          <label className="block">
                            <span className="font-semibold text-gray-500">Poseur</span>
                            <select value={f(ev.l, "poseur")} onChange={(e) => enregistrer(ev.l, { poseur: e.target.value }).then(() => ok("Poseur enregistré"))} className="mt-0.5 w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-gray-900">
                              <option value="">—</option>
                              {POSEUR.map((p) => (
                                <option key={p.key} value={p.key}>{p.label}</option>
                              ))}
                            </select>
                          </label>
                        ) : (
                          <span />
                        )}
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {ev.type === "pose" && !fait && (
                          <button onClick={() => marquerInstalle(ev.l).then(() => ok("Marqué installé"))} className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1.5 text-xs font-bold text-white hover:brightness-110">
                            <Flag size={13} /> Marquer installé
                          </button>
                        )}
                        <button onClick={() => setOuvert(ev.l.id)} className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                          Fiche planning
                        </button>
                        {ev.l.phone && (
                          <a href={`tel:${ev.l.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-[#1f4b7f] hover:bg-gray-50">
                            <Phone size={13} /> Appeler
                          </a>
                        )}
                        <button
                          onClick={() => window.confirm(`Retirer ce rendez-vous du ${frJour(jourOuvert)} ?`) && enregistrer(ev.l, { [T.date]: "" }).then(() => ok("Rendez-vous retiré"))}
                          className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                        >
                          Retirer du jour
                        </button>
                      </div>
                    </div>
                  );
                })}

                {(loanParJour.get(jourOuvert) ?? []).map((p) => {
                  const l = leadDe(p);
                  return (
                    <div key={`loan-${p.ref}`} className="rounded-2xl border border-dashed border-cyan-400 bg-cyan-50/60 p-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-cyan-600 px-2.5 py-0.5 text-[11px] font-bold text-white">Prévu avec {p.poseur ?? "un poseur"}</span>
                        <span className="font-extrabold text-gray-900 truncate">{p.client}</span>
                        <span className="ml-auto text-xs text-gray-500 truncate">{p.ville}</span>
                      </div>
                      <p className="mt-1 text-xs text-gray-600">Pose placée dans « Poseurs », pas encore inscrite dans la fiche.</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {l ? (
                          <>
                            <button
                              onClick={() => poserPose(l, p.date)?.then(() => ok("Pose inscrite dans la fiche"))}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#f97316] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#ea580c]"
                            >
                              <CalendarCheck size={13} /> Fixer la pose ce jour{datePose(l) ? ` (au lieu du ${frDate(datePose(l))})` : ""}
                            </button>
                            <button onClick={() => setOuvert(l.id)} className="rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                              Fiche planning
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-gray-500">Client ajouté à la main, sans fiche Pac Pac.</span>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="rounded-2xl bg-[#f7f9fc] border border-dashed border-[#c5d4e6] p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-[#1f4b7f]"><Plus size={16} /> Ajouter un rendez-vous ce jour</p>
                  <div className="grid grid-cols-[auto_1fr] gap-2 text-sm">
                    <div className="flex rounded-lg bg-white border border-gray-200 p-0.5">
                      {([["vt", "Pré-visite"], ["pose", "Pose"]] as const).map(([k, label]) => (
                        <button key={k} onClick={() => setAjout({ ...ajout, type: k, id: "" })} className={`rounded-md px-2.5 py-1 text-xs font-bold ${ajout.type === k ? "bg-[#1f4b7f] text-white" : "text-gray-600"}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                    <select value={ajout.id} onChange={(e) => setAjout({ ...ajout, id: e.target.value })} className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-gray-900">
                      <option value="">Choisir un client signé… ({candidats.length})</option>
                      {candidats.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                          {l.city ? ` · ${l.city}` : ""}
                        </option>
                      ))}
                    </select>
                    <input type="time" value={ajout.heure} onChange={(e) => setAjout({ ...ajout, heure: e.target.value })} className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-gray-900" />
                    <button
                      disabled={!choisi}
                      onClick={async () => {
                        if (!choisi) return;
                        await (ajout.type === "vt" ? poserVt(choisi, jourOuvert) : poserPose(choisi, jourOuvert));
                        if (ajout.heure) await enregistrer(choisi, { [ajout.type === "vt" ? "heureVt" : "heurePose"]: ajout.heure });
                        setAjout({ type: ajout.type, id: "", heure: "" });
                        ok("Rendez-vous ajouté");
                      }}
                      className="rounded-lg bg-[#f97316] px-3 py-1.5 text-sm font-bold text-white hover:bg-[#ea580c] disabled:opacity-40"
                    >
                      Enregistrer
                    </button>
                  </div>
                </div>
                {enregistre && <p className="flex items-center justify-center gap-1 text-sm font-semibold text-[#059669]"><CheckCircle2 size={15} />{enregistre}</p>}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Fiche planning d'un client */}
      {sel && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" onClick={() => setOuvert(null)}>
          <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white p-5 shadow-2xl space-y-4" dir="ltr" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-extrabold text-gray-900">{sel.name}</h3>
                <p className="text-sm text-gray-500">
                  {[sel.city, sel.fields.zoneProfil, moisSigne(sel) !== "—" && `signé en ${moisSigne(sel)}`, sel.fields.pipeline && `étape : ${sel.fields.pipeline}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <button onClick={() => setOuvert(null)} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100" aria-label="Fermer">
                <X size={20} />
              </button>
            </div>

            <div className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-semibold ${montantsInconnus(sel) ? "bg-gray-100 text-gray-700" : peutPoser(sel) ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
              {(() => { const I = montantsInconnus(sel) ? HelpCircle : peutPoser(sel) ? CheckCircle2 : Hourglass; return <I size={17} className="mt-0.5 shrink-0" />; })()}
              <span>{avis(sel)}</span>
            </div>

            <div className="grid grid-cols-[1fr_110px] gap-2">
              <label className="block">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><Search size={15} className="text-gray-500" />Pré-visite</span>
                <input type="date" value={dateVt(sel)} onChange={(e) => poserVt(sel, e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900" />
              </label>
              <label className="block">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><Clock size={15} className="text-gray-500" />Heure</span>
                <input type="time" value={f(sel, "heureVt")} onChange={(e) => enregistrer(sel, { heureVt: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-2 py-2 text-gray-900" />
              </label>
              <label className="block">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><Wrench size={15} className="text-gray-500" />Pose</span>
                <input type="date" value={datePose(sel)} onChange={(e) => poserPose(sel, e.target.value)} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900" />
              </label>
              <label className="block">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><Clock size={15} className="text-gray-500" />Heure</span>
                <input type="time" value={f(sel, "heurePose")} onChange={(e) => enregistrer(sel, { heurePose: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-2 py-2 text-gray-900" />
              </label>
              <label className="block col-span-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><PenLine size={15} className="text-gray-500" />Devis signé le</span>
                <input type="date" data-date-signature="" value={f(sel, "dateSignature").slice(0, 10)} onChange={(e) => enregistrer(sel, { dateSignature: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900" />
                <span className="mt-1 block text-xs text-gray-500">Barème utilisé : {baremeOf(sel) === "2027" ? "2027 (CEE seules)" : "ancien (MaPrimeRénov' + CEE)"}. Il change pour les devis signés depuis le 11/12/2026.</span>
              </label>
              {baremeOf(sel) === "2026" && <label className="block col-span-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><Send size={15} className="text-gray-500" />Dépôt du dossier MaPrimeRénov'</span>
                <input type="date" value={f(sel, "dateDepotMpr").slice(0, 10)} onChange={(e) => enregistrer(sel, { dateDepotMpr: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900" />
              </label>}
              {admin && (
                <label className="block col-span-2">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><Banknote size={15} className="text-gray-500" />Paiement prévu</span>
                  <input type="date" value={f(sel, "datePaiementPrevue").slice(0, 10)} onChange={(e) => enregistrer(sel, { datePaiementPrevue: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900" />
                </label>
              )}
              <label className="block col-span-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-gray-700"><HardHat size={15} className="text-gray-500" />Poseur</span>
                <select value={f(sel, "poseur")} onChange={(e) => enregistrer(sel, { poseur: e.target.value })} className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-gray-900">
                  <option value="">—</option>
                  {POSEUR.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              {baremeOf(sel) === "2026" && <button onClick={() => basculerMpr(sel)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold ${mprRecue(sel) ? "border-emerald-300 bg-emerald-100 text-emerald-800" : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"}`}>
                {mprRecue(sel) ? <><CheckCircle2 size={15} /> MPR reçue</> : <><Hourglass size={15} /> MPR pas reçue · cliquer si reçue</>}
              </button>}
              {!installe(sel) && (
                <button onClick={() => marquerInstalle(sel)} className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-gray-800 hover:bg-gray-50">
                  <Flag size={15} /> Marquer installé
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
              {sel.phone && (
                <a href={`tel:${sel.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[#1f4b7f] px-3 py-2 text-sm font-bold text-white hover:bg-[#173a5e]">
                  <Phone size={15} /> {sel.phone}
                </a>
              )}
              <button onClick={() => onOpenLead(sel.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-[#f97316] px-3 py-2 text-sm font-bold text-white hover:bg-[#ea580c]">
                <ExternalLink size={15} /> Ouvrir la fiche
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
