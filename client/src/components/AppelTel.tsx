import { useEffect, useState } from "react";
import { Check, ChevronRight, CircleHelp, Phone, PhoneForwarded } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { WhatsAppLogo } from "@/pages/LeadChat";
import { APPELS, appelerAvec, choisirAppel, lireAppel, nomAppel, useAppel, type AppelAvec } from "@/lib/appel";
import { formatPhone } from "@/lib/crm";

const ICONES: Record<AppelAvec, JSX.Element> = {
  phone: <Phone size={21} className="text-white" />,
  onoff: <PhoneForwarded size={21} className="text-white" />,
  whatsapp: <WhatsAppLogo size={24} white />,
  demander: <CircleHelp size={22} className="text-white" />,
};
const FONDS: Record<AppelAvec, string> = { phone: "#15883e", onoff: "#6d28d9", whatsapp: "#22b358", demander: "#64748b" };

const Options = ({ options, actif, onChoisir }: { options: typeof APPELS; actif?: string; onChoisir: (k: AppelAvec) => void }) => (
  <div className="space-y-2">
    {options.map((o) => (
      <button key={o.k} data-appel={o.k} onClick={() => onChoisir(o.k)} className={`flex w-full items-center gap-3.5 rounded-2xl px-3.5 py-3 text-left active:bg-[#e6ecf4] ${actif === o.k ? "bg-[#e8eff8] ring-2 ring-[#1f4b7f]" : "bg-[#f4f6fa]"}`}>
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ background: FONDS[o.k] }}>
          {ICONES[o.k]}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-extrabold">{o.t}</span>
          <span className="block text-[13.5px] text-gray-500">{o.aide}</span>
        </span>
        {actif === o.k && <Check size={20} className="shrink-0 text-[#1f4b7f]" />}
      </button>
    ))}
  </div>
);

/** Posé une fois dans l'appli téléphone : tous les liens d'appel du CRM suivent le choix de la personne. */
export default function AppelTel({ onMessage }: { onMessage: (m: string) => void }) {
  const [tel, setTel] = useState("");
  const [, setMaj] = useState(0);
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="tel:"]') as HTMLAnchorElement | null;
      if (!a) return;
      const v = lireAppel();
      if (v === "phone") return; // lien normal
      e.preventDefault();
      if (!v || v === "demander") setTel(a.getAttribute("href")!);
      else appelerAvec(v, a.getAttribute("href")!).then((m) => m && onMessage(m));
    };
    document.addEventListener("click", clic, true);
    return () => document.removeEventListener("click", clic, true);
  }, [onMessage]);
  if (!tel) return null;
  const premier = !lireAppel();
  return (
    <FeuilleBas
      titre={premier ? "Appeler avec quoi ?" : `Appeler le ${formatPhone(tel.slice(4))}`}
      sousTitre={premier ? "Votre choix est gardé. Il se change dans « Plus »." : undefined}
      onFermer={() => setTel("")}
    >
      <Options
        options={premier ? APPELS : APPELS.filter((o) => o.k !== "demander")}
        onChoisir={(k) => {
          if (premier) choisirAppel(k);
          // « Me demander » : la feuille reste ouverte pour choisir cet appel-ci.
          if (k === "demander") return setMaj((n) => n + 1);
          setTel("");
          appelerAvec(k, tel).then((m) => m && onMessage(m));
        }}
      />
    </FeuilleBas>
  );
}

/** Choisir avec quoi appeler : ouvert depuis « Plus », les Paramètres et la fiche. */
export function FeuilleAppel({ onFermer }: { onFermer: () => void }) {
  const v = useAppel();
  return (
    <FeuilleBas titre="Appeler avec" sousTitre="Pour tous les boutons d'appel, sur ce téléphone" onFermer={onFermer}>
      <Options options={APPELS} actif={v} onChoisir={(k) => (choisirAppel(k), onFermer())} />
      <p className="mt-3 text-[13px] leading-snug text-gray-500">Si « Mon téléphone » ouvre quand même OnOff, c'est un réglage du téléphone : cherchez « applications par défaut » dans ses réglages, puis « Téléphone » ou « Appels ».</p>
    </FeuilleBas>
  );
}

/** Icône et couleur de l'application choisie (téléphone tant que rien n'est choisi). */
export const iconeAppel = (v: string) => {
  const k = (v in ICONES ? v : "phone") as AppelAvec;
  return { icone: ICONES[k], fond: FONDS[k] };
};

/** Ligne « Appeler avec … » : dans les Paramètres et en bas de la fiche du client. */
export function ChoixAppel({ className = "" }: { className?: string }) {
  const v = useAppel();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button data-choix-appel="" onClick={() => setOuvert(true)} className={`flex min-h-[54px] w-full items-center gap-3 text-left ${className}`}>
        <Phone size={20} className="shrink-0 text-[#1f4b7f]" />
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-gray-900">Appeler avec</span>
          <span className="block truncate text-[13px] text-gray-500">{nomAppel(v)}</span>
        </span>
        <ChevronRight size={18} className="text-gray-300" />
      </button>
      {ouvert && <FeuilleAppel onFermer={() => setOuvert(false)} />}
    </>
  );
}
