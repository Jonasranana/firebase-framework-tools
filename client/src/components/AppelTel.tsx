import { useEffect, useState } from "react";
import { Check, ChevronRight, CircleHelp, PhoneForwarded } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { Combine, WhatsAppPlein } from "@/components/appli/Morceaux";
import { LigneReglage } from "@/components/appli/Reglages";
import { teinte } from "@/lib/etiquetteTel";
import { APPELS, appelerAvec, choisirAppel, lireAppel, nomAppel, useAppel, type AppelAvec } from "@/lib/appel";
import { formatPhone } from "@/lib/crm";

const ICONES: Record<AppelAvec, JSX.Element> = {
  phone: <Combine taille={19} />,
  onoff: <PhoneForwarded size={20} strokeWidth={2.2} />,
  whatsapp: <WhatsAppPlein taille={24} />,
  demander: <CircleHelp size={22} strokeWidth={2.1} />,
};
const COULEURS: Record<AppelAvec, string> = { phone: "#0f8a5f", onoff: "#6d28d9", whatsapp: "#1da851", demander: "#64748b" };

const Options = ({ options, actif, onChoisir }: { options: typeof APPELS; actif?: string; onChoisir: (k: AppelAvec) => void }) => (
  <div style={{ marginTop: 14 }}>
    {options.map((o) => (
      <button key={o.k} type="button" data-appel={o.k} aria-pressed={actif === undefined ? undefined : actif === o.k} onClick={() => onChoisir(o.k)} className="tel-rang option">
        <i className="tel-pastille" style={teinte(COULEURS[o.k])}>
          {ICONES[o.k]}
        </i>
        <span>
          {o.t}
          <small className="dessous">{o.aide}</small>
        </span>
        {actif === o.k && <Check size={22} strokeWidth={2.6} />}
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
      sousTitre={premier ? "Votre choix est gardé. Il se change dans le menu." : undefined}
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

/** Choisir avec quoi appeler : ouvert depuis le menu, les Paramètres et le dossier du client. */
export function FeuilleAppel({ onFermer }: { onFermer: () => void }) {
  const v = useAppel();
  return (
    <FeuilleBas titre="Appeler avec" sousTitre="Pour tous les appels de ce téléphone" onFermer={onFermer}>
      <Options options={APPELS} actif={v} onChoisir={(k) => (choisirAppel(k), onFermer())} />
      <p className="tel-aide">Si « Mon téléphone » ouvre quand même OnOff, c'est un réglage du téléphone : cherchez « applications par défaut » dans ses réglages, puis « Téléphone » ou « Appels ».</p>
    </FeuilleBas>
  );
}

/** La même, en ligne de réglage. */
export function ReglageAppel() {
  const v = useAppel();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <LigneReglage repere="appel" icone={<PhoneForwarded />} titre="Appeler avec" aide={nomAppel(v)} onClick={() => setOuvert(true)} />
      {ouvert && <FeuilleAppel onFermer={() => setOuvert(false)} />}
    </>
  );
}

/** Ligne « Appeler avec … » : dans le dossier du client. */
export function ChoixAppel() {
  const v = useAppel();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" data-choix-appel="" onClick={() => setOuvert(true)} className="tel-rang">
        <PhoneForwarded size={22} strokeWidth={1.9} />
        <span>
          Appeler avec
          <small className="dessous">{nomAppel(v)}</small>
        </span>
        <ChevronRight size={19} strokeWidth={2.2} />
      </button>
      {ouvert && <FeuilleAppel onFermer={() => setOuvert(false)} />}
    </>
  );
}
