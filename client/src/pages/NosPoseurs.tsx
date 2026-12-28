import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import BrandLoader from "@/components/BrandLoader";
import { aGarde, useGarde } from "@/lib/garde";
import { AlertTriangle, CalendarCheck, CalendarDays, CheckCircle2, ExternalLink, HardHat, Hotel, MapPin, Pencil, Plus, Settings, Smartphone, Sparkles, Truck, UserPlus, X } from "lucide-react";
import { BarrePage, CARTE, LibelleBarre, ongletClasse } from "@/components/BarrePage";
import { crmFirestore } from "@/lib/crmDb";
import { useSimuParams, type Bareme } from "@/lib/margeSimu";
import { lienTrajet, lieuDe } from "@/lib/liensMaps";
import { placerAdresse } from "@/lib/adresses";
import { cpDeVille, loadGeo, localiser, type DossierLoan, type Geo, type ParamsLoan, type PrevuLoan } from "@/lib/tourneesLoan";
import {
  COULEURS_POSEURS, LOAN, PARAMS_DEFAUT, calculerPlan, kmRoute, lundiDe, organiser, place, plusJours, plusProche, premierLundi, prevusPoseurs, programmeDe, ptDe, type Poseur, type Programme, type SemainePoseur, type Suivi,
} from "@/lib/poseurs";

const CartePoseurs = lazy(() => import("@/components/CartePoseurs"));
const ApercuPoseur = lazy(() => import("@/components/ApercuPoseur"));
const AjoutClientsLoan = lazy(() => import("@/components/AjoutClientsLoan"));

// ─────────────────────────────────────────────────────────────────────────
// « Nos poseurs » (demande de Jonas du 23/12, remplace « Tournées de Loan ») : une grande carte en
// relief et, à côté, les clients à placer puis le planning. On choisit le poseur et la semaine ;
// l'ordre des jours, les nuits et le coût se calculent tout seuls (lib/poseurs.ts).
// ─────────────────────────────────────────────────────────────────────────
const DOC = ["crm_boards", "poseurs_planning"] as const;
const GRIS = "#8a97a8";
const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
const jourCourt = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
const semaineTxt = (lundi: string) => new Date(`${lundi}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
const REGLAGES: { k: keyof ParamsLoan; label: string; unite: string; step?: number }[] = [
  { k: "consoL100", label: "Consommation du camion", unite: "L/100", step: 0.5 },
  { k: "prixCarburant", label: "Prix du gazole", unite: "€/L", step: 0.01 },
  { k: "peageKm", label: "Péages (moyenne)", unite: "€/km", step: 0.01 },
  { k: "hotelNuit", label: "Hôtel, la nuit", unite: "€" },
  { k: "airbnbNuit", label: "Airbnb, la nuit", unite: "€" },
  { k: "airbnbDesNuits", label: "Airbnb à partir de", unite: "nuits" },
  { k: "seuilKw2Jours", label: "Pose en 2 jours au-delà de", unite: "kW" },
  { k: "vitesse", label: "Vitesse moyenne", unite: "km/h" },
];

export default function NosPoseurs({
  email,
  onPlan,
  baremes,
  datesPose,
  installes,
  onFixer,
  onOpenLead,
  visible = true,
}: {
  // Page cachée derrière le calendrier : la carte (1 Mo) n'est chargée qu'à la première ouverture.
  visible?: boolean;
  email: string;
  onPlan?: (prevus: PrevuLoan[]) => void;
  baremes?: Record<string, Bareme>;
  datesPose: Record<string, string>;
  installes: Set<string>;
  onFixer: (leadId: string, date: string, poseur: string) => void;
  onOpenLead: (id: string) => void;
}) {
  const [carteVue, setCarteVue] = useState(visible);
  useEffect(() => {
    if (visible) setCarteVue(true);
  }, [visible]);
  const [poseurs, setPoseurs] = useGarde<Poseur[]>("poseurs", [LOAN]);
  const [tousDossiers, setDossiers] = useGarde<DossierLoan[]>("poseurs-clients", []);
  const dossiersRef = useRef(tousDossiers);
  dossiersRef.current = tousDossiers;
  const [params, setParams] = useGarde<ParamsLoan>("poseurs-reglages", PARAMS_DEFAUT);
  const [connu] = useState(aGarde("poseurs-reglages")); // déjà ouverte : on affiche tout de suite ce qu'on avait
  const [pret, setPret] = useState(false);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [filtre, setFiltre] = useState("tous");
  const [semaine, setSemaine] = useState<string | null>(null); // semaine ouverte (clé poseur:lundi), montrée seule sur la carte
  const [choisi, setChoisi] = useState<string | null>(null);
  const [ajout, setAjout] = useState(false);
  const [appli, setAppli] = useState(false);
  const [suivi, setSuivi] = useGarde<Suivi>("poseurs-suivi", {});
  const programmeEcrit = useRef<string | null>(null); // dernier programme enregistré pour les applications des poseurs
  const monProgramme = useRef("");
  const adressesVues = useRef(new Set<string>());
  const [edite, setEdite] = useState<Poseur | "nouveau" | null>(null);
  const minuteur = useRef<ReturnType<typeof setTimeout>>();
  const lu = useRef(false); // planning à jour reçu : avant, on montre celui de la dernière fois sans rien enregistrer
  const poseursEnregistres = useRef(false);
  const attente = useRef<Record<string, unknown>>({});
  const { params: simu } = useSimuParams(email);

  useEffect(() => {
    loadGeo().then(setGeo).catch(() => setErr("Impossible de charger les communes. Rechargez la page."));
    let fin: (() => void) | undefined;
    let annule = false;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        fin = m.onSnapshot(
          m.doc(db, ...DOC),
          (snap) => {
            if (!annule && snap.data()?.suivi) setSuivi(snap.data()!.suivi as Suivi);
            if (annule || Object.keys(attente.current).length) return; // un enregistrement est en route : ne pas revenir en arrière
            lu.current = true;
            const d = snap.data();
            if (Array.isArray(d?.poseurs)) {
              setPoseurs(d.poseurs);
              poseursEnregistres.current = true;
            }
            if (Array.isArray(d?.dossiers)) setDossiers(d.dossiers);
            setParams({ ...PARAMS_DEFAUT, ...d?.params });
            programmeEcrit.current = JSON.stringify(trie(d?.programme ?? {}));
            setPret(true);
          },
          () => !annule && (setErr("Impossible de lire le planning."), setPret(true)),
        );
      } catch {
        setPret(true);
      }
    })();
    return () => {
      annule = true;
      fin?.();
    };
  }, []);

  const enregistrer = (x: { poseurs?: Poseur[]; dossiers?: DossierLoan[]; params?: ParamsLoan; programme?: Programme }) => {
    if (!lu.current) return setErr("Le planning n'est pas encore à jour. Réessayez dans un instant.");
    if (x.poseurs) setPoseurs(x.poseurs);
    if (x.dossiers) {
      setDossiers(x.dossiers);
      dossiersRef.current = x.dossiers;
    }
    if (x.params) setParams(x.params);
    Object.assign(attente.current, x);
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(async () => {
      const envoi = JSON.parse(JSON.stringify(attente.current)); // sans valeurs « undefined » (refusées par Firestore)
      attente.current = {};
      try {
        const { m, db } = await crmFirestore();
        await m.setDoc(m.doc(db, ...DOC), { ...envoi, updatedAt: m.serverTimestamp(), updatedBy: email }, { merge: true });
        setErr("");
      } catch {
        setErr("Impossible d'enregistrer. Vérifiez la connexion et réessayez.");
      }
    }, 500);
  };
  // Loan est là d'office : il faut l'enregistrer une première fois avant de créer son lien.
  const ecrirePoseurs = async () => {
    const { m, db } = await crmFirestore();
    await m.setDoc(m.doc(db, ...DOC), { poseurs, updatedAt: m.serverTimestamp(), updatedBy: email }, { merge: true });
    poseursEnregistres.current = true;
  };
  const changer = (ref: string, patch: Partial<DossierLoan>) => enregistrer({ dossiers: tousDossiers.map((d) => (d.ref === ref ? { ...d, ...patch } : d)) });
  const retirer = (ref: string) => {
    enregistrer({ dossiers: tousDossiers.filter((d) => d.ref !== ref) });
    setChoisi(null);
  };

  // Un client passé en « Installé » dans sa fiche sort tout seul du planning.
  // Le barème (avant / depuis le 11/12/2026) vient toujours de la fiche quand le client en a une.
  const dossiers = useMemo(
    () => tousDossiers.filter((d) => !d.leadId || !installes.has(d.leadId)).map((d) => (d.leadId && baremes?.[d.leadId] ? { ...d, bareme: baremes[d.leadId] } : d)),
    [tousDossiers, installes, baremes],
  );
  const plan = useMemo(() => (geo ? calculerPlan(dossiers, poseurs, geo, params, simu) : []), [geo, dossiers, poseurs, params, simu]);
  useEffect(() => onPlan?.(prevusPoseurs(plan)), [plan, onPlan]);
  // Programme de chaque poseur, pour son application : enregistré dès qu'il change.
  useEffect(() => {
    if (!pret || !geo || programmeEcrit.current === null) return;
    const programme = programmeDe(plan, poseurs);
    const cle = JSON.stringify(trie(programme));
    if (cle === monProgramme.current || cle === programmeEcrit.current || (programmeEcrit.current === "{}" && !plan.length)) return;
    monProgramme.current = cle; // jamais deux fois le même : pas de va-et-vient entre deux ordinateurs ouverts
    programmeEcrit.current = cle;
    enregistrer({ programme });
  }, [plan, poseurs, pret, geo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Position exacte des maisons dont on connaît l'adresse (une seule recherche par adresse).
  useEffect(() => {
    if (!pret) return;
    const af = tousDossiers.filter((d) => d.adresse && !d.pos && !adressesVues.current.has(`${d.ref}|${d.adresse}`));
    if (!af.length) return;
    af.forEach((d) => adressesVues.current.add(`${d.ref}|${d.adresse}`));
    (async () => {
      const trouves = new Map<string, { lat: number; lng: number }>();
      for (const d of af.slice(0, 60)) {
        const pos = await placerAdresse(d.adresse!, d.cp, d.ville).catch(() => null);
        if (pos) trouves.set(`${d.ref}|${d.adresse}`, pos);
      }
      if (trouves.size) enregistrer({ dossiers: dossiersRef.current.map((d) => (trouves.has(`${d.ref}|${d.adresse}`) ? { ...d, pos: trouves.get(`${d.ref}|${d.adresse}`)! } : d)) });
    })();
  }, [tousDossiers, pret]); // eslint-disable-line react-hooks/exhaustive-deps
  const aPlacer = useMemo(() => dossiers.filter((d) => !place(d, poseurs)), [dossiers, poseurs]);
  const visibles = plan.filter((s) => filtre === "tous" || s.poseur.id === filtre);
  const ouverte = visibles.find((s) => s.cle === semaine) ?? null;

  const debut = premierLundi();
  const semaines = useMemo(() => {
    const l = Array.from({ length: 16 }, (_, i) => plusJours(debut, 7 * i));
    for (const d of dossiers) if (d.lundi && !l.includes(lundiDe(d.lundi))) l.push(lundiDe(d.lundi));
    return l.sort();
  }, [debut, dossiers]);

  const points = useMemo(() => {
    const out: import("@/components/CartePoseurs").PointCarte[] = [];
    for (const s of ouverte ? [ouverte] : visibles)
      s.lignes.forEach((l, i) => l.pt && out.push({ id: l.d.ref, lat: l.pt.lat, lng: l.pt.lng, nom: l.d.client, detail: `${l.d.ville} · ${s.poseur.nom}, ${jourCourt(l.date!)}`, couleur: s.poseur.couleur, numero: i + 1, precis: !!l.d.pos }));
    if (!ouverte)
      for (const d of aPlacer) {
        const pt = ptDe(geo, d);
        if (pt) out.push({ id: d.ref, lat: pt.lat, lng: pt.lng, nom: d.client, detail: `${d.ville} · à placer`, couleur: GRIS, attente: true, precis: !!d.pos });
      }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, filtre, semaine, aPlacer, geo]);
  const trajets = useMemo(() => (ouverte ? [ouverte] : visibles).map((s) => ({ id: s.cle, couleur: s.poseur.couleur, pts: s.tournee.trace })), [plan, filtre, semaine]); // eslint-disable-line react-hooks/exhaustive-deps
  const departs = useMemo(() => poseurs.filter((x) => (ouverte ? x.id === ouverte.poseur.id : filtre === "tous" || x.id === filtre)), [poseurs, filtre, ouverte?.poseur.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const ajouter = (nv: DossierLoan[]) => {
    const deja = new Set(tousDossiers.map((d) => d.ref));
    const neufs = nv.filter((d) => !deja.has(d.ref)).map((d) => ({ ...d, cp: d.cp || (geo ? cpDeVille(geo, d.ville) : ""), inclus: true, poseurId: null, lundi: null }));
    setAjout(false);
    if (!neufs.length) return setInfo("Ces clients sont déjà dans la page.");
    enregistrer({ dossiers: [...tousDossiers, ...neufs] });
    setInfo(`${neufs.length} client${neufs.length > 1 ? "s" : ""} ajouté${neufs.length > 1 ? "s" : ""}. Choisissez le poseur et la semaine.`);
  };
  const toutOrganiser = () => {
    if (!geo) return;
    const r = organiser(dossiers, poseurs, geo, params, simu);
    const par = new Map(r.dossiers.map((d) => [d.ref, { poseurId: d.poseurId, lundi: d.lundi }]));
    if (r.places) enregistrer({ dossiers: tousDossiers.map((d) => ({ ...d, ...par.get(d.ref) })) });
    setInfo(`${r.places} client${r.places > 1 ? "s" : ""} placé${r.places > 1 ? "s" : ""}.${r.restent ? ` ${r.restent} reste${r.restent > 1 ? "nt" : ""} à placer : ville introuvable, ou trop loin pour y aller pour un seul client.` : ""}`);
  };

  const choixPoseur = (d: DossierLoan, valeur: string, onChange: (id: string) => void) => (
    <select value={valeur} onChange={(e) => onChange(e.target.value)} aria-label={`Poseur pour ${d.client}`} data-choix-poseur="" className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-[13px] font-semibold text-gray-800">
      {poseurs.map((x) => (
        <option key={x.id} value={x.id}>{x.nom}</option>
      ))}
    </select>
  );
  const choixSemaine = (d: DossierLoan, onChange: (l: string | null) => void) => (
    <select value={d.lundi ? lundiDe(d.lundi) : ""} onChange={(e) => onChange(e.target.value || null)} aria-label={`Semaine pour ${d.client}`} data-choix-semaine="" className={`min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-[13px] font-semibold ${d.lundi ? "border-gray-200 bg-white text-gray-800" : "border-[#f97316] bg-white text-[#c2410c]"}`}>
      <option value="">{d.lundi ? "Remettre à placer" : "Quelle semaine ?"}</option>
      {semaines.map((l) => (
        <option key={l} value={l}>Semaine du {semaineTxt(l)}</option>
      ))}
    </select>
  );

  if (!pret && !connu) return visible ? <BrandLoader /> : null;
  const vide = !dossiers.length;

  return (
    <div className="w-full space-y-3" data-nos-poseurs="">
      <BarrePage className="!mb-0">
        <LibelleBarre>Poseurs</LibelleBarre>
        <button onClick={() => { setFiltre("tous"); setSemaine(null); }} className={ongletClasse(filtre === "tous")}>Tous</button>
        {poseurs.map((x) => (
          <span key={x.id} className="inline-flex items-center">
            <button onClick={() => { setFiltre(x.id); setSemaine(null); }} className={ongletClasse(filtre === x.id)}>
              <i className="h-2.5 w-2.5 rounded-full" style={{ background: x.couleur }} /> {x.nom}
              <span className="text-[12px] font-normal text-gray-400">{x.ville}</span>
            </button>
            {filtre === x.id && (
              <button onClick={() => setEdite(x)} title={`Modifier ${x.nom}`} aria-label={`Modifier ${x.nom}`} className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil size={13} /></button>
            )}
          </span>
        ))}
        <button onClick={() => setEdite("nouveau")} data-ajouter-poseur="" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8]"><Plus size={14} /> Ajouter un poseur</button>
        <button onClick={() => setAppli(true)} data-voir-appli="" className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-[#c5d4e6] px-3 py-1.5 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8] max-sm:ml-0 max-sm:w-full max-sm:justify-center"><Smartphone size={15} /> Application du poseur</button>
        <button onClick={() => setAjout(true)} data-ajouter-clients="" className="inline-flex items-center gap-1.5 rounded-lg bg-[#f97316] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#ea580c] max-sm:w-full max-sm:justify-center"><UserPlus size={15} /> <span className="max-sm:hidden">Ajouter des clients</span><span className="sm:hidden">Clients</span></button>
      </BarrePage>

      {edite && (
        <FormPoseur
          poseur={edite === "nouveau" ? null : edite}
          couleur={COULEURS_POSEURS.find((c) => !poseurs.some((x) => x.couleur === c)) ?? COULEURS_POSEURS[poseurs.length % COULEURS_POSEURS.length]}
          geo={geo}
          seul={poseurs.length === 1}
          nbClients={edite === "nouveau" ? 0 : dossiers.filter((d) => d.poseurId === edite.id && d.lundi).length}
          onFermer={() => setEdite(null)}
          onEnregistrer={(x) => {
            enregistrer({ poseurs: poseurs.some((y) => y.id === x.id) ? poseurs.map((y) => (y.id === x.id ? x : y)) : [...poseurs, x] });
            setEdite(null);
          }}
          onRetirer={(id) => {
            enregistrer({ poseurs: poseurs.filter((y) => y.id !== id), dossiers: tousDossiers.map((d) => (d.poseurId === id ? { ...d, poseurId: null, lundi: null } : d)) });
            setFiltre("tous");
            setEdite(null);
          }}
        />
      )}
      {err && <p className="text-sm font-semibold text-red-600">{err}</p>}
      {info && !vide && (
        <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={15} className="shrink-0" /> {info} <button onClick={() => setInfo("")} aria-label="Fermer" className="text-gray-400 hover:text-gray-600"><X size={14} /></button></p>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.65fr)_minmax(360px,1fr)]">
        <div className={`${CARTE} p-1.5 lg:sticky lg:top-16`}>
          <div className="h-[320px] sm:h-[420px] lg:h-[calc(100vh-215px)] lg:min-h-[500px]">
            <Suspense fallback={<div className="h-full w-full rounded-xl bg-[#dce9f5]" />}>
              {carteVue && <CartePoseurs points={points} trajets={trajets} departs={departs} choisi={choisi} onChoisir={(id) => { setChoisi(id); if (id) document.querySelector(`[data-client="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }} cadrage={`${filtre}|${semaine}|${points.length}`} />}
            </Suspense>
          </div>
        </div>

        <div className="min-w-0 space-y-3">
          {vide ? (
            <section className={`${CARTE} p-6`} data-vide="">
              <h2 className="text-lg font-extrabold text-gray-900">Aucun client pour l'instant</h2>
              <p className="mt-1 text-sm text-gray-500">Trois gestes pour organiser les poses :</p>
              <ol className="mt-4 space-y-4">
                {[
                  { I: UserPlus, t: "Ajoutez les clients", d: "Depuis Pac Pac, les dossiers PRAIMY, ou à la main." },
                  { I: HardHat, t: "Choisissez le poseur et la semaine", d: "Le client apparaît sur la carte, avec le trajet." },
                  { I: CalendarCheck, t: "Fixez la date", d: "Elle s'inscrit dans la fiche et dans le calendrier." },
                ].map((e, i) => (
                  <li key={e.t} className="flex items-start gap-3">
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf2f8] text-[#1f4b7f]"><e.I size={19} /><b className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1f4b7f] text-[11px] text-white">{i + 1}</b></span>
                    <span><b className="block text-[15px] text-gray-900">{e.t}</b><span className="text-sm text-gray-500">{e.d}</span></span>
                  </li>
                ))}
              </ol>
              <button onClick={() => setAjout(true)} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#f97316] px-4 py-3 text-[15px] font-bold text-white hover:bg-[#ea580c]"><UserPlus size={17} /> Ajouter mes premiers clients</button>
            </section>
          ) : (
            <>
              {aPlacer.length > 0 && (
                <section className={CARTE} data-a-placer="">
                  <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 px-4 py-3">
                    <h2 className="mr-auto text-[15px] font-bold text-gray-900">À placer <span className="font-semibold text-gray-400">{aPlacer.length}</span></h2>
                    <button onClick={toutOrganiser} data-organiser="" title="Chaque client va au poseur le plus proche, regroupé avec ses voisins. Ce qui est déjà placé ne bouge pas." className="inline-flex items-center gap-1.5 rounded-lg border border-[#c5d4e6] px-2.5 py-1 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8]"><Sparkles size={14} /> Organiser pour moi</button>
                  </div>
                  <ul className="divide-y divide-gray-100">
                    {aPlacer.map((d) => {
                      const pt = ptDe(geo, d);
                      const proche = pt ? plusProche(pt, poseurs, params) : null;
                      const qui = poseurs.some((x) => x.id === d.poseurId) ? d.poseurId! : proche?.poseur.id ?? poseurs[0]?.id ?? "";
                      const lui = poseurs.find((x) => x.id === qui);
                      return (
                        <li key={d.ref} data-client={d.ref} className={`px-4 py-3 ${choisi === d.ref ? "bg-[#edf2f8]" : ""}`}>
                          <div className="flex items-start gap-2">
                            <button onClick={() => setChoisi(d.ref)} className="min-w-0 flex-1 text-left">
                              <b className="block truncate text-[14px] text-gray-900">{d.client}</b>
                              <span className="block truncate text-[12.5px] text-gray-500">{[d.ville, d.cp].filter(Boolean).join(" ") || "ville inconnue"}{pt && lui ? ` · à ${kmRoute(lui, pt, params)} km de ${lui.nom}` : ""}</span>
                            </button>
                            <button onClick={() => retirer(d.ref)} title="Retirer de cette page (la fiche ne change pas)" aria-label={`Retirer ${d.client}`} className="rounded p-1 text-gray-300 hover:bg-gray-100 hover:text-gray-600"><X size={15} /></button>
                          </div>
                          {pt ? (
                            <div className="mt-2 flex gap-2">
                              {choixPoseur(d, qui, (id) => changer(d.ref, { poseurId: id }))}
                              {choixSemaine(d, (l) => changer(d.ref, { poseurId: qui, lundi: l }))}
                            </div>
                          ) : (
                            geo && <VilleManquante geo={geo} onOk={(ville, cp) => changer(d.ref, { ville, cp })} />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {visibles.map((s) => (
                <Semaine
                  key={s.cle}
                  s={s}
                  ouverte={semaine === s.cle}
                  onOuvrir={() => setSemaine(semaine === s.cle ? null : s.cle)}
                  choisi={choisi}
                  onChoisir={setChoisi}
                  datesPose={datesPose}
                  onFixer={onFixer}
                  onOpenLead={onOpenLead}
                  poseurSelect={(d) => choixPoseur(d, d.poseurId!, (id) => changer(d.ref, { poseurId: id }))}
                  suivi={suivi}
                  onModifier={(d, patch) => changer(d.ref, patch)}
                  semaineSelect={(d) => choixSemaine(d, (l) => changer(d.ref, { lundi: l }))}
                />
              ))}
              {!visibles.length && (
                <p className={`${CARTE} px-4 py-6 text-center text-sm text-gray-500`}><CalendarDays size={18} className="mx-auto mb-1 text-gray-300" />{filtre === "tous" ? "Personne n'est encore placé." : "Rien de prévu pour ce poseur."}</p>
              )}

              <details className={CARTE}>
                <summary className="flex cursor-pointer select-none items-center gap-2 px-4 py-3 text-[13px] font-semibold text-gray-500"><Settings size={14} /> Réglages des coûts</summary>
                <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2">
                  {REGLAGES.map((c) => (
                    <label key={c.k} className="flex items-center justify-between gap-2 text-[13px] text-gray-600">
                      {c.label}
                      <span className="flex items-center gap-1"><input type="number" step={c.step ?? 1} value={params[c.k] as number} onChange={(e) => enregistrer({ params: { ...params, [c.k]: Number(e.target.value) || 0 } })} className="w-[72px] rounded-md border border-gray-200 bg-white px-1.5 py-1 text-right text-gray-900" /><span className="w-10 text-gray-400">{c.unite}</span></span>
                    </label>
                  ))}
                  <p className="text-xs text-gray-400 sm:col-span-2">Distances estimées sans GPS (à 10 % près). La marge vient du simulateur « Marges ».</p>
                </div>
              </details>
            </>
          )}
        </div>
      </div>

      <Suspense fallback={null}>{appli && <ApercuPoseur poseurs={poseurs} depart={filtre === "tous" ? poseurs[0]?.id : filtre} avantOuverture={() => (poseursEnregistres.current ? Promise.resolve() : ecrirePoseurs())} onFermer={() => setAppli(false)} />}</Suspense>
      <Suspense fallback={null}>{ajout && <AjoutClientsLoan geo={geo} dossiers={tousDossiers} onAdd={ajouter} onClose={() => setAjout(false)} />}</Suspense>
    </div>
  );
}

function Semaine({
  s, ouverte, onOuvrir, choisi, onChoisir, datesPose, onFixer, onOpenLead, suivi, onModifier, poseurSelect, semaineSelect,
}: {
  s: SemainePoseur;
  ouverte: boolean;
  onOuvrir: () => void;
  choisi: string | null;
  onChoisir: (id: string) => void;
  datesPose: Record<string, string>;
  onFixer: (leadId: string, date: string, poseur: string) => void;
  onOpenLead: (id: string) => void;
  suivi: Suivi;
  onModifier: (d: DossierLoan, patch: Partial<DossierLoan>) => void;
  poseurSelect: (d: DossierLoan) => JSX.Element;
  semaineSelect: (d: DossierLoan) => JSX.Element;
}) {
  const [modif, setModif] = useState<string | null>(null);
  const t = s.tournee;
  const inconnue = s.lignes.some((l) => !l.margeCalc && l.d.marge == null);
  const nuits = t.sejours.reduce((a, x) => a + x.nuits, 0);
  return (
    <section className={`${CARTE} overflow-hidden ${ouverte ? "ring-2 ring-[#1f4b7f]/30" : ""}`} data-semaine={s.cle}>
      <button onClick={onOuvrir} title={ouverte ? "Montrer toutes les semaines sur la carte" : "Montrer seulement cette semaine sur la carte"} className="flex w-full items-center gap-2 border-b border-gray-100 px-4 py-3 text-left hover:bg-gray-50">
        <i className="h-3 w-3 shrink-0 rounded-full" style={{ background: s.poseur.couleur }} />
        <span className="min-w-0 flex-1"><b className="block truncate text-[15px] text-gray-900">Semaine du {semaineTxt(s.lundi)}</b><span className="text-[12.5px] text-gray-500">{s.poseur.nom} · {t.refs.length} pose{t.refs.length > 1 ? "s" : ""} · {Math.round(t.km).toLocaleString("fr-FR")} km</span></span>
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1f4b7f]"><MapPin size={13} /> {ouverte ? "Tout voir" : "Voir"}</span>
      </button>
      {s.alertes.length > 0 && <p className="flex items-start gap-1.5 border-b border-amber-100 bg-amber-50 px-4 py-2 text-[13px] text-amber-900"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> {s.alertes.join(" · ")}</p>}
      <ol className="divide-y divide-gray-100">
        {s.lignes.map((l, i) => {
          const d = l.d;
          const fiche = d.leadId ? datesPose[d.leadId] ?? "" : "";
          const ok = !!fiche && fiche === l.date;
          return (
            <li key={d.ref} data-client={d.ref} className={`px-4 py-2.5 ${choisi === d.ref ? "bg-[#edf2f8]" : ""}`}>
              <div className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold text-white" style={{ background: s.poseur.couleur }}>{i + 1}</span>
                <button onClick={() => onChoisir(d.ref)} className="min-w-0 flex-1 text-left">
                  <b className="block truncate text-[14px] text-gray-900">{d.client}</b>
                  <span className="block truncate text-[12.5px] text-gray-500"><span className="font-semibold text-gray-700">{jourCourt(l.date!)}</span>{l.jours > 1 ? ` (${l.jours} jours)` : ""} · {d.ville}</span>
                  {suivi[d.ref] && <span className="block text-[12px] font-bold text-emerald-700" data-suivi="">{STATUT_TXT[suivi[d.ref].statut]} {new Date(suivi[d.ref].le).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</span>}
                </button>
                {ok ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-emerald-700"><CheckCircle2 size={14} /> Date fixée</span>
                ) : d.leadId ? (
                  <button onClick={() => onFixer(d.leadId!, l.date!, s.poseur.nom)} title={fiche ? `La fiche a une autre date (${jourCourt(fiche)}) : la remplacer` : "Inscrire cette date dans la fiche et le calendrier"} className="shrink-0 rounded-lg border border-[#c5d4e6] px-2 py-1 text-[12px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8]">{fiche ? "Changer la date" : "Fixer la date"}</button>
                ) : null}
                <button onClick={() => setModif(modif === d.ref ? null : d.ref)} aria-label={`Déplacer ${d.client}`} title="Changer de poseur ou de semaine" className="shrink-0 rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"><Pencil size={14} /></button>
              </div>
              {modif === d.ref && (
                <div className="mt-2 flex flex-wrap items-center gap-2 pl-9">
                  {poseurSelect(d)}
                  {semaineSelect(d)}
                  <ChampDiffere valeur={d.adresse ?? ""} placeholder="Adresse exacte (n° et rue)" onOk={(v) => onModifier(d, { adresse: v, pos: null })} marque="adresse" />
                  <ChampDiffere valeur={d.notePoseur ?? ""} placeholder="Message pour le poseur (portail, matériel…)" onOk={(v) => onModifier(d, { notePoseur: v })} marque="note" />
                  {!d.leadId && <label className="flex items-center gap-2 text-[12.5px] text-gray-600">Devis signé le <input type="date" data-champ="signature" value={d.signature ?? ""} onChange={(e) => onModifier(d, { signature: e.target.value || null })} className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-[13px] text-gray-900" /></label>}
                  {d.leadId && <button onClick={() => onOpenLead(d.leadId!)} className="text-[12px] font-bold text-[#1f4b7f] hover:underline">Ouvrir la fiche</button>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-gray-100 bg-gray-50/60 px-4 py-2 text-[12.5px] text-gray-500">
        {nuits > 0 && <span className="inline-flex items-center gap-1"><Hotel size={13} /> {nuits} nuit{nuits > 1 ? "s" : ""} dehors</span>}
        <span className="inline-flex items-center gap-1"><Truck size={13} /> coût {eur(t.cout.total)}</span>
        {!inconnue && <span>reste <b className={t.marge - t.cout.total >= 0 ? "text-emerald-700" : "text-red-600"}>{eur(t.marge - t.cout.total)}</b></span>}
        <a href={lienTrajet({ lat: s.poseur.lat, lng: s.poseur.lng }, s.lignes.map((l) => lieuDe(l.d)))} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 font-semibold text-[#1a73e8] hover:underline">Google Maps <ExternalLink size={12} /></a>
      </div>
      {ouverte && (
        <ul className="border-t border-gray-100 px-4 py-2 text-[12.5px] text-gray-500">
          {t.jours.map((j, i) => (
            <li key={i} className="flex gap-2 py-0.5"><span className="w-[88px] shrink-0 font-semibold">{jourCourt(j.date)}</span><span className="min-w-0">{j.texte}{j.nuit ? ` · nuit à ${j.nuit === "Étape sur la route" ? "mi-chemin" : j.nuit}` : ""}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

const STATUT_TXT = { route: "En route,", arrive: "Arrivé,", termine: "Pose terminée," } as const;
// Clés toujours dans le même ordre : Firestore ne garde pas l'ordre d'écriture.
const trie = (v: any): any => (Array.isArray(v) ? v.map(trie) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, trie(v[k])])) : v);
function ChampDiffere({ valeur, placeholder, onOk, marque }: { valeur: string; placeholder: string; onOk: (v: string) => void; marque: string }) {
  const [v, setV] = useState(valeur);
  useEffect(() => setV(valeur), [valeur]);
  const valider = () => v.trim() !== valeur && onOk(v.trim());
  return <input value={v} onChange={(e) => setV(e.target.value)} onBlur={valider} onKeyDown={(e) => e.key === "Enter" && valider()} placeholder={placeholder} data-champ={marque} className="w-full rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-[13px] text-gray-900" />;
}

function VilleManquante({ geo, onOk }: { geo: Geo; onOk: (ville: string, cp: string) => void }) {
  const [v, setV] = useState("");
  const [non, setNon] = useState(false);
  const valider = () => {
    const l = lireVille(geo, v);
    l ? onOk(l.ville, l.cp) : setNon(true);
  };
  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <input value={v} onChange={(e) => { setV(e.target.value); setNon(false); }} onKeyDown={(e) => e.key === "Enter" && valider()} placeholder="Ville ou code postal" className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-[13px] text-gray-900" />
        <button onClick={valider} className="rounded-lg bg-[#1f4b7f] px-3 text-[13px] font-bold text-white hover:bg-[#173a5e]">OK</button>
      </div>
      <p className={`mt-1 text-xs ${non ? "font-semibold text-red-600" : "text-gray-500"}`}>{non ? "Ville introuvable. Essayez avec le code postal." : "Il manque la ville pour le mettre sur la carte."}</p>
    </div>
  );
}

// « 13100 Aix-en-Provence », « 13100 » ou « Aix-en-Provence » → ville et code postal.
function lireVille(geo: Geo, saisie: string): { ville: string; cp: string } | null {
  const cpLu = saisie.match(/\b\d{5}\b/)?.[0] ?? "";
  const nom = saisie.replace(/\b\d{5}\b/, "").replace(/[()]/g, "").trim();
  const cp = cpLu || cpDeVille(geo, nom);
  if (!cp || !localiser(geo, cp, nom)) return null;
  return { ville: nom || (geo.cp[cp]?.[0]?.[0] ?? cp).replace(/^./, (c) => c.toUpperCase()), cp };
}

function FormPoseur({ poseur, couleur, geo, seul, nbClients, onFermer, onEnregistrer, onRetirer }: { poseur: Poseur | null; couleur: string; geo: Geo | null; seul: boolean; nbClients: number; onFermer: () => void; onEnregistrer: (p: Poseur) => void; onRetirer: (id: string) => void }) {
  const [nom, setNom] = useState(poseur?.nom ?? "");
  const [ville, setVille] = useState(poseur?.ville ?? "");
  const [prix, setPrix] = useState(String(poseur?.prixPose ?? LOAN.prixPose));
  const [teinte, setTeinte] = useState(poseur?.couleur ?? couleur);
  const [err, setErr] = useState("");
  useEffect(() => {
    setNom(poseur?.nom ?? ""); setVille(poseur?.ville ?? ""); setPrix(String(poseur?.prixPose ?? LOAN.prixPose)); setTeinte(poseur?.couleur ?? couleur); setErr("");
  }, [poseur]); // eslint-disable-line react-hooks/exhaustive-deps
  const valider = () => {
    if (!nom.trim()) return setErr("Écrivez le nom du poseur.");
    const base = { id: poseur?.id ?? `p_${Date.now().toString(36)}`, nom: nom.trim(), couleur: teinte, prixPose: Number(prix) || 0 };
    if (poseur && ville.trim() === poseur.ville) return onEnregistrer({ ...base, ville: poseur.ville, lat: poseur.lat, lng: poseur.lng });
    const l = geo && lireVille(geo, ville);
    const pt = l && localiser(geo!, l.cp, l.ville);
    if (!l || !pt) return setErr("Ville de départ introuvable. Essayez avec le code postal.");
    onEnregistrer({ ...base, ville: l.ville, lat: pt.lat, lng: pt.lng });
  };
  const champ = "mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900";
  return (
    <section className={`${CARTE} p-4`} data-form-poseur="">
      <div className="flex items-center justify-between"><h2 className="text-[15px] font-bold text-gray-900">{poseur ? `Modifier ${poseur.nom}` : "Ajouter un poseur"}</h2><button onClick={onFermer} aria-label="Fermer" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X size={16} /></button></div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_160px_auto_auto] lg:items-end">
        <label className="text-[13px] font-semibold text-gray-600">Nom<input value={nom} onChange={(e) => setNom(e.target.value)} placeholder="ex. Équipe de Lyon" className={champ} data-nom-poseur="" autoFocus /></label>
        <label className="text-[13px] font-semibold text-gray-600">Ville de départ<input value={ville} onChange={(e) => setVille(e.target.value)} onKeyDown={(e) => e.key === "Enter" && valider()} placeholder="Ville ou code postal" className={champ} data-ville-poseur="" /></label>
        <label className="text-[13px] font-semibold text-gray-600">Prix par pose (€)<input type="number" value={prix} onChange={(e) => setPrix(e.target.value)} className={champ} /></label>
        <div className="flex items-center gap-1.5 pb-2">{COULEURS_POSEURS.map((c) => <button key={c} onClick={() => setTeinte(c)} aria-label="Couleur" className={`h-6 w-6 rounded-full ${teinte === c ? "ring-2 ring-gray-900 ring-offset-2" : ""}`} style={{ background: c }} />)}</div>
        <div className="flex gap-2">
          <button onClick={valider} data-valider-poseur="" className="rounded-lg bg-[#f97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#ea580c]">Enregistrer</button>
          {poseur && !seul && <button onClick={() => (!nbClients || confirm(`${nbClients} client${nbClients > 1 ? "s" : ""} de ${poseur.nom} reviendront dans « À placer ». Continuer ?`)) && onRetirer(poseur.id)} className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100">Retirer</button>}
        </div>
      </div>
      {err && <p className="mt-2 text-sm font-semibold text-red-600">{err}</p>}
    </section>
  );
}
