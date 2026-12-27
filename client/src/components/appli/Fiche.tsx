import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlarmClock, ArrowUp, ChevronLeft, ChevronRight, Ellipsis, Headphones } from "lucide-react";
import AvisGoogle from "@/components/AvisGoogle";
import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import { IaAnalyseButton, IaBubble, canUseIa, isIaNote, useIaFiches } from "@/components/RelanceIA";
import { TeteClient, phraseAppel } from "@/components/appli/Morceaux";
import { nomCourt } from "@/lib/etiquetteTel";
import { attribueA, quandAppeler } from "@/lib/fileAppel";
import { formatPhone, type Lead, type LeadNote } from "@/lib/crm";
import { LEAD_COLUMNS, revenuADemander } from "@/lib/crmColumns";
import { ouvrirClient } from "@/lib/ficheClient";
import { noteLead, reponsesFacebook } from "@/lib/noteLead";
import { useSortie } from "@/lib/sortie";
import { dire, ouvrirFeuille, useRetour } from "@/lib/telephone";
import { trancheInfo } from "@/lib/tranche";
import { findEtapeColumn } from "@/pages/DossiersBoard";
import { dayLabel, hhmm, isChat, isMailReceived, mouvement, quiEcrit } from "@/pages/LeadChat";
import { callFn, patchLead } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// La fiche d'un client dans l'appli : qui c'est et comment l'appeler (en bleu nuit), l'essentiel de sa maison, son
// rappel, puis les commentaires, avec la case pour écrire toujours en bas. Le reste (dossier, documents, mails) est
// dans « … ». Affichée par components/ClientHote.tsx, par-dessus n'importe quel écran.
// ─────────────────────────────────────────────────────────────────────────

const maj = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : "");
const chauffageCourt = (t: string) => (/fioul/i.test(t) ? "Fioul" : /gaz/i.test(t) ? "Gaz" : /[ée]lectri/i.test(t) ? "Électrique" : /pompe|\bpac\b/i.test(t) ? "PAC" : /bois|granul|pellet/i.test(t) ? "Bois" : maj(t.replace(/_/g, " ").split(/[,(]/)[0].trim()));

/** Ce qu'il faut avoir sous les yeux pendant l'appel ; les cases vides ne s'affichent pas. */
const faitsDe = (l: Lead): [string, string, boolean?][] => {
  const rep = reponsesFacebook(l);
  const lu = (k: string) => String(rep[k] ?? "");
  const f = l.fields;
  const surface = (f.surface || l.details["Surface"] || "").replace(/\s*m[²2]?$/i, "");
  const revenus = trancheInfo(f.tranche || lu("Revenus"))?.name;
  return (
    [
      ["Ville", l.city || l.postalCode],
      ["Chauffage", chauffageCourt(lu("Chauffage") || f.chauffageSite || f.r_chauffage || "")],
      ["Surface", surface && `${surface} m²`],
      ["Revenus", revenus || (revenuADemander(l) ? "À demander" : ""), !revenus],
      ["Foyer", f.foyerSite && `${f.foyerSite.replace(/\D+$/, "")} pers.`],
      ["Suivi par", attribueA(l)],
      ["À rappeler", f.r_creneau],
    ] as [string, string, boolean?][]
  ).filter(([, v]) => v);
};

// Qualité du lead en un mot (mêmes seuils que la colonne « Note »), et pourquoi.
const profilDe = (l: Lead) => {
  const x = noteLead(l);
  if (!x) return null;
  return { mot: x.n >= 70 ? "Bon profil" : x.n >= 45 ? "À vérifier" : "Profil faible", classe: x.n >= 70 ? "var(--t-vert)" : x.n >= 45 ? "var(--t-orange)" : "var(--t-gris)", raisons: x.raisons.map((r) => r.replace(/^[+-]?\d+ /, "")) };
};

const VUS = 14;
export default function FicheTel({ lead, email, onFermer }: { lead: Lead; email: string; onFermer: () => void }) {
  const { part, fermer } = useSortie(onFermer, 210);
  useRetour(true, fermer);
  const ia = useIaFiches();
  const etapeCol = findEtapeColumn(LEAD_COLUMNS);
  const [mot, setMot] = useState("");
  // Commentaires partis mais pas encore revenus du serveur : affichés tout de suite, en clair.
  const [attente, setAttente] = useState<string[]>([]);
  const [descendu, setDescendu] = useState(false);
  const corps = useRef<HTMLDivElement>(null);
  const enBas = useRef(false);

  // Les rangements automatiques ne disent rien d'utile ici : ils restent dans « toute la discussion ».
  const utiles = (lead.notes ?? []).filter((n) => n.by !== "automation" || isIaNote(n) || isMailReceived(n));
  const fil = utiles.slice(-VUS);
  const dernier = fil[fil.length - 1]?.id;
  useEffect(() => {
    if (!attente.length) return;
    const recus = new Set((lead.notes ?? []).slice(-6).filter((n) => n.by === email).map((n) => n.text.trim()));
    setAttente((a) => (a.some((t) => recus.has(t)) ? a.filter((t) => !recus.has(t)) : a));
  }, [lead.notes, attente.length, email]);
  // Après avoir écrit, on reste sur le dernier message.
  useLayoutEffect(() => {
    if (enBas.current) corps.current?.scrollTo({ top: corps.current.scrollHeight, behavior: "smooth" });
  }, [attente.length, dernier]);
  // Le mail reçu est affiché ici : le repère « Réponse » disparaît du tableau.
  useEffect(() => {
    if (lead.mailNonLu) patchLead(lead.id, email, { mailNonLu: false }).catch(() => {});
  }, [lead.id, lead.mailNonLu, email]);

  const envoyer = async () => {
    const t = mot.trim();
    if (!t) return;
    setMot("");
    enBas.current = true;
    setAttente((a) => [...a, t]);
    try {
      await callFn("postUpdate", { kind: "lead", id: lead.id, text: t });
    } catch {
      setMot((m) => m || t);
      dire("Commentaire pas envoyé. Réessayez.");
      setAttente((a) => a.filter((x) => x !== t));
    }
    // Déjà revenu dans la fiche, ou pas : la bulle claire ne reste jamais plus de quelques secondes.
    setTimeout(() => setAttente((a) => a.filter((x) => x !== t)), 6000);
  };

  const a = quandAppeler(lead);
  const faits = faitsDe(lead);
  const profil = profilDe(lead);
  let jour = "";
  return (
    <div data-plein-ecran="" data-fiche-tel="" role="dialog" aria-label={lead.name || "Client"} className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
      <header className="tel-haut">
        <div className="tel-titre">
          <button type="button" onClick={fermer} aria-label="Retour" className="tel-rond">
            <ChevronLeft size={27} strokeWidth={2.2} />
          </button>
          <div aria-hidden={!descendu} style={{ opacity: descendu ? 1 : 0, transition: "opacity .15s" }}>{lead.name || "Sans nom"}</div>
          <button type="button" onClick={() => ouvrirFeuille("dossier", lead.id)} aria-label="Dossier, documents, mails" className="tel-rond">
            <Ellipsis size={25} strokeWidth={2.2} />
          </button>
        </div>
        <i aria-hidden className="tel-coins" />
      </header>
      <div ref={corps} className="tel-corps" onScroll={(e) => (setDescendu(e.currentTarget.scrollTop > 64), (enBas.current = false))}>
        <div className="tel-tete">
          <TeteClient a={a} fiche note={lead.phone ? formatPhone(lead.phone) : "Pas de numéro"} />
        </div>
        <div className="tel-blanc">
          {faits.length > 0 && (
            <dl className={`tel-faits ${faits.length < 5 ? "un" : ""}`}>
              {faits.map(([t, v, alerte]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd className={alerte ? "orange" : ""}>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {profil && (
            <p className="tel-profil">
              <b style={{ color: profil.classe }}>{profil.mot}</b> {profil.raisons.join(", ")}
            </p>
          )}
          <button type="button" onClick={() => ouvrirFeuille("rappel", lead.id)} className={`tel-rang ${a.quand === "retard" ? "rouge" : ""}`}>
            <AlarmClock size={22} strokeWidth={1.9} />
            <span>{lead.rappelLe ? `Rappel ${phraseAppel(a)}` : "Ajouter un rappel"}</span>
            <ChevronRight size={19} strokeWidth={2.2} />
          </button>
          {/* Leads du robot d'appel : l'enregistrement (functions/appelsRobot.js). */}
          {/^https:\/\//.test(lead.fields.r_ecouter ?? "") && (
            <a href={lead.fields.r_ecouter} target="_blank" rel="noreferrer" data-ecouter="" className="tel-rang">
              <Headphones size={22} strokeWidth={1.9} />
              <span>Écouter l'appel du robot</span>
              <ChevronRight size={19} strokeWidth={2.2} />
            </a>
          )}
          <AvisGoogle lead={lead} email={email} appli />
          <div className="tel-fil">
            {utiles.length > fil.length && (
              <button type="button" onClick={() => ouvrirClient(lead.id, { bulle: true })} className="tel-lien" style={{ marginTop: 0 }}>
                Voir toute la discussion
              </button>
            )}
            {!fil.length && !attente.length && <p className="fait">Aucun commentaire pour l'instant.</p>}
            {fil.map((n) => {
              const j = dayLabel(n.at);
              const nouveauJour = j !== jour;
              jour = j;
              const client = isMailReceived(n);
              const moi = isChat(n) && n.by === email;
              return (
                <div key={n.id} style={{ display: "contents" }}>
                  {nouveauJour && <p className="jour">{maj(j)}</p>}
                  {isIaNote(n) ? (
                    <IaBubble lead={lead} note={n} email={email} etapeCol={etapeCol} />
                  ) : isChat(n) || client ? (
                    <div className={`tel-bulle ${moi ? "moi" : client ? "client" : ""}`}>
                      {!moi && (
                        <small>
                          {client ? "Mail reçu du client" : quiEcrit(n.by)}, {hhmm(n.at)}
                        </small>
                      )}
                      {client ? n.text.replace(/^📥\s*Mail reçu\s*—\s*/, "") : <MentionText text={n.text} light={moi} />}
                      <TaggedLine note={n} light={moi} />
                      {isChat(n) && ia && canUseIa(email) && <IaAnalyseButton lead={lead} note={n} etapeCol={etapeCol} light={moi} />}
                    </div>
                  ) : (
                    <p className="fait">{mouvement(n)}</p>
                  )}
                </div>
              );
            })}
            {attente.map((t, i) => (
              <div key={`${i}-${t}`} className="tel-bulle moi attend">
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>
      <form
        className="tel-ecrire"
        onSubmit={(e) => {
          e.preventDefault();
          void envoyer();
        }}
      >
        <div className="tel-noms">
          <MentionPicker text={mot} onPick={setMot} />
        </div>
        <textarea value={mot} onChange={(e) => setMot(e.target.value)} rows={1} placeholder="Écrire un commentaire" aria-label="Écrire un commentaire" />
        <button type="submit" disabled={!mot.trim()} aria-label="Envoyer">
          <ArrowUp size={23} strokeWidth={2.4} />
        </button>
      </form>
    </div>
  );
}
