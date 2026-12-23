// Page « Terrain » (demande de Jonas du 23/12, « elle est très vide ») : en haut, comment faire
// sur le CRM en 4 gestes ; en bas, le chantier du début à la fin, en 8 étapes chiffrées. Les
// étapes qui ont un formulaire l'ouvrent d'un clic. Caché pendant qu'un formulaire est rempli.
import { Camera, ClipboardCheck, ClipboardList, FileCheck2, Hammer, PlugZap, Power, Search, Send, ShieldCheck, Wind, Wrench, type LucideIcon } from "lucide-react";
import { CARTE } from "@/components/BarrePage";

const GESTES: { I: LucideIcon; t: string; d: string }[] = [
  { I: ClipboardList, t: "Choisir le formulaire", d: "Pré-visite, PV de pose… dans la barre du haut." },
  { I: Search, t: "Taper le nom du client", d: "Dès la 1re lettre. Pas dans le CRM ? Touche Entrée." },
  { I: Camera, t: "Remplir et prendre les photos", d: "Sur le téléphone, puis la signature au doigt." },
  { I: Send, t: "Envoyer", d: "Le PDF et les photos se rangent dans la fiche." },
];

type Etape = { I: LucideIcon; t: string; quand: string; points: string[]; form?: string; bouton?: string; teinte: string };
const ETAPES: Etape[] = [
  { I: Search, t: "La pré-visite", quand: "Avant le devis", teinte: "#1f4b7f", form: "previsite", bouton: "Remplir la pré-visite", points: ["Surface, isolation, radiateurs", "Chaudière et eau chaude d'aujourd'hui", "Emplacement dehors et dedans, compteur", "4 photos : façade, chauffage, emplacement, tableau"] },
  { I: ClipboardCheck, t: "Préparer la pose", quand: "La veille", teinte: "#0e7490", points: ["Relire la pré-visite et ses photos", "Vérifier le matériel : modèle, puissance, ballon", "Appeler le client pour confirmer l'heure"] },
  { I: Hammer, t: "Protéger et déposer", quand: "En arrivant", teinte: "#475569", points: ["Protéger le sol et le passage", "Couper l'électricité, l'eau et l'énergie", "Déposer ou neutraliser l'ancien chauffage", "Photo de l'ancien chauffage"] },
  { I: Wind, t: "Poser la pompe à chaleur", quand: "Le jour de la pose", teinte: "#1f4b7f", points: ["Unité extérieure stable, de niveau, air dégagé", "Module intérieur et ballon en place", "Évacuation des condensats prévue"] },
  { I: PlugZap, t: "Raccorder", quand: "Le jour de la pose", teinte: "#7c3aed", points: ["Circuit d'eau, puis liaisons frigorifiques", "Électricité sur une ligne protégée", "Le fluide : seulement par une personne habilitée"] },
  { I: Power, t: "Mettre en service", quand: "Avant de partir", teinte: "#0f9d74", points: ["Contrôler les fuites et la pression", "Tester le chauffage et l'eau chaude", "Régler, puis montrer au client comment ça marche"] },
  { I: FileCheck2, t: "Faire signer le PV", quand: "Avec le client", teinte: "#c2410c", form: "pv_pose", bouton: "Remplir le PV de pose", points: ["Numéros de série et marque", "Photos : unité posée et plaque signalétique", "Les 10 contrôles, puis les 2 signatures", "La fiche passe en « Installé »"] },
  { I: Wrench, t: "Le suivi", quand: "Après la pose", teinte: "#a16207", form: "entretien", bouton: "Faire un entretien", points: ["Entretien : contrôles et prochain passage", "Panne : le formulaire « Intervention SAV »", "Client content : proposer le parrainage"] },
];

export function GestesCRM() {
  return (
    <section className={`${CARTE} p-4`} data-gestes-crm="">
      <h2 className="text-[15px] font-bold text-gray-900">Sur le CRM, en 4 gestes</h2>
      <ol className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2 xl:grid-cols-4">
        {GESTES.map((g, i) => (
          <li key={g.t} className="flex items-start gap-3">
            <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#edf2f8] text-[#1f4b7f]">
              <g.I size={20} />
              <b className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1f4b7f] text-[11px] text-white">{i + 1}</b>
            </span>
            <span className="min-w-0"><b className="block text-[14px] leading-snug text-gray-900">{g.t}</b><span className="text-[13px] leading-snug text-gray-500">{g.d}</span></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function EtapesChantier({ onFormulaire }: { onFormulaire: (id: string) => void }) {
  return (
    <section data-etapes-chantier="">
      <div className="mb-3 flex flex-wrap items-end gap-x-3 px-1">
        <h2 className="text-xl font-extrabold text-gray-900">Le chantier, du début à la fin</h2>
        <p className="text-sm text-gray-500">8 étapes, dans l'ordre.</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ETAPES.map((e, i) => (
          <li key={e.t} className={`${CARTE} flex flex-col overflow-hidden`}>
            <div className="relative flex h-[92px] items-center gap-3 overflow-hidden px-4" style={{ background: `linear-gradient(120deg, ${e.teinte}1f, ${e.teinte}0a)` }}>
              <span aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 select-none text-[84px] font-black leading-none" style={{ color: e.teinte, opacity: 0.12 }}>{i + 1}</span>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm" style={{ background: e.teinte }}><e.I size={23} /></span>
              <span className="relative min-w-0">
                <span className="block text-[12px] font-semibold text-gray-500">Étape {i + 1} · {e.quand}</span>
                <b className="block text-[16px] leading-tight text-gray-900">{e.t}</b>
              </span>
            </div>
            <ul className="flex-1 space-y-1.5 px-4 py-3 text-[13.5px] leading-snug text-gray-600">
              {e.points.map((p) => (
                <li key={p} className="flex gap-2"><i className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: e.teinte }} />{p}</li>
              ))}
            </ul>
            {e.form && (
              <div className="px-4 pb-4">
                <button onClick={() => onFormulaire(e.form!)} data-etape-form={e.form} className="w-full rounded-lg border border-[#c5d4e6] px-3 py-2 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#edf2f8]">{e.bouton}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
      <p className={`${CARTE} mt-3 flex items-start gap-2 px-4 py-3 text-[13px] text-gray-600`}>
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
        <span>Sans les photos obligatoires ni les signatures, le dossier d'aides peut être bloqué : le formulaire vous dit toujours ce qu'il manque avant l'envoi.</span>
      </p>
    </section>
  );
}
