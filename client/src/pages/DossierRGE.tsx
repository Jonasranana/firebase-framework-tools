import { useEffect, useMemo, useState } from "react";
import { crmFirestore } from "@/lib/crmDb";

// ─────────────────────────────────────────────────────────────────────────
// Dossier RGE : les démarches pour qu'IP5 CONSEILS (IP5 Énergie) soit RGE et
// puisse signer les devis aidés au 1er janvier 2027 (décret 2026-774).
// Les cases cochées sont partagées : crm_boards/dossier_rge { etapes: { <id>: { fait, quand, par } } }.
// Réservé à la famille (NEWS_VIEWERS). Claude coche aussi quand une preuve est reçue.
// ─────────────────────────────────────────────────────────────────────────
type Etape = { id: string; titre: string; detail?: string; prioritaire?: boolean };
type Partie = { titre: string; pourquoi: string; etapes: Etape[] };
type Coche = { fait: boolean; quand?: string; par?: string };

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

  return (
    <div dir="ltr" className="max-w-4xl mx-auto px-4 py-6 space-y-6 text-left">
      <div className="rounded-2xl bg-[#00463c] text-white p-5 md:p-6">
        <h1 className="text-2xl md:text-3xl font-black tracking-tight">Dossier RGE</h1>
        <p className="text-sm text-emerald-100 mt-1 max-w-2xl">
          Les démarches pour qu'IP5 CONSEILS (IP5 Énergie) soit RGE et puisse signer les devis avec aides au 1er janvier. Cochez une étape quand elle est faite : tout le monde le voit.
        </p>
        <div className="mt-4 flex items-center gap-4 flex-wrap">
          <span className="text-4xl font-black">{Math.round((faites / toutes.length) * 100)} %</span>
          <div className="flex gap-1 flex-wrap flex-1">
            {toutes.map((e) => (
              <span
                key={e.id}
                title={e.titre}
                className={`w-4 h-4 rounded ${c(e.id).fait ? "bg-lime-200" : "bg-white/20"} ${e.prioritaire && !c(e.id).fait ? "ring-2 ring-[#ff6f59]" : ""}`}
              />
            ))}
          </div>
        </div>
        <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold">
          {prochaine ? (
            <>Prochaine étape : <span className="text-lime-200">{prochaine.titre}</span> · {faites} sur {toutes.length} faites</>
          ) : (
            "Tout est fait. Bravo !"
          )}
        </p>
      </div>
      {etat && <p className="text-sm text-gray-500">{etat}</p>}
      {PARTIES.map((p) => (
        <section key={p.titre}>
          <h2 className="text-lg font-black text-gray-900">{p.titre}</h2>
          <p className="text-sm text-gray-500 mb-2">{p.pourquoi}</p>
          <div className="space-y-2">
            {p.etapes.map((e) => {
              const v = c(e.id);
              return (
                <div
                  key={e.id}
                  className={`flex gap-3 rounded-xl border p-3 ${v.fait ? "bg-lime-50 border-lime-200" : "bg-white border-gray-200"} ${e.prioritaire && !v.fait ? "border-l-4 border-l-[#ff6f59]" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => basculer(e)}
                    aria-pressed={v.fait}
                    aria-label={`${v.fait ? "Décocher" : "Cocher"} : ${e.titre}`}
                    className={`w-8 h-8 shrink-0 rounded-lg border-2 grid place-items-center text-white font-black ${v.fait ? "bg-emerald-600 border-emerald-600" : "border-gray-400 bg-white"}`}
                  >
                    {v.fait ? "✓" : ""}
                  </button>
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 leading-snug">
                      {e.titre}
                      {e.prioritaire && !v.fait && <span className="ml-2 text-xs font-bold text-[#e5533d] bg-red-50 rounded-full px-2 py-0.5">prioritaire</span>}
                    </p>
                    {e.detail && <p className="text-sm text-gray-600 mt-0.5 break-words">{e.detail}</p>}
                    {v.fait && v.quand && (
                      <p className="text-xs font-semibold text-emerald-700 mt-1">
                        Fait le {v.quand}
                        {v.par ? ` · ${v.par.includes("@") ? v.par.split("@")[0] : v.par}` : ""}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
