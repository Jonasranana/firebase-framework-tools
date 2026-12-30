import Repli from "@/components/appli/Repli";
import { chargerFonctions } from "@/lib/demo";
import NomClient from "@/components/NomClient";
import { LigneTel } from "@/components/appli/Morceaux";
import { useIsMobile } from "@/hooks/use-mobile";
import { nomCourt } from "@/lib/etiquetteTel";
import { ouvrirClient } from "@/lib/ficheClient";
import { estInstalle } from "@/lib/motsWhatsApp";
import { useEffect, useMemo, useState } from "react";
import { useGarde } from "@/lib/garde";
import { BarrePage, TexteBarre } from "@/components/BarrePage";
import { Check, Loader2, MessageSquare, RotateCcw, Wallet } from "lucide-react";
import { useLeads } from "@/lib/crmStore";
import { crmFirestore } from "@/lib/crmDb";
import { statusInfo, type Lead } from "@/lib/crm";
import { useColumnsConfig } from "@/lib/crmColumnsConfig";
import { isSigne } from "@/lib/chantiers";
import { getEspaceProApp } from "@/lib/espacePro";

// ─────────────────────────────────────────────────────────────────────────
// Parrainage : chaque client signé reçoit un lien personnel vers /pac
// (…/pac?utm_source=parrainage&utm_campaign=<code>). Le site garde déjà ces
// paramètres (lib/pubOrigine) : la demande du filleul arrive dans Pac Pac avec
// « pubSource = parrainage » et « pubCampagne = code du parrain ». Rien à
// changer sur le site. La prime est due quand le filleul est installé ; on coche
// « payée » une fois versée (fields.primeParrain sur la fiche du filleul).
// ─────────────────────────────────────────────────────────────────────────
export const PRIME_PARRAIN = 100;
const codeDe = (l: Lead) => String(l.fields?.codeParrain || `P${l.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase()}`);
// Même règle que le serveur : seulement un portable français.
const portable = (tel: string) => /^(33|0033|0)?[67]\d{8}$/.test(String(tel ?? "").replace(/\D/g, ""));
const dejaEnvoye = (l: Lead) => (l.notes ?? []).some((n) => /Parrainage proposé \(SMS envoyé/.test(n.text ?? ""));
type Solde = { montant: number; devise: string; prixSms: number | null };
// SMS envoyé par le serveur avec Twilio (functions/parrainageSms.js) : rien à copier, le texte et le lien personnel y sont faits.
const appeler = async (data: Record<string, unknown>): Promise<{ solde?: Solde | null }> => {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  return (await httpsCallable(getFunctions(app, "europe-west9"), "parrainageSms")(data)).data as any;
};
const installe = estInstalle;
const jour = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—");

export default function ParrainageCRM({ email }: { email: string }) {
  const appli = useIsMobile();
  const { data: tous } = useLeads();
  const { version } = useColumnsConfig(email, "leads");
  const [envoi, setEnvoi] = useState(""); // fiche dont le SMS est en train de partir
  const [aConfirmer, setAConfirmer] = useState(""); // 2e envoi au même client : on demande avant
  const [envoyes, setEnvoyes] = useState<Set<string>>(new Set());
  const [solde, setSolde] = useGarde<Solde | null | undefined>("twilio", undefined); // undefined : jamais lu, null : illisible
  const [lecture, setLecture] = useState(false); // « Relire le crédit » touché
  const [msg, setMsg] = useState("");
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const lireSolde = (demande = true) => {
    setLecture(demande);
    appeler({ action: "solde" }).then((r) => setSolde(r?.solde ?? null)).catch(() => setSolde(null)).finally(() => setLecture(false));
  };
  useEffect(() => lireSolde(false), []); // eslint-disable-line react-hooks/exhaustive-deps
  const leads = useMemo(() => (tous ?? []).filter((l) => !l.deletedAt && (l.board || "leads") === "leads"), [tous]);

  // Clients à qui proposer le parrainage : signés ou installés.
  const parrains = useMemo(
    () => leads.filter((l) => isSigne(l) || installe(l)).sort((a, b) => String(b.statusChangedAt ?? "").localeCompare(String(a.statusChangedAt ?? ""))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leads, version],
  );
  // Filleuls : demandes arrivées par un lien de parrainage.
  const filleuls = useMemo(() => leads.filter((l) => String(l.fields?.pubSource ?? "").toLowerCase() === "parrainage").sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [leads]);
  const parCode = useMemo(() => new Map(leads.map((l) => [codeDe(l).toUpperCase(), l])), [leads]);
  const filleulsDe = (l: Lead) => filleuls.filter((f) => String(f.fields?.pubCampagne ?? "").toUpperCase() === codeDe(l).toUpperCase());

  const ecrire = async (l: Lead, patch: Record<string, unknown>, note?: string) => {
    try {
      const { m, db } = await crmFirestore();
      await m.updateDoc(m.doc(db, "crm_leads", l.id), {
        ...patch,
        updatedAt: m.serverTimestamp(),
        updatedBy: email,
        ...(note ? { notes: m.arrayUnion({ id: Math.random().toString(36).slice(2, 12), text: note, by: email, at: new Date().toISOString(), kind: "note" }) } : {}),
      });
    } catch {
      setMsg("Enregistrement refusé.");
    }
  };
  const envoyerSms = async (l: Lead, renvoyer: boolean) => {
    if (envoi) return;
    setEnvoi(l.id);
    setAConfirmer("");
    setErreurs((e) => ({ ...e, [l.id]: "" }));
    try {
      const r = await appeler({ action: "envoyer", leadId: l.id, renvoyer });
      setEnvoyes((x) => new Set(x).add(l.id));
      if (r?.solde) setSolde(r.solde);
    } catch (e: any) {
      const m = String(e?.message ?? "");
      setErreurs((x) => ({ ...x, [l.id]: m && !/^internal$/i.test(m) ? m : "Le SMS n'est pas parti." }));
    } finally {
      setEnvoi("");
    }
  };

  const signesFilleuls = filleuls.filter(isSigne);
  // La prime est due quand le filleul est installé (comme promis dans le SMS).
  const dues = filleuls.filter((f) => installe(f) && f.fields?.primeParrain !== "payée");
  const tuile = "rounded-xl border border-[#e6eaf2] bg-white px-4 py-3";

  return (
    <div className="w-full space-y-4">
      <BarrePage className="!mb-0">
        <TexteBarre>
          Chaque client signé a son lien personnel. Si un proche installe sa pompe à chaleur, le client touche {PRIME_PARRAIN} €. Les demandes des proches arrivent dans Pac Pac (source « parrainage »).
        </TexteBarre>
      </BarrePage>
      {msg && <p className="text-sm text-red-600">{msg}</p>}

      <Repli
        cle="chiffres"
        t="Crédit SMS et filleuls"
        rouge={dues.length > 0 || (!!solde && solde.montant <= 0)}
        sous={
          dues.length > 0
            ? `${dues.length * PRIME_PARRAIN} € de primes à verser`
            : solde && solde.montant <= 0
              ? "Plus de crédit : les SMS ne partent pas"
              : `${filleuls.length} proche${filleuls.length > 1 ? "s" : ""} envoyé${filleuls.length > 1 ? "s" : ""}${solde ? `, ${new Intl.NumberFormat("fr-FR", { style: "currency", currency: solde.devise }).format(solde.montant)} de crédit` : ""}`
        }
      >
      <div className="space-y-4">
      {(() => {
        const vide = !!solde && solde.montant <= 0;
        const reste = solde && solde.prixSms ? Math.max(0, Math.floor(solde.montant / solde.prixSms / 2)) : null; // le SMS de parrainage compte pour 2
        const bas = vide || (reste !== null && reste < 20);
        return (
          <div data-credit-twilio="" className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 ${bas ? "border-red-200 bg-red-50" : "border-[#e6eaf2] bg-white"}`}>
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${bas ? "bg-red-100 text-red-600" : "bg-[#edf2f8] text-[#1f4b7f]"}`}><Wallet size={19} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-gray-500">Crédit SMS restant (Twilio)</p>
              <p className={`text-2xl font-black leading-tight ${bas ? "text-red-700" : "text-gray-900"}`}>
                {solde === undefined ? "…" : solde === null ? "—" : new Intl.NumberFormat("fr-FR", { style: "currency", currency: solde.devise }).format(solde.montant)}
                {reste !== null && !vide && <span className="ml-2 text-sm font-semibold text-gray-500">environ {reste} SMS de parrainage</span>}
              </p>
              {solde === null && <p className="text-xs text-gray-500">Twilio n'a pas répondu. Réessayez avec le bouton à droite.</p>}
              {vide && <p className="text-xs font-semibold text-red-700">Plus de crédit : les SMS ne partiront pas tant que le compte n'est pas rechargé.</p>}
            </div>
            <button onClick={() => lireSolde()} disabled={lecture} title="Relire le crédit" aria-label="Relire le crédit" className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40">
              <RotateCcw size={16} className={lecture ? "animate-spin" : ""} />
            </button>
            {solde && bas && (
              <a href="https://console.twilio.com/" target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#f97316] px-3 py-2 text-sm font-bold text-white hover:bg-[#ea580c]">Recharger Twilio</a>
            )}
          </div>
        );
      })()}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div className={tuile}><p className="text-xs text-gray-500">Clients qui peuvent parrainer</p><p className="text-2xl font-black text-gray-900">{parrains.length}</p></div>
        <div className={tuile}><p className="text-xs text-gray-500">Proches envoyés (filleuls)</p><p className="text-2xl font-black text-gray-900">{filleuls.length}</p></div>
        <div className={tuile}><p className="text-xs text-gray-500">Filleuls signés</p><p className="text-2xl font-black text-emerald-700">{signesFilleuls.length}</p></div>
        <div className={tuile}><p className="text-xs text-gray-500">Primes à verser</p><p className={`text-2xl font-black ${dues.length ? "text-[#d97706]" : "text-gray-900"}`}>{dues.length ? `${dues.length * PRIME_PARRAIN} €` : "0 €"}</p></div>
      </div>

      {/* Filleuls */}
      <div className="rounded-xl border border-[#e6eaf2] bg-white p-4">
        <h2 className="text-[15px] font-bold text-gray-900">Les proches envoyés par nos clients</h2>
        {filleuls.length === 0 ? (
          <p className="mt-1 text-sm text-gray-500">Pas encore de filleul. Envoyez le lien aux clients signés ci-dessous.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-[12px] font-bold text-gray-700">
                <tr className="[&>th]:py-2 [&>th]:px-3 [&>th]:text-left">
                  <th>Filleul</th><th>Arrivé le</th><th>Statut</th><th>Parrainé par</th><th>Prime</th>
                </tr>
              </thead>
              <tbody>
                {filleuls.map((f) => {
                  const p = parCode.get(String(f.fields?.pubCampagne ?? "").toUpperCase());
                  const signe = installe(f);
                  const payee = f.fields?.primeParrain === "payée";
                  return (
                    <tr key={f.id} className="border-t border-gray-100 [&>td]:py-2 [&>td]:px-3">
                      <td className="font-semibold text-gray-900">{f.name}</td>
                      <td className="text-gray-600">{jour(f.createdAt)}</td>
                      <td>{String(statusInfo(f.status).label || "—")}</td>
                      <td>{p ? <span className="font-semibold">{p.name}</span> : <span className="text-gray-400">code {String(f.fields?.pubCampagne ?? "?")}</span>}</td>
                      <td>
                        {!signe ? (
                          <span className="text-gray-400">{isSigne(f) ? "signé · à la pose" : "quand il sera installé"}</span>
                        ) : (
                          <label className="inline-flex items-center gap-2 font-semibold">
                            <input type="checkbox" checked={payee} onChange={(e) => ecrire(f, { "fields.primeParrain": e.target.checked ? "payée" : "" }, e.target.checked ? `🤝 Prime de parrainage (${PRIME_PARRAIN} €) versée à ${p?.name ?? "parrain"}` : undefined)} />
                            <span className={payee ? "text-emerald-700" : "text-[#d97706]"}>{payee ? "payée" : `${PRIME_PARRAIN} € à verser`}</span>
                          </label>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      </div>
      </Repli>

      {/* Parrains */}
      <div className={appli ? "" : "rounded-xl border border-[#e6eaf2] bg-white p-4"}>
        <h2 className="text-[15px] font-bold text-gray-900">Proposer le parrainage aux clients signés</h2>
        <p className="text-sm text-gray-600">{appli ? `Un proche installe sa pompe à chaleur : le client touche ${PRIME_PARRAIN} €.` : "Le bon moment : juste après la pose, quand le client est content. Un clic : le SMS part tout seul, avec son lien personnel."}</p>
        {appli && (
          <ul className="tel-lignes mt-2">
            {!parrains.length && <li className="tel-rien">Aucun client signé pour l'instant.</li>}
            {parrains.map((l) => (
              <LigneTel
                key={l.id}
                nom={l.name || "Sans nom"}
                infos={installe(l) ? "Installé" : nomCourt(String(statusInfo(l.status).label || "Signé"))}
                texte={erreurs[l.id] || undefined}
                rouge={!!erreurs[l.id]}
                onOuvrir={() => ouvrirClient(l.id)}
                action={
                  !portable(l.phone) ? (
                    <small>pas de portable</small>
                  ) : envoyes.has(l.id) ? (
                    <span className="tel-quand auj"><Check size={19} strokeWidth={2.6} /> Envoyé</span>
                  ) : aConfirmer === l.id ? (
                    <button type="button" onClick={() => envoyerSms(l, true)} className="tel-quand retard">Renvoyer ?</button>
                  ) : (
                    <button type="button" data-envoyer-sms="" disabled={!!envoi} onClick={() => (dejaEnvoye(l) ? setAConfirmer(l.id) : envoyerSms(l, false))} className="tel-quand info">
                      {envoi === l.id ? <Loader2 size={18} className="animate-spin" /> : null}
                      {envoi === l.id ? "Envoi…" : dejaEnvoye(l) ? "Renvoyer" : "Envoyer le SMS"}
                    </button>
                  )
                }
              />
            ))}
          </ul>
        )}
        {!appli && <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-[12px] font-bold text-gray-700">
              <tr className="[&>th]:py-2 [&>th]:px-3 [&>th]:text-left">
                <th>Client</th><th className="max-md:hidden">Statut</th><th className="max-md:hidden">Code</th><th className="max-md:hidden">Filleuls</th><th className="max-md:hidden">Déjà proposé</th><th className="!text-right">SMS</th>
              </tr>
            </thead>
            <tbody>
              {parrains.map((l) => {
                const nb = filleulsDe(l).length;
                const propose = (l.notes ?? []).filter((n) => /Parrainage proposé/.test(n.text ?? "")).map((n) => n.at).sort().pop();
                return (
                  <tr key={l.id} className="border-t border-gray-100 [&>td]:py-2 [&>td]:px-3">
                    <td className="font-semibold text-gray-900"><NomClient id={l.id} nom={l.name} /></td>
                    <td className="text-gray-600 max-md:hidden">{installe(l) ? "Installé" : String(statusInfo(l.status).label || "Signé")}</td>
                    <td className="font-mono text-xs text-gray-500 max-md:hidden">{codeDe(l)}</td>
                    <td className={`max-md:hidden ${nb ? "font-bold text-emerald-700" : "text-gray-400"}`}>{nb || "—"}</td>
                    <td className="text-gray-500 max-md:hidden">{propose ? jour(propose) : "jamais"}</td>
                    <td className="text-right">
                      {!portable(l.phone) ? (
                        <span className="text-xs text-gray-400">pas de portable</span>
                      ) : envoyes.has(l.id) ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700"><Check size={14} /> SMS envoyé</span>
                      ) : aConfirmer === l.id ? (
                        <span className="inline-flex flex-wrap items-center justify-end gap-1.5 text-xs">
                          <span className="font-semibold text-gray-600">Déjà envoyé. Renvoyer ?</span>
                          <button onClick={() => envoyerSms(l, true)} className="rounded-lg bg-[#1f4b7f] px-2.5 py-1 font-bold text-white hover:bg-[#173a5e]">Oui</button>
                          <button onClick={() => setAConfirmer("")} className="rounded-lg px-2 py-1 font-semibold text-gray-500 hover:bg-gray-100">Non</button>
                        </span>
                      ) : (
                        <button
                          data-envoyer-sms=""
                          disabled={!!envoi}
                          onClick={() => (dejaEnvoye(l) ? setAConfirmer(l.id) : envoyerSms(l, false))}
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${dejaEnvoye(l) ? "bg-[#edf2f8] text-[#1f4b7f] hover:bg-[#dde6f1]" : "bg-[#f97316] text-white hover:bg-[#ea580c]"}`}
                        >
                          {envoi === l.id ? <Loader2 size={13} className="animate-spin" /> : <MessageSquare size={13} />}
                          {envoi === l.id ? "Envoi…" : dejaEnvoye(l) ? "Renvoyer" : "Envoyer le SMS"}
                        </button>
                      )}
                      {erreurs[l.id] && <p className="mt-1 text-xs font-semibold text-red-600">{erreurs[l.id]}</p>}
                    </td>
                  </tr>
                );
              })}
              {parrains.length === 0 && (
                <tr><td className="py-3 text-gray-400" colSpan={6}>Aucun client signé pour l'instant.</td></tr>
              )}
            </tbody>
          </table>
        </div>}
      </div>
    </div>
  );
}
