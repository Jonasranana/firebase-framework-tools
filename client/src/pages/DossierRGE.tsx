import { useIsMobile } from "@/hooks/use-mobile";
import { chargerFichiers } from "@/lib/demo";
import { useEffect, useMemo, useRef, useState } from "react";
import { aGarde, garder, useGarde } from "@/lib/garde";
import { BarrePage } from "@/components/BarrePage";
import { ChevronDown, Paperclip, CheckCircle2, AlertTriangle } from "lucide-react";
import { crmFirestore } from "@/lib/crmDb";
import { getEspaceProApp } from "@/lib/espacePro";

// ─────────────────────────────────────────────────────────────────────────
// Dossier RGE : les démarches pour qu'IP5 CONSEILS (IP5 Énergie) soit RGE et
// puisse signer les devis aidés au 1er janvier 2027 (décret 2026-774).
// Les cases cochées sont partagées : crm_boards/dossier_rge { etapes: { <id>: { fait, quand, par } } }.
// Réservé à la famille (NEWS_VIEWERS). Claude coche aussi quand une preuve est reçue.
// ─────────────────────────────────────────────────────────────────────────
type Etape = { id: string; titre: string; detail?: string; prioritaire?: boolean; sansFichier?: boolean; enCours?: string };
type Partie = { titre: string; pourquoi: string; etapes: Etape[] };
type Coche = { fait: boolean; quand?: string; par?: string };
type Fichier = { id: string; name: string; url: string; path: string; size?: number; quand?: string; par?: string };
// Vérification par Claude : le bouton pose « demande » ; Claude (session Claude Code de Jonas) lit les fichiers
// lors de ses passages programmés et écrit « ok » ou « probleme » avec un message.
type Verif = { statut: "demande" | "ok" | "probleme"; message?: string; at?: string; par?: string };
// Passages programmés de Claude (heure de Paris) : 8 h 31, 11 h 31, 14 h 31, 17 h 31, 20 h 31.
const PASSAGES = [8 * 60 + 31, 11 * 60 + 31, 14 * 60 + 31, 17 * 60 + 31, 20 * 60 + 31];
function prochainPassage(now = new Date()) {
  const p = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const min = Number(p.find((x) => x.type === "hour")?.value) * 60 + Number(p.find((x) => x.type === "minute")?.value);
  const suivant = PASSAGES.find((t) => t > min);
  const cible = suivant ?? PASSAGES[0] + 24 * 60;
  const dans = cible - min;
  const h = Math.floor((cible % (24 * 60)) / 60), mn = cible % 60;
  const heure = `${h} h ${String(mn).padStart(2, "0")}${suivant === undefined ? " demain" : ""}`;
  const delai = dans < 60 ? `${dans} min` : `${Math.floor(dans / 60)} h${dans % 60 ? ` ${String(dans % 60).padStart(2, "0")}` : ""}`;
  return { heure, delai };
}
const nomSur = (n: string) => n.replace(/[^\w.\- ()àâäçéèêëîïôöùûüÿ]/gi, "_").slice(0, 120);

// Uniquement ce qu'il faut pour la demande de qualification QualiPAC (Qualit'EnR) : les pièces, puis le dépôt.
// Liste établie d'après les exigences habituelles de Qualit'EnR (à confirmer avec eux).
const PARTIES: Partie[] = [
  {
    titre: "Documents de l'entreprise",
    pourquoi: "Au nom d'IP5 CONSEILS.",
    etapes: [
      { id: "kbis-nouveau", titre: "Extrait Kbis de moins de 3 mois, avec l'activité « installation de pompes à chaleur »", detail: "Dès que le greffe de Paris a validé la formalité J00298730235 : infogreffe.fr → 890 293 277 → Extrait Kbis (format numérique).", prioritaire: true, enCours: "Formalité corrigée le 23/11, en attente du greffe de Paris puis de la Chambre de métiers. Pas de réponse depuis : appeler le greffe au 01 86 86 75 75." },
      { id: "assu-decennale", titre: "Attestation d'assurance décennale en cours de validité", detail: "Doit mentionner l'installation de pompes à chaleur dans les activités couvertes.", prioritaire: true },
      { id: "assu-rc", titre: "Attestation d'assurance responsabilité civile professionnelle", detail: "Même assureur, souvent sur le même document." },
      { id: "doc-urssaf", titre: "Attestation de vigilance URSSAF (moins de 6 mois)", detail: "IP5 n'ayant pas de salarié, le site URSSAF ne la délivre pas : il faut une « attestation d'entreprise sans salarié » (3957 ou urssaf.fr → « Je n'ai pas de compte »)." },
      { id: "doc-fiscal", titre: "Attestation de régularité fiscale", detail: "impots.gouv.fr, espace professionnel → Mes services, ou le comptable." },
    ],
  },
  {
    titre: "Documents du référent technique (Loan)",
    pourquoi: "C'est lui qui apporte la qualification à l'entreprise.",
    etapes: [
      { id: "loan-qualipac", titre: "Attestation de réussite à la formation QualiPAC (QCM + épreuve pratique)", detail: "Délivrée par son organisme de formation. Faire confirmer par Qualit'EnR qu'elle est encore acceptée (2021).", prioritaire: true },
      { id: "loan-contrat", titre: "Contrat de travail en CDI de Loan + déclaration d'embauche (DPAE)", detail: "Le référent doit être salarié durablement : un CDD ne serait sans doute pas accepté (avis d'Enzo). CDI avec période d'essai, à voir avec le comptable." },
    ],
  },
  {
    titre: "Formation de Jonas",
    pourquoi: "Pour devenir référent à son tour et ne pas dépendre de Loan.",
    etapes: [
      { id: "jonas-formation", titre: "Formation QualiPAC de Jonas chez Forma Play, du 14 au 18 décembre 2026", detail: "Une fois réussie, l'attestation se met ici : Jonas pourra être déclaré référent." },
    ],
  },
  {
    titre: "Chantiers de référence",
    pourquoi: "Pompes à chaleur installées il y a moins de 4 ans.",
    etapes: [
      { id: "ref-1", titre: "Chantier de référence n° 1", detail: "Facture (ou devis signé) + procès-verbal de réception + 2 ou 3 photos de l'installation." },
      { id: "ref-2", titre: "Chantier de référence n° 2", detail: "Mêmes pièces que pour le n° 1." },
    ],
  },
  {
    titre: "Dépôt du dossier",
    pourquoi: "Sur l'espace pro Qualit'EnR, une fois toutes les pièces réunies.",
    etapes: [
      { id: "qe-compte", titre: "Créer le compte IP5 sur l'espace pro Qualit'EnR", detail: "qualit-enr.org → Espace pro → Créer un compte, au nom d'IP5 CONSEILS.", sansFichier: true },
      { id: "qe-depot", titre: "Remplir la demande QualiPAC, joindre les pièces et déclarer Loan comme référent", detail: "Signer la charte QualiPAC et payer les frais de dossier en ligne.", sansFichier: true },
      { id: "qe-audit", titre: "Audit d'un chantier par Qualit'EnR", detail: "Un auditeur contrôle une installation réalisée.", sansFichier: true },
      { id: "qe-ok", titre: "Qualification QualiPAC (RGE) obtenue", detail: "Mettre le certificat ici : il servira pour les devis et les dossiers d'aides." },
    ],
  },
];

const DEJA: Record<string, Coche> = {};

/** Lu d'avance la première fois. */
export const avance = async () => {
  if (aGarde("rge-etapes")) return;
  const { m, db } = await crmFirestore();
  const d = (await m.getDoc(m.doc(db, "crm_boards", "dossier_rge"))).data() ?? {};
  garder("rge-fichiers", d.fichiers ?? {});
  garder("rge-verifs", d.verifs ?? {});
  garder("rge-etapes", d.etapes ?? {});
};

export default function DossierRGE({ email }: { email: string }) {
  const [coches, setCoches] = useGarde<Record<string, Coche>>("rge-etapes", {});
  const [fichiers, setFichiers] = useGarde<Record<string, Fichier[]>>("rge-fichiers", {});
  const [verifs, setVerifs] = useGarde<Record<string, Verif>>("rge-verifs", {});
  const [envoi, setEnvoi] = useState("");
  const appli = useIsMobile();
  const [vue, setVue] = useState(""); // appli : la seule étape ouverte
  const [etat, setEtat] = useState(aGarde("rge-etapes") ? "" : "Chargement…");
  useEffect(() => {
    let stop: (() => void) | undefined;
    (async () => {
      try {
        const { m, db } = await crmFirestore();
        stop = m.onSnapshot(
          m.doc(db, "crm_boards", "dossier_rge"),
          (snap: any) => {
            setCoches((snap.data()?.etapes as Record<string, Coche>) ?? {});
            setFichiers((snap.data()?.fichiers as Record<string, Fichier[]>) ?? {});
            setVerifs((snap.data()?.verifs as Record<string, Verif>) ?? {});
            setEtat("");
          },
          () => setEtat("Impossible de lire le dossier pour le moment."),
        );
      } catch {
        setEtat("Impossible de lire le dossier pour le moment.");
      }
    })();
    return () => stop?.();
  }, []);

  const toutes = useMemo(() => PARTIES.flatMap((p) => p.etapes), []);
  const c = (id: string): Coche => coches[id] ?? DEJA[id] ?? { fait: false };
  const faites = toutes.filter((e) => c(e.id).fait).length;
  const prochaine = toutes.find((e) => e.prioritaire && !c(e.id).fait) ?? toutes.find((e) => !c(e.id).fait);

  const basculer = async (e: Etape) => {
    const fait = !c(e.id).fait;
    const val: Coche = fait ? { fait, quand: new Date().toLocaleDateString("fr-FR"), par: email } : { fait: false };
    setCoches((x) => ({ ...x, [e.id]: val }));
    try {
      const { m, db } = await crmFirestore();
      await m.setDoc(m.doc(db, "crm_boards", "dossier_rge"), { etapes: { [e.id]: val } }, { merge: true });
    } catch {
      setEtat("La case n'a pas pu être enregistrée. Réessaie.");
    }
  };

  // Relus juste avant d'écrire : jamais à partir de la copie de la dernière fois.
  const fichiersDe = async (id: string): Promise<Fichier[]> => {
    const { m, db } = await crmFirestore();
    return ((await m.getDoc(m.doc(db, "crm_boards", "dossier_rge"))).data()?.fichiers?.[id] as Fichier[] | undefined) ?? [];
  };
  const ajouter = async (e: Etape, list: FileList | null) => {
    if (!list || !list.length) return;
    try {
      const app = await getEspaceProApp();
      const st = await chargerFichiers();
      const { m, db } = await crmFirestore();
      const nouveaux: Fichier[] = [];
      for (const file of Array.from(list)) {
        if (file.size > 50 * 1024 * 1024) {
          setEtat(`« ${file.name} » dépasse 50 Mo.`);
          continue;
        }
        setEnvoi(e.id);
        const path = `crm/rge/${e.id}/${Date.now()}_${nomSur(file.name)}`;
        const ref = st.ref(st.getStorage(app), path);
        await st.uploadBytes(ref, file, { contentType: file.type || undefined });
        const url = await st.getDownloadURL(ref);
        nouveaux.push({ id: `f${Date.now().toString(36)}`, name: file.name, url, path, size: file.size, quand: new Date().toLocaleDateString("fr-FR"), par: email });
      }
      if (nouveaux.length) {
        const liste = [...(await fichiersDe(e.id)), ...nouveaux];
        setFichiers((x) => ({ ...x, [e.id]: liste }));
        // Un fichier ajouté part directement en vérification chez Claude.
        const v: Verif = { statut: "demande", at: new Date().toISOString(), par: email };
        setVerifs((x) => ({ ...x, [e.id]: v }));
        await m.setDoc(m.doc(db, "crm_boards", "dossier_rge"), { fichiers: { [e.id]: liste }, verifs: { [e.id]: v } }, { merge: true });
      }
    } catch {
      setEtat("Le fichier n'a pas pu être envoyé. Réessaie.");
    } finally {
      setEnvoi("");
    }
  };
  const retirer = async (e: Etape, f: Fichier) => {
    if (!confirm(`Retirer « ${f.name} » de cette étape ?`)) return;
    const { m, db } = await crmFirestore();
    const liste = (await fichiersDe(e.id)).filter((x) => x.id !== f.id);
    setFichiers((x) => ({ ...x, [e.id]: liste }));
    await m.setDoc(m.doc(db, "crm_boards", "dossier_rge"), { fichiers: { [e.id]: liste } }, { merge: true });
  };
  const demanderVerif = async (e: Etape) => {
    const v: Verif = { statut: "demande", at: new Date().toISOString(), par: email };
    setVerifs((x) => ({ ...x, [e.id]: v }));
    try {
      const { m, db } = await crmFirestore();
      await m.setDoc(m.doc(db, "crm_boards", "dossier_rge"), { verifs: { [e.id]: v } }, { merge: true });
    } catch {
      setEtat("La demande n'a pas pu être enregistrée. Réessaie.");
    }
  };

  const urgentes = toutes.filter((e) => e.prioritaire && !c(e.id).fait);
  const pct = Math.round((faites / toutes.length) * 100);

  const nomCourt = (par?: string) => (par ? (par.includes("@") ? par.split("@")[0] : par) : "");

  // Une étape = une ligne de tableau : case · étape · fichiers et avis de Claude · action.
  const Ligne = ({ e }: { e: Etape }) => {
    const v = c(e.id);
    const fs = fichiers[e.id] ?? [];
    const vf = verifs[e.id];
    const input = useRef<HTMLInputElement>(null);
    const fini = v.fait && fs.length > 0;
    const plie = appli && vue !== e.id;
    return (
      <div className={`grid grid-cols-[28px_minmax(0,1fr)] md:grid-cols-[28px_minmax(0,1fr)_minmax(0,300px)_150px] gap-x-3 gap-y-2 px-4 py-3 items-start border-b border-[#d9e0ec] last:border-b-0 ${v.fait ? "bg-[#f3faf5]" : "bg-white"} hover:bg-[#f8faff]`}>
        <button
          type="button"
          onClick={() => basculer(e)}
          aria-pressed={v.fait}
          aria-label={`${v.fait ? "Décocher" : "Cocher"} : ${e.titre}`}
          className={`mt-0.5 w-[22px] h-[22px] rounded-md border-2 grid place-items-center text-[13px] font-black text-white transition ${v.fait ? "bg-emerald-600 border-emerald-600" : "bg-white border-gray-300 hover:border-emerald-500"}`}
        >
          {v.fait ? "✓" : ""}
        </button>
        <div className="relative min-w-0" data-etape-rge={e.id}>
          {appli && (
            <button type="button" aria-expanded={!plie} aria-label={`${plie ? "Ouvrir" : "Fermer"} : ${e.titre}`} onClick={() => setVue(plie ? e.id : "")} className="rge-ouvre">
              <ChevronDown size={19} strokeWidth={2.3} className={plie ? "" : "haut"} />
            </button>
          )}
          <p className={`text-[14px] font-semibold leading-snug ${appli ? "pr-8" : ""} ${v.fait ? "text-gray-500" : "text-gray-900"}`}>
            {e.titre}
            {e.prioritaire && !v.fait && <span className="ml-2 align-[1px] text-[10px] font-bold uppercase tracking-wide text-[#c2410c] bg-orange-50 border border-orange-200 rounded px-1.5 py-px">urgent</span>}
          </p>
          {plie ? null : v.fait ? (
            <p className="text-[12px] text-emerald-700 mt-0.5">Fait le {v.quand}{v.par ? ` · ${nomCourt(v.par)}` : ""}</p>
          ) : (
            <>
              {e.detail && <p className="text-[13px] text-gray-500 mt-0.5 leading-relaxed break-words">{e.detail}</p>}
              {e.enCours && <p className="mt-1 inline-block rounded-md bg-amber-50 border border-amber-200 px-2 py-1 text-[12.5px] text-amber-900 leading-snug">⏳ <b>En cours :</b> {e.enCours}</p>}
            </>
          )}
        </div>
        <div className="col-start-2 md:col-start-auto min-w-0 space-y-1">
          {!plie && fs.map((f) => (
            <div key={f.id} className="flex items-center gap-1.5 rounded-md bg-emerald-50 border border-emerald-200 pl-1.5 pr-1 py-1 text-[12.5px] min-w-0">
              <span className="shrink-0 text-emerald-600 font-bold">✓</span>
              <span className={`shrink-0 rounded px-1 text-[9px] font-black text-white ${/\.pdf$/i.test(f.name) ? "bg-[#e2445c]" : "bg-[#579bfc]"}`}>{/\.pdf$/i.test(f.name) ? "PDF" : "IMG"}</span>
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="truncate font-semibold text-emerald-900 hover:underline" title={f.name}>{f.name}</a>
              {!fini && (
                <button type="button" onClick={() => retirer(e, f)} className="shrink-0 text-gray-300 hover:text-red-600" aria-label={`Retirer ${f.name}`}>✕</button>
              )}
            </div>
          ))}
          {vf?.statut === "demande" && (() => {
            const p = prochainPassage();
            return <p className="text-[12px] text-amber-700">⏳ Claude vérifie dans <b>{p.delai}</b> ({p.heure})</p>;
          })()}
          {!plie && vf?.statut === "ok" && <p className="flex items-start gap-1 text-[12px] text-emerald-700"><CheckCircle2 size={13} className="mt-0.5 shrink-0" />Vérifié par Claude{vf.message ? ` : ${vf.message}` : ""}</p>}
          {vf?.statut === "probleme" && <p className="flex items-start gap-1 text-[12px] font-medium text-[#b4321f]"><AlertTriangle size={13} className="mt-0.5 shrink-0" />Claude : {vf.message || "à corriger"}</p>}
          {fs.length === 0 && !v.fait && !e.sansFichier && <p className="hidden md:block text-[12px] text-gray-400">Aucun fichier</p>}
        </div>
        <div className="col-start-2 md:col-start-auto flex md:flex-col md:items-end gap-1.5">
          {!plie && !fini && !e.sansFichier && (
            <>
              <input ref={input} type="file" multiple className="hidden" onChange={(ev) => { ajouter(e, ev.currentTarget.files); ev.currentTarget.value = ""; }} />
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={envoi === e.id}
                title="Le fichier est envoyé à Claude Code pour vérification"
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[12px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
              >
                <Paperclip size={13} /> {envoi === e.id ? "Envoi…" : "Ajouter un fichier"}
              </button>
              <span className="text-[10.5px] text-gray-400 self-center md:self-auto">vérifié par Claude Code</span>
              {fs.length > 0 && vf?.statut !== "demande" && (
                <button type="button" onClick={() => demanderVerif(e)} className="text-[12px] font-semibold text-[#4f46e5] hover:underline">
                  Refaire vérifier
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const EnTete = () => (
    <div className="hidden md:grid grid-cols-[28px_minmax(0,1fr)_minmax(0,300px)_150px] gap-x-3 px-4 py-2.5 bg-gray-50 border-b border-[#e6eaf2] text-[11px] font-semibold uppercase tracking-wide text-gray-500">
      <span />
      <span>Étape</span>
      <span>Fichiers et avis de Claude</span>
      <span className="text-right">Action</span>
    </div>
  );

  return (
    <div dir="ltr" className="w-full space-y-3 text-left">
      <BarrePage className="!mb-0 !gap-3 px-3">
        <span className="shrink-0 text-[13px] font-bold text-gray-900">{pct} % <span className="font-normal text-gray-500">· {faites} / {toutes.length} étapes</span></span>
        <div className="h-1.5 w-32 shrink-0 rounded-full bg-gray-100 overflow-hidden">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        {prochaine && <span className="min-w-0 truncate text-[13px] text-gray-500">Prochaine étape : <b className="font-semibold text-gray-800">{prochaine.titre}</b></span>}
        <span className="ml-auto hidden lg:inline text-[12px] text-gray-400">Ajoutez chaque document sur sa ligne : Claude le vérifie et coche.</span>
      </BarrePage>
      {etat && <p className="text-sm text-gray-500">{etat}</p>}
      <div data-parties="" className="rounded-xl border border-[#e6eaf2] bg-white overflow-hidden">
        <EnTete />
        {PARTIES.map((p, k) => {
          const nb = p.etapes.filter((e) => c(e.id).fait).length;
          const coul = ["#2563eb", "#0891b2", "#7c3aed", "#db2777", "#4f46e5", "#059669"][k % 6];
          return (
            <section key={p.titre}>
              <div className="px-4 py-2.5 border-b border-[#e6eaf2] border-l-4 bg-white flex items-center justify-between gap-3" style={{ borderLeftColor: coul }}>
                <h2 className="text-[13.5px] font-bold text-gray-900 leading-tight min-w-0">
                  {p.titre.replace(/^\d+\.\s*/, "")}
                  <span className="ml-2 font-normal text-gray-500 hidden sm:inline">{p.pourquoi}</span>
                </h2>
                <span className={`shrink-0 text-[12px] font-semibold ${nb === p.etapes.length ? "text-emerald-700" : "text-gray-500"}`}>{nb} / {p.etapes.length}</span>
              </div>
              <div>
                {p.etapes.map((e) => (
                  <Ligne key={e.id} e={e} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
