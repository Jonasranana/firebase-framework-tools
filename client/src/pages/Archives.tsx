import { Charge } from "@/components/appli/Ecran";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { BarrePage, CARTE, Onglets, TexteBarre } from "@/components/BarrePage";
import BrandLoader from "@/components/BrandLoader";
import NomClient from "@/components/NomClient";
import { EtiquetteTel, LigneTel, ListeTel } from "@/components/appli/Morceaux";
import { useIsMobile } from "@/hooks/use-mobile";
import { couleurTel, nomCourt } from "@/lib/etiquetteTel";
import { newId, patchLead } from "@/pages/LeadsCRM";
import PacPacArchive from "@/pages/PacPacArchive";
import ArchivesMonday from "@/pages/ArchivesMonday";
import CorbeilleEtDoublons from "@/pages/CorbeilleEtDoublons";
import { crmFirestore } from "@/lib/crmDb";
import { useColumnsConfig } from "@/lib/crmColumnsConfig";
import { useLeads } from "@/lib/crmStore";
import { chercherClients } from "@/lib/chercherClients";
import { groupesPacPac, ouvrirClient } from "@/lib/ficheClient";
import { estJonas } from "@/lib/pagesCrm";
import { CRM_BOARDS_COLLECTION, LEADS_BOARD_ID, statusInfo, type Lead, type LeadGroup, type LeadNote } from "@/lib/crm";
import { formatPhone } from "@/lib/crm";

// « Archives » (demande de Jonas du 24/12 : « un bouton archive où tu as les archives ») : tout ce qui
// est mis de côté, au même endroit. Les anciens clients se remettent dans Pac Pac en un clic.
export type OngletArchives = "clients" | "colonnes" | "monday" | "corbeille" | "doublons";
const GROUPES_ARCHIVES = ["nrp_anciens", "contacts_anciens", "pas_eligible"];
const PAR_PAGE = 100;

export default function Archives({ email, depart }: { email: string; depart?: OngletArchives }) {
  const jonas = estJonas(email);
  const [onglet, setOnglet] = useState<OngletArchives>(depart ?? "clients");
  useEffect(() => setOnglet(depart ?? "clients"), [depart]);
  return (
    <div data-archives={onglet}>
      <BarrePage>
        <Onglets<OngletArchives>
          items={[
            { id: "clients", label: "Anciens clients" },
            { id: "corbeille", label: "Corbeille" },
            { id: "doublons", label: "Doublons" },
            ...(jonas ? ([{ id: "colonnes", label: "Colonnes archivées" }, { id: "monday", label: "Monday" }] as const) : []),
          ]}
          actif={onglet}
          onChange={setOnglet}
        />
        <TexteBarre>
          {onglet === "clients" && "Les fiches mises de côté. Rien n'est effacé."}
          {onglet === "corbeille" && "Fiches supprimées : 30 jours pour les restaurer."}
          {onglet === "doublons" && "Même téléphone ou même e-mail. Rien n'est fusionné sans votre clic."}
        </TexteBarre>
      </BarrePage>
      {onglet === "clients" && <AnciensClients email={email} />}
      {onglet === "corbeille" && <CorbeilleEtDoublons email={email} onOpenLead={(id) => ouvrirClient(id)} seul="corbeille" />}
      {onglet === "doublons" && <CorbeilleEtDoublons email={email} onOpenLead={(id) => ouvrirClient(id)} seul="doublons" />}
      {onglet === "colonnes" && jonas && <PacPacArchive email={email} onOpenLead={(id) => ouvrirClient(id)} />}
      {onglet === "monday" && jonas && <ArchivesMonday email={email} />}
    </div>
  );
}

const jour = (iso: string) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "");

function AnciensClients({ email }: { email: string }) {
  const { data: leads, partiel } = useLeads();
  const appli = useIsMobile();
  // Noms et couleurs des étiquettes de Pac Pac.
  useColumnsConfig(email, LEADS_BOARD_ID);
  const [groupes, setGroupes] = useState<LeadGroup[]>(groupesPacPac);
  const [q, setQ] = useState("");
  const [groupe, setGroupe] = useState("");
  const [max, setMax] = useState(PAR_PAGE);
  const [enCours, setEnCours] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let off: (() => void) | undefined;
    let fini = false;
    crmFirestore()
      .then(({ m, db }) => {
        if (fini) return;
        off = m.onSnapshot(
          m.doc(db, CRM_BOARDS_COLLECTION, LEADS_BOARD_ID),
          (s: any) => {
            const g = s.data()?.groups;
            if (Array.isArray(g) && g.length) setGroupes(g as LeadGroup[]);
          },
          () => {},
        );
      })
      .catch(() => {});
    return () => {
      fini = true;
      off?.();
    };
  }, []);

  const archives = groupes.filter((g) => GROUPES_ARCHIVES.includes(g.id));
  const actifs = groupes.filter((g) => !GROUPES_ARCHIVES.includes(g.id) && !g.archived);
  const fiches = useMemo(() => (leads ?? []).filter((l) => (l.board || LEADS_BOARD_ID) === LEADS_BOARD_ID && GROUPES_ARCHIVES.includes(l.group)), [leads]);
  const compte = (id: string) => fiches.filter((l) => l.group === id).length;
  const vues = useMemo(() => {
    const base = groupe ? fiches.filter((l) => l.group === groupe) : fiches;
    return q.trim() ? chercherClients(q, base, 1, 2000) : [...base].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [fiches, groupe, q]);
  useEffect(() => setMax(PAR_PAGE), [groupe, q]);

  const remettre = async (l: Lead, versId: string) => {
    const vers = groupes.find((g) => g.id === versId);
    const de = groupes.find((g) => g.id === l.group);
    if (!vers) return;
    setEnCours(l.id);
    try {
      const { m } = await crmFirestore();
      await patchLead(l.id, email, {
        group: vers.id,
        notes: m.arrayUnion({ id: newId(), text: `Groupe : ${de?.title ?? "Archives"} → ${vers.title}`, by: email, at: new Date().toISOString(), kind: "statut" } satisfies LeadNote),
      });
      setMessage(`${l.name || "La fiche"} est de retour dans « ${vers.title} ».`);
    } catch (e) {
      console.error(e);
      setMessage("La fiche n'a pas été déplacée. Réessayez.");
    } finally {
      setEnCours("");
    }
  };

  // Appli du téléphone : une ligne par client, comme partout.
  if (appli)
    return (
      <>
        <div className="tel-chercher">
          <Search size={22} strokeWidth={2.1} />
          <input value={q} onChange={(e) => setQ(e.target.value)} type="search" autoComplete="off" placeholder="Nom, téléphone, ville" aria-label="Chercher un ancien client" />
        </div>
        <h2 className="tel-section">
          <label className="tel-choixqui">
            {groupe ? nomCourt(archives.find((g) => g.id === groupe)?.title ?? "") : "Tous les anciens clients"} <ChevronDown size={16} strokeWidth={2.4} />
            <select value={groupe} onChange={(e) => setGroupe(e.target.value)} aria-label="Groupe">
              <option value="">Tous ({fiches.length})</option>
              {archives.map((g) => (
                <option key={g.id} value={g.id}>
                  {nomCourt(g.title)} ({compte(g.id)})
                </option>
              ))}
            </select>
          </label>
          <small>{vues.length}</small>
        </h2>
        {message && (
          <p role="status" className="tel-avis vert">
            {message}
          </p>
        )}
        {!leads || partiel ? (
          <BrandLoader />
        ) : !vues.length ? (
          <p className="tel-rien">Aucun client ici.</p>
        ) : (
          <ListeTel
            liste={vues}
            ligne={(l) => {
              const st = statusInfo(l.status);
              return (
                <LigneTel
                  key={l.id}
                  data-ancien={l.id}
                  nom={l.name || "Sans nom"}
                  etiquette={st?.label ? <EtiquetteTel texte={st.label} hex={couleurTel(st)} /> : undefined}
                  infos={l.city}
                  onOuvrir={() => ouvrirClient(l.id)}
                  depuis={
                    <label className="tel-quand info">
                      Remettre
                      <select value="" disabled={enCours === l.id} onChange={(e) => e.target.value && remettre(l, e.target.value)} aria-label={`Remettre ${l.name} dans Pac Pac`}>
                        <option value="">Remettre dans…</option>
                        {actifs.map((g) => (
                          <option key={g.id} value={g.id}>
                            {nomCourt(g.title)}
                          </option>
                        ))}
                      </select>
                    </label>
                  }
                />
              );
            }}
          />
        )}
      </>
    );

  return (
    <div className={CARTE}>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#eef1f6] p-2">
        <Onglets items={[{ id: "", label: <>Tous <span className="font-medium text-gray-400">{fiches.length}</span></> }, ...archives.map((g) => ({ id: g.id, label: <>{g.title} <span className="font-medium text-gray-400">{compte(g.id)}</span></> }))]} actif={groupe} onChange={setGroupe} />
        <label className="ml-auto flex h-9 w-full items-center gap-2 rounded-lg bg-[#f4f6fa] px-3 sm:w-72">
          <Search size={15} className="shrink-0 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, téléphone, ville" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none max-sm:text-[16px]" />
        </label>
      </div>
      {message && (
        <p role="status" className="border-b border-[#eef1f6] bg-[#f1f5fa] px-4 py-2 text-[13px] font-semibold text-[#1f4b7f]">
          {message}
        </p>
      )}
      {!leads || partiel ? (
        <Charge lignes={5} className="px-4 py-8 text-center text-sm text-gray-500" />
      ) : !vues.length ? (
        <p className="px-4 py-8 text-center text-sm text-gray-500">Aucune fiche ici.</p>
      ) : (
        <ul className="divide-y divide-[#eef1f6]">
          {vues.slice(0, max).map((l) => {
            const st = statusInfo(l.status);
            return (
              <li key={l.id} data-ancien={l.id} className="grid items-center gap-x-4 gap-y-1.5 px-4 py-2 hover:bg-[#f8fafc] md:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.1fr)_5.5rem_12rem]">
                <span className="min-w-0">
                  <NomClient id={l.id} nom={l.name} className="text-[14px] font-semibold text-gray-900" />
                  <span className="block truncate text-[12px] text-gray-500">{l.city || " "}</span>
                </span>
                <span className="text-[13px] text-gray-700">{formatPhone(l.phone)}</span>
                <span className="min-w-0">
                  {st?.label && (
                    <span className="inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[12px] font-semibold text-white" style={{ background: st.hex }}>
                      {st.label}
                    </span>
                  )}
                </span>
                <span className="truncate text-[12.5px] text-gray-500">{groupes.find((g) => g.id === l.group)?.title}</span>
                <span className="hidden text-[12.5px] text-gray-500 md:block" title="Dernière modification">{jour(l.updatedAt)}</span>
                <select
                  value=""
                  disabled={enCours === l.id}
                  onChange={(e) => e.target.value && remettre(l, e.target.value)}
                  aria-label={`Remettre ${l.name} dans Pac Pac`}
                  className="h-9 w-full rounded-lg border border-[#dfe5ee] bg-white px-2 text-[13px] font-semibold text-[#1f4b7f] hover:bg-[#f1f5fa] disabled:opacity-50"
                >
                  <option value="">Remettre dans…</option>
                  {actifs.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
      )}
      {vues.length > max && !partiel && (
        <button type="button" onClick={() => setMax((x) => x + 200)} className="w-full border-t border-[#eef1f6] py-3 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#f8fafc]">
          Afficher plus ({vues.length - max} restantes)
        </button>
      )}
    </div>
  );
}
