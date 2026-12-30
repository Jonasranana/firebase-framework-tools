import Repli from "@/components/appli/Repli";
import { chargerFonctions } from "@/lib/demo";
import { useEffect, useMemo, useState } from "react";
import BrandLoader from "@/components/BrandLoader";
import { aGarde, garder, useGarde } from "@/lib/garde";
import { AlertTriangle, Check, Clock, Lightbulb, RefreshCw, Search } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { BlocReglages, Inter, LigneReglage } from "@/components/appli/Reglages";
import { useIsMobile } from "@/hooks/use-mobile";
import { dire } from "@/lib/telephone";
import { BarrePage, RangeeBarre, CARTE, Onglets, TitreSection } from "@/components/BarrePage";
import { getEspaceProApp } from "@/lib/espacePro";
import { sansAccent } from "@/lib/chercherClients";

// ─────────────────────────────────────────────────────────────────────────
// Page « Automatismes » (demande de Jonas du 24/12 : « un vrai bouton automatisme ») : tout ce que
// le CRM fait tout seul, avec l'interrupteur, l'explication et le dernier passage de chacun.
// Toute l'équipe voit et propose des idées ; seul Jonas active ou coupe (vérifié par le serveur,
// functions/automatismes.js).
// ─────────────────────────────────────────────────────────────────────────

type Tache = { id: string; groupe?: string; titre: string; quand: string; detail: string; actif: boolean; note?: string; dernier?: string; enRetard?: boolean };
type Regle = { id: string; nom: string; actif: boolean; fois: number };
type Idee = { id: string; texte: string; nom: string; le: string; fait: boolean };
type Donnees = { taches: Tache[]; regles: Regle[]; idees?: Idee[]; peutModifier?: boolean };
type Filtre = "tous" | "actifs" | "coupes" | "regles" | "idees";

async function appeler(data: Record<string, unknown>): Promise<Donnees> {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  const r: any = await httpsCallable(getFunctions(app, "europe-west9"), "automatismes")(data);
  return r.data as Donnees;
}

export const lireListe = () => appeler({ action: "liste" });
/** Lus d'avance la première fois. */
export const avance = async () => {
  if (!aGarde("automatismes")) garder("automatismes", await lireListe());
};

// Les emojis des titres (données du serveur) ne sont pas affichés : la page reste sobre.
const propre = (s: string) => s.replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "");

const date = (iso: string) => {
  const t = Date.parse(iso);
  return t ? new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }) : "";
};
const ilYa = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 12) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  return h < 36 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} jours`;
};

function Interrupteur({ actif, busy, onClick, label, verrou }: { actif: boolean; busy: boolean; onClick: () => void; label: string; verrou: boolean }) {
  if (verrou)
    return (
      <span role="status" title="Seul Jonas peut modifier" data-actif={actif ? "oui" : "non"} className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${actif ? "bg-[#e6f6ee] text-[#0b6e4f]" : "bg-gray-100 text-gray-500"}`}>
        {actif ? "Activé" : "Coupé"}
      </span>
    );
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      aria-label={label}
      title={actif ? "Activé : toucher pour couper" : "Coupé : toucher pour activer"}
      disabled={busy}
      onClick={onClick}
      data-actif={actif ? "oui" : "non"}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f4b7f] disabled:opacity-50 ${actif ? "bg-[#0f9d6b]" : "bg-gray-300"}`}
    >
      <span className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${actif ? "translate-x-5" : ""}`} />
    </button>
  );
}

function groupes(taches: Tache[]): [string, Tache[]][] {
  const m = new Map<string, Tache[]>();
  for (const t of taches) {
    const g = propre(t.groupe || "Autres");
    m.set(g, [...(m.get(g) ?? []), t]);
  }
  return Array.from(m.entries());
}

export default function Automatismes() {
  const [d, setD] = useGarde<Donnees | null>("automatismes", null);
  const [busy, setBusy] = useState("");
  const [erreur, setErreur] = useState("");
  const [idee, setIdee] = useState("");
  const [q, setQ] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("tous");

  const charger = async (data: Record<string, unknown>, cle: string) => {
    setBusy(cle);
    setErreur("");
    try {
      setD(await appeler(data));
      return true;
    } catch (e: any) {
      setErreur(e?.message || "Impossible de joindre le serveur.");
      return false;
    } finally {
      setBusy("");
    }
  };
  useEffect(() => {
    charger({ action: "liste" }, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const envoyerIdee = async () => {
    const t = idee.trim();
    if (t.length >= 3 && (await charger({ action: "idee", texte: t }, "idee"))) setIdee("");
  };

  const verrou = !d?.peutModifier;
  const taches = d?.taches ?? [];
  const regles = d?.regles ?? [];
  const idees = d?.idees ?? [];
  const actifs = taches.filter((t) => t.actif).length;
  const retards = taches.filter((t) => t.enRetard);
  const vues = useMemo(() => {
    const t = sansAccent(q.trim());
    return taches.filter((x) => (filtre === "actifs" ? x.actif : filtre === "coupes" ? !x.actif : true) && (!t || sansAccent(`${x.titre} ${x.detail} ${x.quand}`).includes(t)));
  }, [taches, q, filtre]);
  const reglesVues = regles.filter((r) => (filtre === "actifs" ? r.actif : filtre === "coupes" ? !r.actif : true) && (!q.trim() || sansAccent(r.nom).includes(sansAccent(q.trim()))));

  const n = (v: number) => <span className="font-medium text-gray-400">{v}</span>;

  const appli = useIsMobile();
  const [ouvert, setOuvert] = useState("");
  // Appli : une ligne par automatisme, l'explication quand on la touche. « Annuler » rattrape un doigt qui glisse.
  if (appli) {
    const basculer = async (t: { id: string; titre: string }, actif: boolean, regle = false, retour = false) => {
      const ok = await charger({ action: regle ? "basculerRegle" : "basculer", id: t.id, actif }, t.id);
      if (ok) dire(`${t.titre} : ${actif ? "activé" : "coupé"}`, retour ? undefined : () => void basculer(t, !actif, regle, true));
    };
    const t = taches.find((x) => x.id === ouvert);
    const onglet = filtre === "actifs" ? "tous" : filtre;
    const chercher = onglet === "tous" || onglet === "coupes";
    return (
      <div data-automatismes="appli" className="rg-liste">
        <BarrePage>
          <RangeeBarre>
            <Onglets<Filtre>
              items={[
                { id: "tous", label: "Tous" },
                { id: "coupes", label: <>Coupés {d && taches.length > actifs && n(taches.length - actifs)}</> },
                { id: "regles", label: "Étiquettes" },
                { id: "idees", label: <>Idées {idees.length > 0 && n(idees.length)}</> },
              ]}
              actif={onglet}
              onChange={setFiltre}
            />
          </RangeeBarre>
        </BarrePage>
        {erreur && <p className="rg-note">{erreur}</p>}
        {!d && !erreur && <BrandLoader />}
        {d && verrou && onglet !== "idees" && <p className="rg-note">Seul Jonas peut activer ou couper. Proposez votre idée dans « Idées ».</p>}
        {d && chercher && (
          <>
            {onglet === "tous" && (
              <label className="rg-chercher">
                <Search size={19} strokeWidth={2.1} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un automatisme" />
              </label>
            )}
            {groupes(vues).map(([g, liste]) => {
              const retard = liste.filter((x) => x.enRetard).length;
              const on = liste.filter((x) => x.actif).length;
              // En cherchant, ou dans « Coupés » : tout est ouvert.
              return (
              <Repli key={`${g}${q.trim() || onglet !== "tous"}`} cle="partie" ouvert={!!q.trim() || onglet !== "tous"} t={g} rouge={retard > 0} sous={retard ? `${retard} en retard` : on === liste.length ? (on > 1 ? `${on}, tous activés` : "Activé") : `${on} activé${on > 1 ? "s" : ""} sur ${liste.length}`}>
              <BlocReglages>
                {liste.map((x) => (
                  <LigneReglage
                    key={x.id}
                    repere={x.id}
                    titre={propre(x.titre)}
                    aide={x.enRetard && x.dernier ? `En retard : dernier passage ${ilYa(x.dernier)}` : x.quand}
                    alerte={x.enRetard}
                    onClick={() => setOuvert(x.id)}
                    droite={<Inter nom={propre(x.titre)} actif={x.actif} busy={!!busy} verrou={verrou} onChange={(v) => void basculer({ id: x.id, titre: propre(x.titre) }, v)} />}
                  />
                ))}
              </BlocReglages>
              </Repli>
              );
            })}
            {!vues.length && <p className="tel-rien">{q.trim() ? "Aucun automatisme trouvé." : "Rien n'est coupé."}</p>}
          </>
        )}
        {d && onglet === "regles" && (
          <BlocReglages aide="Quand quelqu'un met cette étiquette, le CRM range la fiche tout seul.">
            {regles.map((r) => (
              <LigneReglage key={r.id} repere={r.id} titre={r.nom} aide={`Faite ${r.fois} fois`} droite={<Inter nom={r.nom} actif={r.actif} busy={!!busy} verrou={verrou} onChange={(v) => void basculer({ id: r.id, titre: r.nom }, v, true)} />} />
            ))}
            {!regles.length && <LigneReglage titre="Aucune règle" />}
          </BlocReglages>
        )}
        {d && onglet === "idees" && (
          <>
            <div className="tel-bloc rg-idee">
              <textarea value={idee} onChange={(e) => setIdee(e.target.value)} maxLength={1000} rows={3} aria-label="Votre idée" placeholder="Que pourrait faire le CRM tout seul ? Ex. : un SMS au client la veille de la pose" />
              <button type="button" onClick={envoyerIdee} disabled={!!busy || idee.trim().length < 3} className="tel-gros">
                {busy === "idee" ? "Envoi…" : "Envoyer l'idée"}
              </button>
            </div>
            <BlocReglages titre="Les idées de l'équipe">
              {idees.map((i) => (
                <div key={i.id} data-idee={i.id} className="rg-ligne">
                  <div className="rg-zone">
                    <span className="rg-texte">
                      <b className="whitespace-pre-wrap">{i.texte}</b>
                      <small>
                        {[i.nom, date(i.le)].filter(Boolean).join(" · ")}
                        {i.fait && " · Mis en place"}
                      </small>
                      {!verrou && (
                        <span className="rg-liens">
                          <button type="button" disabled={!!busy} onClick={() => charger({ action: "ideeFaite", id: i.id, actif: !i.fait }, i.id)}>
                            {i.fait ? "Pas encore fait" : "C'est fait"}
                          </button>
                          <button type="button" disabled={!!busy} className="rouge" onClick={() => charger({ action: "ideeRetirer", id: i.id }, i.id)}>
                            Retirer
                          </button>
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              ))}
              {!idees.length && <LigneReglage titre="Pas encore d'idée" aide="Écrivez la première." />}
            </BlocReglages>
          </>
        )}
        {t && (
          <FeuilleBas titre={propre(t.titre)} sousTitre={t.quand} onFermer={() => setOuvert("")}>
            <p className="rg-detail">{t.detail}</p>
            {t.note && <p className="rg-note">{t.note}</p>}
            <div className="tel-bloc rg">
              <LigneReglage
                titre={t.actif ? "Activé" : "Coupé"}
                aide={t.dernier ? `Dernier passage ${ilYa(t.dernier)}` : undefined}
                alerte={t.enRetard}
                droite={!verrou && <Inter nom={propre(t.titre)} actif={t.actif} busy={!!busy} onChange={(v) => void basculer({ id: t.id, titre: propre(t.titre) }, v)} />}
              />
            </div>
          </FeuilleBas>
        )}
      </div>
    );
  }

  return (
    <div data-automatismes="">
      <BarrePage>
        <RangeeBarre>
        <Onglets<Filtre>
          items={[
            { id: "tous", label: <>Tous {d && n(taches.length)}</> },
            { id: "actifs", label: <>Activés {d && n(actifs)}</> },
            { id: "coupes", label: <>Coupés {d && n(taches.length - actifs)}</> },
            { id: "regles", label: <>Règles d'étiquette {d && n(regles.length)}</> },
            { id: "idees", label: <>Idées {d && n(idees.length)}</> },
          ]}
          actif={filtre}
          onChange={setFiltre}
        />
        </RangeeBarre>
        <div className="ml-auto flex w-full items-center gap-1.5 sm:w-auto">
          {filtre !== "idees" && (
            <label className="flex h-9 flex-1 items-center gap-2 rounded-lg bg-[#f4f6fa] px-3 sm:w-64">
              <Search size={15} className="shrink-0 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un automatisme" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none max-sm:text-[16px]" />
            </label>
          )}
          <button type="button" onClick={() => charger({ action: "liste" }, "liste")} disabled={!!busy} title="Mettre à jour" aria-label="Mettre à jour" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-50">
            <RefreshCw size={16} className={busy === "liste" ? "animate-spin" : ""} />
          </button>
        </div>
      </BarrePage>

      {erreur && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erreur}</p>}
      {!d && !erreur && <BrandLoader />}

      {d && verrou && filtre !== "idees" && <p className="mb-3 px-1 text-[13px] text-gray-500">Seul Jonas peut activer ou couper. Vous pouvez proposer une idée dans l'onglet « Idées ».</p>}
      {retards.length > 0 && filtre !== "idees" && filtre !== "regles" && (
        <p className="mb-3 flex items-start gap-2 rounded-xl border border-[#f3d29b] bg-[#fff8ea] px-3 py-2.5 text-[13.5px] text-[#7a4a00]">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <span>
            <b>{retards.length > 1 ? `${retards.length} automatismes en retard` : "1 automatisme en retard"}</b> : {retards.map((t) => propre(t.titre)).join(", ")}.
          </span>
        </p>
      )}

      {d && (filtre === "tous" || filtre === "actifs" || filtre === "coupes") && (
        <div className="space-y-5">
          {groupes(vues).map(([g, liste]) => (
            <section key={g}>
              <TitreSection className="mb-2 px-1">
                {g} <span className="text-[13px] font-semibold text-gray-400">{liste.length}</span>
              </TitreSection>
              <ul className="grid gap-2.5 md:grid-cols-2 2xl:grid-cols-3">
                {liste.map((t) => (
                  <li key={t.id} data-automatisme={t.id} className={`${CARTE} flex flex-col p-3.5 ${t.actif ? "" : "bg-[#fafbfc]"}`}>
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className={`text-[14.5px] font-bold leading-snug ${t.actif ? "text-gray-900" : "text-gray-500"}`}>{propre(t.titre)}</p>
                        <p className="mt-0.5 text-[12.5px] font-semibold text-[#1f4b7f]">{t.quand}</p>
                      </div>
                      <Interrupteur actif={t.actif} busy={!!busy} label={propre(t.titre)} verrou={verrou} onClick={() => charger({ action: "basculer", id: t.id, actif: !t.actif }, t.id)} />
                    </div>
                    <p className="mt-2 text-[13px] leading-relaxed text-gray-600">{t.detail}</p>
                    {t.note && <p className="mt-2 rounded-lg bg-[#fff8ea] px-2.5 py-1.5 text-[12.5px] text-[#7a4a00]">{t.note}</p>}
                    {t.dernier && (
                      <p className={`mt-auto flex items-center gap-1.5 pt-2.5 text-[12px] font-medium ${t.enRetard ? "text-[#b45309]" : "text-gray-500"}`} title={new Date(t.dernier).toLocaleString("fr-FR")}>
                        {t.enRetard ? <AlertTriangle size={13} /> : <Clock size={13} />} Dernier passage {ilYa(t.dernier)}
                        {t.enRetard ? " : en retard" : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!vues.length && <p className="px-1 text-sm text-gray-500">Aucun automatisme ne correspond.</p>}
        </div>
      )}

      {d && filtre !== "idees" && (filtre === "regles" || reglesVues.length > 0) && (
        <section className={filtre === "regles" ? "" : "mt-5"}>
          <TitreSection className="mb-1 px-1">Quand une étiquette change</TitreSection>
          <p className="mb-2 px-1 text-[13px] text-gray-500">Quand quelqu'un met cette étiquette sur une fiche, le CRM la range tout seul.</p>
          {reglesVues.length === 0 ? (
            <p className="px-1 text-sm text-gray-500">Aucune règle.</p>
          ) : (
            <ul className={`${CARTE} divide-y divide-[#eef1f6]`}>
              {reglesVues.map((r) => (
                <li key={r.id} data-regle={r.id} className="flex items-center gap-3 px-3.5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className={`text-[14px] font-semibold ${r.actif ? "text-gray-900" : "text-gray-500"}`}>{r.nom}</p>
                    <p className="text-[12px] text-gray-500">Faite {r.fois} fois</p>
                  </div>
                  <Interrupteur actif={r.actif} busy={!!busy} label={r.nom} verrou={verrou} onClick={() => charger({ action: "basculerRegle", id: r.id, actif: !r.actif }, r.id)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {d && filtre === "idees" && (
        <section data-idees="" className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div className={`${CARTE} p-4`}>
            <TitreSection className="flex items-center gap-2">
              <Lightbulb size={17} className="text-[#1f4b7f]" /> Une idée d'automatisme ?
            </TitreSection>
            <p className="mt-1 text-[13px] text-gray-500">Écrivez ce que le CRM pourrait faire tout seul. Toute l'équipe la voit, et Jonas décide.</p>
            <textarea value={idee} onChange={(e) => setIdee(e.target.value)} maxLength={1000} rows={4} placeholder="Ex. : envoyer un SMS au client la veille de la pose" className="mt-3 w-full rounded-lg border border-[#dfe5ee] bg-white px-3 py-2 text-[14px] outline-none focus:border-[#1f4b7f] max-sm:text-[16px]" />
            <button type="button" onClick={envoyerIdee} disabled={!!busy || idee.trim().length < 3} className="mt-2 rounded-lg bg-[#f97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#ea580c] disabled:opacity-50">
              {busy === "idee" ? "Envoi…" : "Envoyer l'idée"}
            </button>
          </div>
          <ul className={`${CARTE} divide-y divide-[#eef1f6]`}>
            {!idees.length && <li className="px-4 py-6 text-center text-sm text-gray-500">Pas encore d'idée. Écrivez la première.</li>}
            {idees.map((i) => (
              <li key={i.id} data-idee={i.id} className="px-4 py-3">
                <p className="whitespace-pre-wrap break-words text-[14px] text-gray-900">{i.texte}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-gray-500">
                  <span>{[i.nom, date(i.le)].filter(Boolean).join(" · ")}</span>
                  {i.fait && (
                    <span className="inline-flex items-center gap-1 font-bold text-[#0b6e4f]">
                      <Check size={13} /> Mis en place
                    </span>
                  )}
                  {!verrou && (
                    <span className="ml-auto flex gap-3 font-semibold">
                      <button type="button" disabled={!!busy} className="text-[#1f4b7f] hover:underline disabled:opacity-50" onClick={() => charger({ action: "ideeFaite", id: i.id, actif: !i.fait }, i.id)}>
                        {i.fait ? "Pas encore fait" : "Marquer comme fait"}
                      </button>
                      <button type="button" disabled={!!busy} className="hover:text-red-600 hover:underline disabled:opacity-50" onClick={() => charger({ action: "ideeRetirer", id: i.id }, i.id)}>
                        Retirer
                      </button>
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
