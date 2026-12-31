import Repli from "@/components/appli/Repli";
import NomClient from "@/components/NomClient";
import { useEffect, useMemo, useState } from "react";
import { useGarde } from "@/lib/garde";
import { BarrePage, LibelleBarre, ongletClasse } from "@/components/BarrePage";
import { Target, PhoneCall, MapPin, Users, CalendarDays, Receipt, FlaskConical, Download, Siren, AlertTriangle, BarChart3, Globe, Settings } from "lucide-react";
import StatsCRM from "@/pages/StatsCRM";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { statusInfo, type Lead } from "@/lib/crm";
import { useColumnsConfig } from "@/lib/crmColumnsConfig";
import { lireExportMeta, idMetaJour, type MetaJour } from "@/lib/metaExport";
import { RAISONS, RAISON_KEY, estPerdu } from "@/lib/raisonPerte";
import { DEPARTEMENTS } from "@/lib/departements";
import { statsCanaux } from "@/lib/statsCanaux";
import { LEAD_COLUMNS } from "@/lib/crmColumns";
import { MARGE_MIN, baremeOf, mprNette, num, ceeIp5, mprOf, peutPoser as peutPoserLead, mprRecue, ceeSeule, margeOf, isSigne, moisSigne } from "@/lib/chantiers";

// ─────────────────────────────────────────────────────────────────────────
// « Rentabilité Meta » : réservée à Jonas et Alexis (RENTA_VIEWERS + règle
// Firestore crm_meta_depenses). Leads venus des pubs Meta (site + formulaire
// Facebook), dépense pub saisie depuis les captures Ads Manager, clients
// signés et bénéfice net = marge des signés − dépense pub, sur la période choisie.
// ─────────────────────────────────────────────────────────────────────────

const CANAUX = {
  site: { label: "🌐 Site (landing)", sources: ["landing-pac-meta", "landing-pac-meta-rappel", "simulateur-landing"] },
  formulaire: { label: "📱 Formulaire Facebook", sources: ["formulaire-facebook"] },
} as const;
type Canal = keyof typeof CANAUX;
// « Site (incomplet) : … » = demande commencée sur la landing des pubs Meta.
const canalOf = (l: Lead): Canal | null =>
  String(l.fields?.pubSource ?? "").toLowerCase() === "parrainage" ? null :
  /^site \(incomplet\)/i.test(l.source ?? "") && !/whatsapp|reactivation/i.test(l.source ?? "") ? "site" : /^landing-pac-meta-dep-/.test(l.source ?? "") ? "site" : (Object.keys(CANAUX) as Canal[]).find((c) => (CANAUX[c].sources as readonly string[]).includes(l.source)) ?? null;

// Fines lignes verticales entre les colonnes des tableaux (pas avant la 1re colonne).
const lignesCol = "[&_th]:border-l [&_td]:border-l [&_th:first-child]:border-l-0 [&_td:first-child]:border-l-0 [&_th]:border-gray-200 [&_td]:border-gray-200";
// « Signé en octobre / novembre… » sont des étiquettes ajoutées dans le CRM (clés o_…) : leurs noms
// ne sont connus qu'une fois la configuration du tableau chargée (useColumnsConfig ci-dessous).
// Le client vient-il des pubs Meta (lancées début septembre) ? Choix fait sur la page (fields.vientDeMeta
// « oui » / « non »), sinon d'après la source : landing du site ou formulaire Facebook.
const vientDeMeta = (l: Lead) => (l.fields.vientDeMeta === "oui" ? true : l.fields.vientDeMeta === "non" ? false : canalOf(l) !== null);

type Depense = { id: string; du: string; au: string; canal: Canal; campagne: string; montant: number; leadsMeta?: number };
const DAY = 86400000;
const dayMs = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).getTime();
// Part d'une dépense qui tombe dans la période (au prorata des jours).
const partDans = (d: Depense, from: number, to: number) => {
  const a = dayMs(d.du), b = dayMs(d.au) + DAY;
  const jours = Math.max(1, (b - a) / DAY);
  const recouvre = Math.max(0, Math.min(b, to) - Math.max(a, from)) / DAY;
  return (d.montant * recouvre) / jours;
};

const eur = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? "—" : `${Math.round(n).toLocaleString("fr-FR")} €`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const today = () => iso(Date.now());
const PERIODES: [string, () => [string, string]][] = [
  ["7 jours", () => [iso(Date.now() - 6 * DAY), today()]],
  ["30 jours", () => [iso(Date.now() - 29 * DAY), today()]],
  ["Ce mois", () => [today().slice(0, 8) + "01", today()]],
  ["Mois dernier", () => {
    const d = new Date(); const a = new Date(d.getFullYear(), d.getMonth() - 1, 1); const b = new Date(d.getFullYear(), d.getMonth(), 0);
    return [`${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, "0")}-01`, `${b.getFullYear()}-${String(b.getMonth() + 1).padStart(2, "0")}-${String(b.getDate()).padStart(2, "0")}`];
  }],
  ["Depuis le lancement (1er sept.)", () => ["2026-09-01", today()]],
];

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-2xl border border-[#e6eaf2] bg-white px-4 py-3 shadow-sm">
      <p className="text-xs font-semibold text-gray-500">{label}</p>
      <p className={`mt-0.5 text-2xl font-black ${tone === "good" ? "text-emerald-600" : tone === "bad" ? "text-red-600" : "text-gray-900"}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

// Réglages de l'API Conversions de Meta (Jonas seulement) : jeton, pixels, mode test, journal des envois.
function MetaCapiReglages() {
  const [cfg, setCfg] = useState<{ actif?: boolean; token?: string; pixels?: string; ensembleFormulaire?: string; testCode?: string } | null>(null);
  const [jeton, setJeton] = useState("");
  const [pixels, setPixels] = useState("");
  const [ensemble, setEnsemble] = useState("");
  const [test, setTest] = useState("");
  const [msg, setMsg] = useState("");
  const [log, setLog] = useState<{ id: string; at?: { toDate?: () => Date }; nom?: string; etape?: string; evenement?: string; pixel?: string; ok?: boolean; reponse?: string; test?: boolean; formulaire?: boolean }[]>([]);
  useEffect(() => {
    const uns: (() => void)[] = [];
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        uns.push(m.onSnapshot(m.doc(db, "crm_meta_capi_config", "reglages"), (d: any) => {
          const c = d.data() ?? {};
          setCfg(c);
          setPixels((p) => p || c.pixels || "1241790268079116");
          setEnsemble((p) => p || c.ensembleFormulaire || "2351411198939956");
          setTest((t) => t || c.testCode || "");
        }, () => setMsg("Lecture refusée.")));
        uns.push(m.onSnapshot(m.query(m.collection(db, "crm_meta_capi_log"), m.orderBy("at", "desc"), m.limit(15)), (q: any) => setLog(q.docs.map((d: any) => ({ id: d.id, ...d.data() }))), () => {}));
      } catch {
        setMsg("Lecture impossible.");
      }
    })();
    return () => uns.forEach((u) => u());
  }, []);
  const enregistrer = async (patch: Record<string, unknown>) => {
    try {
      const { m, db } = await crmFirestore();
      await m.setDoc(m.doc(db, "crm_meta_capi_config", "reglages"), { ...patch, majLe: m.serverTimestamp() }, { merge: true });
      setMsg("✅ Enregistré.");
      setJeton("");
    } catch {
      setMsg("❌ Enregistrement refusé.");
    }
  };
  const actif = cfg?.actif === true && !!cfg?.token;
  const champ = "rounded-lg border border-gray-300 bg-white text-gray-900 px-2.5 py-1.5 text-sm";
  return (
    <div className="rounded-2xl border-2 border-[#dde6f1] bg-white p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h2 className="flex items-center gap-2 text-lg font-black text-gray-900"><Target size={18} className="shrink-0 text-[#1f4b7f]" />Dire à Meta qui sont les bons clients</h2>
          <p className="text-sm text-gray-600 max-w-3xl">
            Quand un lead venu des pubs devient intéressé (propal, RDV…) puis signé, le CRM le dit à Meta. Les leads du formulaire Facebook sont reconnus exactement (ensemble « IP5 CRM »). Meta apprend à chercher des gens qui ressemblent aux clients qui signent, pas aux NRP. Les données partent chiffrées. Visible seulement par vous.
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-sm font-extrabold ${actif ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"}`}>{actif ? (cfg?.testCode ? "Activé · mode test" : "Activé") : "Pas activé"}</span>
      </div>
      <div className="mt-3 grid gap-2 md:grid-cols-[1fr_1fr_1fr_160px_auto] items-end">
        <label className="text-xs font-bold text-gray-600">
          Jeton d'accès Meta {cfg?.token ? <span className="font-normal text-gray-400">(enregistré, se termine par …{cfg.token.slice(-4)})</span> : null}
          <input type="password" autoComplete="off" value={jeton} onChange={(e) => setJeton(e.target.value)} placeholder={cfg?.token ? "Coller un nouveau jeton pour le remplacer" : "Coller le jeton ici"} className={`${champ} mt-1 w-full`} />
        </label>
        <label className="text-xs font-bold text-gray-600">
          Pixels (séparés par une virgule)
          <input value={pixels} onChange={(e) => setPixels(e.target.value)} className={`${champ} mt-1 w-full`} />
        </label>
        <label className="text-xs font-bold text-gray-600">
          Ensemble « IP5 CRM » (formulaire Facebook)
          <input value={ensemble} onChange={(e) => setEnsemble(e.target.value)} className={`${champ} mt-1 w-full`} />
        </label>
        <label className="text-xs font-bold text-gray-600">
          Code de test (facultatif)
          <input value={test} onChange={(e) => setTest(e.target.value)} placeholder="ex. TEST12345" className={`${champ} mt-1 w-full`} />
        </label>
        <button
          onClick={() => enregistrer({ ...(jeton.trim() ? { token: jeton.trim() } : {}), pixels: pixels.trim(), ensembleFormulaire: ensemble.trim(), testCode: test.trim() })}
          className="rounded-lg px-4 py-2 text-sm font-extrabold text-white"
          style={{ background: "linear-gradient(120deg,#173a5e,#2b5a8f)" }}
        >
          Enregistrer
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          disabled={!cfg?.token}
          onClick={() => enregistrer({ actif: !actif })}
          className={`rounded-lg px-4 py-2 text-sm font-extrabold disabled:opacity-40 ${actif ? "bg-gray-100 text-gray-700" : "bg-emerald-600 text-white"}`}
        >
          {actif ? "Mettre en pause" : "Activer l'envoi à Meta"}
        </button>
        {msg && <span className="text-sm font-semibold text-[#1f4b7f]">{msg}</span>}
      </div>
      <details className="mt-3 text-sm text-gray-600">
        <summary className="cursor-pointer font-bold text-[#1f4b7f]">Comment obtenir le jeton (2 minutes)</summary>
        <ol className="mt-1 list-decimal pl-5 space-y-0.5">
          <li>Meta Business → Gestionnaire d'événements → choisir le pixel du site.</li>
          <li>Onglet « Paramètres » → « API Conversions » → « Générer un jeton d'accès ».</li>
          <li>Copier le jeton et le coller ici, puis « Enregistrer ».</li>
          <li>Pour vérifier : onglet « Tester les événements » → copier le code (ex. TEST12345) dans « Code de test », activer, passer un lead des pubs en « Propal envoyée ». Il apparaît dans Meta. Ensuite, vider le code de test.</li>
        </ol>
      </details>
      {log.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <p className="mb-1 text-sm font-black text-gray-900">Derniers envois</p>
          <table className="w-full text-xs">
            <tbody>
              {log.map((l) => (
                <tr key={l.id} className="border-t border-gray-100">
                  <td className="py-1 pr-2 text-gray-500 whitespace-nowrap">{l.at?.toDate?.().toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) ?? ""}</td>
                  <td className="pr-2 font-semibold">{l.nom}</td>
                  <td className="pr-2">{l.etape === "signe" ? "Signé" : l.etape === "lead" ? "Nouveau lead" : "Lead qualifié"}{l.formulaire ? " · formulaire FB" : ""}{l.test ? " (test)" : ""}</td>
                  <td className="pr-2 text-gray-400">pixel …{String(l.pixel ?? "").slice(-4)}</td>
                  <td className={l.ok ? "text-emerald-700 font-bold" : "text-red-600 font-bold"} title={l.reponse}>{l.ok ? "✓ reçu par Meta" : "✗ refusé"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Onglets de la page : une partie à la fois, pour que la page reste lisible.
const ONGLETS = [
  { id: "pubs", label: "Pubs et dépense", icone: BarChart3, aide: "Ce que dit Meta : dépense, prospects et coût par prospect, campagne par campagne et pub par pub." },
  { id: "clients", label: "Clients signés", icone: Receipt, aide: "Les clients venus de la pub, ce qu'ils rapportent, et les dépenses de pub saisies à la main." },
  { id: "leads", label: "Leads", icone: PhoneCall, aide: "Site ou formulaire Facebook : qui décroche, qui va jusqu'au devis, et pourquoi on perd des leads." },
  { id: "site", label: "Page /pac", icone: Globe, aide: "Ce que font les visiteurs de la page /pac : où ils quittent le formulaire, pages par département, test des titres." },
  { id: "equipe", label: "Équipe", icone: Users, aide: "Tous les leads de Pac Pac (pub et autres) : réactivité de l'équipe, appels, rappels, sources." },
  { id: "reglages", label: "Réglages Meta", icone: Settings, aide: "Envoi des bons clients à Meta (API Conversions). Réservé à Jonas." },
] as const;
type Onglet = (typeof ONGLETS)[number]["id"];

export default function RentaMeta({ email }: { email: string }) {
  const { data: allLeads } = useLeads();
  // Charge les étiquettes du tableau Pac Pac (noms des statuts ajoutés, ex. « Signé en novembre »).
  const { version: colsVersion } = useColumnsConfig(email, "leads");
  const [[du, au], setPeriode] = useState<[string, string]>(PERIODES[4][1]());
  const estJonas = email.toLowerCase() === "jonassitbon8@gmail.com";
  const [onglet, setOnglet] = useState<Onglet>(() => {
    try {
      const o = localStorage.getItem("crm-pubmeta-onglet") as Onglet | null;
      if (o && ONGLETS.some((x) => x.id === o) && (o !== "reglages" || email.toLowerCase() === "jonassitbon8@gmail.com")) return o;
    } catch {
      /* stockage indisponible */
    }
    return "pubs";
  });
  const choisirOnglet = (o: Onglet) => {
    setOnglet(o);
    try {
      localStorage.setItem("crm-pubmeta-onglet", o);
    } catch {
      /* stockage indisponible */
    }
  };
  const [depenses, setDepenses] = useGarde<Depense[]>("pub-depenses", []);
  const [erreur, setErreur] = useState("");
  // Compteur anonyme du formulaire du site (site_entonnoir/<jour>) : combien de visiteurs voient chaque étape.
  const [entonnoir, setEntonnoir] = useGarde<{ id: string; data: Record<string, Record<string, number>> }[]>("pub-entonnoir", []);
  useEffect(() => {
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.collection(db, "site_entonnoir"),
          (snap: any) => setEntonnoir(snap.docs.map((d: any) => ({ id: d.id, data: d.data() }))),
          () => {},
        );
      } catch {
        /* pas encore de compteur */
      }
    })();
    return () => unsub?.();
  }, []);
  const [form, setForm] = useState({ du: "", au: "", canal: "site" as Canal, campagne: "", montant: "", leadsMeta: "" });
  // Export Meta jour par jour (crm_meta_jours) : prioritaire sur les dépenses saisies à la main.
  const [jours, setJours] = useGarde<MetaJour[]>("pub-jours", []);
  const [importMsg, setImportMsg] = useState("");
  useEffect(() => {
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.collection(db, "crm_meta_jours"),
          (snap: any) => setJours(snap.docs.map((d: any) => d.data() as MetaJour)),
          () => {},
        );
      } catch {
        /* pas encore d'export importé */
      }
    })();
    return () => unsub?.();
  }, []);
  const dernierJour = jours.reduce((x, j) => (j.jour > x ? j.jour : x), "");
  // Dépense pub entre deux instants : export Meta jusqu'au dernier jour importé, saisies à la main après.
  const pubEntre = (a: number, b: number, canal?: Canal) => {
    const exp = jours.filter((j) => j.canal !== "autre" && (!canal || j.canal === canal) && dayMs(j.jour) >= a && dayMs(j.jour) < b).reduce((x, j) => x + j.depense, 0);
    const apres = dernierJour ? Math.max(a, dayMs(dernierJour) + DAY) : a;
    const main = apres < b ? depenses.filter((d) => !canal || d.canal === canal).reduce((x, d) => x + partDans(d, apres, b), 0) : 0;
    return exp + main;
  };
  const importer = async (f: File) => {
    setImportMsg("Lecture du fichier…");
    try {
      const lignes = lireExportMeta(await f.text());
      if (!lignes.length) return setImportMsg("Aucune ligne jour par jour trouvée. Dans Meta : Exporter avec la répartition « Jour ».");
      const { m, db } = await crmFirestore();
      for (let i = 0; i < lignes.length; i += 400) {
        const b = m.writeBatch(db);
        for (const l of lignes.slice(i, i + 400)) b.set(m.doc(db, "crm_meta_jours", idMetaJour(l)), { ...l, importePar: email, importeLe: m.serverTimestamp() });
        await b.commit();
      }
      const fin = lignes.reduce((x, l) => (l.jour > x ? l.jour : x), "");
      setImportMsg(`✅ ${lignes.length} lignes importées, jusqu'au ${new Date(`${fin}T12:00:00`).toLocaleDateString("fr-FR")}.`);
    } catch (e: any) {
      setImportMsg(`❌ ${e?.message || "Import impossible."}`);
    }
  };

  useEffect(() => {
    let unsub: (() => void) | undefined;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.collection(db, "crm_meta_depenses"),
          (snap: any) => setDepenses(snap.docs.map((d: any) => ({ id: d.id, ...d.data() })).sort((a: Depense, b: Depense) => b.du.localeCompare(a.du))),
          () => setErreur("Dépenses illisibles (accès refusé)."),
        );
      } catch {
        setErreur("Dépenses illisibles.");
      }
    })();
    return () => unsub?.();
  }, []);

  const from = dayMs(du), to = dayMs(au) + DAY;
  const leads = useMemo(
    () => (allLeads ?? []).filter((l) => (l.board || "leads") === "leads" && canalOf(l) && Date.parse(l.createdAt) >= from && Date.parse(l.createdAt) < to),
    [allLeads, from, to, colsVersion],
  );
  const parCanal = (c: Canal) => {
    const ls = leads.filter((l) => canalOf(l) === c);
    const signes = ls.filter(isSigne);
    const depense = pubEntre(from, to, c);
    const marges = signes.map(margeOf);
    const marge = marges.reduce((s, x) => s + (x.marge ?? 0), 0);
    return { ls, signes, depense, marge, aCompleter: marges.filter((x) => x.marge === null).length };
  };
  const site = parCanal("site"), fb = parCanal("formulaire");
  // Tous les signés arrivés sur la période, quelle que soit leur source (beaucoup de leads Meta
  // ont été ressaisis à la main ou viennent de l'ancien tableau).
  const tousSignes = useMemo(
    () => (allLeads ?? []).filter((l) => isSigne(l) && Date.parse(l.createdAt) >= from && Date.parse(l.createdAt) < to).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allLeads, from, to, colsVersion],
  );
  const signesMeta = tousSignes.filter(vientDeMeta);
  const autresSignes = tousSignes.filter((l) => !vientDeMeta(l));
  const margesTous = signesMeta.map(margeOf);
  const tot = {
    leads: site.ls.length + fb.ls.length,
    signes: signesMeta.length,
    depense: site.depense + fb.depense,
    marge: margesTous.reduce((x, m) => x + (m.marge ?? 0), 0),
    ceeSeule: signesMeta.reduce((x, l) => x + Math.max(0, ceeSeule(l) ?? 0), 0),
    attenteMpr: signesMeta.filter((l) => !peutPoserLead(l)).length,
    mprRecues: signesMeta.filter(mprRecue).length,
    aCompleter: margesTous.filter((m) => m.marge === null).length,
    cee: signesMeta.reduce((x, l) => x + (ceeIp5(l) ?? 0), 0),
    mpr: signesMeta.reduce((x, l) => x + (mprOf(l) ?? 0), 0),
  };
  const benef = tot.marge - tot.depense;
  // Entonnoir du formulaire sur la période (toutes sources du site, hors réactivation).
  // Depuis le 16/12 les coordonnées sont demandées tout à la fin : le compteur « resultat » compte cet écran.
  // « q4 » (chauffage) n'est pas suivi ici : sur /pac il est demandé avant le simulateur.
  const ETAPES_FORM: [string, string][] = [["arrivee", "Arrivent sur le simulateur"], ["q2", "Propriétaire"], ["q3", "Surface"], ["q5", "Code postal"], ["q6", "Foyer"], ["q7", "Revenus"], ["q8", "Échéance"], ["resultat", "Coordonnées"], ["simu_envoyee", "Demande envoyée"]];
  // `vus` : tout le site ; `vusPac` : seulement la page /pac (et ses pages par département).
  const [vus, vusPac] = (() => {
    const t: Record<string, number> = {};
    const pac: Record<string, number> = {};
    for (const j of entonnoir) {
      if (j.id < du || j.id > au) continue;
      for (const [src, c] of Object.entries(j.data)) {
        if (src.startsWith("reactivation") || src.startsWith("ab_")) continue;
        for (const [k, v] of Object.entries(c ?? {})) {
          const n = Number(v) || 0;
          t[k] = (t[k] ?? 0) + n;
          // Demandes envoyées par le simulateur : les demandes de rappel ont leur propre source (« …-rappel »).
          if (k === "lead" && !src.endsWith("-rappel")) t.simu_envoyee = (t.simu_envoyee ?? 0) + n;
          if (/^(landing-pac-meta|whatsapp-pac)/.test(src)) pac[k] = (pac[k] ?? 0) + n;
        }
      }
    }
    return [t, pac];
  })();
  // Test des deux titres de /pac sur la période : visites et demandes envoyées par titre.
  const abTitre = (() => {
    const t: Record<"A" | "B", { page: number; lead: number }> = { A: { page: 0, lead: 0 }, B: { page: 0, lead: 0 } };
    for (const j of entonnoir) {
      if (j.id < du || j.id > au) continue;
      const ab = (j.data as any).ab_titre ?? {};
      for (const v of ["A", "B"] as const) {
        t[v].page += Number(ab[v]?.page) || 0;
        t[v].lead += Number(ab[v]?.lead) || 0;
      }
    }
    return t;
  })();
  // Pages par département (/pac/<département>) : demandes de la période, venues d'une pub Meta ou d'ailleurs (Google…).
  // Landing ou formulaire : qui décroche, qui va jusqu'au devis (leads arrivés sur la période).
  const qualite = useMemo(() => {
    const opts = LEAD_COLUMNS.find((c) => c.key === "c_sxgefs")?.options ?? [];
    return statsCanaux(allLeads ?? [], from, to, (v) => opts.find((o) => o.key === v)?.label ?? v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allLeads, from, to, colsVersion]);
  const parDep = useMemo(() => {
    const m = new Map<string, { meta: number; autre: number; avancent: number; signes: number }>();
    for (const l of allLeads ?? []) {
      const t = Date.parse(l.createdAt);
      if (!(t >= from && t < to) || (l.board || "leads") !== "leads") continue;
      const x = /landing-pac(-meta)?-dep-(\w+)/.exec(l.source ?? "");
      if (!x) continue;
      const e = m.get(x[2]) ?? { meta: 0, autre: 0, avancent: 0, signes: 0 };
      if (x[1]) e.meta++;
      else e.autre++;
      if (isSigne(l)) e.signes++;
      else if (/interesse|rdv|propal|proposition|qualifi|docs|vt|en_cours|traitement/.test(String(l.status))) e.avancent++;
      m.set(x[2], e);
    }
    return Array.from(m.entries()).sort((a, b) => b[1].meta + b[1].autre - (a[1].meta + a[1].autre));
  }, [allLeads, from, to]);
  // Quelle annonce amène des clients : leads du site rangés par pub d'origine (paramètres utm du lien Meta).
  const parPub = useMemo(() => {
    const m = new Map<string, { leads: number; avancent: number; signes: number; campagne: string }>();
    for (const l of leads) {
      if (canalOf(l) !== "site") continue;
      const k = l.fields.pubAnnonce || "";
      const e = m.get(k) ?? { leads: 0, avancent: 0, signes: 0, campagne: l.fields.pubCampagne || "" };
      e.leads++;
      if (isSigne(l)) e.signes++;
      else if (/interesse|rdv|propal|proposition|qualifi|docs|vt|en_cours|traitement/.test(String(l.status))) e.avancent++;
      m.set(k, e);
    }
    return Array.from(m.entries()).sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1) || b[1].signes - a[1].signes || b[1].leads - a[1].leads);
  }, [leads]);

  const ajouter = async () => {
    const montant = num(form.montant);
    if (!form.du || !form.au || montant === null) return setErreur("Remplis les dates et le montant.");
    try {
      const { m, db } = await crmFirestore();
      await m.addDoc(m.collection(db, "crm_meta_depenses"), {
        du: form.du, au: form.au, canal: form.canal, campagne: form.campagne.trim(), montant,
        ...(num(form.leadsMeta) !== null ? { leadsMeta: num(form.leadsMeta) } : {}),
        createdBy: email, createdAt: m.serverTimestamp(),
      });
      setForm({ du: "", au: "", canal: form.canal, campagne: "", montant: "", leadsMeta: "" });
      setErreur("");
    } catch {
      setErreur("Enregistrement refusé.");
    }
  };
  // Classe un signé « venu de Meta » ou non (enregistré dans la fiche : fields.vientDeMeta).
  // « MPR reçue » : coché à la main quand l'octroi MaPrimeRénov' arrive (par défaut : pas reçue).
  const basculerMpr = async (l: Lead, oui: boolean) => {
    try {
      const { m, db } = await crmFirestore();
      await m.updateDoc(m.doc(db, "crm_leads", l.id), { "fields.mprRecue": oui ? "oui" : "", updatedAt: m.serverTimestamp(), updatedBy: email });
    } catch {
      setErreur("Modification refusée.");
    }
  };
  const basculerMeta = async (l: Lead, oui: boolean) => {
    try {
      const { m, db } = await crmFirestore();
      await m.updateDoc(m.doc(db, "crm_leads", l.id), { "fields.vientDeMeta": oui ? "oui" : "non", updatedAt: m.serverTimestamp(), updatedBy: email });
    } catch {
      setErreur("Modification refusée.");
    }
  };
  const retirer = async (id: string) => {
    if (!window.confirm("Retirer cette dépense ?")) return;
    const { m, db } = await crmFirestore();
    await m.deleteDoc(m.doc(db, "crm_meta_depenses", id));
  };

  const ORIGINE: Record<string, string> = { "formulaire-facebook": "📱 Formulaire Facebook", "saisie-manuelle": "💡 Ancien client LED", monday: "📋 Ancien tableau Monday", "reactivation-pac": "✉️ Réactivation" };
  const origine = (l: Lead) => (canalOf(l) === "site" ? (/incomplet/i.test(l.source) ? "🌐 Site (incomplet)" : "🌐 Site") : ORIGINE[l.source] ?? (l.source || "—"));

  // Résumé mois par mois sur la période : pub, leads Meta, signés, ce qu'on touche, bénéfice.
  const moisListe = useMemo(() => {
    const out: { key: string; label: string; pub: number; leadsMeta: number; leadsCrm: number; signes: number; marge: number }[] = [];
    const d0 = new Date(from), d1 = new Date(to - 1);
    for (let y = d0.getFullYear(), m = d0.getMonth(); y < d1.getFullYear() || (y === d1.getFullYear() && m <= d1.getMonth()); m === 11 ? (y++, (m = 0)) : m++) {
      const a = Math.max(from, new Date(y, m, 1).getTime()), b = Math.min(to, new Date(y, m + 1, 1).getTime());
      const inM = (t: number) => t >= a && t < b;
      const sg = (allLeads ?? []).filter((l) => isSigne(l) && vientDeMeta(l) && inM(Date.parse(l.createdAt)));
      out.push({
        key: `${y}-${m}`,
        label: new Date(y, m, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
        pub: pubEntre(a, b),
        leadsMeta: jours.length ? jours.filter((j) => j.canal !== "autre" && inM(dayMs(j.jour))).reduce((x, j) => x + j.leads, 0) : depenses.filter((d) => inM(dayMs(d.du))).reduce((x, d) => x + (d.leadsMeta ?? 0), 0),
        leadsCrm: (allLeads ?? []).filter((l) => (l.board || "leads") === "leads" && canalOf(l) && inM(Date.parse(l.createdAt))).length,
        signes: sg.length,
        marge: sg.reduce((x, l) => x + (margeOf(l).marge ?? 0), 0),
      });
    }
    return out.reverse();
  }, [allLeads, depenses, jours, from, to, colsVersion]);

  // Semaine par semaine (export Meta) : dépensé, leads comptés par Meta, coût par lead, leads arrivés dans le CRM.
  const semaines = useMemo(() => {
    const lundi = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
    const m = new Map<number, { dep: number; leads: number; imp: number; crm: number; signes: number }>();
    const get = (k: number) => m.get(k) ?? (m.set(k, { dep: 0, leads: 0, imp: 0, crm: 0, signes: 0 }), m.get(k)!);
    for (const j of jours) if (j.canal !== "autre") { const e = get(lundi(dayMs(j.jour))); e.dep += j.depense; e.leads += j.leads; e.imp += j.impressions; }
    if (!m.size) return [];
    const debut = Math.min(...Array.from(m.keys()));
    for (const l of allLeads ?? []) {
      if ((l.board || "leads") !== "leads" || !canalOf(l)) continue;
      const t = Date.parse(l.createdAt);
      if (t < debut) continue;
      const e = get(lundi(t)); e.crm++; if (isSigne(l)) e.signes++;
    }
    return Array.from(m.entries()).sort((a, b) => b[0] - a[0]).map(([k, e]) => ({ k, ...e, cpl: e.leads ? e.dep / e.leads : null }));
  }, [jours, allLeads, colsVersion]);
  // Alerte : coût par lead de la dernière semaine complète comparé aux 4 semaines d'avant.
  const alerte = (() => {
    const pleines = semaines.filter((w) => w.k + 7 * DAY <= Date.now() && w.dep > 0);
    const [der, ...avant] = pleines;
    const ref = avant.slice(0, 4);
    if (!der || ref.length < 2) return null;
    const refCpl = ref.reduce((x, w) => x + w.dep, 0) / Math.max(1, ref.reduce((x, w) => x + w.leads, 0));
    const cpl = der.leads ? der.dep / der.leads : Infinity;
    return cpl >= refCpl * 1.5 ? { cpl, refCpl, der } : null;
  })();
  // Les semaines qui touchent la période choisie, en entier.
  const semainesVues = semaines.filter((w) => w.k < to && w.k + 7 * DAY > from);
  const parCampagne = useMemo(() => {
    const m = new Map<string, { dep: number; leads: number; imp: number; dernier: string; budget: number; statut: string; canal: MetaJour["canal"] }>();
    for (const j of jours) {
      if (dayMs(j.jour) < from || dayMs(j.jour) >= to) continue;
      const e = m.get(j.campagne) ?? { dep: 0, leads: 0, imp: 0, dernier: "", budget: 0, statut: "", canal: j.canal };
      e.dep += j.depense; e.leads += j.leads; e.imp += j.impressions;
      if (j.jour > e.dernier) { e.dernier = j.jour; e.budget = j.budget; e.statut = j.statut; }
      m.set(j.campagne, e);
    }
    return Array.from(m.entries()).sort((a, b) => b[1].dep - a[1].dep);
  }, [jours, from, to]);
  // Tableau de bord, tout sur la période choisie (Jonas, 31/12) : elle s'arrête au dernier jour reçu de Meta, et se compare au
  // même nombre de jours juste avant, si on les a. « En ce moment » et « En route » parlent toujours du dernier jour reçu.
  const bord = useMemo(() => {
    if (!dernierJour) return null;
    const fin = Math.min(dayMs(au), dayMs(dernierJour));
    const premier = dayMs(jours.reduce((x, j) => (j.jour < x ? j.jour : x), dernierJour));
    // Pas de jours vides avant le tout premier jour reçu. Les jours se comptent arrondis : un jour de changement d'heure dure 23 ou 25 h.
    const debut = Math.max(from, premier);
    const nb = Math.max(0, Math.round((fin - debut) / DAY) + 1);
    const plus = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
    const somme = (a: number, b: number) => {
      const r = { dep: 0, leads: 0, form: { dep: 0, leads: 0 }, site: { dep: 0, leads: 0 } };
      for (const j of jours) {
        const t = dayMs(j.jour);
        if (j.canal === "autre" || t < a || t > b) continue;
        r.dep += j.depense; r.leads += j.leads;
        const c = j.canal === "formulaire" ? r.form : r.site;
        c.dep += j.depense; c.leads += j.leads;
      }
      return r;
    };
    const avant = nb && plus(debut, -nb) >= premier ? somme(plus(debut, -nb), plus(debut, -1)) : null;
    // Au-delà de deux mois, une barre par semaine : 120 barres ne se lisent pas sur un téléphone.
    const pas = nb > 62 ? 7 : 1;
    const serie = Array.from({ length: Math.ceil(nb / pas) }, (_, i) => {
      const a = plus(debut, i * pas), b = Math.min(fin, plus(debut, i * pas + pas - 1));
      const x = somme(a, b);
      return { jour: iso(a + 12 * 3600000), au: iso(b + 12 * 3600000), dep: x.dep, leads: x.leads, form: x.form.leads, site: x.site.leads };
    });
    const canal = (c: "formulaire" | "site") => {
      const r = { dep: 0, leads: 0, imp: 0, couv: 0 };
      for (const j of jours) if (j.canal === c && dayMs(j.jour) >= from && dayMs(j.jour) < to) { r.dep += j.depense; r.leads += j.leads; r.imp += j.impressions; r.couv += j.couverture || 0; }
      return r;
    };
    const actives = jours.filter((j) => j.jour === dernierJour && j.depense > 0);
    const dernierActif = new Map<string, string>();
    for (const j of jours) if (j.depense > 0 && j.jour > (dernierActif.get(j.campagne) ?? "")) dernierActif.set(j.campagne, j.jour);
    return { nb, pas, debut: iso(debut + 12 * 3600000), fin: iso(fin + 12 * 3600000), ici: somme(debut, fin), avant, serie, form: canal("formulaire"), site: canal("site"), dernierActif, enRoute: new Set(actives.map((j) => j.campagne)), budgetJour: actives.reduce((x, j) => x + (j.budget || 0), 0) };
  }, [jours, dernierJour, from, to, au]);
  const nomPeriode = PERIODES.find(([, f]) => f().join() === `${du},${au}`)?.[0] ?? "";
  const LE_POINT: Record<string, string> = { "7 jours": "Le point des 7 derniers jours", "30 jours": "Le point des 30 derniers jours", "Ce mois": "Le point de ce mois", "Mois dernier": "Le point du mois dernier" };
  const lePoint = LE_POINT[nomPeriode] ?? (nomPeriode ? "Le point depuis le lancement" : "Le point de la période");
  const parMeta = jours.some((j) => (j as any).importePar === "windsor");
  const couleurCpl = (c: number | null) => (c === null ? "text-red-600" : c <= 22 ? "text-emerald-700" : c <= 35 ? "text-amber-600" : "text-red-600");
  const jourFr = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

  // Pourquoi on perd des leads : raisons notées (fenêtre « Pourquoi ce lead est perdu ? ») sur la période.
  const pertes = useMemo(() => {
    const dans = (allLeads ?? []).filter((l) => (l.board || "leads") === "leads" && !l.deletedAt && estPerdu(l.status) && Date.parse(l.createdAt) >= from && Date.parse(l.createdAt) < to);
    const compte = (ls: Lead[]) => {
      const m = new Map<string, number>();
      for (const l of ls) {
        const r = String(l.fields?.[RAISON_KEY] ?? "").trim();
        if (!r) continue;
        const k = r.startsWith("Autre") ? "Autre" : r;
        m.set(k, (m.get(k) ?? 0) + 1);
      }
      return m;
    };
    const meta = dans.filter((l) => canalOf(l));
    return { tous: dans.length, meta: meta.length, sansRaison: dans.filter((l) => !String(l.fields?.[RAISON_KEY] ?? "").trim()).length, cTous: compte(dans), cMeta: compte(meta) };
  }, [allLeads, from, to, colsVersion]);

  const [voirDepenses, setVoirDepenses] = useState(false);
  const champ = "rounded-lg border border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 [color-scheme:light] px-2 py-1.5 text-sm";
  const carte = "rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm";
  const titre = (t: string, sous?: string) => (
    <div className="mb-3">
      <h2 className="text-base font-black text-gray-900">{t}</h2>
      {sous && <p className="text-xs text-gray-500">{sous}</p>}
    </div>
  );

  // Une ligne = un client : ce qu'on touche tout de suite (CEE − pose), plus tard (MaPrimeRénov' − frais), le total,
  // et si on peut poser (la CEE couvre la pose, ou la MaPrimeRénov' est reçue).
  // Mois de signature, lu dans l'étiquette (« Signé en novembre » → novembre).
  const ligneSigne = (l: Lead) => {
    const m = margeOf(l);
    const compte = vientDeMeta(l);
    const vite = ceeSeule(l);
    const b27 = baremeOf(l) === "2027";
    const tard = mprNette(l);
    const peutPoser = peutPoserLead(l);
    const fort = compte ? "text-gray-900" : "text-gray-500";
    return (
      <tr key={l.id} className="border-b border-gray-100 align-middle">
        <td className="py-3 px-2">
          <p className={`font-bold ${fort}`}><NomClient id={l.id} nom={l.name} /></p>
          <p className="text-xs text-gray-500">{origine(l)}</p>
          <button onClick={() => basculerMeta(l, !compte)} className="text-[11px] text-gray-400 underline hover:text-gray-700">
            {compte ? "ne pas compter ce client" : "➕ il vient de la pub, le compter"}
          </button>
        </td>
        <td className="px-2 whitespace-nowrap">
          <span className="inline-block rounded-lg bg-gray-100 px-2.5 py-1 text-sm font-bold text-gray-800 capitalize">{moisSigne(l)}</span>
        </td>
        <td className={`px-2 text-right text-base font-bold whitespace-nowrap ${vite !== null && vite < 0 ? "text-red-600" : "text-blue-700"}`}>{eur(vite)}</td>
        <td className="px-2 text-right text-base font-bold whitespace-nowrap text-gray-700">{b27 ? <span className="text-xs font-semibold text-gray-400" title="Devis signé depuis le 11/12/2026 : CEE seules, plus de MaPrimeRénov'">barème 2027</span> : eur(tard)}</td>
        <td className={`px-2 text-right text-lg font-black whitespace-nowrap ${compte ? "text-emerald-700" : "text-gray-500"}`}>
          {m.marge === null ? <span className="text-sm text-amber-600">à compléter</span> : eur(m.marge)}
          {m.calc && m.marge !== null && vite !== null && tard !== null && Math.round(vite + tard) < m.marge && <span className="block text-[10px] font-semibold text-gray-400">minimum 2 500 €</span>}
          {!m.calc && <span className="block text-[10px] font-semibold text-gray-400">saisi à la main</span>}
        </td>
        <td className="px-2 text-center">
          {b27 || (vite ?? 0) >= 0 ? (
            <span className="inline-block rounded-lg bg-emerald-100 text-emerald-800 px-2.5 py-1 text-xs font-bold">✅ On peut poser</span>
          ) : (
            <button onClick={() => basculerMpr(l, !mprRecue(l))} className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${peutPoser ? "bg-emerald-100 text-emerald-800 border-emerald-300" : "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"}`}>
              {peutPoser ? "✅ MPR reçue · on peut poser" : "⏳ Attend la MPR · cliquer si reçue"}
            </button>
          )}
        </td>
      </tr>
    );
  };
  const sousTitre = (t: string) => <span className="block mt-0.5 text-[11px] font-medium normal-case text-gray-500">{t}</span>;
  const enTete = (
    <thead className="bg-gray-50 text-[13px] font-bold text-gray-800 border-b-2 border-gray-200">
      <tr>
        <th className="text-left py-3 px-3">Client</th>
        <th className="text-left px-3">Signé en</th>
        <th className="text-right px-3">Encaissé vite (CEE){sousTitre("CEE moins la pose · 1 semaine après l'installation")}</th>
        <th className="text-right px-3">⏳ Encaissé plus tard (MPR){sousTitre("MaPrimeRénov' moins les frais Praimy")}</th>
        <th className="text-right px-3">Total pour IP5{sousTitre("ce qu'on gagne sur le client")}</th>
        <th className="text-center px-3">Peut-on poser ?</th>
      </tr>
    </thead>
  );

  return (
    <div className="w-full space-y-3 pb-10">
      {/* Onglets : une partie à la fois */}
      <BarrePage className="!mb-0">
        {ONGLETS.filter((o) => o.id !== "reglages" || estJonas).map((o) => (
          <button key={o.id} onClick={() => choisirOnglet(o.id)} title={o.aide} className={ongletClasse(onglet === o.id)}>
            <o.icone size={14} className="shrink-0" />
            {o.label}
          </button>
        ))}
      </BarrePage>
      {onglet !== "equipe" && (
      <>
      {/* Période */}
      <BarrePage className="!mb-0">
        <LibelleBarre>Période</LibelleBarre>
        {PERIODES.map(([label, f]) => {
          const [a, b] = f();
          const on = a === du && b === au;
          return (
            <button key={label} onClick={() => setPeriode([a, b])} className={ongletClasse(on)}>
              {label}
            </button>
          );
        })}
        <span className="flex w-full items-center gap-2 text-[13px] font-semibold text-gray-500 sm:ml-auto sm:w-auto [&_input]:min-w-0 [&_input]:flex-1">
          du <input type="date" value={du} onChange={(e) => e.target.value && setPeriode([e.target.value, au])} className={champ} />
          au <input type="date" value={au} onChange={(e) => e.target.value && setPeriode([du, e.target.value])} className={champ} />
        </span>
      </BarrePage>

      {/* Les chiffres qui comptent : l'argent, puis l'efficacité de la pub */}
      <Repli cle="argent" t="L'argent" sous={`${eur(tot.depense)} de pub, ${tot.signes} client${tot.signes > 1 ? "s" : ""} signé${tot.signes > 1 ? "s" : ""}`}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[#e6eaf2] bg-white px-5 py-4">
          <p className="text-sm font-semibold text-gray-500">Pub dépensée</p>
          <p className="text-3xl font-black text-gray-900 mt-0.5">{eur(tot.depense)}</p>
        </div>
        <div className="rounded-xl border border-[#e6eaf2] bg-white px-5 py-4">
          <p className="text-sm font-semibold text-gray-500">On touche sur ces clients</p>
          <p className="text-3xl font-black text-[#1f4b7f] mt-0.5">{eur(tot.marge)}</p>
          <p className="text-xs text-gray-500">dont {eur(tot.ceeSeule)} vite (CEE), le reste plus tard (MaPrimeRénov' des anciens devis)</p>
        </div>
        <div className="rounded-xl border border-[#e6eaf2] bg-white px-5 py-4">
          <p className="text-sm font-semibold text-gray-500">Bénéfice net après pub</p>
          <p className={`text-3xl font-black mt-0.5 ${benef > 0 ? "text-[#059669]" : benef < 0 ? "text-[#dc2626]" : "text-gray-900"}`}>{eur(benef)}</p>
          <p className="text-xs text-gray-500">
            {tot.depense > 0 ? `1 € de pub rapporte ${(tot.marge / tot.depense).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} €` : "aucune pub enregistrée sur la période"}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Kpi label="Leads Meta" value={String(tot.leads)} />
        <Kpi label="Coût par lead" value={tot.leads ? eur(tot.depense / tot.leads) : "—"} />
        <Kpi label="Clients signés" value={String(tot.signes)} tone={tot.signes ? "good" : undefined} />
        <Kpi label="Taux de signature" value={tot.leads ? `${((tot.signes / tot.leads) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %` : "—"} hint="clients signés / leads" />
        <Kpi label="Coût par client signé" value={tot.signes ? eur(tot.depense / tot.signes) : "—"} hint="pub dépensée / clients signés" />
      </div>
      </Repli>
      {tot.aCompleter > 0 && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle size={15} className="mr-1 inline -mt-0.5" />{tot.aCompleter} signé{tot.aCompleter > 1 ? "s" : ""} sans montant : pas compté{tot.aCompleter > 1 ? "s" : ""}. Remplis « 🔗 Réf Praimy » ou « 💵 Marge nette » sur la fiche.
        </p>
      )}

      </>
      )}

      {onglet === "pubs" && (
      <>
      {!bord ? (
        <div className={carte}><p className="text-sm text-gray-600">Aucun chiffre Meta reçu pour l'instant. Ils arrivent tout seuls chaque matin.</p></div>
      ) : (
      <>
      {/* 1. Le point de la semaine */}
      <div className="rounded-2xl bg-gradient-to-br from-[#173a5e] to-[#1f4b7f] p-4 md:p-5 text-white shadow-md">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="text-lg font-black">{lePoint}</h2>
<span className="text-xs text-white/75">
            {bord.nb ? `du ${jourFr(bord.debut)} au ${jourFr(bord.fin)}` : ""}
            {bord.nb && au > dernierJour ? " (dernier jour reçu de Meta)" : ""}
            {bord.avant ? ` · comparé ${bord.nb > 1 ? `aux ${bord.nb} jours` : "au jour"} d'avant` : ""}
          </span>
        </div>
        {!bord.nb && <p className="mt-2 text-sm text-white/90">Meta n'a pas de chiffres pour ces jours-là.</p>}
        {bord.nb > 0 && <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {([
            ["Pub dépensée", eur(bord.ici.dep), bord.avant?.dep ? bord.ici.dep / bord.avant.dep - 1 : null, false],
            ["Prospects (selon Meta)", String(bord.ici.leads), bord.avant?.leads ? bord.ici.leads / bord.avant.leads - 1 : null, true],
            ["Coût par prospect", bord.ici.leads ? eur(bord.ici.dep / bord.ici.leads) : "aucun prospect", bord.ici.leads && bord.avant?.leads ? bord.ici.dep / bord.ici.leads / (bord.avant.dep / bord.avant.leads) - 1 : null, false],
          ] as [string, string, number | null, boolean][]).map(([l, v, d, plusBon], i) => {
            const bon = d === null ? null : i === 0 ? null : plusBon ? d >= 0 : d <= 0;
            return (
              <div key={l} className="rounded-xl bg-white/10 px-4 py-3">
                <p className="text-xs font-semibold text-white/80">{l}</p>
                <p className="text-2xl font-black">{v}</p>
                {d !== null && Number.isFinite(d) && (
                  <p className={`text-xs font-bold ${bon === null ? "text-white/80" : bon ? "text-emerald-300" : "text-red-300"}`}>
                    {d >= 0 ? "▲" : "▼"} {Math.abs(Math.round(d * 100))} % par rapport {bord.nb > 1 ? `aux ${bord.nb} jours` : "au jour"} d'avant
                  </p>
                )}
              </div>
            );
          })}
        </div>}
        <p className="mt-3 text-sm text-white/90">
          {bord.enRoute.size > 0
            ? `En ce moment : ${bord.enRoute.size} campagne${bord.enRoute.size > 1 ? "s" : ""} en route, ${eur(bord.budgetJour)} par jour au total.`
            : "Aucune campagne n'a dépensé le dernier jour reçu."}{" "}
          {bord.ici.form.leads > 0 && bord.ici.site.leads > 0
            ? `Le formulaire Facebook coûte ${eur(bord.ici.form.dep / bord.ici.form.leads)} par prospect, le site ${eur(bord.ici.site.dep / bord.ici.site.leads)}.`
            : bord.ici.form.leads > 0 && bord.ici.site.dep > 0
              ? `Le formulaire Facebook coûte ${eur(bord.ici.form.dep / bord.ici.form.leads)} par prospect ; le site n'a amené aucun prospect selon Meta.`
              : ""}
        </p>
      </div>

      {/* 2. Jour par jour */}
      {bord.nb > 0 && <Repli cle="jours" t="Jour par jour" sous={nomPeriode.startsWith("Depuis") ? "Depuis le lancement" : nomPeriode || "Sur la période choisie"}>
      <div className={carte}>
        <h2 className="text-lg font-black text-gray-900">{bord.pas > 1 ? "Semaine par semaine, en barres" : "Jour par jour"}</h2>
        <p className="mb-3 text-sm text-gray-600">En haut ce qu'on dépense, en bas les prospects que Meta compte. Touchez une barre pour le détail.</p>
        {(() => {
          const maxDep = Math.max(1, ...bord.serie.map((d) => d.dep));
          const maxLeads = Math.max(1, ...bord.serie.map((d) => d.leads));
          return (
            <div className="relative">
              <div className="flex items-end gap-[2px] h-28 border-b border-gray-200">
                {bord.serie.map((d) => (
                  <div key={d.jour} className="group relative flex h-full flex-1 items-end">
                    <div className="w-full rounded-t-[4px] bg-[#1f4b7f] group-hover:bg-[#2b6cb0]" style={{ height: `${(d.dep / maxDep) * 100}%`, minHeight: d.dep > 0 ? 2 : 0 }} />
                    <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg group-hover:block">
                      <b>{d.au === d.jour ? jourFr(d.jour) : `${jourFr(d.jour)} au ${jourFr(d.au)}`}</b> · {eur(d.dep)} · {d.leads} prospect{d.leads > 1 ? "s" : ""}{d.leads ? ` (${d.form} formulaire, ${d.site} site)` : ""}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-1 text-[11px] font-semibold text-gray-500">Dépense par {bord.pas > 1 ? "semaine" : "jour"} · le plus haut : {eur(maxDep)}</p>
              <div className="mt-2 flex items-start gap-[2px] h-14">
                {bord.serie.map((d) => (
                  <div key={d.jour} className="flex h-full flex-1 items-start">
                    <div className="w-full rounded-b-[4px] bg-emerald-600" style={{ height: `${(d.leads / maxLeads) * 100}%` }} title={`${jourFr(d.jour)} : ${d.leads} prospect${d.leads > 1 ? "s" : ""}`} />
                  </div>
                ))}
              </div>
              <p className="text-[11px] font-semibold text-gray-500">Prospects par {bord.pas > 1 ? "semaine" : "jour"} · le plus haut : {maxLeads}</p>
              <div className="mt-1 flex justify-between text-[11px] text-gray-400">
                <span>{jourFr(bord.debut)}</span>
                {bord.serie.length > 6 && <span>{jourFr(bord.serie[Math.floor(bord.serie.length / 2)].jour)}</span>}
                {bord.serie.length > 1 && <span>{jourFr(bord.fin)}</span>}
              </div>
            </div>
          );
        })()}
      </div>

      </Repli>}

      {/* 3. Formulaire ou site */}
      <Repli cle="canaux" t="Formulaire ou site" sous="Ce que chacun coûte et rapporte">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {([["formulaire", "Formulaire Facebook", "Le client remplit ses infos sans quitter Facebook.", bord.form, fb], ["site", "Site ip5energie.fr/pac", "Le client clique et remplit le simulateur sur le site.", bord.site, site]] as const).map(([k, nom, expl, c, crm]) => {
          const cpl = c.leads ? c.dep / c.leads : null;
          return (
            <div key={k} className={carte}>
              <div className="flex items-start gap-2">
                <span className={`mt-0.5 rounded-lg px-2 py-0.5 text-[11px] font-bold ${k === "formulaire" ? "bg-blue-50 text-[#1f4b7f]" : "bg-violet-50 text-violet-700"}`}>{k === "formulaire" ? "Facebook" : "Site"}</span>
                <div>
                  <h3 className="text-base font-black text-gray-900">{nom}</h3>
                  <p className="text-xs text-gray-500">{expl} Sur la période choisie.</p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-gray-50 py-2"><p className="text-[11px] text-gray-500">Dépensé</p><p className="text-lg font-black text-gray-900">{eur(c.dep)}</p></div>
                <div className="rounded-xl bg-gray-50 py-2"><p className="text-[11px] text-gray-500">Prospects Meta</p><p className="text-lg font-black text-gray-900">{c.leads}</p></div>
                <div className="rounded-xl bg-gray-50 py-2"><p className="text-[11px] text-gray-500">Coût par prospect</p><p className={`text-lg font-black ${couleurCpl(cpl)}`}>{cpl === null ? "—" : eur(cpl)}</p></div>
              </div>
              <ul className="mt-3 space-y-1 text-sm text-gray-700">
                <li>Arrivés dans Pac Pac : <b>{crm.ls.length}</b>{crm.signes.length > 0 && <> · signés : <b className="text-emerald-700">{crm.signes.length}</b></>}</li>
                <li>Pub vue {Math.round(c.imp).toLocaleString("fr-FR")} fois{c.dep > 0 && c.imp > 0 && <> · {eur((c.dep / c.imp) * 1000)} les 1 000 affichages</>}</li>
              </ul>
            </div>
          );
        })}
      </div>

      </Repli>

      {/* 4. Campagnes */}
      {parCampagne.length > 0 && (
        <Repli cle="campagnes" t="Les campagnes" sous={`${bord.enRoute.size} en route`}>
        <div className={carte}>
          <h2 className="text-lg font-black text-gray-900">Les campagnes</h2>
          <p className="mb-3 text-sm text-gray-600">Sur la période choisie. « En route » = elle a dépensé le dernier jour reçu de Meta.</p>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {parCampagne.map(([c, e]) => {
              const enRoute = bord.enRoute.has(c);
              const dernier = bord.dernierActif.get(c);
              return (
                <div key={c} className={`rounded-xl border px-3 py-2.5 ${enRoute ? "border-emerald-200 bg-emerald-50/40" : "border-gray-200 bg-gray-50/60"}`}>
                  <div className="flex items-start gap-2">
                    <p className="mr-auto font-bold text-gray-900 leading-tight">{c}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${enRoute ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-600"}`}>{enRoute ? "● En route" : "Arrêtée"}</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-700">
                    {eur(e.dep)} · {e.leads} prospect{e.leads > 1 ? "s" : ""} · <b className={couleurCpl(e.leads ? e.dep / e.leads : null)}>{e.leads ? `${eur(e.dep / e.leads)} par prospect` : "aucun prospect"}</b>
                  </p>
                  <p className="text-xs text-gray-500">{e.budget ? `Budget ${eur(e.budget)} par jour · ` : ""}dernier jour actif : {dernier ? jourFr(dernier) : "—"}</p>
                </div>
              );
            })}
          </div>
        </div>
        </Repli>
      )}
      </>
      )}

      {/* 5. Semaine par semaine */}
      <Repli cle="semaines" t="Semaine par semaine" rouge={!!alerte} sous={alerte ? "Le coût par prospect a explosé" : "Meta, Pac Pac et les signés"}>
      <div className={carte}>
        <h2 className="text-lg font-black text-gray-900">Semaine par semaine</h2>
        <p className="mb-3 text-sm text-gray-600">Ce que Meta compte, à côté de ce qui arrive vraiment dans Pac Pac et de ce qui signe. Les semaines entières de la période choisie.</p>
        {alerte && (
          <div className="mb-3 rounded-xl border-2 border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <Siren size={15} className="mr-1 inline -mt-0.5" /><b>Le coût par prospect a explosé :</b> {alerte.cpl === Infinity ? "aucun prospect" : eur(alerte.cpl)} la semaine du {new Date(alerte.der.k).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}, contre {eur(alerte.refCpl)} les semaines d'avant.
            <span className="block mt-0.5 text-red-700">Pistes : changer les pubs (les mêmes depuis longtemps fatiguent), baisser le budget de la campagne en cause, relancer le formulaire Facebook.</span>
          </div>
        )}
        {!semainesVues.length && <p className="text-sm text-gray-500">Aucun chiffre sur cette période.</p>}
        {semainesVues.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="text-left py-2 px-3">Semaine du</th>
                  <th className="text-right px-3">Dépensé</th>
                  <th className="text-right px-3">Prospects Meta</th>
                  <th className="text-right px-3">Coût par prospect</th>
                  <th className="text-right px-3">Arrivés dans Pac Pac</th>
                  <th className="text-right px-3">Signés</th>
                  <th className="text-right px-3">Pub vue</th>
                </tr>
              </thead>
              <tbody>
                {semainesVues.map((w) => (
                  <tr key={w.k}>
                    <td className="py-1.5 px-3 font-semibold text-gray-800">{new Date(w.k).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}{w.k + 7 * DAY > Date.now() ? <span className="ml-1 text-xs font-normal text-gray-400">(en cours)</span> : ""}</td>
                    <td className="text-right px-3">{eur(w.dep)}</td>
                    <td className="text-right px-3">{w.leads}</td>
                    <td className={`text-right px-3 font-black ${couleurCpl(w.cpl)}`}>{w.cpl === null ? "aucun" : eur(w.cpl)}</td>
                    <td className="text-right px-3">{w.crm}</td>
                    <td className={`text-right px-3 ${w.signes ? "font-bold text-emerald-700" : "text-gray-400"}`}>{w.signes || "—"}</td>
                    <td className="text-right px-3 text-gray-500">{Math.round(w.imp).toLocaleString("fr-FR")} fois</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </Repli>
      </>
      )}

      {onglet === "reglages" && (
      <>
      {estJonas && <MetaCapiReglages />}
      </>
      )}

      {onglet === "leads" && (
      <>
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm">
        <h2 className="text-lg font-black text-gray-900">Pourquoi on perd des leads</h2>
        <p className="text-sm text-gray-600 mb-3">
          Raison choisie quand un lead passe en « perdu » (leads arrivés sur la période). {pertes.sansRaison > 0 && `${pertes.sansRaison} lead${pertes.sansRaison > 1 ? "s" : ""} perdu${pertes.sansRaison > 1 ? "s" : ""} sans raison (avant la mise en place, ou « plus tard »).`}
        </p>
        {pertes.cTous.size === 0 ? (
          <p className="text-sm text-gray-500">Pas encore de raison notée sur cette période : les chiffres arrivent au fil des appels.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {([["Leads des pubs Meta", pertes.cMeta], ["Tous les leads", pertes.cTous]] as [string, Map<string, number>][]).map(([t, c]) => {
              const total = Array.from(c.values()).reduce((x, n) => x + n, 0);
              return (
                <div key={t}>
                  <p className="mb-1.5 text-sm font-bold text-gray-800">{t} <span className="font-normal text-gray-400">· {total}</span></p>
                  {total === 0 ? (
                    <p className="text-sm text-gray-400">—</p>
                  ) : (
                    <div className="space-y-1.5">
                      {Array.from(c.entries()).sort((a, b) => b[1] - a[1]).map(([r, n]) => (
                        <div key={r} className="flex items-center gap-2 text-sm">
                          <span className="w-52 shrink-0 truncate text-gray-700">{RAISONS.find((x) => x.label === r)?.emoji ?? "✏️"} {r}</span>
                          <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                            <span className="block h-full rounded-full" style={{ width: `${Math.max(4, (n / total) * 100)}%`, background: "linear-gradient(90deg,#173a5e,#2b5a8f)" }} />
                          </span>
                          <span className="w-16 text-right font-bold text-gray-900">{n} <span className="text-xs font-semibold text-gray-400">{Math.round((n / total) * 100)} %</span></span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}

      {onglet === "pubs" && (
      <>
      <Repli cle="annonces" t="Quelle pub amène des clients ?" sous="Annonce par annonce">
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm">
        <h2 className="text-lg font-black text-gray-900">Quelle pub amène des clients ?</h2>
        <p className="text-sm text-gray-600 mb-3">Les demandes du site sur la période, rangées par annonce Meta : combien de leads, combien avancent, combien signent.</p>
        {parPub.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune demande du site sur cette période.</p>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500">
                  <th className="py-2 px-2">Annonce</th>
                  <th className="px-2 text-right">Leads</th>
                  <th className="px-2 text-right">Avancent</th>
                  <th className="px-2 text-right">Signés</th>
                  <th className="px-2 text-right">Taux</th>
                </tr>
              </thead>
              <tbody>
                {parPub.map(([annonce, e]) => (
                  <tr key={annonce || "-"} className="border-t border-gray-100">
                    <td className="py-2 px-2">
                      {annonce ? (
                        <>
                          <span className="font-bold text-gray-900">{annonce}</span>
                          {e.campagne && <span className="block text-[11px] text-gray-500">{e.campagne}</span>}
                        </>
                      ) : (
                        <span className="text-gray-500 italic">Pub non notée (avant le suivi, ou lien sans paramètres)</span>
                      )}
                    </td>
                    <td className="px-2 text-right font-semibold">{e.leads}</td>
                    <td className="px-2 text-right text-[#d97706] font-semibold">{e.avancent}</td>
                    <td className="px-2 text-right text-[#059669] font-black">{e.signes}</td>
                    <td className="px-2 text-right text-gray-600">{e.leads ? Math.round(((e.signes + e.avancent) / e.leads) * 100) : 0} %</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[11px] text-gray-500">
          À mettre une fois dans Meta (Gestionnaire de publicités → chaque pub → Paramètres d'URL) :{" "}
          <code className="break-all bg-gray-100 rounded px-1">utm_source=facebook&utm_medium=paid&utm_campaign={"{{campaign.name}}"}&utm_content={"{{ad.name}}"}&utm_term={"{{adset.name}}"}</code>
        </p>
      </div>

      </Repli>

      {/* D'où viennent les chiffres + import à la main, en bas */}
      <Repli cle="sources" t="D'où viennent ces chiffres" sous={dernierJour ? `Dernier jour reçu : ${jourFr(dernierJour).replace(/\.$/, "")}` : undefined}>
      <div className="rounded-2xl border border-dashed border-[#d5dce8] bg-[#f8fafc] p-4 md:p-5">
        <h2 className="text-base font-black text-gray-900">D'où viennent ces chiffres</h2>
        <p className="mt-1 text-sm text-gray-600">
          {parMeta ? "Mis à jour tout seuls chaque matin vers 8 h 45, directement depuis Meta." : "Chiffres importés depuis l'export Meta."}{" "}
          {dernierJour ? `Dernier jour reçu : ${jourFr(dernierJour).replace(/\.$/, "")}.` : ""} La journée d'aujourd'hui arrive demain matin.
        </p>
        <dl className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
          <div><dt className="inline font-bold text-gray-800">Prospect (selon Meta) : </dt><dd className="inline text-gray-600">une personne qui a envoyé le formulaire Facebook ou une demande sur le site, comptée par Meta.</dd></div>
          <div><dt className="inline font-bold text-gray-800">Coût par prospect : </dt><dd className="inline text-gray-600">pub dépensée ÷ prospects. Vert jusqu'à 22 €, orange jusqu'à 35 €, rouge au-delà.</dd></div>
          <div><dt className="inline font-bold text-gray-800">Arrivés dans Pac Pac : </dt><dd className="inline text-gray-600">les fiches vraiment reçues. Un écart avec Meta peut venir des tests ou des demandes pas finies.</dd></div>
          <div><dt className="inline font-bold text-gray-800">Pub vue : </dt><dd className="inline text-gray-600">nombre de fois où la pub s'est affichée (« impressions » dans Meta).</dd></div>
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50">
            <Download size={14} /> Importer un export Meta à la main
            <input type="file" accept=".xls,.xml,.csv,text/csv,application/vnd.ms-excel" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importer(f); e.target.value = ""; }} />
          </label>
          <span className="text-xs text-gray-500">Seulement si la mise à jour automatique s'arrête. Les jours déjà là sont remplacés, rien n'est compté deux fois.</span>
        </div>
        {importMsg && <p className="mt-2 rounded-lg bg-[#edf2f8] px-3 py-2 text-sm font-semibold text-[#1f4b7f]">{importMsg}</p>}
      </div>
      </Repli>
      </>
      )}

      {onglet === "leads" && (
      <>
      <div className="rounded-2xl border-2 border-[#dde6f1] bg-white p-4 md:p-5">
        <h2 className="flex items-center gap-2 text-lg font-black text-gray-900"><PhoneCall size={18} className="shrink-0 text-[#1f4b7f]" />Landing ou formulaire : qui décroche, qui va jusqu'au devis</h2>
        <p className="text-sm text-gray-600 mb-3">Leads arrivés sur la période choisie en haut. « A décroché » = on a pu parler au client (étiquette autre que NRP / À appeler / Mauvais numéro).</p>
        {qualite.length === 0 ? (
          <p className="text-sm text-gray-500">Aucun lead de la landing ou du formulaire sur cette période.</p>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className={`w-full text-sm ${lignesCol}`}>
              <thead>
                <tr className="text-left text-xs text-gray-500">
                  <th className="py-2 px-2">Canal</th>
                  <th className="px-2 text-right">Leads</th>
                  <th className="px-2 text-right">Pas encore appelés</th>
                  <th className="px-2 text-right">Ont décroché</th>
                  <th className="px-2 text-right">NRP seulement</th>
                  <th className="px-2 text-right">Pas bons / pas éligibles</th>
                  <th className="px-2 text-right">Intéressés</th>
                  <th className="px-2 text-right">Propositions</th>
                  <th className="px-2 text-right">Signés</th>
                </tr>
              </thead>
              <tbody>
                {qualite.map((r) => {
                  const pc = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "—");
                  return (
                    <tr key={r.canal} className="border-t border-gray-100">
                      <td className="py-2 px-2 font-bold text-gray-900">{r.canal}</td>
                      <td className="px-2 text-right font-semibold">{r.leads}</td>
                      <td className="px-2 text-right text-gray-500">{r.jamaisAppeles}</td>
                      <td className="px-2 text-right font-black text-[#1f4b7f]">{r.repondu} <span className="text-xs font-bold text-gray-500">({pc(r.repondu, r.appeles)})</span></td>
                      <td className="px-2 text-right text-[#b45309]">{r.nrpSeulement}</td>
                      <td className="px-2 text-right text-red-600">{r.pasBons} <span className="text-xs text-gray-500">({pc(r.pasBons, r.leads)})</span></td>
                      <td className="px-2 text-right">{r.interesses}</td>
                      <td className="px-2 text-right font-black text-[#d97706]">{r.propals} <span className="text-xs font-bold text-gray-500">({pc(r.propals, r.leads)})</span></td>
                      <td className="px-2 text-right font-black text-[#059669]">{r.signes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-[11px] text-gray-500">« Ont décroché » en % des leads appelés ; « pas bons » et « propositions » en % des leads. Propositions = à faire, envoyées ou à signer.</p>
      </div>
      </>
      )}

      {onglet === "site" && (
      <>
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-black text-gray-900"><MapPin size={18} className="shrink-0 text-[#1f4b7f]" />Pages par département</h2>
        <p className="text-sm text-gray-600 mb-3">
          Une page par département éligible ({DEPARTEMENTS.length} pages), par exemple <code className="bg-gray-100 rounded px-1">ip5energie.fr/pac/essonne</code> ou{" "}
          <code className="bg-gray-100 rounded px-1">ip5energie.fr/pac/91</code>. Pour une pub Meta ciblée sur un département, mettre ce lien dans la pub. Demandes de la période :
        </p>
        {parDep.length === 0 ? (
          <p className="text-sm text-gray-500">Pas encore de demande venue d'une page département sur cette période.</p>
        ) : (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500">
                  <th className="py-2 px-2">Département</th>
                  <th className="px-2 text-right">Pub Meta</th>
                  <th className="px-2 text-right">Google / autre</th>
                  <th className="px-2 text-right">Avancent</th>
                  <th className="px-2 text-right">Signés</th>
                </tr>
              </thead>
              <tbody>
                {parDep.map(([code, e]) => {
                  const d = DEPARTEMENTS.find((x) => x.code === code);
                  return (
                    <tr key={code} className="border-t border-gray-100">
                      <td className="py-2 px-2 font-bold text-gray-900">{d ? `${d.nom} (${code})` : code}</td>
                      <td className="px-2 text-right font-semibold">{e.meta}</td>
                      <td className="px-2 text-right font-semibold">{e.autre}</td>
                      <td className="px-2 text-right text-[#d97706] font-semibold">{e.avancent}</td>
                      <td className="px-2 text-right text-[#059669] font-black">{e.signes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}

      {onglet === "clients" && (
      <>
      <div className="grid lg:grid-cols-3 gap-4 items-start">
        {/* Gauche : 1) clients venus de la pub (comptés), 2) les autres signés (pas comptés) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl border-2 border-emerald-300 bg-white p-4 md:p-5">
            <h2 className="text-lg font-black text-emerald-800">Clients venus des pubs Meta</h2>
            <p className="text-sm text-gray-600 mb-3">Ces clients sont arrivés grâce à la pub : <b>ils comptent dans le bénéfice</b>.</p>
            {signesMeta.length === 0 ? (
              <p className="text-sm text-gray-500">Aucun client venu de la pub sur cette période.</p>
            ) : (
              <div className="overflow-x-auto -mx-2">
                <table className={`w-full text-sm ${lignesCol}`}>
                  {enTete}
                  <tbody>
                    {signesMeta.map(ligneSigne)}
                    <tr className="font-black bg-emerald-50">
                      <td className="py-3 px-2" colSpan={2}>Total · {signesMeta.length} client{signesMeta.length > 1 ? "s" : ""}</td>
                      <td className="px-2 text-right text-blue-700 whitespace-nowrap">{eur(signesMeta.reduce((x, l) => x + (ceeSeule(l) ?? 0), 0))}</td>
                      <td className="px-2 text-right text-gray-700 whitespace-nowrap">{eur(signesMeta.reduce((x, l) => x + (mprNette(l) ?? 0), 0))}</td>
                      <td className="px-2 text-right text-lg text-emerald-700 whitespace-nowrap">{eur(tot.marge)}</td>
                      <td className="px-2 text-center text-xs font-semibold text-gray-600">{signesMeta.length - tot.attenteMpr} à poser · {tot.attenteMpr} attend{tot.attenteMpr > 1 ? "ent" : ""} la MPR</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border-2 border-gray-200 bg-gray-50 p-4 md:p-5">
            <h2 className="flex items-center gap-2 text-lg font-black text-gray-700"><Users size={18} className="shrink-0 text-[#1f4b7f]" />Autres clients signés</h2>
            <p className="text-sm text-gray-600 mb-3">
              Pas venus de la pub (anciens clients LED, bouche-à-oreille, ancien fichier…) : <b>ils ne comptent pas</b> dans le bénéfice.
              Si l'un d'eux vient en fait de la pub, clique sur « ➕ Vient de la pub ».
            </p>
            {autresSignes.length === 0 ? (
              <p className="text-sm text-gray-500">Aucun.</p>
            ) : (
              <div className="overflow-x-auto -mx-2">
                <table className={`w-full text-sm ${lignesCol}`}>
                  {enTete}
                  <tbody>{autresSignes.map(ligneSigne)}</tbody>
                </table>
              </div>
            )}
          </div>
          <p className="text-[11px] text-gray-400 px-1">On touche = CEE (H1 : bleu 8 517 €, jaune/violet 4 580 € · H2 : bleu 7 080 €, jaune/violet 3 822 €) + MaPrimeRénov' (bleu 5 000 €, jaune 4 000 €, violet 3 000 €) − frais Praimy (600 / 500 / 400 €) − fourni-posé (Praimy 5 800 €, Georges 5 300 €), au moins {eur(MARGE_MIN)} (reste à charge client). Devis signés depuis le 11/12/2026 : CEE seules (montant Praimy de la fiche, sinon estimation du simulateur de marge) − frais Praimy − fourni-posé. ✍️ = saisi à la main.</p>
        </div>

        {/* Droite : mois par mois, site / formulaire, dépenses */}
        <div className="space-y-4">
          <div className={carte}>
            {titre("Mois par mois")}
            <table className={`w-full text-sm ${lignesCol}`}>
              <thead className="text-gray-500 text-xs border-b">
                <tr><th className="text-left py-2">Mois</th><th className="text-right">Pub</th><th className="text-right">Leads</th><th className="text-right">Signés</th><th className="text-right">Bénéfice</th></tr>
              </thead>
              <tbody>
                {moisListe.map((m) => (
                  <tr key={m.key} className="border-b border-gray-100">
                    <td className="py-2 font-semibold capitalize">{m.label.replace(/ \d{4}$/, "")}</td>
                    <td className="text-right">{eur(m.pub)}</td>
                    <td className="text-right" title={`${m.leadsCrm} arrivés dans le CRM`}>{m.leadsMeta || m.leadsCrm}</td>
                    <td className="text-right">{m.signes}</td>
                    <td className={`text-right font-bold ${m.marge - m.pub >= 0 ? "text-emerald-600" : "text-red-600"}`}>{eur(m.marge - m.pub)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={carte}>
            {titre("🆚 Site ou formulaire Facebook ?")}
            <table className={`w-full text-sm ${lignesCol}`}>
              <thead className="text-gray-500 text-xs border-b">
                <tr><th className="text-left py-2"></th><th className="text-right">Pub</th><th className="text-right">Leads</th><th className="text-right">Coût / lead</th></tr>
              </thead>
              <tbody>
                {([["site", site], ["formulaire", fb]] as const).map(([c, r]) => (
                  <tr key={c} className="border-b border-gray-100">
                    <td className="py-2 font-semibold">{CANAUX[c].label}</td>
                    <td className="text-right">{eur(r.depense)}</td>
                    <td className="text-right">{r.ls.length}</td>
                    <td className="text-right font-bold">{r.ls.length ? eur(r.depense / r.ls.length) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Dépenses (repliées) */}
      <div className={carte}>
        <button onClick={() => setVoirDepenses((v) => !v)} className="w-full flex items-center justify-between text-left">
          <span>
            <span className="flex items-center gap-2 text-base font-black text-gray-900"><Receipt size={16} className="shrink-0 text-[#1f4b7f]" />Dépenses pub enregistrées</span>
            <span className="block text-xs text-gray-500">{depenses.length} lignes · {eur(depenses.reduce((x, d) => x + d.montant, 0))} au total · ajouter une dépense</span>
          </span>
          <span className="text-gray-400 text-sm">{voirDepenses ? "▲ masquer" : "▼ voir"}</span>
        </button>
        {voirDepenses && (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={form.du} onChange={(e) => setForm({ ...form, du: e.target.value })} className={champ} title="Du" />
              <input type="date" value={form.au} onChange={(e) => setForm({ ...form, au: e.target.value })} className={champ} title="Au" />
              <select value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value as Canal })} className={champ}>
                <option value="site">Site</option><option value="formulaire">Formulaire FB</option>
              </select>
              <input placeholder="Nom de la pub" value={form.campagne} onChange={(e) => setForm({ ...form, campagne: e.target.value })} className={champ} />
              <input placeholder="Montant €" inputMode="decimal" value={form.montant} onChange={(e) => setForm({ ...form, montant: e.target.value })} className={champ} />
              <button onClick={ajouter} className="col-span-2 rounded-lg bg-gray-900 text-white font-semibold px-3 py-1.5 text-sm">Ajouter</button>
            </div>
            {erreur && <p className="text-sm text-red-600">{erreur}</p>}
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-xs">
                <tbody>
                  {depenses.map((d) => (
                    <tr key={d.id} className="border-t border-gray-100">
                      <td className="py-1">{d.du === d.au ? new Date(d.du).toLocaleDateString("fr-FR") : `${new Date(d.du).toLocaleDateString("fr-FR")} → ${new Date(d.au).toLocaleDateString("fr-FR")}`}</td>
                      <td>{d.canal === "site" ? "Site" : "Formulaire FB"}</td>
                      <td className="text-gray-500">{d.campagne}</td>
                      <td className="text-right font-semibold">{eur(d.montant)}</td>
                      <td className="text-right text-gray-400">{d.leadsMeta ? `${d.leadsMeta} lead${d.leadsMeta > 1 ? "s" : ""}` : ""}</td>
                      <td className="text-right"><button onClick={() => retirer(d.id)} className="text-gray-400 hover:text-red-600">retirer</button></td>
                    </tr>
                  ))}
                  {depenses.length === 0 && <tr><td className="py-2 text-gray-400">Aucune dépense enregistrée.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
        </div>
      </div>
      </>
      )}
      {onglet === "site" && (
      <>
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-base font-black text-gray-900"><FlaskConical size={16} className="shrink-0 text-[#1f4b7f]" />Test des deux titres de /pac</h2>
        <p className="text-sm text-gray-600 mb-3">Chaque visiteur voit l'un des deux titres, au hasard. On garde celui qui donne le plus de demandes (attendre au moins 300 visites par titre avant de décider).</p>
        <div className="grid gap-2 md:grid-cols-2">
          {(
            [
              ["A", "Votre pompe à chaleur, prime déduite du devis (jusqu'au 24/12 : « Jusqu'à 100 % d'aides… »)"],
              ["B", "Remplacez votre chaudière fioul ou gaz, sans avancer d'argent"],
            ] as const
          ).map(([v, titre]) => {
            const x = abTitre[v];
            const autre = abTitre[v === "A" ? "B" : "A"];
            const taux = x.page ? (x.lead / x.page) * 100 : 0;
            const tauxAutre = autre.page ? (autre.lead / autre.page) * 100 : 0;
            const devant = x.page >= 300 && autre.page >= 300 && taux > tauxAutre;
            return (
              <div key={v} className={`rounded-xl border px-3 py-2 ${devant ? "border-emerald-400 bg-emerald-50" : "border-[#e6eaf2] bg-[#f7f9fc]"}`}>
                <p className="text-xs font-bold text-gray-600">Titre {v}{v === "A" ? " (actuel)" : " (nouveau)"}{devant ? " · 🏆 devant" : ""}</p>
                <p className="text-sm font-semibold text-gray-900">« {titre} »</p>
                <p className="mt-1 text-sm text-gray-700">
                  {x.page} visites · {x.lead} demandes · <b className="text-[#1f4b7f]">{x.page ? `${taux.toFixed(1).replace(".", ",")} %` : "—"}</b>
                </p>
              </div>
            );
          })}
        </div>
      </div>
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm">
        <h2 className="text-base font-black text-gray-900">Ce que font les visiteurs de la page /pac</h2>
        <p className="text-sm text-gray-600 mb-3">Compteur anonyme, une fois par visite. Le pourcentage est calculé sur les visiteurs arrivés sur la page.</p>
        {!vusPac.page ? (
          <p className="text-sm text-gray-500">Pas encore de chiffres sur cette période (le compteur de la page démarre avec la mise à jour du 27 novembre).</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {(
              [
                ["page", "Arrivent sur /pac"],
                ...(vusPac.page_vue ? [["page_vue", "Regardent vraiment la page"]] : []),
                ["chauffage", "Choisissent leur chauffage"],
                ["choix_rappel", "Veulent être rappelés"],
                ["rappel_envoye", "Envoient la demande de rappel"],
                ["choix_simulation", "Lancent la simulation"],
                ["resultat", "Arrivent aux coordonnées"],
                ...(vusPac.tel_commence ? [["tel_commence", "Commencent à écrire leur numéro"]] : []),
                ["lead", "Envoient une demande (en tout)"],
                ["appel", "Appellent directement"],
              ] as [string, string][]
            ).map(([k, label]) => (
              <div key={k} className="rounded-xl border border-[#e6eaf2] bg-[#f7f9fc] px-3 py-2">
                <p className="text-xs text-gray-600">{label}</p>
                <p className="text-xl font-black text-gray-900">
                  {vusPac[k] ?? 0}
                  {k !== "page" && <span className="ml-1.5 text-xs font-bold text-[#1f4b7f]">{Math.round(((vusPac[k] ?? 0) / vusPac.page) * 100)} %</span>}
                </p>
              </div>
            ))}
          </div>
        )}
        {/* Compté à part : les clics venus des jeux s'ouvrent dans le navigateur, pas dans Facebook. */}
        {(vusPac.fb_page ?? 0) > 0 && (
          <p className="mt-3 text-sm text-gray-700">
            Dans l'appli Facebook ou Instagram : <b>{vusPac.fb_page}</b> visites, <b>{vusPac.fb_chauffage ?? 0}</b> choisissent leur chauffage,{" "}
            <b>{vusPac.fb_resultat ?? 0}</b> arrivent aux coordonnées, <b>{vusPac.fb_lead ?? 0}</b> envoient une demande. Les autres visites viennent surtout
            de pubs vues dans des jeux et d'autres applis.
          </p>
        )}
        {vusPac.page_vue ? (
          <p className="mt-2 text-sm text-gray-600">« Regardent vraiment » : la page est restée ouverte 3 secondes, ou a été touchée. Compté depuis la dernière mise à jour de /pac.</p>
        ) : null}
        {/* Chauffage « Électrique » ou « Autre » : réponse à la question des radiateurs. */}
        {["oui", "nsp", "non"].some((r) => vusPac[`radiateurs_${r}`]) && (
          <p className="mt-3 text-sm text-gray-700">
            Chauffage électrique ou autre : <b>{vusPac.radiateurs_oui ?? 0}</b> ont des radiateurs à eau, <b>{vusPac.radiateurs_nsp ?? 0}</b> ne savent pas,{" "}
            <b>{vusPac.radiateurs_non ?? 0}</b> n'en ont pas (la simulation s'arrête là).
          </p>
        )}
      </div>
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-4 md:p-5 shadow-sm">
        <h2 className="text-base font-black text-gray-900">Où les visiteurs quittent le formulaire du site</h2>
        <p className="text-sm text-gray-600 mb-3">Nombre de visiteurs qui voient chaque étape du simulateur du site (compteur anonyme, une fois par visite).</p>
        {!vus.arrivee ? (
          <p className="text-sm text-gray-500">Pas encore de chiffres sur cette période (le compteur démarre avec cette mise à jour).</p>
        ) : (
          <div className="space-y-1.5">
            {ETAPES_FORM.map(([k, label], i) => {
              const n = vus[k] ?? 0;
              const pct = Math.round((n / vus.arrivee) * 100);
              const avant = i > 0 ? vus[ETAPES_FORM[i - 1][0]] ?? 0 : n;
              const perte = avant > 0 && i > 0 ? Math.round(((avant - n) / avant) * 100) : 0;
              return (
                <div key={k} className="flex items-center gap-2 text-sm">
                  <span className="w-44 shrink-0 truncate text-gray-700">{label}</span>
                  <span className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
                    <span className="block h-full rounded-full" style={{ width: `${Math.max(pct, 2)}%`, background: "linear-gradient(90deg,#173a5e,#2b5a8f)" }} />
                  </span>
                  <span className="w-12 text-right font-bold text-gray-900">{n}</span>
                  <span className={`w-14 text-right text-xs font-semibold ${perte >= 25 ? "text-[#dc2626]" : perte >= 10 ? "text-[#d97706]" : "text-gray-400"}`}>{i > 0 ? `−${perte} %` : ""}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}

      {onglet === "equipe" && <StatsCRM email={email} />}
    </div>
  );
}
