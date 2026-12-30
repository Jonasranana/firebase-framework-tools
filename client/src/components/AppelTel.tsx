import { useEffect, useState } from "react";
import { Check, ChevronRight, CircleHelp, PhoneForwarded } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { Combine, WhatsAppPlein } from "@/components/appli/Morceaux";
import { LigneReglage } from "@/components/appli/Reglages";
import { teinte } from "@/lib/etiquetteTel";
import { APPELS, appelerAvec, choisirAppel, lireAppel, nomAppel, useAppel, type AppelAvec } from "@/lib/appel";
import { formatPhone } from "@/lib/crm";
import { choisirWhatsApp, choixPossible, lireWhatsApp, nomWhatsApp, ouvrirAvec, useWhatsApp, WHATSAPPS, type WhatsAppAvec } from "@/lib/whatsapp";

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

const OptionsWhatsApp = ({ options, actif, onChoisir }: { options: typeof WHATSAPPS; actif?: string; onChoisir: (k: WhatsAppAvec) => void }) => (
  <div style={{ marginTop: 14 }}>
    {options.map((o) => (
      <button key={o.k} type="button" data-whatsapp-avec={o.k} aria-pressed={actif === undefined ? undefined : actif === o.k} onClick={() => onChoisir(o.k)} className="tel-rang option">
        <i className="tel-pastille" style={teinte(o.k === "demander" ? "#64748b" : o.k === "business" ? "#0b7a6b" : "#1da851")}>
          {o.k === "demander" ? <CircleHelp size={22} strokeWidth={2.1} /> : o.k === "business" ? <b style={{ fontSize: 20, fontWeight: 800, fontStyle: "normal" }}>B</b> : <WhatsAppPlein taille={24} />}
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

/** Android : tous les liens WhatsApp du CRM ouvrent l'appli choisie (WhatsApp ou WhatsApp Business). Posé une fois, comme AppelTel. */
export function WhatsAppTel() {
  const [url, setUrl] = useState("");
  const [, setMaj] = useState(0);
  useEffect(() => {
    if (!choixPossible()) return;
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="https://wa.me/"]') as HTMLAnchorElement | null;
      if (!a) return;
      e.preventDefault(); // le reste du bouton (note dans la fiche…) continue normalement
      const v = lireWhatsApp();
      if (!v || v === "demander") setUrl(a.href);
      else ouvrirAvec(a.href, v);
    };
    document.addEventListener("click", clic, true);
    return () => document.removeEventListener("click", clic, true);
  }, []);
  if (!url) return null;
  const premier = !lireWhatsApp();
  return (
    <FeuilleBas titre={premier ? "Ouvrir avec quel WhatsApp ?" : "Avec quel WhatsApp ?"} sousTitre={premier ? "Votre choix est gardé. Il se change dans le menu, à « Réglages »." : undefined} onFermer={() => setUrl("")}>
      <OptionsWhatsApp
        options={premier ? WHATSAPPS : WHATSAPPS.filter((o) => o.k !== "demander")}
        onChoisir={(k) => {
          if (premier) choisirWhatsApp(k);
          if (k === "demander") return setMaj((n) => n + 1);
          setUrl("");
          ouvrirAvec(url, k);
        }}
      />
    </FeuilleBas>
  );
}

export function FeuilleWhatsApp({ onFermer }: { onFermer: () => void }) {
  const v = useWhatsApp();
  return (
    <FeuilleBas titre="WhatsApp avec" sousTitre="Pour tous les messages de ce téléphone" onFermer={onFermer}>
      <OptionsWhatsApp options={WHATSAPPS} actif={v} onChoisir={(k) => (choisirWhatsApp(k), onFermer())} />
    </FeuilleBas>
  );
}

/** En ligne de réglage (Android seulement). */
export function ReglageWhatsApp() {
  const v = useWhatsApp();
  const [ouvert, setOuvert] = useState(false);
  if (!choixPossible()) return null;
  return (
    <>
      <LigneReglage repere="whatsapp" icone={<WhatsAppPlein taille={22} />} titre="WhatsApp avec" aide={nomWhatsApp(v)} onClick={() => setOuvert(true)} />
      {ouvert && <FeuilleWhatsApp onFermer={() => setOuvert(false)} />}
    </>
  );
}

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
