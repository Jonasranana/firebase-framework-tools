import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Car, Check, CheckCircle2, FileText, Loader2, Map as IconeCarte, MapPin, MessageSquareText, Navigation, Phone, RefreshCw } from "lucide-react";
import { formatPhone } from "@/lib/crm";

// ─────────────────────────────────────────────────────────────────────────
// ip5energie.fr/poseur#<jeton> : l'application du poseur (demande de Jonas du 23/12). Ses poses du
// jour et à venir, l'adresse, l'appel, l'itinéraire, la carte en relief, et « En route / Arrivé /
// Pose terminée ». Le lien est personnel (functions/poseurApp.js). `?apercu=1` : aperçu depuis le
// CRM, les boutons d'avancement n'enregistrent rien. Jamais référencée par Google.
// ─────────────────────────────────────────────────────────────────────────
const CartePoseurs = lazy(() => import("@/components/CartePoseurs"));
const API = "https://europe-west9-kachoto-7554c.cloudfunctions.net/poseurPlan";

type Pose = { ref: string; client: string; telephone: string; adresse: string; ville: string; cp: string; lat: number | null; lng: number | null; precis: boolean; date: string; confirmee: boolean; heure: string; jours: number; note: string; statut: "" | "route" | "arrive" | "termine"; previsite: string };
type Donnees = { poseur: { nom: string; ville: string; lat: number | null; lng: number | null; couleur: string }; poses: Pose[] };

const auj = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
const ajoute = (s: string, n: number) => new Date(Date.parse(`${s}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const jourLong = (s: string) => {
  const a = auj();
  if (s === a) return "Aujourd'hui";
  if (s === ajoute(a, 1)) return "Demain";
  const t = new Date(`${s}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return t[0].toUpperCase() + t.slice(1);
};
const ETAPES = [
  { k: "route", t: "En route", I: Car },
  { k: "arrive", t: "Arrivé", I: MapPin },
  { k: "termine", t: "Pose terminée", I: CheckCircle2 },
] as const;
const rang = (s: string) => ETAPES.findIndex((e) => e.k === s);

export default function EspacePoseur() {
  const jeton = window.location.hash.slice(1);
  const apercu = new URLSearchParams(window.location.search).has("apercu");
  const [d, setD] = useState<Donnees | null>(null);
  const [etat, setEtat] = useState<"charge" | "ok" | "lien" | "reseau">("charge");
  const [onglet, setOnglet] = useState<"poses" | "carte">("poses");
  const [choisi, setChoisi] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState("");
  const [msg, setMsg] = useState("");

  const appeler = useCallback(
    async (corps: Record<string, unknown>) => {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ jeton, apercu, ...corps }) });
      if (r.status === 404) throw new Error("lien");
      if (!r.ok) throw new Error("reseau");
      return (await r.json()) as Donnees;
    },
    [jeton, apercu],
  );
  const charger = useCallback(async () => {
    try {
      setD(await appeler({ action: "voir" }));
      setEtat("ok");
    } catch (e: any) {
      setEtat((x) => (e?.message === "lien" ? "lien" : x === "ok" ? "ok" : "reseau"));
    }
  }, [appeler]);
  useEffect(() => {
    document.title = "Mes poses — IP5 Énergie";
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    charger();
    const revient = () => document.visibilityState === "visible" && charger();
    document.addEventListener("visibilitychange", revient);
    return () => {
      m.remove();
      document.removeEventListener("visibilitychange", revient);
    };
  }, [charger]);

  const avancer = async (p: Pose, statut: string) => {
    if (apercu) return setMsg("Aperçu : ici, rien n'est enregistré.");
    if (statut === "termine" && !confirm(`Pose terminée chez ${p.client} ?`)) return;
    setEnvoi(p.ref + statut);
    setMsg("");
    try {
      setD(await appeler({ action: "statut", ref: p.ref, statut }));
    } catch {
      setMsg("Ce n'est pas passé. Vérifiez le réseau et réessayez.");
    } finally {
      setEnvoi("");
    }
  };

  const a = auj();
  const poses = d?.poses ?? [];
  const finDe = (p: Pose) => ajoute(p.date, p.jours - 1);
  const passee = (p: Pose) => finDe(p) < a || (p.statut === "termine" && p.date < a);
  const avenir = poses.filter((p) => !passee(p));
  const passees = poses.filter(passee).reverse();
  const jours = Array.from(new Set(avenir.map((p) => p.date)));
  const points = useMemo(() => avenir.filter((p) => p.lat !== null && p.lng !== null).map((p, i) => ({ id: p.ref, lat: p.lat!, lng: p.lng!, nom: p.client, detail: `${p.ville} · ${jourLong(p.date)}`, couleur: d!.poseur.couleur, numero: i + 1, precis: p.precis })), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const departs = useMemo(() => (d && d.poseur.lat !== null && d.poseur.lng !== null ? [{ id: "moi", nom: "Départ", ville: d.poseur.ville, lat: d.poseur.lat, lng: d.poseur.lng, couleur: "#122f4d" }] : []), [d]);
  const trajets = useMemo(() => (points.length ? [{ id: "t", couleur: d!.poseur.couleur, pts: [...departs, ...points] }] : []), [points, departs]); // eslint-disable-line react-hooks/exhaustive-deps

  if (etat !== "ok")
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#f4f6fa] p-6 text-center" dir="ltr">
        <img src="/images/email/logo-ip5-transparent.png" alt="IP5 Énergie" className="h-14" />
        {etat === "charge" ? <Loader2 className="animate-spin text-[#1f4b7f]" /> : etat === "lien" ? (
          <p className="max-w-xs text-[15px] text-gray-700"><b className="block text-lg text-gray-900">Ce lien ne marche plus.</b> Demandez votre nouveau lien à IP5 Énergie.</p>
        ) : (
          <><p className="max-w-xs text-[15px] text-gray-700"><b className="block text-lg text-gray-900">Pas de réseau.</b> Vérifiez votre connexion.</p><button onClick={() => { setEtat("charge"); charger(); }} className="rounded-xl bg-[#1f4b7f] px-5 py-3 font-bold text-white">Réessayer</button></>
        )}
      </div>
    );

  return (
    <div className="flex h-[100dvh] flex-col bg-[#f4f6fa] text-gray-900" dir="ltr" data-app-poseur="">
      <header className="flex shrink-0 items-center gap-3 bg-[#122f4d] px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] text-white">
        <img src="/images/email/logo-ip5-blanc.png" alt="IP5 Énergie" className="h-9" />
        <div className="min-w-0 flex-1"><b className="block truncate text-[17px] leading-tight">Bonjour {d!.poseur.nom}</b><span className="text-[13px] text-white/70">{avenir.length ? `${avenir.length} pose${avenir.length > 1 ? "s" : ""} à venir` : "Rien de prévu pour l'instant"}</span></div>
        <button onClick={charger} aria-label="Mettre à jour" className="rounded-full p-2.5 hover:bg-white/10"><RefreshCw size={18} /></button>
      </header>

      <main className={`min-h-0 flex-1 ${onglet === "poses" ? "overflow-y-auto" : ""}`}>
        {onglet === "carte" ? (
          <Suspense fallback={<div className="h-full bg-[#dce9f5]" />}><CartePoseurs points={points} trajets={trajets} departs={departs} choisi={choisi} onChoisir={setChoisi} cadrage={String(points.length)} gestesLibres /></Suspense>
        ) : (
          <div className="mx-auto w-full max-w-5xl space-y-5 p-4 pb-8">
            {msg && <p role="status" className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#1f4b7f]">{msg}</p>}
            {!avenir.length && <p className="rounded-2xl bg-white p-8 text-center text-[15px] text-gray-500"><CalendarDays className="mx-auto mb-2 text-gray-300" />Vos prochaines poses s'afficheront ici.</p>}
            {jours.map((j) => (
              <section key={j}>
                <h2 className={`mb-2 text-[15px] font-extrabold ${j === a ? "text-[#c2410c]" : "text-gray-900"}`}>{j < a ? `Commencée ${jourLong(j).toLowerCase()}` : jourLong(j)}</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {avenir.filter((p) => p.date === j).map((p) => <CartePose key={p.ref} p={p} active={j <= a} envoi={envoi} onAvancer={(s) => avancer(p, s)} onCarte={() => { setChoisi(p.ref); setOnglet("carte"); }} />)}
                </div>
              </section>
            ))}
            {passees.length > 0 && (
              <details className="rounded-2xl bg-white"><summary className="cursor-pointer px-4 py-3 text-[14px] font-bold text-gray-500">Poses passées ({passees.length})</summary>
                <ul className="divide-y divide-gray-100 px-4 pb-2">{passees.map((p) => <li key={p.ref} className="flex items-center gap-2 py-2.5 text-[14px]"><span className="min-w-0 flex-1 truncate"><b>{p.client}</b> · {p.ville}</span><span className="shrink-0 text-gray-500">{jourLong(p.date)}</span>{p.statut === "termine" && <Check size={16} className="text-emerald-600" />}</li>)}</ul>
              </details>
            )}
          </div>
        )}
      </main>

      <nav className="grid shrink-0 grid-cols-2 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {([["poses", "Mes poses", CalendarDays], ["carte", "La carte", IconeCarte]] as const).map(([k, t, I]) => (
          <button key={k} onClick={() => setOnglet(k)} data-onglet={k} aria-pressed={onglet === k} className={`flex flex-col items-center gap-0.5 py-2.5 text-[12.5px] font-bold ${onglet === k ? "text-[#1f4b7f]" : "text-gray-400"}`}><I size={21} />{t}</button>
        ))}
      </nav>
    </div>
  );
}

function CartePose({ p, active, envoi, onAvancer, onCarte }: { p: Pose; active: boolean; envoi: string; onAvancer: (s: string) => void; onCarte: () => void }) {
  const lieu = p.adresse ? `${p.adresse} ${/\d{5}/.test(p.adresse) ? "" : `${p.cp} ${p.ville}`}`.trim() : `${p.cp} ${p.ville}`.trim();
  const dest = p.precis && p.lat !== null ? `${p.lat},${p.lng}` : lieu;
  const suivante = ETAPES[rang(p.statut) + 1];
  const action = "flex items-center justify-center gap-2 rounded-xl py-3 text-[15px] font-bold";
  return (
    <article className="rounded-2xl border border-[#e6eaf2] bg-white p-4" data-pose={p.ref}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <b className="block text-[18px] leading-tight">{p.client}</b>
          <button onClick={onCarte} className="mt-1 text-left text-[14.5px] text-gray-600 underline decoration-gray-300 underline-offset-2">{lieu}</button>
        </div>
        {p.heure && <span className="shrink-0 rounded-lg bg-[#edf2f8] px-2.5 py-1 text-[15px] font-extrabold text-[#1f4b7f]">{p.heure}</span>}
      </div>
      <p className="mt-1.5 text-[13px] text-gray-500">{p.jours > 1 ? `${p.jours} jours de pose · ` : ""}{p.confirmee ? <span className="font-semibold text-emerald-700">Date confirmée</span> : <span className="font-semibold text-amber-700">Date à confirmer</span>}</p>
      {p.note && <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[14px] text-amber-950"><MessageSquareText size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-wrap">{p.note}</span></p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        {p.telephone && <a href={`tel:${p.telephone.replace(/[^\d+]/g, "")}`} title={formatPhone(p.telephone)} className={`${action} bg-[#15883e] text-white`}><Phone size={17} /> Appeler</a>}
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=driving`} target="_blank" rel="noopener noreferrer" className={`${action} bg-[#1f4b7f] text-white ${p.telephone ? "" : "col-span-2"}`}><Navigation size={17} /> Y aller</a>
      </div>
      {p.previsite && <a href={p.previsite} target="_blank" rel="noopener noreferrer" className="mt-2 flex items-center justify-center gap-2 rounded-xl border border-gray-200 py-2.5 text-[14px] font-bold text-gray-700"><FileText size={16} /> Voir la pré-visite</a>}
      {active && (
        <div className="mt-3 border-t border-gray-100 pt-3">
          <ol className="flex items-center gap-1.5">{ETAPES.map((e, i) => <li key={e.k} className={`flex flex-1 flex-col items-center gap-1 text-[11.5px] font-bold ${i <= rang(p.statut) ? "text-emerald-700" : "text-gray-400"}`}><span className={`h-1.5 w-full rounded-full ${i <= rang(p.statut) ? "bg-emerald-500" : "bg-gray-200"}`} />{e.t}</li>)}</ol>
          {suivante && <button disabled={!!envoi} onClick={() => onAvancer(suivante.k)} data-avancer={suivante.k} className={`${action} mt-3 w-full bg-[#f97316] text-white disabled:opacity-60`}>{envoi ? <Loader2 size={17} className="animate-spin" /> : <suivante.I size={17} />} {suivante.t}</button>}
        </div>
      )}
    </article>
  );
}
