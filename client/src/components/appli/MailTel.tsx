import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileText, Pencil, X } from "lucide-react";
import type { MailFile, MailPreview } from "@/pages/LeadChat";
import { dire } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// Écrire un mail dans l'appli, comme dans Gmail (demande de Jonas du 28/12) : à qui, de qui, l'objet, puis le message sur
// tout le reste de l'écran. Les modèles sont sur une seule ligne qu'on fait glisser sur le côté. Le bouton d'envoi et le
// trombone sont dans le haut de l'écran (pages/LeadChat.tsx), qui garde aussi l'envoi et l'aperçu.
// ─────────────────────────────────────────────────────────────────────────
export type ModeleTel = { key: string; subject: string; name?: string; perso?: boolean };
type Props = {
  adresse: string;
  onAdresse: (a: string) => Promise<void>;
  modeles: ModeleTel[];
  tpl: string;
  onTpl: (k: string) => void;
  objet: string;
  onObjet: (v: string) => void;
  texte: string;
  onTexte: (v: string) => void;
  fichiers: MailFile[];
  onRetirer: (i: number) => void;
  apercu: { loading: boolean; data: MailPreview | null; error: string };
  voir: boolean;
  onVoir: (v: boolean) => void;
  message: { ok: boolean; text: string } | null;
  /** Direction seulement : garder ce mail comme modèle. */
  onGarder?: () => void;
};

/** « 1 - relance injoignable » → « Relance injoignable 1 ». */
const nomModele = (m: ModeleTel) => {
  const t = (m.name || m.key).replace(/^[^A-Za-zÀ-ÿ0-9«]+/, "").replace(/^(\d+)\s*[-–]\s*(.+)$/, "$2 $1");
  return t ? t[0].toUpperCase() + t.slice(1) : m.key;
};

/** Client sans adresse : on la tape sur la ligne « À », elle va dans sa fiche. */
function Adresse({ onAdresse }: { onAdresse: Props["onAdresse"] }) {
  const [a, setA] = useState("");
  const [occupe, setOccupe] = useState(false);
  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    const m = a.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(m)) return dire("Cette adresse n'est pas complète.");
    setOccupe(true);
    await onAdresse(m).catch(() => dire("L'adresse n'a pas pu être enregistrée. Réessayez."));
    setOccupe(false);
  };
  return (
    <form data-ajouter-mail="" noValidate onSubmit={envoyer}>
      <input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" enterKeyHint="done" value={a} onChange={(e) => setA(e.target.value)} placeholder="Ajouter son adresse mail" aria-label="Adresse mail du client" />
      {a.trim() && (
        <button type="submit" disabled={occupe}>
          Enregistrer
        </button>
      )}
    </form>
  );
}

export default function MailTel({ adresse, onAdresse, modeles, tpl, onTpl, objet, onObjet, texte, onTexte, fichiers, onRetirer, apercu, voir, onVoir, message, onGarder }: Props) {
  const zone = useRef<HTMLTextAreaElement>(null);
  // La case grandit avec le message : c'est la page qui défile, comme dans Gmail.
  useEffect(() => {
    const e = zone.current;
    if (!e) return;
    e.style.height = "auto";
    e.style.height = `${e.scrollHeight}px`;
  }, [texte, tpl, voir]);
  const modele = modeles.find((m) => m.key === tpl);
  const montre = !!tpl || voir;
  return (
    <div className="tel-mail" data-mail-tel="">
      <div className="ligne">
        <i>À</i>
        {adresse ? (
          <span className="puce">
            <b aria-hidden>{adresse[0].toUpperCase()}</b>
            <span>{adresse}</span>
          </span>
        ) : (
          <Adresse onAdresse={onAdresse} />
        )}
      </div>
      <div className="ligne">
        <i>De</i>
        <span>contact@ip5energie.com</span>
      </div>
      <div className="modeles" role="group" aria-label="Modèles de mail">
        <button type="button" aria-pressed={!tpl} onClick={() => onTpl("")}>
          <Pencil size={17} strokeWidth={2.1} />
          <span>Mail libre</span>
        </button>
        {modeles.map((m) => (
          <button key={m.key} type="button" aria-pressed={tpl === m.key} onClick={(e) => (onTpl(m.key), e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }))}>
            <FileText size={17} strokeWidth={2.1} />
            <span>{nomModele(m)}</span>
          </button>
        ))}
        {!modeles.length && [0, 1, 2].map((x) => <u key={x} aria-hidden />)}
      </div>
      <div className="ligne objet">
        {tpl ? <b>{apercu.data?.subject || modele?.subject || "…"}</b> : <input value={objet} onChange={(e) => onObjet(e.target.value)} maxLength={150} placeholder="Objet" aria-label="Objet du mail" enterKeyHint="next" />}
      </div>
      {fichiers.length > 0 && !tpl && (
        <div className="fichiers">
          {fichiers.map((f, i) => (
            <span key={i}>
              <span>{f.name}</span>
              <button type="button" onClick={() => onRetirer(i)} aria-label={`Retirer ${f.name}`}>
                <X size={16} strokeWidth={2.4} />
              </button>
            </span>
          ))}
        </div>
      )}
      {message && <p className={`etat ${message.ok ? "ok" : ""}`}>{message.text}</p>}
      {montre ? (
        <>
          {apercu.data ? <iframe title="Aperçu du mail" srcDoc={apercu.data.html} sandbox="" data-garder-couleurs="" /> : <p className="vide">{apercu.error || (tpl || objet.trim() || texte.trim() ? "Le mail se prépare…" : "Écrivez d'abord votre message.")}</p>}
          {(apercu.data?.attachmentNames.length ?? 0) > 0 && <p className="note">Pièce jointe : {apercu.data!.attachmentNames.join(", ")}</p>}
        </>
      ) : (
        <>
          <textarea ref={zone} value={texte} onChange={(e) => onTexte(e.target.value)} placeholder="Rédigez votre mail" aria-label="Votre message" />
          <p className="note">Le logo et le téléphone d'IP5 Énergie s'ajoutent en bas tout seuls.</p>
        </>
      )}
      {!tpl && (objet.trim() || texte.trim() || voir) && (
        <div className="liens">
          <button type="button" onClick={() => onVoir(!voir)}>
            {voir ? "Revenir au texte" : "Voir ce que le client recevra"}
          </button>
          {onGarder && objet.trim() && texte.trim() && (
            <button type="button" onClick={onGarder}>
              Garder comme modèle
            </button>
          )}
        </div>
      )}
    </div>
  );
}
