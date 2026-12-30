import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowUp, Check, ChevronLeft, ChevronRight, FolderOpen, Headphones, House, Phone, Sparkles, UserRound, Wallet, Wrench } from "lucide-react";
import Assistant from "@/components/Assistant";
import AvisGoogle from "@/components/AvisGoogle";
import FeuilleBas from "@/components/FeuilleBas";
import { ASSISTANT, questionsDe } from "@/lib/assistant";
import Fil, { auteurDe, couleurDe, extraitDe, messagesDe } from "@/components/appli/Fil";
import { LogoCommentaires, LogoDocuments, LogoGmail, LogoRappel, LogoWhatsApp } from "@/components/appli/Logos";
import { Combine, EtiquetteTel, ilya, jourLong } from "@/components/appli/Morceaux";
import { NEWS_VIEWERS, formatPhone, statusInfo, telHref, type Lead } from "@/lib/crm";
import { chauffageDe, logementDe, surfaceDe } from "@/lib/essentielClient";
import { pasAvant } from "@/lib/rappel";
import { couleurTel, nomCourt } from "@/lib/etiquetteTel";
import { groupesDe, ouvrirClient, type DemandeClient } from "@/lib/ficheClient";
import { ETAPES_CLIENT, avancementDe, type Avancement } from "@/lib/avancement";
import { attribueA, quandAppeler } from "@/lib/fileAppel";
import { noterMot } from "@/components/appli/actions";
import { aWhatsApp, lienMot, motsPour } from "@/lib/motsWhatsApp";
import { noteLead, reponsesFacebook } from "@/lib/noteLead";
import { useSortie } from "@/lib/sortie";
import { ouvrirFeuille, useRetour } from "@/lib/telephone";
import { trancheInfo } from "@/lib/tranche";
import { dayLabel, hhmm, isMailReceived } from "@/pages/LeadChat";
import { patchLead } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// La fiche d'un client dans l'appli (maquette « F-A » choisie par Jonas le 28/12), faite pour quelqu'un qui n'est pas à
// l'aise avec un téléphone. Une seule page, presque tout sur un écran : le nom et l'étiquette en haut ; un bloc avec
// « Appeler » en grand, puis WhatsApp, Gmail, Rappel et Documents ; ses infos en quatre petites cases, qu'on touche pour
// corriger ; les commentaires entre nous (les derniers, la conversation entière s'ouvre dessus, Fil.tsx) ; le suivi. Affichée par components/ClientHote.tsx.
// ─────────────────────────────────────────────────────────────────────────

// Qualité du lead : le même cercle qui se remplit que dans les mails (scripts/icones-mail.cjs), mêmes seuils que la colonne « Note ».
const TOUR = 2 * Math.PI * 20.5;
function Note({ lead }: { lead: Lead }) {
  const x = noteLead(lead);
  if (!x) return null;
  const [mot, ton, a, b] = x.n >= 70 ? ["Bon profil", "vert", "#3ddc84", "#128a43"] : x.n >= 45 ? ["À vérifier", "orange", "#ffd057", "#ea9a12"] : ["Profil faible", "rouge", "#ff8a80", "#d92d20"];
  const pourquoi = x.raisons.map((r) => r.replace(/^[+-]\d+ /, "")).join(", ");
  return (
    <div className="tel-carte" data-note={ton} role="img" aria-label={`${mot}, ${x.n} % : ${pourquoi}`}>
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <defs>
          <linearGradient id="note-lead" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="20.5" />
        <circle className="plein" cx="24" cy="24" r="20.5" stroke="url(#note-lead)" strokeDasharray={`${(TOUR * x.n) / 100} ${TOUR}`} transform="rotate(-90 24 24)" />
        <text x="24" y="28.4" textAnchor="middle">
          {x.n}%
        </text>
      </svg>
      <span>
        {mot}
        <small>{pourquoi && pourquoi[0].toUpperCase() + pourquoi.slice(1)}</small>
      </span>
    </div>
  );
}

/** Un geste : son logo en couleur, son nom dessous. */
const Geste = ({ nom, nombre = 0, onClick, children }: { nom: string; nombre?: number; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick}>
    <i>
      {children}
      {nombre > 0 && <em>{nombre}</em>}
    </i>
    {nom}
  </button>
);

type Info = { t?: ReactNode; /** Ce qui manque : « Mail à demander ». */ manque?: string; gris?: boolean };
/** Un thème de ses infos : une petite case blanche. On la touche pour voir le détail et corriger. */
const Case = ({ nom, icone, infos, onClick }: { nom: string; icone: ReactNode; infos: Info[]; onClick: () => void }) => (
  <button type="button" className="tel-bloc tel-info" data-theme-info={nom} onClick={onClick}>
    <h3>
      {icone}
      {nom}
    </h3>
    {infos.map((x, k) => (
      <span key={k} className={x.t ? (x.gris ? "gris" : "") : "orange"}>
        {x.t || x.manque}
      </span>
    ))}
  </button>
);
const quandChantier = (ymd?: string, heure?: string) => (/^\d{4}-\d\d-\d\d/.test(ymd ?? "") ? `${jourLong(ymd!.slice(0, 10))}${heure ? ` à ${heure}` : ""}` : "");

/** Où en est ce client, en cinq étapes, et la prochaine chose à faire (Jonas, 29/12 ; règles dans lib/avancement.ts). */
function Parcours({ lead, email, avance: { faites, suite } }: { lead: Lead; email: string; avance: Avancement }) {
  const mot = suite?.mot && motsPour(lead).find((m) => m.k === suite.mot);
  // Les dates du chantier : comme la case « Chantier », la feuille n'est ouverte qu'à ceux qui gèrent le planning.
  const ouvrir = () => (suite?.feuille === "chantier" && !NEWS_VIEWERS.includes(email.toLowerCase()) ? ouvrirClient(lead.id, { complete: true }) : suite?.feuille && ouvrirFeuille(suite.feuille, lead.id));
  return (
    <section className="tel-bloc" data-parcours={faites} aria-label={`Avancement : ${faites} étapes sur ${ETAPES_CLIENT.length}`}>
      <ol>
        {ETAPES_CLIENT.map((t, k) => (
          <li key={t} className={k < faites ? "fait" : k === faites ? "ici" : ""} aria-current={k === faites ? "step" : undefined}>
            <i>{k < faites ? <Check size={15} strokeWidth={3.2} /> : k + 1}</i>
            {t}
          </li>
        ))}
      </ol>
      {suite && (
        <div data-suite={suite.mot ?? suite.feuille ?? ""}>
          <p>
            <small>À faire maintenant</small>
            {suite.t}
          </p>
          {mot ? (
            <a href={lienMot(lead, mot)} target="_blank" rel="noreferrer" onClick={() => void noterMot(lead, mot, email)} {...(mot.k === "bienvenue" ? { "data-bienvenue": "" } : {})}>
              <LogoWhatsApp taille={21} /> {suite.bouton}
            </a>
          ) : (
            suite.feuille && (
              <button type="button" onClick={ouvrir}>
                {suite.bouton}
              </button>
            )
          )}
        </div>
      )}
    </section>
  );
}

/** Toute la conversation, par-dessus la fiche. « Retour » y ramène. */
function Conversation({ lead, email, ecrire, onFermer }: { lead: Lead; email: string; ecrire: boolean; onFermer: () => void }) {
  const { part, fermer } = useSortie(onFermer, 210);
  useRetour(true, fermer);
  const tel = telHref(lead.phone);
  return (
    <div data-plein-ecran="" data-conversation="" role="dialog" aria-label={`Commentaires sur ${lead.name || "ce client"}`} className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
      <header className="tel-haut">
        <div className="tel-qui">
          <button type="button" onClick={fermer} aria-label="Retour" className="tel-retour">
            <ChevronLeft size={28} strokeWidth={2.2} />
          </button>
          <div>
            <h1>{lead.name || "Sans nom"}</h1>
            <small>Commentaires entre nous</small>
          </div>
          {tel && (
            <a href={tel} data-client={lead.id} aria-label="Appeler" className="tel-rond">
              <Combine taille={20} />
            </a>
          )}
        </div>
      </header>
      <section className="tel-page chat">
        <Fil lead={lead} email={email} ecrire={ecrire} />
      </section>
    </div>
  );
}

export default function FicheTel({ lead, email, commentaires, demande, onFermer }: { lead: Lead; email: string; /** Ouverte sur les commentaires (notification, bulle). */ commentaires?: boolean; /** Change à chaque ouverture demandée. */ demande?: DemandeClient | null; onFermer: () => void }) {
  const { part, fermer } = useSortie(onFermer, 210);
  useRetour(true, fermer);
  const [fil, setFil] = useState<"" | "lire" | "ecrire">("");
  const [aide, setAide] = useState(false);
  const derniere = questionsDe(lead)[0];
  // Après la fiche, jamais en même temps : « retour » ferme d'abord la conversation, puis la fiche.
  useLayoutEffect(() => setFil(!commentaires ? "" : demande?.ecrire ? "ecrire" : "lire"), [demande]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setAide(!!demande?.assistant), [demande]);
  // Le mail reçu est affiché ici : le repère « Réponse » disparaît du tableau.
  useEffect(() => {
    if (lead.mailNonLu) patchLead(lead.id, email, { mailNonLu: false }).catch(() => {});
  }, [lead.id, lead.mailNonLu, email]);

  const f = lead.fields;
  const a = quandAppeler(lead);
  const s = statusInfo(lead.status);
  const tel = telHref(lead.phone);
  const messages = messagesDe(lead);
  const avance = avancementDe(lead);
  const corriger = (ou?: string) => ouvrirFeuille("dossier", lead.id, undefined, ou);
  const contact: Info[] = [
    { t: lead.phone && formatPhone(lead.phone), manque: "Numéro à demander" },
    { t: lead.email, manque: "Mail à demander" },
    { t: [lead.postalCode, lead.city].filter(Boolean).join(" "), manque: "Ville à demander" },
    ...(f.r_creneau ? [{ t: `Appeler : ${f.r_creneau}` }] : []),
  ];
  const maison: Info[] = [
    ...(logementDe(lead) ? [{ t: logementDe(lead) }] : []),
    { t: chauffageDe(lead), manque: "Chauffage à demander" },
    { t: surfaceDe(lead), manque: "Surface à demander" },
  ];
  const tranche = trancheInfo(f.tranche || String(reponsesFacebook(lead)["Revenus"] ?? ""));
  const fiscal = Number(String(f.revenuFiscal ?? "").replace(/[^\d]/g, ""));
  const foyer = String(f.foyerSite ?? "").replace(/\D+$/, "");
  const revenus: Info[] = [
    { t: foyer && `${foyer} personne${foyer === "1" ? "" : "s"}`, manque: "Foyer à demander" },
    {
      t: tranche && (
        <>
          Profil <u style={{ background: tranche.color }} /> {tranche.name}
        </>
      ),
      manque: "Revenus à demander",
    },
    ...(fiscal ? [{ t: `${fiscal.toLocaleString("fr-FR")} € par an` }] : []),
  ];
  const jourDe = (nom: string, t: string): Info => ({ t: `${nom} : ${t ? t[0].toLowerCase() + t.slice(1) : "pas prévue"}`, gris: !t });
  const chantier: Info[] = [jourDe("Pré-visite", quandChantier(f.dateVt, f.heureVt)), jourDe("Pose", f.pipeline === "Installé" && !f.datePose ? "faite" : quandChantier(f.datePose, f.heurePose))];
  const suiviPar = attribueA(lead);
  const groupes = groupesDe(lead.board || "leads");
  const groupe = groupes.find((g) => g.id === lead.group) ?? groupes[0];
  return (
    <>
      <div data-plein-ecran="" data-fiche-tel="" role="dialog" aria-label={lead.name || "Client"} className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
        <header className="tel-haut">
          <div className="tel-qui">
            <button type="button" onClick={fermer} aria-label="Retour" className="tel-retour">
              <ChevronLeft size={28} strokeWidth={2.2} />
            </button>
            <div>
              <h1>{lead.name || "Sans nom"}</h1>
              <small>{[lead.city, lead.createdAt && `reçu ${ilya(lead.createdAt, Date.now())}`].filter(Boolean).join(" · ")}</small>
            </div>
            <EtiquetteTel texte={s.label} hex={couleurTel(s)} de={lead.name} fleche onClick={(b) => ouvrirFeuille("etiquette", lead.id, b)} />
          </div>
        </header>
        <div className="tel-corps">
          <div className="tel-blanc fiche">
            {avance && <Parcours lead={lead} email={email} avance={avance} />}
            <div className="tel-bloc" data-gestes="">
              {tel ? (
                <a href={tel} data-client={lead.id} className="tel-go appel">
                  <Combine taille={20} /> Appeler
                </a>
              ) : (
                <button type="button" className="tel-go numero" onClick={() => corriger("Contact")}>
                  Ajouter son numéro
                </button>
              )}
              <div className="tel-gestes">
                {aWhatsApp(lead.phone) && (
                  <Geste nom="WhatsApp" onClick={() => ouvrirFeuille("ecrire", lead.id)}>
                    <LogoWhatsApp />
                  </Geste>
                )}
                <Geste nom="Gmail" onClick={() => ouvrirClient(lead.id, { bulle: true, mail: true })}>
                  <LogoGmail />
                </Geste>
                <Geste nom="Rappel" onClick={() => ouvrirFeuille("rappel", lead.id)}>
                  <LogoRappel />
                </Geste>
                <Geste nom="Documents" nombre={lead.docCount} onClick={() => ouvrirFeuille("documents", lead.id)}>
                  <LogoDocuments />
                </Geste>
              </div>
            </div>
            {lead.rappelLe && (
              <button type="button" data-rappel="" onClick={() => ouvrirFeuille("rappel", lead.id)} className={`tel-carte ${a.quand === "retard" || pasAvant(lead) ? "retard" : ""}`}>
                <LogoRappel taille={27} />
                <span>
                  {a.quand === "retard" ? "Rappel en retard" : pasAvant(lead) ? "Ne pas appeler avant" : "À rappeler"}
                  <small>{`${jourLong(a.ymd)}${a.heure ? ` à ${a.heure}` : ""}${pasAvant(lead) ? ", choisi par le client" : ""}`}</small>
                </span>
                <em>Changer</em>
              </button>
            )}
            <Note lead={lead} />
            <div className="tel-quatre">
              <Case nom="Contact" icone={<Phone />} infos={contact} onClick={() => corriger("Contact")} />
              <Case nom="Maison" icone={<House />} infos={maison} onClick={() => corriger("Maison")} />
              <Case nom="Revenus" icone={<Wallet />} infos={revenus} onClick={() => corriger("Revenus")} />
              <Case nom="Chantier" icone={<Wrench />} infos={chantier} onClick={() => (NEWS_VIEWERS.includes(email.toLowerCase()) ? ouvrirFeuille("chantier", lead.id) : ouvrirClient(lead.id, { complete: true }))} />
            </div>
            <button type="button" data-aide="" onClick={() => setAide(true)} className="tel-carte assistant">
              <Sparkles size={22} strokeWidth={2.1} />
              <span>
                Demander à {ASSISTANT}
                <small>{!derniere ? "Une question sur ce client ?" : derniere.reponse ? `Réponse : ${derniere.reponse}` : "Question enregistrée, réponse en attente"}</small>
              </span>
              <ChevronRight size={19} strokeWidth={2.2} />
            </button>
            <section className="tel-bloc" data-commentaires="">
              <h2>
                <LogoCommentaires />
                <span>
                  Commentaires <small>entre nous</small>
                </span>
                {messages.length > 0 && (
                  <button type="button" onClick={() => setFil("lire")} className="tel-modifier">
                    {messages.length > 2 ? `Voir les ${messages.length}` : "Voir tout"} <ChevronRight size={16} strokeWidth={2.4} />
                  </button>
                )}
              </h2>
              {messages.slice(-2).map((n) => {
                const client = isMailReceived(n);
                const moi = !client && n.by === email;
                return (
                  <div key={n.id} className={`tel-bulle ${moi ? "moi" : client ? "client" : ""}`}>
                    <button type="button" className="voir" aria-label="Voir les commentaires" onClick={() => setFil("lire")} />
                    {!moi && <small style={client ? undefined : { color: couleurDe(n.by) }}>{auteurDe(n, email)}</small>}
                    {extraitDe(n)}
                    <time>
                      {dayLabel(n.at) === "Aujourd'hui" ? "" : `${dayLabel(n.at)}, `}
                      {hhmm(n.at)}
                    </time>
                  </div>
                );
              })}
              {/* flushSync : l'iPhone n'ouvre le clavier que pendant le toucher. */}
              <button type="button" data-ecrire="" onClick={() => flushSync(() => setFil("ecrire"))} className="tel-faux">
                Écrire à l'équipe…
                <i>
                  <ArrowUp size={19} strokeWidth={2.4} />
                </i>
              </button>
            </section>
            <AvisGoogle lead={lead} email={email} appli />
            {groupes.length > 1 && (
              <button type="button" data-ranger="" onClick={() => ouvrirFeuille("groupe", lead.id)} className="tel-carte suivi">
                <FolderOpen size={21} strokeWidth={2.1} />
                <span>
                  Groupe
                  <small>{nomCourt(groupe.title)}</small>
                </span>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            )}
            {/* Qui le suit ; la feuille donne aussi son étape et la fiche complète. */}
            <button type="button" data-theme-info="Suivi" onClick={() => corriger("Suivi")} className="tel-carte suivi">
              <UserRound size={21} strokeWidth={2.1} />
              <span>
                Suivi
                <small>{suiviPar ? `Par ${suiviPar}` : "Personne ne suit"}</small>
              </span>
              <ChevronRight size={19} strokeWidth={2.2} />
            </button>
            {/* Leads du robot d'appel : l'enregistrement (functions/appelsRobot.js). */}
            {/^https:\/\//.test(f.r_ecouter ?? "") && (
              <a href={f.r_ecouter} target="_blank" rel="noreferrer" data-ecouter="" className="tel-carte">
                <Headphones size={21} strokeWidth={2.1} />
                <span>Écouter l'appel du robot</span>
                <ChevronRight size={19} strokeWidth={2.2} />
              </a>
            )}
          </div>
        </div>
      </div>
      {aide && (
        <FeuilleBas titre={`Demander à ${ASSISTANT}`} sousTitre={lead.name} onFermer={() => setAide(false)}>
          <Assistant lead={lead} />
        </FeuilleBas>
      )}
      {fil && <Conversation lead={lead} email={email} ecrire={fil === "ecrire"} onFermer={() => setFil("")} />}
    </>
  );
}
