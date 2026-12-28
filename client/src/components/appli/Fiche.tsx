import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AlarmClock, ArrowUp, ChevronLeft, ChevronRight, FileText, Headphones, Mail, Pencil } from "lucide-react";
import AvisGoogle from "@/components/AvisGoogle";
import { MentionPicker, MentionText, TaggedLine } from "@/components/Mentions";
import { IaAnalyseButton, IaBubble, canUseIa, isIaNote, useIaFiches } from "@/components/RelanceIA";
import { Section, TeteClient, WhatsAppPlein, jourLong } from "@/components/appli/Morceaux";
import { chauffageDe, surfaceDe } from "@/lib/essentielClient";
import { attribueA, quandAppeler } from "@/lib/fileAppel";
import { formatPhone, type Lead, type LeadNote } from "@/lib/crm";
import { LEAD_COLUMNS } from "@/lib/crmColumns";
import { ouvrirClient } from "@/lib/ficheClient";
import { aWhatsApp } from "@/lib/motsWhatsApp";
import { noteLead, reponsesFacebook } from "@/lib/noteLead";
import { useSortie } from "@/lib/sortie";
import { dire, ouvrirFeuille, useRetour } from "@/lib/telephone";
import { trancheInfo } from "@/lib/tranche";
import { findEtapeColumn } from "@/pages/DossiersBoard";
import { dayLabel, hhmm, isChat, isMailReceived, mouvement, quiEcrit } from "@/pages/LeadChat";
import { callFn, patchLead } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// La fiche d'un client dans l'appli, faite pour quelqu'un qui n'est pas à l'aise avec un téléphone (Jonas, 27/12) :
// Appeler, quatre gestes avec leur nom écrit, ses infos l'une sous l'autre, puis les commentaires et la case pour
// écrire, toujours en bas. Rien n'est caché derrière un « … ». Affichée par components/ClientHote.tsx, par-dessus n'importe quel écran.
// ─────────────────────────────────────────────────────────────────────────

const maj = (t: string) => (t ? t[0].toUpperCase() + t.slice(1) : "");

/** Ses infos, toujours les mêmes et dans le même ordre : ce qui manque est écrit « À demander ». */
const infosDe = (l: Lead): [string, string][] => {
  const rep = reponsesFacebook(l);
  const lu = (k: string) => String(rep[k] ?? "");
  const f = l.fields;
  const robot = f.r_creneau ? [["Préfère être appelé", f.r_creneau] as [string, string]] : [];
  return [
    ["Téléphone", l.phone && formatPhone(l.phone)],
    ["Mail", l.email],
    ["Ville", [l.postalCode, l.city].filter(Boolean).join(" ")],
    ["Chauffage", chauffageDe(l)],
    ["Surface", surfaceDe(l)],
    ["Personnes", f.foyerSite && f.foyerSite.replace(/\D+$/, "")],
    ["Revenus", trancheInfo(f.tranche || lu("Revenus"))?.name ?? ""],
    ...robot,
  ];
};

// Qualité du lead en un mot (mêmes seuils que la colonne « Note »).
const profilDe = (l: Lead) => {
  const x = noteLead(l);
  if (!x) return null;
  return { mot: x.n >= 70 ? "Bon profil" : x.n >= 45 ? "À vérifier" : "Profil faible", classe: x.n >= 70 ? "var(--t-vert)" : x.n >= 45 ? "var(--t-orange)" : "var(--t-gris)" };
};

/** Un geste, avec son nom écrit dessous. */
const Geste = ({ nom, nombre = 0, onClick, children }: { nom: string; nombre?: number; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick}>
    <i>
      {children}
      {nombre > 0 && <em>{nombre}</em>}
    </i>
    {nom}
  </button>
);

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
  const suivi = attribueA(lead);
  const profil = profilDe(lead);
  let jour = "";
  return (
    <div data-plein-ecran="" data-fiche-tel="" role="dialog" aria-label={lead.name || "Client"} className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
      <header className="tel-haut">
        <div className="tel-titre">
          <button type="button" onClick={fermer} className="tel-retour">
            <ChevronLeft size={27} strokeWidth={2.2} /> Retour
          </button>
          <div aria-hidden={!descendu} style={{ opacity: descendu ? 1 : 0, transition: "opacity .15s" }}>{lead.name || "Sans nom"}</div>
        </div>
        <i aria-hidden className="tel-coins" />
      </header>
      <div ref={corps} className="tel-corps" onScroll={(e) => (setDescendu(e.currentTarget.scrollTop > 64), (enBas.current = false))}>
        <div className="tel-tete">
          <TeteClient a={a} fiche />
          <div className="tel-gestes">
            {aWhatsApp(lead.phone) && (
              <Geste nom="WhatsApp" onClick={() => ouvrirFeuille("ecrire", lead.id)}>
                <WhatsAppPlein taille={26} />
              </Geste>
            )}
            <Geste nom="Mail" onClick={() => ouvrirClient(lead.id, { bulle: true, mail: true })}>
              <Mail size={24} strokeWidth={1.9} />
            </Geste>
            <Geste nom="Rappel" onClick={() => ouvrirFeuille("rappel", lead.id)}>
              <AlarmClock size={24} strokeWidth={1.9} />
            </Geste>
            <Geste nom="Documents" nombre={lead.docCount} onClick={() => ouvrirFeuille("documents", lead.id)}>
              <FileText size={24} strokeWidth={1.9} />
            </Geste>
          </div>
        </div>
        <div className="tel-blanc">
          {lead.rappelLe && (
            <button type="button" data-rappel="" onClick={() => ouvrirFeuille("rappel", lead.id)} className={`tel-avis ${a.quand === "retard" ? "retard" : ""}`}>
              <AlarmClock size={24} strokeWidth={1.9} />
              <span>
                {a.quand === "retard" ? "Rappel en retard" : "À rappeler"}
                <small>{`${jourLong(a.ymd)}${a.heure ? ` à ${a.heure}` : ""}`}</small>
              </span>
              <em>Changer</em>
            </button>
          )}
          <Section
            droite={
              <button type="button" onClick={() => ouvrirFeuille("dossier", lead.id)} className="tel-modifier">
                <Pencil size={16} strokeWidth={2.2} /> Modifier
              </button>
            }
          >
            Ses infos
          </Section>
          {/* On touche n'importe quelle info pour la remplir ou la corriger. */}
          <button type="button" onClick={() => ouvrirFeuille("dossier", lead.id)} aria-label="Modifier ses infos" className="tel-infos">
            {infosDe(lead).map(([t, v]) => (
              <span key={t}>
                <i>{t}</i>
                <b className={v ? "" : "orange"}>{v || "À demander"}</b>
              </span>
            ))}
            {suivi && (
              <span>
                <i>Suivi par</i>
                <b>{suivi}</b>
              </span>
            )}
            {profil && (
              <span>
                <i>Profil</i>
                <b style={{ color: profil.classe }}>{profil.mot}</b>
              </span>
            )}
          </button>
          <button type="button" onClick={() => ouvrirClient(lead.id, { complete: true })} className="tel-lien">
            Voir la fiche complète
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
          <Section
            droite={
              utiles.length > 0 && (
                <button type="button" onClick={() => ouvrirClient(lead.id, { bulle: true })} className="tel-modifier">
                  Tout voir
                </button>
              )
            }
          >
            Commentaires
          </Section>
          <div className="tel-fil">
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
