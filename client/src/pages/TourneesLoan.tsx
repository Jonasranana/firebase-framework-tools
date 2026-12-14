import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck, Car, ExternalLink, FileUp, Home, Hotel, Map as MapIcon, Maximize2, RotateCcw, Trash2, Truck, UserPlus, Wrench, MapPin, AlertTriangle, CheckCircle2, Settings, X } from "lucide-react";
import { crmFirestore } from "@/lib/crmDb";
import {
  PARAMS_DEFAUT,
  lireExcel,
  loadGeo,
  simuler,
  versDossiers,
  volOiseau,
  type DossierLoan,
  type Geo,
  type ModeLogement,
  type ParamsLoan,
  type PrevuLoan,
  type Resultat,
  prevusDe,
} from "@/lib/tourneesLoan";
import { useSimuParams } from "@/lib/margeSimu";
import { useIsMobile } from "@/hooks/use-mobile";
import { FRANCE_OUTLINE } from "@/lib/franceOutline";
import { lienLieu, lienTrajet, lieuDe } from "@/lib/liensMaps";
const CarteTournees = lazy(() => import("@/components/CarteTournees"));
const AjoutClientsLoan = lazy(() => import("@/components/AjoutClientsLoan"));
const SOURCE_BADGE: Record<string, { t: string; cls: string }> = {
  pacpac: { t: "Pac Pac", cls: "bg-blue-50 text-blue-700" },
  praimy: { t: "PRAIMY", cls: "bg-amber-50 text-amber-700" },
};

// ─────────────────────────────────────────────────────────────────────────
// Page « Tournées Loan » : plan des installations de l'équipe de Loan
// (2 installateurs, départ Aix-en-Provence par défaut). Données partagées : Firestore
// crm_boards/tournees_loan (dossiers importés depuis l'Excel + réglages).
// ─────────────────────────────────────────────────────────────────────────
const DOC = ["crm_boards", "tournees_loan"] as const;
const eur = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} €`;
const km = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} km`;
const jourFr = (iso: string) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "—";
const DEPARTS = [
  { nom: "Aix-en-Provence", lat: 43.5297, lng: 5.4474 },
  { nom: "Marseille", lat: 43.2965, lng: 5.3698 },
];
const COULEURS = ["#1f4b7f", "#16a34a", "#dc2626", "#9333ea", "#ea580c", "#0891b2", "#ca8a04", "#db2777", "#4f46e5", "#059669", "#b91c1c", "#7c3aed"];

type Champ = { k: keyof ParamsLoan; label: string; unite?: string; step?: number; aide?: string };
const GROUPES: { titre: string; icon: typeof Wrench; champs: Champ[] }[] = [
  {
    titre: "Équipe",
    icon: Wrench,
    champs: [
      { k: "coutJourPose", label: "Coût d'un jour de pose (les 2)", unite: "€" },
      { k: "coutJourRoute", label: "Coût d'un jour de route seule", unite: "€" },
      { k: "primeParPose", label: "Prime par installation", unite: "€", aide: "Si Loan est payé à la pose : mettez 0 aux jours et le prix ici." },
      { k: "seuilKw2Jours", label: "Pose en 2 jours au-delà de", unite: "kW" },
    ],
  },
  {
    titre: "Camion",
    icon: Truck,
    champs: [
      { k: "consoL100", label: "Consommation", unite: "L/100", step: 0.5 },
      { k: "prixCarburant", label: "Prix du gazole", unite: "€/L", step: 0.01 },
      { k: "peageKm", label: "Péages (moyenne)", unite: "€/km", step: 0.01 },
      { k: "vitesse", label: "Vitesse moyenne", unite: "km/h" },
    ],
  },
  {
    titre: "Logement (et repas si payés)",
    icon: Hotel,
    champs: [
      { k: "hotelNuit", label: "Hôtel, la nuit pour les 2", unite: "€" },
      { k: "airbnbNuit", label: "Airbnb, la nuit (logement entier)", unite: "€" },
      { k: "airbnbDesNuits", label: "Airbnb dès … nuits au même endroit", unite: "nuits" },
      { k: "repasHotel", label: "Repas / pers. / jour (hôtel)", unite: "€", aide: "0 = repas à la charge de l'équipe." },
      { k: "repasAirbnb", label: "Repas / pers. / jour (Airbnb, cuisine)", unite: "€" },
    ],
  },
  {
    titre: "Route",
    icon: Car,
    champs: [
      { k: "routeSoirMax", label: "Route possible le soir après un chantier", unite: "h", step: 0.5 },
      { k: "routeMatinMax", label: "Route le matin avant un chantier", unite: "h", step: 0.5 },
      { k: "routeJourMax", label: "Route sur une journée sans chantier", unite: "h", step: 0.5, aide: "À deux, ils peuvent se relayer au volant." },
      { k: "coefRoute", label: "Détour route / vol d'oiseau", unite: "×", step: 0.05 },
    ],
  },
];

export default function TourneesLoan({
  email,
  onPlan,
  datesPose,
  onFixer,
}: {
  email: string;
  onPlan?: (prevus: PrevuLoan[]) => void; // poses prévues, pour le calendrier des chantiers
  datesPose?: Record<string, string>; // date de pose déjà inscrite dans la fiche Pac Pac (par fiche)
  onFixer?: (leadId: string, date: string) => void; // inscrire la date de la tournée dans la fiche
}) {
  // Téléphone : les jours de chaque semaine sont empilés (au lieu de 5 à 7 colonnes serrées).
  const mobile = useIsMobile();
  const [dossiers, setDossiers] = useState<DossierLoan[]>([]);
  const [params, setParams] = useState<ParamsLoan>(PARAMS_DEFAUT);
  const [loaded, setLoaded] = useState(false);
  const [geo, setGeo] = useState<Geo | null>(null);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [logement, setLogement] = useState<ModeLogement>("auto");
  const fileRef = useRef<HTMLInputElement>(null);
  const [carte, setCarte] = useState<{ sem: number | null } | null>(null);
  const [ajout, setAjout] = useState(false);
  const [ajoutSem, setAjoutSem] = useState<number | null>(null); // semaine où l'on ajoute un client
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    loadGeo()
      .then(setGeo)
      .catch(() => setErr("Impossible de charger la carte des communes. Rechargez la page."));
    let unsub: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.doc(db, ...DOC),
          (snap) => {
            if (cancelled) return;
            const d = snap.data();
            if (d?.dossiers) setDossiers(d.dossiers);
            if (d?.params) {
              const pr = { ...PARAMS_DEFAUT, ...d.params };
              // Réglages enregistrés avant le départ d'Aix et la règle des 500 km : on passe au départ d'Aix.
              if (d.params.rayonMax === undefined && pr.depart === "Marseille") Object.assign(pr, { depart: PARAMS_DEFAUT.depart, departLat: PARAMS_DEFAUT.departLat, departLng: PARAMS_DEFAUT.departLng });
              if (d.params.rayonLoin === undefined) Object.assign(pr, { groupeMin: PARAMS_DEFAUT.groupeMin, rayonLoin: PARAMS_DEFAUT.rayonLoin, groupeMinLoin: PARAMS_DEFAUT.groupeMinLoin });
              // Repas retirés (pas payés par IP5) : une fois pour les réglages enregistrés avant.
              if (d.params.sansRepas === undefined) Object.assign(pr, { repasHotel: 0, repasAirbnb: 0 });
              // Loan payé 1 200 € par pose et marge calculée par le simulateur : une fois pour les réglages enregistrés avant.
              if (d.params.margeSource === undefined) {
                pr.margeSource = "simulateur";
                if (!d.params.primeParPose) Object.assign(pr, { coutJourPose: 0, coutJourRoute: 0, primeParPose: 1200 });
              }
              setParams(pr);
            }
            setLoaded(true);
          },
          () => !cancelled && setLoaded(true),
        );
      } catch {
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  const enregistrer = (next: { dossiers?: DossierLoan[]; params?: ParamsLoan }) => {
    if (next.dossiers) setDossiers(next.dossiers);
    if (next.params) setParams(next.params);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        const { m, db } = await crmFirestore();
        await m.setDoc(
          m.doc(db, ...DOC),
          { ...(next.dossiers ? { dossiers: next.dossiers } : {}), ...(next.params ? { params: next.params } : {}), updatedAt: m.serverTimestamp(), updatedBy: email },
          { merge: true },
        );
        setErr("");
      } catch (e) {
        console.error(e);
        setErr("Impossible d'enregistrer. Vérifiez la connexion et réessayez.");
      }
    }, 600);
  };

  const importer = async (f: File) => {
    setErr("");
    setInfo("");
    try {
      const rows = await lireExcel(f);
      const lus = versDossiers(rows);
      if (!lus.length) throw new Error("Aucun dossier (référence IC-…) trouvé dans le fichier.");
      // On garde les choix déjà faits (inclus, posé, jours, marge corrigée…) pour les dossiers déjà connus.
      const avant = new Map(dossiers.map((d) => [d.ref, d]));
      const fusion = lus.map((d) => {
        const a = avant.get(d.ref);
        return a
          ? { ...d, inclus: a.inclus, fait: a.fait || d.fait, jours: a.jours ?? null, nouvelleFiche: a.nouvelleFiche ?? false, marge: a.margeModifiee ? a.marge : d.marge, margeModifiee: !!a.margeModifiee, semaine: a.semaine ?? null }
          : d;
      });
      // Clients ajoutés depuis Pac Pac ou PRAIMY : gardés (sauf si le fichier les contient déjà).
      const refsFichier = new Set(lus.map((d) => d.ref));
      for (const a of dossiers) if (a.source && a.source !== "excel" && !refsFichier.has(a.ref)) fusion.push(a);
      enregistrer({ dossiers: fusion });
      setInfo(`${lus.length} dossiers importés, dont ${lus.filter((d) => d.inclus).length} « Signé » ou « Audit » mis dans le plan.`);
    } catch (e: any) {
      setErr(e?.message || "Fichier illisible.");
    }
  };

  const { params: simu } = useSimuParams(email);
  const res: Resultat | null = useMemo(() => (geo && dossiers.length ? simuler(dossiers, geo, params, logement, simu) : null), [geo, dossiers, params, logement, simu]);
  const scenarios = useMemo(() => {
    if (!geo || !dossiers.length) return [];
    const s = (label: string, p: ParamsLoan, l: ModeLogement) => ({ label, r: simuler(dossiers, geo, p, l, simu) });
    return [
      s(`Retour à ${params.depart} chaque week-end` + " · hôtel partout", { ...params, retourWeekend: true }, "hotel"),
      s(`Retour à ${params.depart} chaque week-end`+" · Airbnb dès " + params.airbnbDesNuits + " nuits", { ...params, retourWeekend: true }, "auto"),
      s("Restent sur place le week-end · hôtel partout", { ...params, retourWeekend: false }, "hotel"),
      s("Restent sur place le week-end · Airbnb dès " + params.airbnbDesNuits + " nuits", { ...params, retourWeekend: false }, "auto"),
    ];
  }, [geo, dossiers, params, simu]);
  useEffect(() => {
    onPlan?.(prevusDe(res));
  }, [res, onPlan]);
  const meilleur = scenarios.length ? scenarios.reduce((a, b) => (a.r.total.cout <= b.r.total.cout ? a : b)) : null;

  const setP = (k: keyof ParamsLoan, v: any) => enregistrer({ params: { ...params, [k]: v } });
  const setD = (ref: string, patch: Partial<DossierLoan>) => enregistrer({ dossiers: dossiers.map((d) => (d.ref === ref ? { ...d, ...patch } : d)) });
  const retirer = (ref: string) => enregistrer({ dossiers: dossiers.filter((d) => d.ref !== ref) });
  const ajouterClients = (nv: DossierLoan[]) => {
    const deja = new Set(dossiers.map((d) => d.ref));
    const neufs = nv.filter((d) => !deja.has(d.ref));
    if (neufs.length) enregistrer({ dossiers: [...dossiers, ...neufs] });
    setAjout(false);
    setInfo(neufs.length ? `${neufs.length} client${neufs.length > 1 ? "s" : ""} ajouté${neufs.length > 1 ? "s" : ""} au plan.` : "Ces clients étaient déjà dans le plan.");
  };
  const nbSemaines = (res?.tournees.length ?? 0) + 4;
  const choixSemaine = (d: DossierLoan, cls = "") => (
    <select
      value={d.semaine ?? 0}
      onChange={(e) => setD(d.ref, { semaine: Number(e.target.value) || null, inclus: true })}
      className={`text-xs border rounded-md px-1 py-0.5 bg-white ${d.semaine ? "border-[#1f4b7f] text-[#1f4b7f] font-bold" : "border-gray-200 text-gray-600"} ${cls}`}
      title="Choisir la semaine de la pose (Auto : le calcul choisit)"
      onClick={(e) => e.stopPropagation()}
    >
      <option value={0}>Semaine auto</option>
      {Array.from({ length: Math.max(nbSemaines, d.semaine ?? 0) }, (_, i) => (
        <option key={i + 1} value={i + 1}>
          Semaine {i + 1}
        </option>
      ))}
    </select>
  );

  if (!loaded) return <p className="text-sm text-gray-500 py-10 text-center">Chargement…</p>;

  return (
    <div className="max-w-[1400px] mx-auto space-y-4 sm:space-y-6 [color-scheme:light] [&_input]:bg-white [&_select]:bg-white [&_input]:text-gray-900 [&_select]:text-gray-900 [&_input[type=checkbox]]:accent-[#0073ea]">
      {/* En-tête */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[260px]">
          <p className="text-[13px] text-gray-500">Qui on pose, quel jour, où dormir, et ce qu'il nous reste.</p>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importer(f);
            e.target.value = "";
          }}
        />
        <button onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-semibold rounded-lg px-4 py-2">
          <FileUp size={16} /> {dossiers.length ? "Mettre à jour avec le fichier Excel" : "Importer le fichier Excel"}
        </button>
        <button onClick={() => setAjout(true)} className="inline-flex items-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold rounded-lg px-4 py-2 shadow-sm">
          <UserPlus size={16} /> Ajouter des clients (Pac Pac, PRAIMY)
        </button>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      {info && <p className="text-sm text-emerald-700">{info}</p>}

      {!dossiers.length ? (
        <div className="bg-white border-2 border-dashed border-gray-300 rounded-2xl p-12 text-center">
          <p className="text-lg font-bold text-gray-800">Importez le fichier Excel ou ajoutez des clients du CRM</p>
          <p className="text-sm text-gray-500 mt-2">Bouton « Ajouter des clients » : choisissez dans Pac Pac ou dans les Dossiers PRAIMY.</p>
        </div>
      ) : !res ? (
        <p className="text-sm text-gray-500 py-10 text-center">Calcul…</p>
      ) : (
        <>
          <div className="grid xl:grid-cols-[minmax(0,1fr)_420px] gap-4 items-start">
            {/* Gauche : le planning semaine par semaine */}
            <div className="space-y-3 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-extrabold text-gray-900">Le planning</h2>
                <label className="text-sm text-gray-600 flex items-center gap-2 ml-auto">
                  Départ
                  <select
                    value={params.depart}
                    onChange={(e) => {
                      const v = DEPARTS.find((x) => x.nom === e.target.value)!;
                      enregistrer({ params: { ...params, depart: v.nom, departLat: v.lat, departLng: v.lng } });
                    }}
                    className="border border-gray-200 rounded-lg px-2 py-1 text-sm"
                  >
                    {DEPARTS.map((x) => (
                      <option key={x.nom}>{x.nom}</option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-gray-600 flex items-center gap-2">
                  Premier jour
                  <input type="date" value={params.debut} onChange={(e) => setP("debut", e.target.value)} className="border border-gray-200 rounded-lg px-2 py-1 text-sm" />
                </label>
              </div>
              <details className="rounded-xl bg-white border border-[#e6eaf2]">
                <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-[#1f4b7f]">
                  Règles de la tournée : jusqu'à {params.rayonMax} km de {params.depart}, plus loin seulement en groupe
                </summary>
            <div className="px-3 pb-3 text-sm text-gray-700 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1"><MapPin size={14} />On va jusqu'à</span>
              <input type="number" value={params.rayonMax} onChange={(e) => setP("rayonMax", Number(e.target.value) || 0)} className="w-20 border border-gray-300 rounded-md px-2 py-1 text-right" />
              <span>km de {params.depart}. Plus loin, seulement s'il y a au moins</span>
              <input type="number" value={params.groupeMin} onChange={(e) => setP("groupeMin", Number(e.target.value) || 1)} className="w-14 border border-gray-300 rounded-md px-2 py-1 text-right" />
              <span>poses à moins de</span>
              <input type="number" value={params.groupeRayon} onChange={(e) => setP("groupeRayon", Number(e.target.value) || 0)} className="w-16 border border-gray-300 rounded-md px-2 py-1 text-right" />
              <span>km les unes des autres, et au moins</span>
              <input type="number" value={params.groupeMinLoin} onChange={(e) => setP("groupeMinLoin", Number(e.target.value) || 1)} className="w-14 border border-gray-300 rounded-md px-2 py-1 text-right" />
              <span>au-delà de</span>
              <input type="number" value={params.rayonLoin} onChange={(e) => setP("rayonLoin", Number(e.target.value) || 0)} className="w-20 border border-gray-300 rounded-md px-2 py-1 text-right" />
              <span>km.</span>
            </div>
              </details>
              {res.lignes.some((l) => l.tropLoin) && (
                <details className="rounded-xl bg-amber-50 border border-amber-200">
                  <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-amber-900">
                    {res.lignes.filter((l) => l.tropLoin).length} client(s) trop loin pour l'instant (en attente d'autres poses dans leur coin)
                  </summary>
                  <p className="px-3 pb-3 text-sm text-amber-900">
                    {res.lignes
                      .filter((l) => l.tropLoin)
                      .sort((a, b) => a.kmDepart - b.kmDepart)
                      .map((l) => `${l.d.client} (${l.d.ville}, ${km(l.kmDepart)})`)
                      .join(" · ")}
                  </p>
                </details>
              )}
              {res.nonPlaces.length > 0 && <p className="text-sm text-amber-700">Pas placés (ville introuvable) : {res.nonPlaces.map((l) => `${l.d.client} (${l.d.ville})`).join(", ")}.</p>}
              {res.tournees.map((t) => {
                const c = COULEURS[(t.n - 1) % COULEURS.length];
                const netT = t.marge - t.cout.total;
                const dormir = t.sejours.filter((s) => s.ville !== "Étape sur la route");
                const etape = t.sejours.some((s) => s.ville === "Étape sur la route");
                return (
                  <div key={t.n} className="bg-white border border-[#e6eaf2] rounded-2xl overflow-hidden shadow-sm" style={{ boxShadow: `inset 4px 0 0 ${c}` }}>
                    <div className="px-4 py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-gray-100">
                      <span className="text-base font-extrabold text-gray-900">Semaine {t.n}</span>
                      <span className="text-sm text-gray-500">
                        {jourFr(t.debut)} → {jourFr(t.fin)}
                      </span>
                      <span className="ml-auto inline-flex flex-wrap items-center gap-2 text-xs">
                        <span className="whitespace-nowrap rounded-full bg-[#edf2f8] px-2 py-0.5 font-bold text-[#1f4b7f]">
                          {t.refs.length} pose{t.refs.length > 1 ? "s" : ""}
                        </span>
                        {t.refs.length > 0 && (
                          <>
                            <button onClick={() => setCarte({ sem: t.n })} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-gray-200 px-2 py-0.5 font-semibold text-gray-600 hover:bg-gray-50" title="Voir cette semaine sur la carte">
                              <MapIcon size={12} /> Carte
                            </button>
                            <a
                              href={lienTrajet(
                                { lat: params.departLat, lng: params.departLng },
                                t.refs.map((r) => res.lignes.find((l) => l.d.ref === r)!).filter(Boolean).map((l) => lieuDe(l.d)),
                                params.retourWeekend,
                              )}
                              target="_blank"
                              rel="noopener"
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-gray-200 px-2 py-0.5 font-semibold text-[#1a73e8] hover:bg-blue-50"
                              title="Ouvrir le trajet de la semaine dans Google Maps"
                            >
                              Google Maps <ExternalLink size={11} />
                            </a>
                          </>
                        )}
                        <button onClick={() => setAjoutSem(ajoutSem === t.n ? null : t.n)} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white px-2.5 py-0.5 font-bold shadow-sm" title="Ajouter un client à cette semaine">
                          + Ajouter un client
                        </button>
                        <span className="text-gray-500 whitespace-nowrap">coût {eur(t.cout.total)}</span>
                        <span className={`rounded-full px-2 py-0.5 font-bold ${netT >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600"}`}>reste {eur(netT)}</span>
                      </span>
                    </div>
                    {(() => {
                      // Est-ce que la semaine tient ? (demande de Jonas du 11/12)
                      const pasRentre = res.lignes.filter((l) => l.d.semaine === t.n && (l.horsSemaine || !l.tournee) && !l.d.fait && l.d.inclus);
                      const joursP = t.jours.filter((x) => x.type === "pose").length;
                      const grosseRoute = t.jours.some((x) => x.heures >= 5);
                      const pb: string[] = pasRentre.map((l) => `${l.d.client} ne rentre pas cette semaine${l.tournee ? ` : posé en semaine ${l.tournee}` : ""}`);
                      if (grosseRoute) pb.push("une journée de 5 h de route ou plus");
                      if (t.refs.length && netT < 0) pb.push("la semaine coûte plus qu'elle ne rapporte");
                      return (
                        <div className={`px-4 py-2 text-[13px] border-b ${pb.length ? "bg-amber-50 border-amber-100 text-amber-900" : "bg-emerald-50/60 border-emerald-100 text-emerald-800"}`}>
                          {!t.refs.length ? (
                            <span>Pas de pose cette semaine pour l'instant.</span>
                          ) : pb.length ? (
                            <span className="inline-flex items-start gap-1.5"><AlertTriangle size={15} className="mt-0.5 shrink-0" />{pb.join(" · ")}</span>
                          ) : (
                            <span className="inline-flex items-start gap-1.5"><CheckCircle2 size={15} className="mt-0.5 shrink-0" />Ça tient : {joursP} jour{joursP > 1 ? "s" : ""} de pose sur 5, retour à {params.depart} {params.retourWeekend ? "le vendredi" : "en fin de tournée"}.</span>
                          )}
                        </div>
                      );
                    })()}
                    {ajoutSem === t.n && (() => {
                      // Clients proposés pour cette semaine : les plus proches des poses de la semaine d'abord.
                      const pts = t.refs.map((r) => res.lignes.find((l) => l.d.ref === r)?.pt).filter(Boolean) as { lat: number; lng: number }[];
                      const centre = pts.length ? { lat: pts.reduce((a, b) => a + b.lat, 0) / pts.length, lng: pts.reduce((a, b) => a + b.lng, 0) / pts.length } : { lat: params.departLat, lng: params.departLng };
                      const dist = (p: { lat: number; lng: number } | null) => (p ? volOiseau(centre, p) * params.coefRoute : 99999);
                      const cand = res.lignes.filter((l) => l.tournee !== t.n && !l.d.fait).sort((a, b) => dist(a.pt) - dist(b.pt));
                      return (
                        <div className="px-4 py-3 border-b border-orange-100 bg-orange-50/50">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-bold text-gray-900 mr-auto">Ajouter un client en semaine {t.n}</span>
                            <button onClick={() => setAjout(true)} className="text-xs font-semibold text-[#c2410c] hover:underline">
                              Client pas dans la liste ? Le prendre dans Pac Pac / PRAIMY
                            </button>
                            <button onClick={() => setAjoutSem(null)} className="text-xs text-gray-500 hover:text-gray-800">Fermer</button>
                          </div>
                          {cand.length ? (
                            <div className="max-h-60 overflow-y-auto divide-y divide-orange-100 rounded-lg bg-white border border-orange-100">
                              {cand.map((l) => (
                                <button
                                  key={l.d.ref}
                                  onClick={() => setD(l.d.ref, { semaine: t.n, inclus: true })}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-orange-50"
                                >
                                  <span className="font-semibold text-gray-900">{l.d.client}</span>
                                  <span className="text-gray-500">· {l.d.ville}</span>
                                  <span className="ml-auto text-xs text-gray-500 whitespace-nowrap">
                                    {l.pt ? `${Math.round(dist(l.pt))} km de la semaine` : "ville introuvable"} ·{" "}
                                    {l.tournee ? `semaine ${l.tournee}` : l.tropLoin ? "trop loin" : !l.d.inclus ? "hors plan" : "pas placé"}
                                  </span>
                                  <span className="text-[#c2410c] font-bold">+</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-gray-500">Tous les clients sont déjà dans cette semaine ou posés.</p>
                          )}
                        </div>
                      );
                    })()}
                    <table className="w-full text-sm">
                      <tbody>
                        {t.jours.map((j, i) => {
                          const lig = j.ref ? res.lignes.find((l) => l.d.ref === j.ref) : undefined;
                          const sej = t.sejours.find((s) => j.nuit && s.ville === j.nuit && s.debut <= j.date);
                          const badge =
                            j.type === "pose"
                              ? { t: "Pose", cls: "bg-[#1f4b7f] text-white", I: Wrench }
                              : j.type === "route"
                                ? { t: "Route", cls: "bg-gray-200 text-gray-700", I: Truck }
                                : { t: "Repos", cls: "bg-gray-100 text-gray-400", I: Truck };
                          return (
                            <tr key={i} className="border-t border-gray-50 first:border-t-0 [&>td]:px-3 [&>td]:py-1.5 align-top">
                              <td className="w-[92px] whitespace-nowrap text-xs font-semibold text-gray-500 capitalize">{jourFr(j.date)}</td>
                              <td className="w-[78px]">
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                                  <badge.I size={11} /> {badge.t}
                                </span>
                              </td>
                              <td className="min-w-0">
                                {j.type === "pose" ? (
                                  <>
                                    <span className="font-bold text-gray-900">{lig?.d.client ?? ""}</span>
                                    <a href={lig ? lienLieu(lieuDe(lig.d)) : "#"} target="_blank" rel="noopener" className="text-gray-500 hover:text-[#1a73e8] hover:underline" title="Ouvrir dans Google Maps">
                                      {" "}· {lig?.d.ville}
                                    </a>
                                    {lig && !j.texte.includes("jour 2") && (
                                      <span className="ml-2 inline-flex items-center gap-1 align-middle">
                                        {choixSemaine(lig.d)}
                                        <button
                                          onClick={() => setD(lig.d.ref, { inclus: false, semaine: null })}
                                          className="px-1.5 py-0.5 rounded text-xs text-gray-400 hover:text-red-600 hover:bg-red-50"
                                          title="Enlever du planning (le client reste dans la liste des dossiers, case « Dans le plan » décochée)"
                                        >
                                          ✕
                                        </button>
                                      </span>
                                    )}
                                    {lig?.d.leadId && onFixer && !j.texte.includes("jour 2") && (() => {
                                      const dansFiche = datesPose?.[lig.d.leadId!] ?? "";
                                      return dansFiche === j.date ? (
                                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 align-middle" title="Cette date est inscrite dans la fiche Pac Pac">
                                          <CheckCircle2 size={11} /> Date dans la fiche
                                        </span>
                                      ) : (
                                        <button
                                          onClick={() => onFixer(lig.d.leadId!, j.date)}
                                          className="ml-2 inline-flex items-center gap-1 rounded-full border border-[#c5d4e6] bg-white px-2 py-0.5 text-[11px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8] align-middle"
                                          title={dansFiche ? `La fiche a une autre date de pose (${jourFr(dansFiche)}) : la remplacer par celle de la tournée` : "Inscrire cette date de pose dans la fiche Pac Pac (elle apparaît dans le calendrier)"}
                                        >
                                          <CalendarCheck size={11} /> {dansFiche ? `Fiche : ${jourFr(dansFiche)} · mettre ce jour` : "Fixer dans la fiche"}
                                        </button>
                                      );
                                    })()}
                                    {lig && lig.jours > 1 && <span className="text-gray-400"> · {j.texte.includes("jour 2") ? "2e jour" : "1er jour"}</span>}
                                    {j.km > 150 && (
                                      <span className="block text-[11px] text-[#d97706]">
                                        puis {Math.round(j.heures)} h de route le soir{j.texte.includes("retour à") ? ` (retour à ${params.depart})` : ""}
                                      </span>
                                    )}
                                  </>
                                ) : j.type === "route" ? (
                                  <span className="text-gray-700">
                                    {j.texte.replace(/^Route |^Retour /, "")} <span className="text-gray-400">· {j.heures.toFixed(0)} h</span>
                                  </span>
                                ) : (
                                  <span className="text-gray-400">—</span>
                                )}
                              </td>
                              <td className="w-[170px] whitespace-nowrap text-xs text-gray-500">
                                <span className="inline-flex items-center gap-1">
                                  {j.nuit ? <Hotel size={12} className="text-gray-400" /> : <Home size={12} className="text-gray-400" />}
                                  {j.nuit ? (j.nuit === "Étape sur la route" ? "Hôtel d'étape" : `${sej?.type === "airbnb" ? "Airbnb" : "Hôtel"} · ${j.nuit}`) : "Maison"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    <div className="px-4 py-2 border-t border-gray-100 bg-[#f7f9fc] text-xs text-gray-600">
                      <b className="text-gray-800">À réserver :</b>{" "}
                      {dormir.length
                        ? dormir.map((s) => `${s.type === "airbnb" ? "Airbnb" : "hôtel"} à ${s.ville} (${s.nuits} nuit${s.nuits > 1 ? "s" : ""})`).join(" · ")
                        : "rien"}
                      {etape ? " · un hôtel d'étape sur l'autoroute" : ""}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Droite : la carte et le détail des coûts */}
            <aside className="space-y-3 xl:sticky xl:top-16">
              <div className="bg-white border border-[#e6eaf2] rounded-2xl p-3 shadow-sm">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-extrabold text-gray-900 mr-auto">La carte</h2>
                  <button onClick={() => setCarte({ sem: null })} className="inline-flex items-center gap-1.5 rounded-lg bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-bold px-2.5 py-1.5 shadow-sm">
                    <Maximize2 size={13} /> Ouvrir la carte
                  </button>
                </div>
                <p className="text-[11px] text-gray-500 mb-1">Une couleur par semaine · orange : trop loin · gris : pas dans le plan · noir : déjà posé</p>
                <button onClick={() => setCarte({ sem: null })} className="group relative block w-full rounded-xl overflow-hidden cursor-zoom-in" title="Ouvrir la grande carte">
                  <Carte res={res} params={params} ouverte={null} />
                  <span className="absolute right-2 top-2 w-9 h-9 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white flex items-center justify-center shadow-md" aria-hidden>
                    <Maximize2 size={17} />
                  </span>
                </button>
              </div>
              <details className="bg-white border border-[#e6eaf2] rounded-2xl shadow-sm">
                <summary className="cursor-pointer select-none px-4 py-3 text-sm font-extrabold text-gray-900">Les chiffres en détail</summary>
                <div className="px-4 pb-4">
              
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-extrabold text-gray-800 mb-2">D'où vient le coût</h3>
                  {[
                    { l: "Équipe (jours de pose et de route)", v: res.total.equipe, c: "#1f4b7f" },
                    { l: `Gazole et péages (${km(res.total.km)})`, v: res.total.route, c: "#ea580c" },
                    { l: `Logement (${res.total.nuitsHotel} nuits d'hôtel, ${res.total.nuitsAirbnb} d'Airbnb)`, v: res.total.logement, c: "#9333ea" },
                    ...(res.total.repas ? [{ l: "Repas", v: res.total.repas, c: "#16a34a" }] : []),
                  ].map((x) => (
                    <div key={x.l} className="mb-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-700">{x.l}</span>
                        <span className="font-bold text-gray-900">{eur(x.v)}</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full mt-1">
                        <div className="h-2 rounded-full" style={{ width: `${res.total.cout ? (100 * x.v) / res.total.cout : 0}%`, background: x.c }} />
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-gray-800 mb-2">Les 4 façons de s'organiser</h3>
                  <table className="w-full text-sm">
                    <tbody>
                      {scenarios.map((s) => (
                        <tr key={s.label} className={`border-b border-gray-100 ${s === meilleur ? "font-bold text-emerald-800" : "text-gray-700"}`}>
                          <td className="py-1.5 pr-2">
                            {s === meilleur ? "✅ " : ""}
                            {s.label}
                          </td>
                          <td className="py-1.5 text-right whitespace-nowrap">{eur(s.r.total.cout)}</td>
                          <td className="py-1.5 text-right whitespace-nowrap pl-3">fin {jourFr(s.r.total.fin)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <label className="text-sm text-gray-700 flex items-center gap-2 mt-3">
                    Logement
                    <select value={logement} onChange={(e) => setLogement(e.target.value as ModeLogement)} className="border border-gray-300 rounded-md px-2 py-1 text-sm">
                      <option value="auto">Airbnb dès {params.airbnbDesNuits} nuits au même endroit, sinon hôtel</option>
                      <option value="hotel">Hôtel partout</option>
                      <option value="airbnb">Airbnb partout</option>
                    </select>
                  </label>
                  <label className="text-sm text-gray-700 flex items-center gap-2 mt-2">
                    Marge des dossiers
                    <select
                      value={params.margeSource ?? "simulateur"}
                      onChange={(e) => setP("margeSource", e.target.value)}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                    >
                      <option value="simulateur">Simulateur (vente posée par nous, règles du 16/11)</option>
                      <option value="excel">Colonne « Marge » du fichier Excel (Praimy)</option>
                    </select>
                  </label>
                  <p className="text-xs text-gray-500 mt-1">
                    Simulateur : vente à {eur(simu.prix)} TTC, matériel {eur(simu.materiel)} HT, CEE à {simu.valoBleu} / {simu.valoJaune} / {simu.valoViolet} €/MWh
                    (Bleu / Jaune / Violet), surface du fichier. La pose n'y est pas : c'est le coût Loan des tournées. Réglages dans la page « Marges PRAIMY ».
                  </p>
                </div>
              </div>
                </div>
              </details>
            </aside>
          </div>

          {/* Les dossiers */}
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="text-xl font-extrabold text-gray-900">Les dossiers</h2>
              <p className="text-sm text-gray-500 mt-0.5">Cochez pour mettre un client dans le plan ou l'en retirer. Cochez « Posé » quand c'est fait.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-500 bg-gray-50">
                    <th className="py-2.5 px-3 text-center font-semibold">Dans le plan</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Client</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Quand</th>
                    <th className="py-2.5 px-3 text-left font-semibold">Semaine</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Marge</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Coût Loan</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Il reste</th>
                    <th className="py-2.5 px-3 text-center font-semibold">Durée</th>
                    <th className="py-2.5 px-3 text-center font-semibold">Posé</th>
                    <th className="py-2.5 px-1" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[...res.lignes]
                    .sort((a, b) => (a.tournee ?? (a.tropLoin ? 900 : 999)) - (b.tournee ?? (b.tropLoin ? 900 : 999)) || (a.date ?? "").localeCompare(b.date ?? "") || a.d.client.localeCompare(b.d.client))
                    .map((l, i, arr) => (
                      <Fragment key={l.d.ref}>
                      {l.tropLoin && (i === 0 || !arr[i - 1].tropLoin) && (
                        <tr>
                          <td colSpan={10} className="bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 uppercase">
                            Trop loin pour l'instant · plus de {params.rayonMax} km et pas assez de poses dans le coin
                          </td>
                        </tr>
                      )}
                      {!l.tournee && !l.tropLoin && (i === 0 || arr[i - 1].tournee || arr[i - 1].tropLoin) && (
                        <tr>
                          <td colSpan={10} className="bg-gray-50 px-3 py-2 text-xs font-bold text-gray-500 uppercase">Pas dans le plan · cochez la case pour en ajouter</td>
                        </tr>
                      )}
                      <tr className={l.d.inclus && !l.d.fait ? "" : "text-gray-400"}>
                        <td className="py-2 px-3 text-center">
                          <input type="checkbox" className="w-4 h-4" checked={l.d.inclus} onChange={(e) => setD(l.d.ref, { inclus: e.target.checked })} />
                        </td>
                        <td className="py-2 px-3">
                          <span className={`font-semibold ${l.d.inclus && !l.d.fait ? "text-gray-900" : ""}`}>{l.d.client}</span>
                          {l.d.source && SOURCE_BADGE[l.d.source] && (
                            <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${SOURCE_BADGE[l.d.source].cls}`}>{SOURCE_BADGE[l.d.source].t}</span>
                          )}
                          <span className="block text-xs text-gray-500">
                            {l.d.ville} ({l.d.cp.slice(0, 2)}) · {l.d.statut}
                            {l.margeCalc ? ` · ${l.margeCalc.profil} ${l.margeCalc.zone}` : l.d.categorie ? ` · ${l.d.categorie}` : ""}
                          </span>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {l.tournee ? (
                            <span className="inline-flex items-center gap-1.5 text-gray-800">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ background: COULEURS[(l.tournee - 1) % COULEURS.length] }} />
                              {jourFr(l.date ?? "")}
                            </span>
                          ) : l.tropLoin ? (
                            <span className="text-amber-700">{km(l.kmDepart)} · en attente</span>
                          ) : l.d.fait ? (
                            "Déjà posé"
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">{l.d.fait ? "—" : choixSemaine(l.d)}</td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            value={l.d.margeModifiee ? l.d.marge ?? "" : l.margeCalc || l.d.marge != null ? l.marge : ""}
                            placeholder="? €"
                            onChange={(e) => setD(l.d.ref, { marge: e.target.value === "" ? null : Number(e.target.value), margeModifiee: true })}
                            className={`w-24 text-right border rounded-md px-1.5 py-1 ${l.d.margeModifiee ? "border-amber-400" : !l.margeCalc && l.d.marge == null ? "border-red-300 bg-red-50" : "border-gray-200"}`}
                            title={
                              l.d.margeModifiee
                                ? "Marge corrigée à la main"
                                : l.margeCalc
                                  ? `Simulateur : ${l.margeCalc.profil} · ${l.margeCalc.zone} · ${l.margeCalc.surface} m²${l.margeCalc.avant ? " · signé avant le 16/11 (×5)" : ""} (hors pose)`
                                  : l.d.marge == null
                                    ? "Profil de revenus inconnu (Bleu, Jaune…) : tapez la marge"
                                    : "Colonne Marge du fichier"
                            }
                          />
                          {l.d.margeModifiee && (
                            <button onClick={() => setD(l.d.ref, { margeModifiee: false })} className="block ml-auto text-[11px] text-amber-700 hover:underline" title="Revenir à la marge calculée">
                              ↺ calculée
                            </button>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">{l.tournee ? eur(l.cout) : "—"}</td>
                        <td className={`py-2 px-3 text-right whitespace-nowrap font-bold ${!l.tournee ? "" : l.net >= 0 ? "text-emerald-700" : "text-red-600"}`}>
                          {l.tournee ? eur(l.net) : "—"}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <select value={l.d.jours ?? 0} onChange={(e) => setD(l.d.ref, { jours: Number(e.target.value) || null })} className="text-xs border border-gray-200 rounded-md px-1 py-1 bg-white">
                            <option value={0}>{l.jours} jour{l.jours > 1 ? "s" : ""}</option>
                            <option value={1}>1 jour</option>
                            <option value={2}>2 jours</option>
                            <option value={3}>3 jours</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 text-center">
                          <input type="checkbox" className="w-4 h-4" checked={!!l.d.fait} onChange={(e) => setD(l.d.ref, { fait: e.target.checked })} />
                        </td>
                        <td className="py-2 px-1 text-center">
                          {l.d.source && l.d.source !== "excel" && (
                            <button
                              onClick={() => confirm(`Retirer ${l.d.client} des tournées ? (la fiche dans Pac Pac ne change pas)`) && retirer(l.d.ref)}
                              className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50"
                              title="Retirer des tournées"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                      </Fragment>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Les chiffres, en bas (demande de Jonas du 11/12 : en haut, seulement le planning et la carte) */}
          <div className="space-y-2">
            <h2 className="text-lg font-extrabold text-gray-900">Les chiffres</h2>
          {/* Les 4 chiffres qui comptent, compacts */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="rounded-2xl bg-white border border-[#e6eaf2] px-4 py-2.5 shadow-sm">
                <p className="text-xs text-gray-500">Installations prévues</p>
                <p className="text-2xl font-extrabold text-gray-900 leading-tight">{res.total.poses}</p>
              </div>
              <div className="rounded-2xl bg-white border border-[#e6eaf2] px-4 py-2.5 shadow-sm">
                <p className="text-xs text-gray-500">Période</p>
                <p className="text-base font-extrabold text-gray-900 leading-tight mt-1">
                  {res.tournees.length} semaines · {jourFr(res.tournees[0]?.debut ?? params.debut)} → {jourFr(res.total.fin)}
                </p>
              </div>
              <div className="rounded-2xl bg-white border border-[#e6eaf2] px-4 py-2.5 shadow-sm">
                <p className="text-xs text-gray-500">Coût des tournées</p>
                <p className="text-2xl font-extrabold text-gray-900 leading-tight">
                  {eur(res.total.cout)} <span className="text-xs font-semibold text-gray-500">· {eur(res.total.poses ? res.total.cout / res.total.poses : 0)} / pose</span>
                </p>
              </div>
              <div className="rounded-2xl px-4 py-2.5 shadow-sm text-white" style={{ background: res.total.net >= 0 ? "linear-gradient(120deg,#047857,#059669)" : "linear-gradient(120deg,#b91c1c,#dc2626)" }}>
                <p className="text-xs text-white/80">Ce qu'il nous reste</p>
                <p className="text-2xl font-extrabold leading-tight">{eur(res.total.net)}</p>
              </div>
            </div>

            {/* Le conseil, sur une ligne */}
            {meilleur && (
              <div className="rounded-xl bg-[#edf2f8] px-3 py-2 flex flex-wrap items-center gap-2 text-sm text-[#173a5e]">
                <b>Conseil :</b>
                <span className="flex-1 min-w-[220px]">
                  {meilleur.r.total.cout < res.total.cout - 50 ? (
                    <>
                      {meilleur.label} : <b>{eur(res.total.cout - meilleur.r.total.cout)}</b> d'économie, fin le {jourFr(meilleur.r.total.fin)}.
                    </>
                  ) : (
                    "c'est déjà l'organisation la moins chère."
                  )}
                </span>
                <select value={params.retourWeekend ? "1" : "0"} onChange={(e) => setP("retourWeekend", e.target.value === "1")} className="max-w-full border border-[#c5d4e6] bg-white rounded-lg px-2 py-1 text-sm font-semibold text-[#173a5e]">
                  <option value="1">Retour à {params.depart} chaque week-end</option>
                  <option value="0">Restent sur place le week-end</option>
                </select>
              </div>
            )}

          </div>

          {/* Réglages et détails, repliés */}
          <details className="bg-white border border-gray-200 rounded-2xl group">
            <summary className="px-5 py-4 cursor-pointer select-none flex items-center gap-2 text-gray-800 font-bold">
              <Settings size={17} className="text-gray-500" /> Réglages, prix et détail des calculs
              <span className="text-sm font-normal text-gray-500">(à ouvrir si besoin)</span>
            </summary>
            <div className="px-5 pb-5 space-y-5">
              <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
                {GROUPES.map((g) => (
                  <div key={g.titre} className="bg-gray-50 rounded-xl p-4">
                    <h3 className="text-sm font-extrabold text-gray-800 mb-3 flex items-center gap-2">
                      <g.icon size={16} className="text-gray-400" /> {g.titre}
                    </h3>
                    <div className="space-y-2">
                      {g.champs.map((c) => (
                        <label key={c.k} className="block text-xs text-gray-600" title={c.aide}>
                          <span className="flex items-center justify-between gap-2">
                            <span>{c.label}</span>
                            <span className="flex items-center gap-1">
                              <input
                                type="number"
                                step={c.step ?? 1}
                                value={params[c.k] as number}
                                onChange={(e) => setP(c.k, Number(e.target.value) || 0)}
                                className="w-20 text-right border border-gray-300 rounded px-1.5 py-1 text-sm text-gray-900 bg-white"
                              />
                              <span className="w-10 text-gray-400">{c.unite}</span>
                            </span>
                          </span>
                          {c.aide && <span className="block text-[11px] text-gray-400 mt-0.5">{c.aide}</span>}
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-start gap-4">
                <p className="flex-1 min-w-[300px] text-xs text-gray-500">
                  Comment c'est calculé : chaque semaine part de {params.depart} le lundi, commence par le coin de France où il y a le plus de clients groupés, puis
                  enchaîne le client le plus proche. Une pose dure 1 jour (2 jours au-delà de {params.seuilKw2Jours} kW). Jusqu'à {params.routeSoirMax} h de route le
                  soir après un chantier ; au-delà, une journée de route (les deux se relaient). Airbnb quand ils restent {params.airbnbDesNuits} nuits ou plus au même
                  endroit, sinon hôtel. Jours fériés exclus. Distances estimées sans GPS (± 10 %).
                </p>
                <button onClick={() => enregistrer({ params: PARAMS_DEFAUT })} className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800">
                  <RotateCcw size={13} /> Remettre les réglages par défaut
                </button>
              </div>
            </div>
          </details>
        </>
      )}
      <Suspense fallback={null}>
        {carte && res && <CarteTournees res={res} params={params} couleurs={COULEURS} semaineDepart={carte.sem} onClose={() => setCarte(null)} />}
        {ajout && <AjoutClientsLoan email={email} geo={geo} dossiers={dossiers} onAdd={ajouterClients} onClose={() => setAjout(false)} />}
      </Suspense>
    </div>
  );
}

// Carte : contour de la France + tournées (traits colorés), points des dossiers.
function Carte({ res, params, ouverte }: { res: Resultat; params: ParamsLoan; ouverte: number | null }) {
  const W = 520;
  const Hh = 520;
  const lng0 = -5.3,
    lng1 = 9.7,
    lat0 = 41.2,
    lat1 = 51.2;
  const k = Math.cos((46.5 * Math.PI) / 180);
  const sx = W / ((lng1 - lng0) * k);
  const sy = Hh / (lat1 - lat0);
  const s = Math.min(sx, sy);
  const X = (lng: number) => (lng - lng0) * k * s;
  const Y = (lat: number) => (lat1 - lat) * s;
  const path = FRANCE_OUTLINE.map((ring) => "M" + ring.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join("L") + "Z").join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full h-auto">
      <path d={path} fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={1} />
      {res.tournees.map((t) => {
        const c = COULEURS[(t.n - 1) % COULEURS.length];
        const dim = ouverte !== null && ouverte !== t.n;
        return (
          <polyline
            key={t.n}
            points={t.trace.map((p) => `${X(p.lng).toFixed(1)},${Y(p.lat).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={c}
            strokeWidth={ouverte === t.n ? 3 : 1.8}
            strokeOpacity={dim ? 0.15 : 0.85}
            strokeLinejoin="round"
          />
        );
      })}
      {res.lignes
        .filter((l) => l.pt)
        .map((l) => {
          const c = l.tournee ? COULEURS[(l.tournee - 1) % COULEURS.length] : l.tropLoin ? "#f59e0b" : "#9ca3af";
          return (
            <circle key={l.d.ref} cx={X(l.pt!.lng)} cy={Y(l.pt!.lat)} r={l.tournee ? 4.5 : 3} fill={l.d.fait ? "#111827" : c} stroke="#fff" strokeWidth={1.2}>
              <title>
                {l.d.client} — {l.d.ville}
                {l.tournee ? ` · tournée ${l.tournee}` : l.d.fait ? " · déjà posé" : " · hors plan"}
              </title>
            </circle>
          );
        })}
      <rect x={X(params.departLng) - 6} y={Y(params.departLat) - 6} width={12} height={12} fill="#111827" rx={2} />
      <text x={X(params.departLng) + 9} y={Y(params.departLat) + 4} fontSize={12} fontWeight={700} fill="#111827">
        {params.depart}
      </text>
    </svg>
  );
}
