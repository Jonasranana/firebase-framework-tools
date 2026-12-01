import { useEffect, useMemo, useRef, useState } from "react";
import { crmFirestore } from "@/lib/crmDb";
import { getEspaceProApp } from "@/lib/espacePro";

// ─────────────────────────────────────────────────────────────────────────
// Dossier RGE : les démarches pour qu'IP5 CONSEILS (IP5 Énergie) soit RGE et
// puisse signer les devis aidés au 1er janvier 2027 (décret 2026-774).
// Les cases cochées sont partagées : crm_boards/dossier_rge { etapes: { <id>: { fait, quand, par } } }.
// Réservé à la famille (NEWS_VIEWERS). Claude coche aussi quand une preuve est reçue.
// ─────────────────────────────────────────────────────────────────────────
type Etape = { id: string; titre: string; detail?: string; prioritaire?: boolean };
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

const PARTIES: Partie[] = [
  {
    titre: "1. Kbis : la nouvelle activité « pompes à chaleur »",
    pourquoi: "Sans ça, ni Qualit'EnR ni l'assureur n'acceptent le dossier.",
    etapes: [
      { id: "kbis-decision", titre: "Décision de l'associée unique (ajout de l'activité, code 43.22B)", detail: "Signée par Carole le 5/11/2026, déposée à l'INPI le 6/11." },
      { id: "kbis-annonce", titre: "Annonce légale publiée", detail: "NETPRESSE, commande 783558. Attestation de parution reçue le 5/11, corrigée le 6/11 (boîte contact@)." },
      { id: "kbis-aix", titre: "Formalité établissement validée (J00299204487)", detail: "Validée par le greffe d'Aix-en-Provence le 26/11." },
      { id: "kbis-regul", titre: "Corrections demandées par le greffe de Paris envoyées", detail: "Demande du 14/11 (attestation de parution, date d'effet 05/11, retirer « réalisés par des sous-traitants »). Répondu par Carole le 23/11." },
      { id: "kbis-paris", titre: "Validation par le greffe de Paris (J00298730235)", detail: "Suivi : guichet-unique.inpi.fr, compte de Carole → Suivi des formalités. Si rien le 7/12 : appeler le greffe de Paris au 01 86 86 75 75 avec le n° J00298730235.", prioritaire: true },
      { id: "kbis-cmar", titre: "Validation par la Chambre de métiers (CMAR Île-de-France)", detail: "Étape suivante de la même formalité. Elle peut demander qui a la qualification (diplôme ou 3 ans d'expérience) : garder prêts les justificatifs de Loan.", prioritaire: true },
      { id: "kbis-nouveau", titre: "Nouveau Kbis avec la nouvelle activité", detail: "infogreffe.fr → 890 293 277 → Extrait Kbis, format numérique (environ 2,44 €). Vérifier « Activité(s) exercée(s) »." },
      { id: "kbis-ape", titre: "Code APE passé en 43.22B", detail: "Fait tout seul par l'INSEE. Vérifier mi-décembre sur annuaire-entreprises.data.gouv.fr ; sinon, demande de correction à l'INSEE (gratuit)." },
    ],
  },
  {
    titre: "2. Assurance",
    pourquoi: "La décennale doit couvrir la pose de pompes à chaleur.",
    etapes: [
      { id: "assu-decennale", titre: "Attestation décennale qui couvre l'installation de pompes à chaleur", detail: "Demander à l'assureur ; si l'activité n'y est pas, la faire ajouter. Attestation de l'année en cours.", prioritaire: true },
      { id: "assu-rc", titre: "Attestation responsabilité civile professionnelle", detail: "Même assureur, souvent sur le même document." },
    ],
  },
  {
    titre: "3. Loan, le référent technique",
    pourquoi: "C'est lui qui donne la qualification à l'entreprise.",
    etapes: [
      { id: "loan-qualipac", titre: "Attestation de formation QualiPAC + résultat d'examen", detail: "Loan l'a, sinon son organisme de formation. Vérifier la date.", prioritaire: true },
      { id: "loan-rge", titre: "Ancien certificat RGE ou n° de qualification", detail: "Avec le nom de son ancienne entreprise (annuaire france-renov.gouv.fr)." },
      { id: "loan-diplome", titre: "Diplôme du métier ou preuves de 3 ans d'expérience", detail: "Certificats de travail, fiches de paie, attestation d'ancien employeur. Sert aussi pour la Chambre de métiers." },
      { id: "loan-contrat", titre: "Embauche de Loan (contrat + déclaration d'embauche)", detail: "Seulement après la réponse de Qualit'EnR sur le CDD." },
    ],
  },
  {
    titre: "4. Décider et se renseigner",
    pourquoi: "Deux façons d'être RGE : poser soi-même, ou vendre et faire poser.",
    etapes: [
      { id: "choix-schema", titre: "Choisir : QualiPAC (pose par IP5 avec Loan) ou label « vente et pose en sous-traitance »", detail: "À voir avec Alexis, Loan et Enzo (lequel il a pris)." },
      { id: "mail-qualitenr", titre: "Mail à Qualit'EnR avec les questions", detail: "CDD accepté pour le référent ? Références de chantier pour IP5 ? Délai ? Dossier possible avant le nouveau Kbis ? Brouillon prêt chez Claude, envoi avec le go de Jonas." },
      { id: "enzo", titre: "Appel à Enzo", detail: "Qualification choisie, référent en CDD ou CDI, références fournies, délai, code NAF, organisme de formation." },
    ],
  },
  {
    titre: "5. Le dossier Qualit'EnR",
    pourquoi: "Dépôt en ligne, puis audit d'un chantier.",
    etapes: [
      { id: "doc-urssaf", titre: "Attestation de vigilance URSSAF (moins de 6 mois)", detail: "urssaf.fr (Employeur du secteur privé) ou net-entreprises.fr → Attestations. Ou demander au comptable." },
      { id: "doc-fiscal", titre: "Attestation de régularité fiscale", detail: "impots.gouv.fr, espace professionnel → Mes services. Ou demander au comptable." },
      { id: "doc-references", titre: "Références de chantiers de pompes à chaleur (moins de 4 ans)", detail: "Facture ou devis signé + PV de réception + 2 ou 3 photos par chantier. Question : les factures sont-elles au nom d'IP5 ou du poseur ?" },
      { id: "qe-compte", titre: "Compte IP5 créé sur l'espace pro Qualit'EnR", detail: "qualit-enr.org → Espace pro." },
      { id: "qe-depot", titre: "Dossier déposé, charte signée, frais payés", detail: "Avec le nouveau Kbis, les attestations et Loan déclaré comme référent." },
      { id: "qe-audit", titre: "Audit d'un chantier passé" },
      { id: "qe-ok", titre: "Qualification RGE obtenue" },
    ],
  },
  {
    titre: "6. En attendant et après",
    pourquoi: "Pour ne pas perdre de ventes en janvier.",
    etapes: [
      { id: "planb", titre: "Solution d'attente pour janvier", detail: "Faire signer les devis aidés par une entreprise déjà RGE (votre poseur) tant qu'IP5 ne l'est pas.", prioritaire: true },
      { id: "jonas-formation", titre: "Formation QualiPAC de Jonas (environ 5 jours)", detail: "Pour être déclaré 2e référent avant le départ de Loan : aucun trou, aucune suspension." },
    ],
  },
];

// Ce qui était déjà fait quand la page a été créée (1/12/2026), vérifié sur les documents officiels.
const DEJA: Record<string, Coche> = {
  "kbis-decision": { fait: true, quand: "05/11/2026", par: "vérifié par Claude" },
  "kbis-annonce": { fait: true, quand: "05/11/2026", par: "vérifié par Claude" },
  "kbis-aix": { fait: true, quand: "26/11/2026", par: "vérifié par Claude" },
  "kbis-regul": { fait: true, quand: "23/11/2026", par: "vérifié par Claude" },
};

export default function DossierRGE({ email }: { email: string }) {
  const [coches, setCoches] = useState<Record<string, Coche>>({});
  const [fichiers, setFichiers] = useState<Record<string, Fichier[]>>({});
  const [verifs, setVerifs] = useState<Record<string, Verif>>({});
  const [envoi, setEnvoi] = useState("");
  const [etat, setEtat] = useState("Chargement…");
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

  const ajouter = async (e: Etape, list: FileList | null) => {
    if (!list || !list.length) return;
    try {
      const app = await getEspaceProApp();
      const st = await import("firebase/storage");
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
        const liste = [...(fichiers[e.id] ?? []), ...nouveaux];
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
    const liste = (fichiers[e.id] ?? []).filter((x) => x.id !== f.id);
    setFichiers((x) => ({ ...x, [e.id]: liste }));
    const { m, db } = await crmFirestore();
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
        <div className="min-w-0">
          <p className={`text-[14px] font-semibold leading-snug ${v.fait ? "text-gray-500" : "text-gray-900"}`}>
            {e.titre}
            {e.prioritaire && !v.fait && <span className="ml-2 align-[1px] text-[10px] font-bold uppercase tracking-wide text-[#c2410c] bg-orange-50 border border-orange-200 rounded px-1.5 py-px">urgent</span>}
          </p>
          {v.fait ? (
            <p className="text-[12px] text-emerald-700 mt-0.5">Fait le {v.quand}{v.par ? ` · ${nomCourt(v.par)}` : ""}</p>
          ) : (
            e.detail && <p className="text-[13px] text-gray-500 mt-0.5 leading-relaxed break-words">{e.detail}</p>
          )}
        </div>
        <div className="col-start-2 md:col-start-auto min-w-0 space-y-1">
          {fs.map((f) => (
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
          {vf?.statut === "ok" && <p className="text-[12px] text-emerald-700">✓ Vérifié par Claude{vf.message ? ` : ${vf.message}` : ""}</p>}
          {vf?.statut === "probleme" && <p className="text-[12px] font-medium text-[#b4321f]">⚠ Claude : {vf.message || "à corriger"}</p>}
          {fs.length === 0 && !v.fait && <p className="hidden md:block text-[12px] text-gray-400">Aucun fichier</p>}
        </div>
        <div className="col-start-2 md:col-start-auto flex md:flex-col md:items-end gap-1.5">
          {!fini && (
            <>
              <input ref={input} type="file" multiple className="hidden" onChange={(ev) => { ajouter(e, ev.currentTarget.files); ev.currentTarget.value = ""; }} />
              <button
                type="button"
                onClick={() => input.current?.click()}
                disabled={envoi === e.id}
                title="Le fichier est envoyé à Claude Code pour vérification"
                className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[12px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
              >
                📎 {envoi === e.id ? "Envoi…" : "Ajouter un fichier"}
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
    <div className="hidden md:grid grid-cols-[28px_minmax(0,1fr)_minmax(0,300px)_150px] gap-x-3 px-4 py-2.5 bg-[#1f3a5f] text-[11px] font-semibold uppercase tracking-wide text-white/85">
      <span />
      <span>Étape</span>
      <span>Fichiers et avis de Claude</span>
      <span className="text-right">Action</span>
    </div>
  );

  return (
    <div dir="ltr" className="w-full min-h-full px-3 md:px-6 py-4 md:py-6 space-y-5 text-left bg-[#eef2f8]">
      <div className="rounded-xl border border-[#cfd8e6] bg-white shadow-sm p-4 md:p-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,420px)] md:items-center">
        <div className="min-w-0">
          <h1 className="text-xl md:text-2xl font-extrabold tracking-tight text-gray-900">Dossier RGE</h1>
          <p className="text-[13px] md:text-sm text-gray-500 mt-1">Les démarches pour qu'IP5 puisse signer les devis avec aides au 1er janvier. Cochez une étape quand elle est faite, ou ajoutez le document : Claude le vérifie.</p>
        </div>
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-bold text-gray-900"><span className="text-2xl font-extrabold text-emerald-700">{pct} %</span> terminé</span>
            <span className="text-gray-500">{faites} / {toutes.length} étapes</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.max(pct, 2)}%` }} />
          </div>
          {prochaine && <p className="mt-2 text-[13px] text-gray-600 truncate">Prochaine étape : <b className="text-gray-900">{prochaine.titre}</b></p>}
        </div>
      </div>
      {etat && <p className="text-sm text-gray-500">{etat}</p>}
      <div className="rounded-xl border border-[#cfd8e6] bg-white overflow-hidden shadow-sm">
        <EnTete />
        {urgentes.length > 0 && (
          <section>
            <h2 className="px-4 py-2.5 bg-[#fff1e8] border-b border-[#f6cdb3] border-l-4 border-l-[#ea580c] text-[13px] font-bold text-[#c2410c]">🔥 À faire en priorité · {urgentes.length}</h2>
            <div>
              {urgentes.map((e) => (
                <Ligne key={e.id} e={e} />
              ))}
            </div>
          </section>
        )}
        {PARTIES.map((p, k) => {
          const nb = p.etapes.filter((e) => c(e.id).fait).length;
          const coul = ["#2563eb", "#0891b2", "#7c3aed", "#db2777", "#4f46e5", "#059669"][k % 6];
          return (
            <section key={p.titre}>
              <div className="px-4 py-2.5 border-y border-[#cfd8e6] border-l-4 flex items-center justify-between gap-3" style={{ borderLeftColor: coul, background: `color-mix(in srgb, ${coul} 9%, white)` }}>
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
