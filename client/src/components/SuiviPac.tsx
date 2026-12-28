import { ouvrirClient } from "@/lib/ficheClient";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ExternalLink, FileUp, MessageSquare, Search } from "lucide-react";
import { BarrePage, TexteBarre, ongletClasse } from "@/components/BarrePage";
import FeuilleBas from "@/components/FeuilleBas";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { BoutonAppel, EtiquetteTel, LigneTel, ListeTel } from "@/components/appli/Morceaux";
import { BoutonChercher } from "@/components/appli/Chercher";
import { teinte } from "@/lib/etiquetteTel";
import { quandAppeler } from "@/lib/fileAppel";
import { retourMenu } from "@/lib/telephone";
import { useIsMobile } from "@/hooks/use-mobile";
import { crmFirestore } from "@/lib/crmDb";
import { useLeads } from "@/lib/crmStore";
import BrandLoader from "@/components/BrandLoader";
import { aGarde, useGarde } from "@/lib/garde";
import { makeMatcher } from "@/lib/suiviPraimy";
import { lireClasseur } from "@/lib/tourneesLoan";
import { ETAPES_SUIVI, depuisClasseur, etapeInfo, euros, fusionner, joursDepuis, type DossierSuivi, type EtapeSuivi } from "@/lib/suiviPac";

const aujourdhui = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

// ─────────────────────────────────────────────────────────────────────────
// « Suivi des poses » (page Dossiers PRAIMY) : le Kanban PAC d'Alexis dans le CRM.
// Une colonne par étape, une carte par client ; glisser une carte (ordinateur) ou
// choisir l'étape (téléphone) l'enregistre pour toute l'équipe (crm_boards/suivi_pac).
// ─────────────────────────────────────────────────────────────────────────
const DOC = ["crm_boards", "suivi_pac"] as const;

export default function SuiviPac({ email, entete, voirMarges }: { email: string; entete?: ReactNode; voirMarges: boolean }) {
  const { data: leads } = useLeads();
  const trouver = useMemo(() => makeMatcher(leads ?? []), [leads]);
  const [dossiers, setDossiers] = useGarde<DossierSuivi[]>("suivi-poses", []);
  const [charge, setCharge] = useState(aGarde("suivi-poses"));
  const [info, setInfo] = useState("");
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [survol, setSurvol] = useState<EtapeSuivi | null>(null);
  const [noteOuverte, setNoteOuverte] = useState("");
  // Les installés sont repliés par défaut : les 6 étapes en cours tiennent sur l'écran, menu ouvert.
  const [voirInstalles, setVoirInstalles] = useState(false);
  const lu = useRef(false); // liste à jour reçue : avant, on montre celle de la dernière fois sans rien enregistrer
  const fichier = useRef<HTMLInputElement>(null);
  const glisse = useRef("");

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let fini = false;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        unsub = m.onSnapshot(
          m.doc(db, ...DOC),
          (s) => {
            if (fini) return;
            lu.current = true;
            setDossiers((s.data()?.dossiers as DossierSuivi[]) ?? []);
            setCharge(true);
          },
          () => !fini && setCharge(true),
        );
      } catch {
        setCharge(true);
      }
    })();
    return () => {
      fini = true;
      unsub?.();
    };
  }, []);

  const enregistrer = async (liste: DossierSuivi[], extra: Record<string, unknown> = {}) => {
    if (!lu.current) return setErr("La liste n'est pas encore à jour. Réessayez dans un instant.");
    setDossiers(liste);
    try {
      const { m, db } = await crmFirestore();
      await m.setDoc(m.doc(db, ...DOC), { dossiers: liste, updatedAt: m.serverTimestamp(), updatedBy: email, ...extra }, { merge: true });
      setErr("");
    } catch (e) {
      console.error(e);
      setErr("Impossible d'enregistrer. Vérifiez la connexion et réessayez.");
    }
  };

  const importer = async (f: File) => {
    setInfo("");
    setErr("");
    try {
      const { dossiers: nouveaux, doublons } = depuisClasseur(await lireClasseur(f));
      if (!nouveaux.length) return setErr("Aucun dossier trouvé dans ce fichier (il faut une colonne « Référence » avec des IC-…).");
      await enregistrer(fusionner(dossiers, nouveaux), { importeLe: new Date().toISOString(), importePar: email });
      setInfo(`${nouveaux.length} dossiers importés${doublons ? ` (${doublons} en double, gardé une seule fois)` : ""}.`);
    } catch (e: any) {
      setErr(e?.message || "Fichier illisible.");
    }
  };

  const changer = (ref: string, maj: Partial<DossierSuivi>) =>
    enregistrer(dossiers.map((d) => (d.ref === ref ? { ...d, ...maj, modifie: true, majLe: new Date().toISOString(), majPar: email } : d)));

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? dossiers.filter((d) => `${d.nom} ${d.ville} ${d.cp} ${d.ref}`.toLowerCase().includes(t)) : dossiers;
  }, [dossiers, q]);

  // Une étape sans dossier n'a pas de colonne (on y envoie un client avec le choix d'étape de la carte).
  const colonnes = ETAPES_SUIVI.filter((e) => visibles.some((d) => d.etape === e.cle) && (e.cle !== "installe" || voirInstalles)).map((e) => {
    const cartes = visibles.filter((d) => d.etape === e.cle).sort((a, b) => a.nom.localeCompare(b.nom));
    return { ...e, cartes, cee: cartes.reduce((s, d) => s + (d.cee ?? 0), 0), marge: cartes.reduce((s, d) => s + (d.marge ?? 0), 0) };
  });
  const enCours = dossiers.filter((d) => d.etape !== "installe").length;
  const margeEnCours = dossiers.filter((d) => d.etape !== "installe").reduce((s, d) => s + (d.marge ?? 0), 0);

  const carte = (d: DossierSuivi) => {
    const fiche = trouver(d.ref, d.nom);
    const e = etapeInfo(d.etape);
    const details = [d.surface ? `${d.surface.toLocaleString("fr-FR")} m²` : "", d.puissance ? `${d.puissance.toLocaleString("fr-FR")} kW` : "", d.materiel].filter(Boolean).join(" · ");
    return (
      <div
        key={d.ref}
        draggable
        onDragStart={(ev) => {
          glisse.current = d.ref;
          ev.dataTransfer.effectAllowed = "move";
        }}
        className="rounded-lg border border-[#e6eaf2] bg-white p-3 text-[13px] shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-gray-900">{d.nom || d.ref}</p>
            <p className="truncate text-[12px] text-gray-500">
              {d.ville} {d.cp && `(${d.cp})`}
            </p>
          </div>
          {fiche && (
            <button type="button" onClick={() => ouvrirClient(fiche.id)} title="Ouvrir la fiche" className="shrink-0 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8]">
              Fiche <ExternalLink size={11} />
            </button>
          )}
        </div>
        {details && <p className="mt-1.5 text-[12px] text-gray-600">{details}</p>}
        <p className="mt-1 text-[12px] text-gray-600">
          Prime CEE <span className="font-semibold text-gray-800">{euros(d.cee)}</span>
          {voirMarges && (d.paye ? (
            <span className="ml-2 rounded bg-green-50 px-1.5 py-0.5 text-[11px] font-semibold text-green-700">Payé</span>
          ) : (
            <>
              {" · "}Marge <span className={`font-semibold ${d.marge != null && d.marge < 0 ? "text-red-600" : "text-gray-800"}`}>{euros(d.marge)}</span>
            </>
          ))}
        </p>
        {d.etape !== "installe" && (() => {
          const j = joursDepuis(d.derniereAction ?? "");
          const vieux = j !== null && j > 14;
          return (
            <div className="relative mt-1">
              <button
                type="button"
                onClick={(ev) => {
                  const i = ev.currentTarget.nextElementSibling as HTMLInputElement | null;
                  try {
                    i?.showPicker();
                  } catch {
                    i?.focus();
                  }
                }}
                title="Changer la date de la dernière action"
                className={`rounded px-0.5 text-left text-[12px] hover:bg-gray-100 ${!d.derniereAction ? "text-gray-400" : vieux ? "text-[#c2410c]" : "text-gray-600"}`}
              >
                Dernière action :{" "}
                <span className="font-semibold">{d.derniereAction ? new Date(`${d.derniereAction}T12:00:00`).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) : "à renseigner"}</span>
                {vieux && ` (${j} j)`}
              </button>
              <input
                type="date"
                tabIndex={-1}
                aria-label="Date de la dernière action"
                value={d.derniereAction ?? ""}
                onChange={(ev) => changer(d.ref, { derniereAction: ev.target.value })}
                className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
              />
            </div>
          );
        })()}
        {(d.note || (d.etape === "autre" && d.commentaire)) && <p className="mt-1.5 rounded-md bg-[#f6f8fb] px-2 py-1 text-[12px] text-gray-700">{d.note || d.commentaire}</p>}
        {noteOuverte === d.ref && (
          <textarea
            autoFocus
            defaultValue={d.note ?? ""}
            placeholder="Une note pour l'équipe…"
            onBlur={(ev) => {
              setNoteOuverte("");
              if (ev.target.value.trim() !== (d.note ?? "")) changer(d.ref, { note: ev.target.value.trim() });
            }}
            className="mt-2 w-full rounded-md border border-[#e6eaf2] p-2 text-[12px] outline-none focus:border-[#1f4b7f]"
            rows={2}
          />
        )}
        <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-400">
          <span>{d.ref}</span>
          {(d.zone || d.profil) && <span className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-600">{[d.zone, d.profil].filter(Boolean).join(" · ")}</span>}
        </p>
        <div className="mt-2 flex items-center gap-1.5 border-t border-[#f0f2f6] pt-2 text-[11px] text-gray-400">
          <button onClick={() => setNoteOuverte(noteOuverte === d.ref ? "" : d.ref)} title="Ajouter une note" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <MessageSquare size={13} />
          </button>
          <select
            value={d.etape}
            onChange={(ev) => changer(d.ref, { etape: ev.target.value as EtapeSuivi, derniereAction: aujourdhui() })}
            aria-label="Étape"
            className="ml-auto max-w-[130px] rounded border border-[#e6eaf2] bg-white px-1 py-0.5 text-[11px] text-gray-700"
            style={{ borderLeft: `3px solid ${e.couleur}` }}
          >
            {ETAPES_SUIVI.map((x) => (
              <option key={x.cle} value={x.cle}>
                {x.court}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  // Appli : un onglet par étape ; un client touché ouvre sa carte en bas de l'écran.
  const tel = useIsMobile();
  const [ouvert, setOuvert] = useState("");
  const [page, setPage] = useState("");
  if (tel) {
    const choisi = dossiers.find((d) => d.ref === ouvert);
    const fiche = choisi && trouver(choisi.ref, choisi.nom);
    const ligne = (d: DossierSuivi) => {
      const e = etapeInfo(d.etape);
      const j = d.etape === "installe" ? null : joursDepuis(d.derniereAction ?? "");
      const lead = trouver(d.ref, d.nom);
      return (
        <LigneTel
          key={d.ref}
          nom={d.nom || d.ref}
          etiquette={<EtiquetteTel texte={e.court} hex={e.couleur} />}
          infos={[d.ville, j && j > 0 ? `${j} j` : ""].filter(Boolean).join(", ")}
          texte={d.note || undefined}
          droite={lead ? <BoutonAppel a={quandAppeler(lead)} /> : undefined}
          aller="Dossier"
          onOuvrir={() => setOuvert(d.ref)}
        />
      );
    };
    const pied = (
      <>
        {(info || err) && <p className={`tel-aide ${err ? "rouge" : ""}`}>{err || info}</p>}
        <button type="button" onClick={() => fichier.current?.click()} className="tel-rang" style={{ marginTop: 14 }}>
          <FileUp size={22} strokeWidth={1.9} />
          <span>{dossiers.length ? "Mettre à jour avec le fichier Excel" : "Importer le fichier Kanban"}</span>
        </button>
      </>
    );
    const etapes: PageTel[] = ETAPES_SUIVI.map((e) => ({ e, l: dossiers.filter((d) => d.etape === e.cle).sort((a, b) => a.nom.localeCompare(b.nom)) }))
      .filter((x) => x.l.length)
      .map(({ e, l }) => ({
        k: e.cle,
        t: e.court,
        n: l.length,
        contenu: () => (
          <>
            <ListeTel liste={l} ligne={ligne} />
            {pied}
          </>
        ),
      }));
    const pages: PageTel[] = etapes.length ? etapes : [{ k: "vide", t: "Poses", contenu: () => (charge ? <><p className="tel-rien">Aucun dossier.</p>{pied}</> : <BrandLoader />) }];
    const details: [string, string][] = choisi
      ? ([
          ["Prime CEE", euros(choisi.cee)],
          voirMarges && (choisi.paye ? ["Marge", "Payé"] : ["Marge", euros(choisi.marge)]),
          ["Matériel", choisi.materiel],
          ["Surface", choisi.surface ? `${choisi.surface.toLocaleString("fr-FR")} m²` : ""],
          ["Puissance", choisi.puissance ? `${choisi.puissance.toLocaleString("fr-FR")} kW` : ""],
          ["Zone et profil", [choisi.zone, choisi.profil].filter(Boolean).join(", ")],
        ].filter((x) => x && x[1]) as [string, string][])
      : [];
    return (
      <>
        <PagesTel
          nom="Suivi des poses"
          titre={entete}
          onRetour={retourMenu}
          droite={<BoutonChercher email={email} ici={{ titre: "Suivi des poses", trouver: (t) => dossiers.filter((d) => `${d.nom} ${d.ville} ${d.cp} ${d.ref}`.toLowerCase().includes(t.toLowerCase())).slice(0, 12).map(ligne) }} />}
          pages={pages}
          page={pages.some((p) => p.k === page) ? page : pages[0].k}
          onPage={setPage}
        />
        <input ref={fichier} type="file" accept=".xlsx" className="hidden" onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])} />
        {choisi && (
          <FeuilleBas titre={choisi.nom || choisi.ref} sousTitre={[choisi.ville, choisi.ref].filter(Boolean).join(", ")} onFermer={() => setOuvert("")}>
            <div className="tel-nuage">
              {ETAPES_SUIVI.map((x) => (
                <button key={x.cle} type="button" aria-pressed={x.cle === choisi.etape} onClick={() => x.cle !== choisi.etape && void changer(choisi.ref, { etape: x.cle, derniereAction: aujourdhui() })} className="tel-et m" style={teinte(x.couleur)}>
                  {x.cle === choisi.etape && <Check size={17} strokeWidth={3} className="shrink-0" />}
                  <span>{x.court}</span>
                </button>
              ))}
            </div>
            <dl className="tel-infos">
              {details.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <label className="tel-champ date">
              <span>Dernière action</span>
              <b className={choisi.derniereAction ? "" : "vide"}>{choisi.derniereAction ? new Date(`${choisi.derniereAction}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "long" }) : "Choisir"}</b>
              <input type="date" value={choisi.derniereAction ?? ""} onChange={(ev) => void changer(choisi.ref, { derniereAction: ev.target.value })} />
            </label>
            <label className="tel-champ">
              <span>Note pour l'équipe</span>
              <textarea key={choisi.ref} rows={2} defaultValue={choisi.note ?? ""} placeholder={choisi.commentaire} onBlur={(ev) => ev.target.value.trim() !== (choisi.note ?? "") && void changer(choisi.ref, { note: ev.target.value.trim() })} />
            </label>
            {fiche && (
              <button type="button" onClick={() => (setOuvert(""), ouvrirClient(fiche.id))} className="tel-gros">
                Ouvrir la fiche
              </button>
            )}
          </FeuilleBas>
        )}
      </>
    );
  }

  return (
    <div className="space-y-2">
      <BarrePage className="!mb-0 flex-nowrap overflow-x-auto no-scrollbar">
        {entete}
        {dossiers.length > 0 && (
          <span className="hidden xl:contents">
          <TexteBarre>
            {enCours} en cours · {dossiers.length - enCours} installés{voirMarges ? ` · marge en cours ${euros(margeEnCours)}` : ""}
          </TexteBarre>
          </span>
        )}
        {dossiers.length > 0 && (
          <button onClick={() => setVoirInstalles((v) => !v)} className={ongletClasse(voirInstalles)} title="Afficher ou cacher la colonne des clients déjà installés">
            <span className="h-2 w-2 rounded-full bg-[#16a34a]" /> Installés <span className="text-[11px] font-bold text-gray-400">{dossiers.length - enCours}</span>
          </button>
        )}
        <div className="relative ml-auto shrink-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Client, ville ou référence…" className="w-56 rounded-full border-2 border-[#e6eaf2] bg-white py-1.5 pl-9 pr-3 text-sm outline-none focus:border-[#1f4b7f]" />
        </div>
        <input ref={fichier} type="file" accept=".xlsx" className="hidden" onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])} />
        <button
          onClick={() => fichier.current?.click()}
          title="Le fichier Kanban PAC (.xlsx) : les étapes et notes changées ici sont gardées"
          className={dossiers.length ? "shrink-0 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8]" : "shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#f97316] px-3 py-1.5 text-[13px] font-semibold text-white shadow-sm hover:bg-[#ea580c]"}
        >
          <FileUp size={14} /> {dossiers.length ? "Mettre à jour avec le fichier" : "Importer le fichier Kanban"}
        </button>
      </BarrePage>

      {(info || err) && <p className={`rounded-lg px-3 py-2 text-sm ${err ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>{err || info}</p>}

      {!charge ? (
        <p className="py-16 text-center text-sm text-gray-500">Chargement…</p>
      ) : !dossiers.length ? (
        <div className="rounded-xl border border-dashed border-[#d5dbe6] bg-white px-6 py-16 text-center">
          <p className="text-lg font-bold text-gray-800">Importez le fichier « Kanban PAC »</p>
          <p className="mx-auto mt-1 max-w-xl text-sm text-gray-500">
            Les dossiers bien avancés (feuilles « Dossiers » et « Installé ») s'affichent ici par étape : signature, pré-visite, pose… Ensuite, on fait avancer chaque client ici, pour toute l'équipe.
          </p>
        </div>
      ) : (
        <div className="lg:grid lg:gap-2 xl:gap-3 lg:overflow-x-auto lg:pb-2 space-y-4 lg:space-y-0" style={{ gridTemplateColumns: `repeat(${colonnes.length}, minmax(150px, 1fr))` }}>
          {colonnes.map((c) => (
            <section
              key={c.cle}
              onDragOver={(ev) => {
                ev.preventDefault();
                setSurvol(c.cle);
              }}
              onDragLeave={() => setSurvol((s) => (s === c.cle ? null : s))}
              onDrop={(ev) => {
                ev.preventDefault();
                setSurvol(null);
                const ref = glisse.current;
                glisse.current = "";
                const d = dossiers.find((x) => x.ref === ref);
                if (d && d.etape !== c.cle) changer(ref, { etape: c.cle, derniereAction: aujourdhui() });
              }}
              className={`min-w-0 rounded-xl p-2 transition-colors ${survol === c.cle ? "bg-[#e3ecf8]" : "bg-[#f3f5f9]"}`}
            >
              <header className="px-1.5 pb-2 pt-1">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.couleur }} />
                  <h3 className="text-[13px] font-semibold leading-tight text-gray-800">{c.titre}</h3>
                  <span className="ml-auto text-[12px] font-semibold text-gray-400">{c.cartes.length}</span>
                </div>
                {c.cartes.length > 0 && (
                  <p className="mt-0.5 pl-4 text-[11px] text-gray-500">
                    CEE {euros(c.cee)}
                    {voirMarges && c.marge ? ` · marge ${euros(c.marge)}` : ""}
                  </p>
                )}
              </header>
              <div className="space-y-2">
                {c.cartes.map(carte)}
                {!c.cartes.length && <p className="rounded-lg border border-dashed border-[#d5dbe6] px-2 py-4 text-center text-[12px] text-gray-400">Aucun dossier</p>}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
