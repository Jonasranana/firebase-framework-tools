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

  const Pieces = ({ e }: { e: Etape }) => {
    const fs = fichiers[e.id] ?? [];
    const vf = verifs[e.id];
    const input = useRef<HTMLInputElement>(null);
    return (
      <div className="mt-2 space-y-1.5">
        {fs.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {fs.map((f) => (
              <li key={f.id} className="inline-flex items-center gap-1 rounded-lg bg-white border border-gray-200 pl-2 pr-1 py-1 text-[13px] max-w-full">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1f4b7f] hover:underline truncate max-w-[220px]" title={f.name}>
                  📎 {f.name}
                </a>
                <button type="button" onClick={() => retirer(e, f)} className="text-gray-400 hover:text-red-600 px-1" aria-label={`Retirer ${f.name}`}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} type="file" multiple className="hidden" onChange={(ev) => { ajouter(e, ev.currentTarget.files); ev.currentTarget.value = ""; }} />
          {!(c(e.id).fait && fs.length > 0) && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={envoi === e.id}
            className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] pl-2.5 pr-4 py-2 text-left text-white shadow-md shadow-indigo-500/25 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-60"
          >
            <span className="w-8 h-8 shrink-0 rounded-lg bg-white/20 grid place-items-center text-lg">📎</span>
            <span className="leading-tight">
              <span className="block text-[14px] font-bold">{envoi === e.id ? "Envoi en cours…" : fs.length ? "Ajouter un autre fichier" : "Ajouter un fichier"}</span>
              <span className="block text-[12px] font-medium text-indigo-100">pour vérification par Claude Code</span>
            </span>
          </button>
          )}
          {fs.length > 0 && vf?.statut !== "demande" && !c(e.id).fait && (
            <button type="button" onClick={() => demanderVerif(e)} className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#4f46e5] px-3 py-2 text-[13px] font-bold text-[#4f46e5] hover:bg-indigo-50">
              🔍 {vf ? "Refaire vérifier par Claude" : "Faire vérifier par Claude"}
            </button>
          )}
        </div>
        {vf?.statut === "demande" && (() => {
          const p = prochainPassage();
          return (
            <p className="text-[13px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              ⏳ Envoyé à Claude : il vérifie dans <b>{p.delai}</b> (passage de {p.heure}).
            </p>
          );
        })()}
        {vf?.statut === "ok" && <p className="text-[13px] font-semibold text-emerald-700">✅ Vérifié par Claude{vf.message ? ` : ${vf.message}` : ""}</p>}
        {vf?.statut === "probleme" && <p className="text-[13px] font-semibold text-[#b4321f]">⚠️ Claude : {vf.message || "à corriger"}</p>}
      </div>
    );
  };

  const Ligne = ({ e }: { e: Etape }) => {
    const v = c(e.id);
    return (
      <div className={`flex items-start gap-3 px-4 py-3 ${v.fait ? "bg-emerald-50/60" : ""}`}>
        <button
          type="button"
          onClick={() => basculer(e)}
          aria-pressed={v.fait}
          aria-label={`${v.fait ? "Décocher" : "Cocher"} : ${e.titre}`}
          className={`mt-0.5 w-9 h-9 shrink-0 rounded-xl border-2 grid place-items-center text-lg font-black text-white transition ${v.fait ? "bg-emerald-600 border-emerald-600" : "bg-white border-gray-300 hover:border-emerald-500"}`}
        >
          {v.fait ? "✓" : ""}
        </button>
        <div className="min-w-0 flex-1">
          <p className={`text-[15px] md:text-base font-semibold leading-snug ${v.fait ? "text-gray-500" : "text-gray-900"}`}>
            {e.titre}
            {e.prioritaire && !v.fait && <span className="ml-2 align-middle text-[11px] font-bold text-white bg-[#e5533d] rounded-full px-2 py-0.5">urgent</span>}
          </p>
          {v.fait ? (
            <p className="text-xs font-semibold text-emerald-700 mt-0.5">
              ✓ Fait le {v.quand}
              {v.par ? ` · ${v.par.includes("@") ? v.par.split("@")[0] : v.par}` : ""}
            </p>
          ) : (
            e.detail && <p className="text-sm md:text-[15px] text-gray-600 mt-1 leading-relaxed break-words">{e.detail}</p>
          )}
          <Pieces e={e} />
        </div>
      </div>
    );
  };

  return (
    <div dir="ltr" className="w-full px-3 md:px-8 py-5 md:py-8 space-y-6 text-left">
      <div className="rounded-2xl bg-[#00463c] text-white p-5 md:p-8 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Dossier RGE</h1>
          <p className="text-[15px] md:text-lg text-emerald-100 mt-2 leading-snug">
            Pour qu'IP5 puisse signer les devis avec aides au 1er janvier. Cochez une étape quand elle est faite : tout le monde le voit.
          </p>
        </div>
        <div>
          <div className="flex items-end justify-between gap-3">
            <span className="text-5xl md:text-6xl font-black leading-none">{pct} %</span>
            <span className="text-sm md:text-base font-semibold text-emerald-100">{faites} sur {toutes.length} faites</span>
          </div>
          <div className="mt-3 h-4 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full rounded-full bg-lime-300 transition-all" style={{ width: `${Math.max(pct, 3)}%` }} />
          </div>
          {prochaine && (
            <p className="mt-3 text-[15px] md:text-base">
              Prochaine étape : <b className="text-lime-200">{prochaine.titre}</b>
            </p>
          )}
        </div>
      </div>
      {etat && <p className="text-sm text-gray-500">{etat}</p>}
      {urgentes.length > 0 && (
        <section className="rounded-2xl border-2 border-[#ffb4a6] bg-[#fff6f4] overflow-hidden">
          <h2 className="px-4 pt-4 pb-1 text-lg md:text-xl font-black text-[#b4321f]">🔥 À faire en priorité ({urgentes.length})</h2>
          <div className="divide-y divide-[#ffd9d1]">
            {urgentes.map((e) => (
              <Ligne key={e.id} e={e} />
            ))}
          </div>
        </section>
      )}
      <div className="grid gap-5 xl:grid-cols-2 items-start">
        {PARTIES.map((p) => {
          const nb = p.etapes.filter((e) => c(e.id).fait).length;
          return (
            <section key={p.titre} className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
              <div className="px-4 pt-4 pb-3 border-b border-gray-100 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg md:text-xl font-black text-gray-900 leading-tight">{p.titre}</h2>
                  <p className="text-sm text-gray-500 mt-0.5">{p.pourquoi}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold ${nb === p.etapes.length ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-700"}`}>
                  {nb}/{p.etapes.length}
                </span>
              </div>
              <div className="divide-y divide-gray-100">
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
