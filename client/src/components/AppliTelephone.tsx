import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Bell, CalendarDays, ChevronRight, ClipboardCheck, AlarmClock, LogOut, MessageSquarePlus, Monitor, Moon, MoreHorizontal, Plus, Search, Sun, Calculator, FolderKanban, UserPlus, Users, X, Zap, Settings, Archive } from "lucide-react";
import "@/crm-telephone.css";
import AppelTel, { FeuilleAppel, iconeAppel } from "@/components/AppelTel";
import Avatar from "@/components/Avatar";
import { TitreBandeau } from "@/components/Bandeau";
import BrandLoader from "@/components/BrandLoader";
import FeuilleBas from "@/components/FeuilleBas";
import { VuesTel } from "@/components/ListeTel";
import NotifsFeed from "@/components/NotifsFeed";
import RappelRapide from "@/components/RappelRapide";
import RechercheClient from "@/components/RechercheClient";
import ReglagesNotifs from "@/components/ReglagesNotifs";
import { patchLead } from "@/pages/LeadsCRM";
import { ICONS, nom } from "@/pages/AdminSidebar";
import type { AdminPage } from "@/pages/AdminShell";
import { useAppel } from "@/lib/appel";
import { chercherClients } from "@/lib/chercherClients";
import { LEADS_BOARD_ID, NEWS_VIEWERS, TOTALS_VIEWERS, formatPhone, type Lead } from "@/lib/crm";
import { openNotifTarget, useNotifs } from "@/lib/crmNotifs";
import { pushStatus, pushSupport } from "@/lib/crmPush";
import { allItems, type AdminPageKey, type SideConfig, type SideItem } from "@/lib/crmSidebar";
import { useLeads } from "@/lib/crmStore";
import { useTeam } from "@/lib/crmTeam";
import type { Theme } from "@/lib/crmTheme";
import { clientsRecents, ouvrirClient } from "@/lib/ficheClient";
import { DEMO } from "@/lib/demo";
import { PAGES_ARCHIVES, pagesCachees } from "@/lib/pagesCrm";
import { RAPPEL_HEURE_KEY } from "@/lib/rappel";
import { changerVersion, majTel, poserEcran, useClavier, useRetour, useSansZoom, useTel, type OngletTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Le CRM sur téléphone, comme une vraie appli (demande de Jonas du 26/12) : une barre en bas,
// Clients · Planning · + · Notifs · Plus, la même sur tous les écrans. Le « + » sert à ajouter un
// client, un commentaire, un rappel ou un formulaire. Tout le reste, dont la version ordinateur,
// est rangé dans « Plus ».
// ─────────────────────────────────────────────────────────────────────────

type Couche = "" | "notifs" | "plus";
type Action = "" | "ajouter" | "commentaire" | "rappel";

export default function AppliTelephone({
  email,
  userName,
  page,
  activeItem,
  title,
  kind,
  config,
  theme,
  basculerTheme,
  onNavigate,
  onSignOut,
  attente,
  children,
}: {
  email: string;
  userName: string;
  page: AdminPage;
  activeItem: SideItem | null;
  title: string;
  kind: string;
  config: SideConfig;
  theme: Theme;
  basculerTheme: () => void;
  onNavigate: (p: AdminPage, item?: SideItem) => void;
  onSignOut: () => void;
  attente: boolean;
  children: ReactNode;
}) {
  // Posé avant l'affichage : les écrans enfants en ont besoin dès leur ouverture.
  useState(() => {
    document.documentElement.classList.add("crm-appli");
    poserEcran("appli");
  });
  useEffect(() => {
    document.documentElement.classList.add("crm-appli");
    return () => document.documentElement.classList.remove("crm-appli");
  }, []);
  // Barre d'état du téléphone de la couleur du haut de l'appli.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const avant = meta?.getAttribute("content") ?? "";
    meta?.setAttribute("content", "#173a5e");
    return () => meta?.setAttribute("content", avant);
  }, []);
  useClavier();
  useSansZoom();

  const { onglet, retard } = useTel();
  const { unread } = useNotifs();
  const [couche, setCouche] = useState<Couche>("");
  const [action, setAction] = useState<Action>("");
  const [rappelDe, setRappelDe] = useState<Lead | null>(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => setCouche(""), [page, activeItem?.id]);
  const surClients = page === "leads" && !activeItem?.board;
  const surListe = surClients && onglet === "liste";
  const surPlanning = (surClients && onglet === "agenda") || page === "planning";
  // Tous les tableaux s'annoncent pareil : « Tableau », et son nom dessous.
  const surTableau = surListe || activeItem?.kind === "view" || page === "praimy" || page === "bets";
  const [titre, sous] = surTableau
    ? ["Tableau", surListe ? "Pac Pac" : title.replace(/^[^A-Za-zÀ-ÿ0-9]+/, "").replace(/^Dossiers /, "")]
    : surPlanning
      ? ["Planning", page === "planning" ? "Chantiers" : "Rappels des clients"]
      : [title, page === "renta" ? "Dépense et résultats" : kind];
  const chantiers = NEWS_VIEWERS.includes(email.toLowerCase());

  const aller = (p: AdminPage, item?: SideItem) => {
    setCouche("");
    if (p !== page || (item?.id ?? "") !== (activeItem?.id ?? "")) onNavigate(p, item);
    window.scrollTo({ top: 0 });
  };
  const clients = (o: OngletTel) => {
    majTel({ onglet: o });
    aller("leads");
  };
  // « Retour » du téléphone : l'écran du dessus se ferme, puis on revient aux clients.
  useRetour(!surListe, () => clients("liste"));
  useRetour(!!couche, () => setCouche(""));

  const actif = couche || (surPlanning ? "planning" : surListe ? "clients" : "plus");
  const BARRE: { k: string; t: string; I: typeof Users; n?: number; f: () => void }[] = [
    // Déjà dessus : on remonte en haut de la liste.
    { k: "clients", t: "Clients", I: Users, f: () => clients("liste") },
    { k: "planning", t: "Planning", I: CalendarDays, n: retard, f: () => (surPlanning ? aller(page, activeItem ?? undefined) : clients("agenda")) },
    { k: "+", t: "", I: Plus, f: () => setAction("ajouter") },
    { k: "notifs", t: "Notifs", I: Bell, n: unread, f: () => setCouche(couche === "notifs" ? "" : "notifs") },
    { k: "plus", t: "Plus", I: MoreHorizontal, f: () => setCouche(couche === "plus" ? "" : "plus") },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#f6f7fb]" dir="ltr">
      <header data-garder-couleurs="" className={`sticky top-0 z-20 bg-[#173a5e] text-white ${surTableau ? "" : "rounded-b-[22px]"}`} style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="flex h-[62px] items-center gap-1 px-3">
          {!surListe && !surPlanning && (
            <button onClick={() => setCouche("plus")} aria-label="Retour" className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:bg-white/15">
              <ArrowLeft size={22} />
            </button>
          )}
          <TitreBandeau titre={titre} sous={sous} />
          {!surTableau && <RechercheClient email={email} />}
        </div>
        {surPlanning && chantiers && (
          <div className="px-3 pb-3.5">
            <VuesTel
              vues={[
                { t: "Rappels", on: page === "leads", f: () => clients("agenda") },
                { t: "Chantiers", on: page === "planning", f: () => aller("planning") },
              ]}
            />
          </div>
        )}
      </header>

      <main data-crm-page="" className="min-w-0 p-2">
        {attente ? <BrandLoader /> : children}
      </main>

      {/* Notifs et Plus : par-dessus la page, qui reste à sa place derrière. */}
      {couche && (
        <div className="tel-fondu fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-[#f6f7fb]" style={{ paddingBottom: "calc(5rem + env(safe-area-inset-bottom))" }}>
          <div data-garder-couleurs="" className="sticky top-0 z-10 rounded-b-[22px] bg-[#173a5e] text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
            <div className="flex h-[62px] items-center px-3">
              <TitreBandeau titre={couche === "notifs" ? "Notifications" : "Plus"} sous={couche === "notifs" ? (unread ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est lu") : "Toutes les pages et les réglages"} />
            </div>
          </div>
          {couche === "notifs" && <EcranNotifs email={email} onOuvrir={(n) => (setCouche(""), openNotifTarget(n, (p) => aller(p as AdminPage)))} />}
          {couche === "plus" && (
            <EcranPlus email={email} userName={userName} config={config} theme={theme} basculerTheme={basculerTheme} aller={aller} onSignOut={onSignOut} actif={activeItem?.id ?? page} />
          )}
        </div>
      )}

      <nav className="tel-barre fixed inset-x-0 bottom-0 z-[45] border-t border-gray-200 bg-white" style={{ paddingBottom: "env(safe-area-inset-bottom)" }} aria-label="Menu de l'appli">
        <div className="grid h-[60px] grid-cols-5 items-center">
          {BARRE.map(({ k, t, I, n, f }) =>
            k === "+" ? (
              <button key={k} onClick={f} aria-label="Ajouter" className="mx-auto inline-flex h-[50px] w-[50px] items-center justify-center rounded-full bg-[#1f4b7f] text-white shadow-md transition-transform active:scale-95">
                <I size={27} strokeWidth={2.75} />
              </button>
            ) : (
              <button key={k} onClick={f} data-onglet={k} aria-current={actif === k ? "page" : undefined} className={`relative inline-flex h-full flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold ${actif === k ? "text-[#1f4b7f]" : "text-gray-500"}`}>
                <I size={23} strokeWidth={actif === k ? 2.5 : 2} />
                {t}
                {!!n && <span className="absolute left-1/2 top-1 ml-1.5 min-w-[18px] rounded-full bg-[#dc2626] px-1 text-center text-[10.5px] font-black leading-[18px] text-white">{n > 99 ? "99+" : n}</span>}
              </button>
            ),
          )}
        </div>
      </nav>

      {action === "ajouter" && (
        <FeuilleBas titre="Ajouter" onFermer={() => setAction("")}>
          <div className="space-y-2">
            {(
              [
                [UserPlus, "Un client", "Son numéro suffit", () => (setAction(""), setCouche(""), clients("liste"), majTel({ nouveau: 1 }))],
                [MessageSquarePlus, "Un commentaire", "L'équipe est prévenue", () => setAction("commentaire")],
                [AlarmClock, "Un rappel", "Choisir le jour et l'heure", () => setAction("rappel")],
                [ClipboardCheck, "Un formulaire de chantier", "Pré-visite, PV de pose, photos", () => (setAction(""), aller("terrain"))],
              ] as const
            ).map(([I, t, aide, f]) => (
              <button key={t} onClick={f} className="flex w-full items-center gap-3.5 rounded-2xl bg-[#f4f6fa] px-3.5 py-3 text-left active:bg-[#e6ecf4]">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1f4b7f] text-white">
                  <I size={21} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-extrabold">{t}</span>
                  <span className="block text-[13.5px] text-gray-500">{aide}</span>
                </span>
                <ChevronRight size={18} className="text-gray-400" />
              </button>
            ))}
          </div>
        </FeuilleBas>
      )}
      {(action === "commentaire" || action === "rappel") && (
        <ChoixClient
          titre={action === "rappel" ? "Rappeler quel client ?" : "Commentaire sur quel client ?"}
          onFermer={() => setAction("")}
          onChoisir={(l) => {
            setAction("");
            if (action === "rappel") setRappelDe(l);
            else ouvrirClient(l.id, { bulle: true });
          }}
        />
      )}
      {rappelDe && (
        <RappelRapide
          lead={rappelDe}
          onFermer={() => setRappelDe(null)}
          onSave={async (d, h) => {
            await patchLead(rappelDe.id, email, { rappelLe: d, [`fields.${RAPPEL_HEURE_KEY}`]: d ? h : "" });
            setMessage(d ? "Rappel enregistré" : "Rappel enlevé");
          }}
        />
      )}
      <AppelTel onMessage={setMessage} />
      {message && (
        <div role="status" className="tel-bas fixed inset-x-3 z-[60] rounded-2xl bg-[#1f2430] px-4 py-3 text-center text-[15px] font-semibold text-white shadow-xl" style={{ bottom: "calc(72px + env(safe-area-inset-bottom))" }}>
          {message}
        </div>
      )}
    </div>
  );
}

// ── Choisir un client : les derniers ouverts, puis la recherche dès la première lettre ──
function ChoixClient({ titre, onChoisir, onFermer }: { titre: string; onChoisir: (l: Lead) => void; onFermer: () => void }) {
  useRetour(true, onFermer);
  const { data } = useLeads();
  const [q, setQ] = useState("");
  const liste = useMemo(() => {
    const pacpac = (data ?? []).filter((l) => (l.board || LEADS_BOARD_ID) === LEADS_BOARD_ID);
    if (q.trim()) return chercherClients(q, pacpac, 1, 30);
    const parId = new Map(pacpac.map((l) => [l.id, l]));
    return clientsRecents().map((id) => parId.get(id)).filter((l): l is Lead => !!l);
  }, [data, q]);
  return (
    <div data-plein-ecran="" className="tel-bas fixed inset-x-0 z-[52] flex flex-col bg-white text-gray-900" role="dialog" aria-label={titre}>
      <div data-garder-couleurs="" className="flex h-[calc(62px+env(safe-area-inset-top))] shrink-0 items-center gap-1 rounded-b-[22px] bg-[#173a5e] pl-3 pr-1 text-white" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <TitreBandeau titre={titre} sous="Pac Pac" />
        <button onClick={onFermer} aria-label="Fermer" className="inline-flex h-11 w-11 items-center justify-center rounded-full active:bg-white/15">
          <X size={22} />
        </button>
      </div>
      <div className="relative mx-3 my-2">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, téléphone ou ville" aria-label="Chercher un client" className="h-12 w-full rounded-2xl bg-[#f1f4f8] pl-11 pr-3 outline-none" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
        {!q.trim() && liste.length > 0 && <p className="px-2 pb-1 pt-1 text-[13px] font-semibold text-gray-500">Derniers clients ouverts</p>}
        {!liste.length && <p className="px-4 py-10 text-center text-[15px] text-gray-500">{!data ? "Chargement des clients…" : q.trim() ? "Aucun client trouvé." : "Tapez les premières lettres du nom."}</p>}
        {liste.map((l) => (
          <button key={l.id} onClick={() => onChoisir(l)} className="flex min-h-[58px] w-full items-center rounded-xl px-2 text-left active:bg-[#f1f5fa]">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-bold">{l.name || "Sans nom"}</span>
              <span className="block truncate text-[13.5px] text-gray-500">{[l.phone && formatPhone(l.phone), l.city].filter(Boolean).join(" · ") || "Pas de coordonnées"}</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-gray-300" />
          </button>
        ))}
      </div>
    </div>
  );
}

function EcranNotifs({ email, onOuvrir }: { email: string; onOuvrir: Parameters<typeof NotifsFeed>[0]["onOpen"] }) {
  const support = pushSupport();
  const [actives, setActives] = useState(true);
  const [reglages, setReglages] = useState(false);
  useEffect(() => {
    if (support === "ok") pushStatus().then((s) => setActives(s.enabled)).catch(() => {});
  }, [support]);
  return (
    <div className="px-2 pt-2">
      {support !== "unsupported" && !actives && !reglages && (
        <button onClick={() => setReglages(true)} className="mb-2 flex w-full items-center gap-3 rounded-2xl bg-[#1f4b7f] px-4 py-3.5 text-left text-white active:bg-[#173a5e]">
          <Bell size={22} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-extrabold">Recevoir les notifications</span>
            <span className="block text-[13.5px] text-white/80">Nouveau lead, rappel, commentaire</span>
          </span>
          <ChevronRight size={18} />
        </button>
      )}
      <div className="rounded-2xl border border-[#e6eaf2] bg-white p-3">
        {reglages ? <ReglagesNotifs email={email} onChange={setActives} /> : <NotifsFeed onOpen={onOuvrir} />}
      </div>
      <button onClick={() => setReglages((v) => !v)} className="mt-1 h-12 w-full text-[15px] font-bold text-[#1f4b7f]">
        {reglages ? "Voir les notifications" : "Réglages des notifications"}
      </button>
    </div>
  );
}

// « Plus » : les pages rangées par usage, comme les icônes d'un téléphone. Une page qui n'est citée nulle
// part va dans « Entreprise » ; les tableaux ajoutés par l'équipe ont leur rubrique.
const RUBRIQUES: { titre: string; couleur: string; pages: AdminPageKey[] }[] = [
  { titre: "Chantiers et dossiers", couleur: "#0e7490", pages: ["terrain", "loan", "praimy", "bets"] },
  { titre: "Pub et calculs", couleur: "#1f4b7f", pages: ["renta", "parrainage", "marges", "bareme"] },
  { titre: "Entreprise", couleur: "#5b4bb7", pages: ["rge", "documents", "actus", "activite"] },
];

// Deux pages voisines n'ont jamais la même icône.
const ICONES_PLUS: Partial<Record<AdminPageKey, typeof Users>> = { marges: Calculator, bets: FolderKanban };

function EcranPlus({
  email,
  userName,
  config,
  theme,
  basculerTheme,
  aller,
  onSignOut,
  actif,
}: {
  email: string;
  userName: string;
  config: SideConfig;
  theme: Theme;
  basculerTheme: () => void;
  aller: (p: AdminPage, item?: SideItem) => void;
  onSignOut: () => void;
  actif: string;
}) {
  const moi = useTeam()?.find((m) => m.email === email.toLowerCase());
  const appel = iconeAppel(useAppel());
  const [feuille, setFeuille] = useState<"" | "appel" | "sortir">("");
  const cachees = pagesCachees(email) as string[];
  const rang = new Map((config.menu ?? []).flatMap((g) => g.items).map((id, i) => [id, i]));
  // Clients et Planning sont déjà dans la barre du bas.
  const pages = allItems(config).filter((i) => !i.archived && !i.deletedAt && !cachees.includes(i.page) && !PAGES_ARCHIVES.includes(i.page) && !(i.core && (i.page === "leads" || i.page === "planning")));
  type Tuile = { k: string; t: string; I: typeof Users; f: () => void };
  const tuile = (i: SideItem): Tuile => ({ k: i.id, t: nom(i), I: i.kind === "view" ? ICONS.leads : (ICONES_PLUS[i.page] ?? ICONS[i.page]), f: () => aller(i.page, i) });
  const tableaux = pages.filter((i) => i.kind === "view").sort((a, b) => (rang.get(a.id) ?? 999) - (rang.get(b.id) ?? 999));
  const fixes = pages.filter((i) => i.kind !== "view");
  const citees = RUBRIQUES.flatMap((r) => r.pages);
  const rubriques: { titre: string; couleur: string; tuiles: Tuile[] }[] = [
    ...RUBRIQUES.map((r, n) => ({
      ...r,
      tuiles: [
        ...r.pages.flatMap((p): Tuile[] =>
          p === "loan"
            ? TOTALS_VIEWERS.includes(email.toLowerCase())
              ? [{ k: "loan", t: "Nos poseurs", I: ICONS.loan, f: () => aller("loan") }]
              : []
            : fixes.filter((i) => i.page === p).map(tuile),
        ),
        ...(n === RUBRIQUES.length - 1 ? fixes.filter((i) => !citees.includes(i.page)).map(tuile) : []),
      ],
    })),
    { titre: "Autres tableaux", couleur: "#475569", tuiles: tableaux.map(tuile) },
  ].filter((r) => r.tuiles.length);
  const sombre = theme === "sombre";
  const rapides: { k: string; t: string; icone: ReactNode; fond?: string; f: () => void }[] = [
    { k: "appel", t: "Appeler avec", icone: appel.icone, fond: appel.fond, f: () => setFeuille("appel") },
    { k: "theme", t: sombre ? "Mode clair" : "Mode sombre", icone: sombre ? <Sun size={21} /> : <Moon size={21} />, f: basculerTheme },
    { k: "ordi", t: "Version ordinateur", icone: <Monitor size={21} />, f: () => changerVersion(true) },
    { k: "parametres", t: "Paramètres", icone: <Settings size={21} />, f: () => aller("parametres") },
  ];
  const ligne = "flex min-h-[54px] w-full items-center gap-3.5 px-4 text-left text-[16px] font-semibold text-gray-800 active:bg-gray-50";
  return (
    <div className="space-y-3 px-3 pt-3" data-ecran-plus="">
      <section className="rounded-2xl border border-[#e6eaf2] bg-white">
        <button onClick={() => aller("parametres")} className="flex w-full items-center gap-3 rounded-t-2xl px-3.5 pb-2.5 pt-3.5 text-left active:bg-gray-50">
          <Avatar name={moi?.name || userName} photoUrl={moi?.photoUrl} size={44} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[17px] font-extrabold text-gray-900">{moi?.name || userName}</span>
            <span className="block truncate text-[13.5px] text-gray-500">{moi?.title || "Équipe IP5"}</span>
          </span>
          <ChevronRight size={18} className="text-gray-300" />
        </button>
        <div className="grid grid-cols-4 px-1 pb-2.5">
          {rapides.map(({ k, t, icone, fond, f }) => (
            <button key={k} onClick={f} data-rapide={k} className="flex flex-col items-center gap-1.5 rounded-xl px-0.5 py-1.5 active:bg-gray-50">
              <span className={`inline-flex h-11 w-11 items-center justify-center rounded-full ${fond ? "text-white" : "bg-[#eef2f7] text-[#1f4b7f]"}`} style={fond ? { background: fond } : undefined}>
                {icone}
              </span>
              <span className="text-center text-[12.5px] font-semibold leading-tight text-gray-700">{t}</span>
            </button>
          ))}
        </div>
      </section>

      {rubriques.map((r) => (
        <section key={r.titre} data-rubrique={r.titre} className="rounded-2xl border border-[#e6eaf2] bg-white px-1 pb-2 pt-3">
          <h2 className="px-3 text-[14px] font-bold text-gray-500">{r.titre}</h2>
          <div className="mt-1.5 grid grid-cols-4">
            {r.tuiles.map(({ k, t, I, f }) => (
              <button key={k} onClick={f} data-tuile={k} aria-current={actif === k ? "page" : undefined} className={`flex flex-col items-center gap-1.5 rounded-xl px-0.5 py-2 active:bg-gray-100 ${actif === k ? "bg-[#eef3f9]" : ""}`}>
                <span className="inline-flex h-[50px] w-[50px] items-center justify-center rounded-[15px] text-white" style={{ background: r.couleur }}>
                  <I size={24} />
                </span>
                <span className="line-clamp-2 w-full text-center text-[12.5px] font-semibold leading-tight text-gray-900 [overflow-wrap:anywhere]">{t}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-[#e6eaf2] bg-white">
        {!DEMO && <>
        <button onClick={() => aller("automatismes")} className={ligne}>
          <Zap size={20} className="text-gray-500" /> <span className="flex-1">Automatismes</span> <ChevronRight size={18} className="text-gray-300" />
        </button>
        <button onClick={() => aller("archivage")} className={ligne}>
          <Archive size={20} className="text-gray-500" /> <span className="flex-1">Archives</span> <ChevronRight size={18} className="text-gray-300" />
        </button>
        </>}
        <button onClick={() => setFeuille("sortir")} className={`${ligne} !text-red-600`}>
          <LogOut size={20} /> Se déconnecter
        </button>
      </div>

      {feuille === "appel" && <FeuilleAppel onFermer={() => setFeuille("")} />}
      {feuille === "sortir" && (
        <FeuilleBas titre="Se déconnecter ?" sousTitre={`Compte ${email}. ${DEMO ? "La démonstration sera fermée." : "Il faudra se reconnecter avec Google."}`} onFermer={() => setFeuille("")}>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setFeuille("")} className="h-12 rounded-2xl bg-[#f1f4f8] text-[16px] font-bold text-gray-800 active:bg-[#e6ecf4]">Rester</button>
            <button onClick={onSignOut} className="h-12 rounded-2xl bg-[#dc2626] text-[16px] font-bold text-white active:bg-[#b91c1c]">Se déconnecter</button>
          </div>
        </FeuilleBas>
      )}
    </div>
  );
}

// Version ordinateur affichée sur un téléphone : gros bouton pour revenir à l'appli.
export const RetourAppli = () => (
  <button onClick={() => changerVersion(false)} className="fixed bottom-8 right-8 z-[70] rounded-full bg-[#1f4b7f] px-10 py-6 text-[34px] font-extrabold text-white shadow-2xl active:bg-[#173a5e]" dir="ltr">
    Revenir à l'appli
  </button>
);
