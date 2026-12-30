import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Clock3, Copy, CornerUpLeft, X } from "lucide-react";
import FeuilleBas, { useFermerFeuille } from "@/components/FeuilleBas";
import { MentionPicker, MentionText } from "@/components/Mentions";
import PhotoAuteur from "@/components/PhotoAuteur";
import { envoiDe, reunirMails } from "@/lib/envois";
import { IaAnalyseButton, IaBubble, canUseIa, isIaNote, useIaFiches } from "@/components/RelanceIA";
import type { Lead, LeadNote } from "@/lib/crm";
import { LEAD_COLUMNS } from "@/lib/crmColumns";
import { dire } from "@/lib/telephone";
import { findEtapeColumn } from "@/pages/DossiersBoard";
import { enBlocs, type Bloc, estMessage, hhmm, isChat, isMailReceived, mouvement, quiEcrit } from "@/pages/LeadChat";
import { callFn } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// Les commentaires d'un client, présentés comme une conversation WhatsApp (demande de Jonas du 28/12) : ceux des
// autres à gauche avec leur nom en couleur, les miens à droite, l'heure dans chaque bulle, le jour qui reste en haut.
// Les changements (étiquette, rappel…) sont au milieu, à leur place dans l'histoire. Toucher un message : qui l'a
// écrit, quand, qui a été prévenu ; répondre ou copier. Utilisé par la fiche (Fiche.tsx) et par la bulle (LeadChat.tsx).
// ─────────────────────────────────────────────────────────────────────────

const PAR_PAGE = 40;
const maj = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : "");
const COULEURS = ["#0f7a55", "#a34a00", "#7a3fb0", "#b0305c", "#0b6b8f"];
export const couleurDe = (by: string) => COULEURS[by.split("").reduce((s, c) => s + c.charCodeAt(0), 0) % COULEURS.length];

// Une réponse garde le message d'origine sur sa première ligne : « ↩ Carole : « … » ».
const CITE = /^↩ ([^:\n]{1,40}) : « ([^\n]*) »\n/;
export const texteDe = (n: LeadNote) => {
  const e = envoiDe(n);
  return e ? [e.objet, e.texte].filter(Boolean).join("\n") : isMailReceived(n) ? n.text.replace(/^📥\s*Mail reçu\s*—\s*/, "") : n.text;
};
const extrait = (n: LeadNote) => {
  const t = texteDe(n).replace(CITE, "").replace(/\s+/g, " ").trim();
  return t.length > 90 ? `${t.slice(0, 90)}…` : t;
};
export const auteurDe = (n: LeadNote, email: string) => (isMailReceived(n) ? "Mail du client" : n.by === email ? "Vous" : quiEcrit(n.by));
const jourHeure = (iso: string) => maj(new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }));

/** Les messages écrits (ou reçus) sur un client, du plus ancien au plus récent. */
export const messagesDe = (l: Lead) => reunirMails(l.notes ?? []).filter((n) => estMessage(n) && !isIaNote(n)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
export const extraitDe = extrait;

const Texte = ({ t }: { t: string }) => {
  const c = t.match(CITE);
  return (
    <>
      {c && (
        <q>
          <b>{c[1]}</b>
          {c[2]}
        </q>
      )}
      <MentionText text={c ? t.slice(c[0].length) : t} />
    </>
  );
};

/** Un message en grand : la photo de la personne (le logo de WhatsApp ou de Gmail collé dessus si c'est un envoi), puis la bulle.
 *  La même dans la conversation et dans la fiche. */
export function BulleAuteur({ n, email, nomClient, suite, court, heure, onToucher }: { n: LeadNote; email: string; nomClient: string; suite?: boolean; /** Dans la fiche : le début seulement. */ court?: boolean; heure: string; onToucher: () => void }) {
  const client = isMailReceived(n);
  const moi = !client && n.by === email;
  const e = envoiDe(n);
  return (
    <div data-envoi={e?.canal} className={`tel-mot ${moi ? "moi" : ""} ${suite ? "suite" : ""}`}>
      {suite ? <span className="vide" /> : <PhotoAuteur by={n.by} client={client ? nomClient || "Client" : undefined} canal={e?.canal} />}
      <div className={`tel-bulle ${moi ? "moi" : client ? "client" : ""} ${suite ? "suite" : ""}`}>
        <button type="button" className="voir" aria-label={`Message de ${auteurDe(n, email)}, ${heure}`} onClick={onToucher} />
        {(e || (!moi && !suite)) && (
          <small style={client || moi ? undefined : { color: couleurDe(n.by) }}>
            {client ? nomClient || "Client" : auteurDe(n, email)}
            {e && <em className={e.canal}>{e.titre}</em>}
          </small>
        )}
        {e ? (
          <span className={`parti ${court ? "court" : ""}`}>
            {e.objet && <b>{e.objet}</b>}
            {e.texte}
          </span>
        ) : court ? (
          extrait(n)
        ) : (
          <Texte t={texteDe(n)} />
        )}
        <time>
          {heure}
          {moi && !court && <Check size={14} strokeWidth={2.6} />}
        </time>
      </div>
    </div>
  );
}

function Detail({ n, email, ia, onRepondre }: { n: LeadNote; email: string; ia?: ReactNode; onRepondre: () => void }) {
  const fermer = useFermerFeuille();
  const copier = () => {
    fermer();
    navigator.clipboard?.writeText(texteDe(n).replace(CITE, "")).then(() => dire("Message copié."), () => dire("Copie impossible sur ce téléphone."));
  };
  return (
    <>
      <p className="tel-extrait">{texteDe(n).replace(CITE, "")}</p>
      <div className="tel-lus">
        <span>
          <i>{isMailReceived(n) ? "Reçu du client" : "Écrit par"}</i>
          <b>{isMailReceived(n) ? "par mail" : auteurDe(n, email)}</b>
        </span>
        <span>
          <i>Le</i>
          <b>{jourHeure(n.at)}</b>
        </span>
        <span>
          <i>À</i>
          <b>{hhmm(n.at)}</b>
        </span>
        {!!n.mentions?.length && (
          <span>
            <i>Prévenu par mail</i>
            <b>{n.mentions.join(", ")}</b>
          </span>
        )}
      </div>
      <div style={{ marginTop: 8 }}>
        <button type="button" className="tel-rang" onClick={() => (fermer(), onRepondre())}>
          <CornerUpLeft size={22} strokeWidth={1.9} />
          <span>Répondre à ce message</span>
        </button>
        <button type="button" className="tel-rang" onClick={copier}>
          <Copy size={22} strokeWidth={1.9} />
          <span>Copier</span>
        </button>
        {ia}
      </div>
    </>
  );
}

export default function Fil({ lead, email, ecrire }: { lead: Lead; email: string; /** Le clavier s'ouvre tout de suite. */ ecrire?: boolean }) {
  const zone = useRef<HTMLDivElement>(null);
  const case_ = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (ecrire) case_.current?.focus({ preventScroll: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ia = useIaFiches() && canUseIa(email);
  const etapeCol = useMemo(() => findEtapeColumn(LEAD_COLUMNS), []);
  const [max, setMax] = useState(PAR_PAGE);
  const [ouverts, setOuverts] = useState<string[]>([]);
  const [touche, setTouche] = useState<LeadNote | null>(null);
  const [cite, setCite] = useState<LeadNote | null>(null);
  const [loin, setLoin] = useState(false);
  const [mot, setMot] = useState("");
  // Partis mais pas encore revenus du serveur : affichés tout de suite, avec une petite horloge.
  const [attente, setAttente] = useState<{ t: string; at: string }[]>([]);

  const notes = useMemo(() => reunirMails(lead.notes ?? []).slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), [lead.notes]);
  const blocs = useMemo(() => enBlocs(notes.slice(-max), true), [notes, max]);
  // Un bloc par jour : la date reste en haut pendant qu'on lit ce jour, puis la suivante la pousse.
  const jours = useMemo(() => {
    const out: { id: string; label: string; blocs: Exclude<Bloc, { type: "jour" }>[] }[] = [];
    for (const b of blocs) b.type === "jour" ? out.push({ id: b.id, label: b.label, blocs: [] }) : out[out.length - 1]?.blocs.push(b);
    return out;
  }, [blocs]);
  const reste = notes.length > max;
  const recus = useMemo(() => new Set(notes.slice(-8).map((n) => n.text.trim())), [notes]);
  const enCours = attente.filter((x) => !recus.has(x.t));

  // En bas à l'ouverture et à chaque nouveau message ; si on relit plus haut, on y reste.
  const suivre = useRef(true);
  useLayoutEffect(() => {
    const z = zone.current;
    if (z && suivre.current) z.scrollTop = z.scrollHeight;
  }, [notes.length, enCours.length]);
  // Messages plus anciens ajoutés au-dessus : la ligne qu'on lisait ne bouge pas.
  const hauteur = useRef(0);
  useLayoutEffect(() => {
    const z = zone.current;
    if (z && hauteur.current) z.scrollTop += z.scrollHeight - hauteur.current;
    hauteur.current = 0;
  }, [max]);
  const plus = () => {
    if (!reste || hauteur.current) return;
    hauteur.current = zone.current?.scrollHeight ?? 0;
    setMax((x) => x + 60);
  };
  const defile = (z: HTMLDivElement) => {
    const bas = z.scrollHeight - z.scrollTop - z.clientHeight;
    suivre.current = bas < 60;
    setLoin(bas > 260);
    if (z.scrollTop < 80) plus();
  };

  const bloc = (b: Exclude<Bloc, { type: "jour" }>) => {
      if (b.type === "plis") {
        const ouvert = ouverts.includes(b.id);
        return (
          <div key={b.id} style={{ display: "contents" }}>
            <button type="button" aria-expanded={ouvert} onClick={() => ((suivre.current = false), setOuverts((o) => (ouvert ? o.filter((x) => x !== b.id) : [...o, b.id])))} className="fait plis">
              {ouvert ? "Replier" : `${b.notes.length} changements`} <ChevronDown size={14} strokeWidth={2.4} />
            </button>
            {(ouvert ? b.notes : b.notes.slice(-1)).map((n) => (
              <p key={n.id} className="fait">
                {mouvement(n)} <time>{hhmm(n.at)}</time>
              </p>
            ))}
          </div>
        );
      }
      const n = b.note;
      if (isIaNote(n)) return <IaBubble key={b.id} lead={lead} note={n} email={email} etapeCol={etapeCol} />;
      if (!estMessage(n))
        return (
          <p key={b.id} className="fait">
            {mouvement(n)} <time>{hhmm(n.at)}</time>
          </p>
        );
      return <BulleAuteur key={b.id} n={n} email={email} nomClient={lead.name} suite={b.suite} heure={hhmm(n.at)} onToucher={() => setTouche(n)} />;
  };

  const envoyer = async () => {
    const ecrit = mot.trim();
    if (!ecrit) return;
    const c = cite;
    const t = c ? `↩ ${isMailReceived(c) ? "Client" : quiEcrit(c.by)} : « ${extrait(c)} »\n${ecrit}` : ecrit;
    setMot("");
    setCite(null);
    suivre.current = true;
    setAttente((a) => [...a, { t, at: new Date().toISOString() }]);
    const retirer = () => setAttente((a) => a.filter((x) => x.t !== t));
    try {
      await callFn("postUpdate", { kind: "lead", id: lead.id, text: t });
      // Au plus quelques secondes en attendant la fiche à jour.
      setTimeout(retirer, 6000);
    } catch {
      retirer();
      setMot((m) => m || ecrit);
      setCite(c);
      dire("Commentaire pas envoyé. Réessayez.");
    }
  };

  return (
    <>
      <div className="tel-zone">
        <div ref={zone} data-discussion="" className="tel-discussion" onScroll={(e) => defile(e.currentTarget)}>
          <div className="tel-fil">
            {reste && (
              <button type="button" onClick={plus} className="fait">
                Voir plus ancien
              </button>
            )}
            {!notes.length && !enCours.length && <p className="fait">Aucun commentaire. Écrivez le premier en bas.</p>}
            {jours.map((j) => (
              <section key={j.id}>
                <p className="jour">
                  <span>{maj(j.label)}</span>
                </p>
                {j.blocs.map(bloc)}
              </section>
            ))}
            {enCours.map((x) => (
              <div key={x.at} className="tel-mot moi">
                <PhotoAuteur by={email} />
                <div className="tel-bulle moi attend">
                  <Texte t={x.t} />
                  <time>
                    {hhmm(x.at)}
                    <Clock3 size={12} strokeWidth={2.4} />
                  </time>
                </div>
              </div>
            ))}
          </div>
        </div>
        {loin && (
          <button type="button" aria-label="Derniers messages" onClick={() => zone.current?.scrollTo({ top: zone.current.scrollHeight, behavior: "smooth" })} className="tel-basculer">
            <ArrowDown size={21} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <form
        className="tel-ecrire chat"
        onSubmit={(e) => {
          e.preventDefault();
          void envoyer();
        }}
      >
        <div className="tel-noms">
          <MentionPicker text={mot} onPick={setMot} />
        </div>
        {cite && (
          <div className="tel-cite">
            <span>
              <b>{auteurDe(cite, email)}</b>
              {extrait(cite)}
            </span>
            <button type="button" aria-label="Ne plus répondre à ce message" onClick={() => setCite(null)}>
              <X size={19} strokeWidth={2.2} />
            </button>
          </div>
        )}
        <textarea ref={case_} value={mot} onChange={(e) => setMot(e.target.value)} rows={1} placeholder="Écrire un commentaire" aria-label="Écrire un commentaire" />
        <button type="submit" disabled={!mot.trim()} aria-label="Envoyer">
          <ArrowUp size={23} strokeWidth={2.4} />
        </button>
      </form>
      {touche && (
        <FeuilleBas titre="Message" onFermer={() => setTouche(null)}>
          <Detail
            n={touche}
            email={email}
            ia={ia && isChat(touche) && <IaAnalyseButton lead={lead} note={touche} etapeCol={etapeCol} />}
            onRepondre={() => {
              setCite(touche);
              setTimeout(() => case_.current?.focus(), 260);
            }}
          />
        </FeuilleBas>
      )}
    </>
  );
}
