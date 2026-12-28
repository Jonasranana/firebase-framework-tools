import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { ArrowUp, ChevronLeft, ChevronRight, FileText, Headphones, House, Pencil, Phone, Wallet, Wrench } from "lucide-react";
import AvisGoogle from "@/components/AvisGoogle";
import Fil, { auteurDe, couleurDe, extraitDe, messagesDe } from "@/components/appli/Fil";
import { LogoCommentaires, LogoDocuments, LogoGmail, LogoRappel, LogoWhatsApp } from "@/components/appli/Logos";
import { Combine, EtiquetteTel, ilya, jourLong } from "@/components/appli/Morceaux";
import { LEADS_BOARD_ID, NEWS_VIEWERS, formatPhone, statusInfo, telHref, type Lead } from "@/lib/crm";
import { chauffageDe, logementDe, surfaceDe } from "@/lib/essentielClient";
import { pasAvant } from "@/lib/rappel";
import { couleurTel, nomCourt } from "@/lib/etiquetteTel";
import { groupesDe, ouvrirClient, type DemandeClient } from "@/lib/ficheClient";
import { attribueA, quandAppeler } from "@/lib/fileAppel";
import { noterMot } from "@/components/appli/actions";
import { aAccueillir, aWhatsApp, lienMot, motsPour } from "@/lib/motsWhatsApp";
import { noteLead, reponsesFacebook } from "@/lib/noteLead";
import { useSortie } from "@/lib/sortie";
import { ouvrirFeuille, useRetour } from "@/lib/telephone";
import { trancheInfo } from "@/lib/tranche";
import { dayLabel, hhmm, isMailReceived } from "@/pages/LeadChat";
import { patchLead } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// La fiche d'un client dans l'appli (maquette « F1 » choisie par Jonas le 28/12), faite pour quelqu'un qui n'est pas à
// l'aise avec un téléphone. Une seule page : le nom et l'étiquette en haut ; un bloc avec « Appeler » en grand, puis
// WhatsApp, Gmail, Rappel et Documents séparés par des traits ; ses infos ; les commentaires entre nous (les derniers,
// la conversation entière s'ouvre dessus, Fil.tsx) ; le suivi. Affichée par components/ClientHote.tsx.
// ─────────────────────────────────────────────────────────────────────────

// Qualité du lead en un mot (mêmes seuils que la colonne « Note »).
const profilDe = (l: Lead) => {
  const x = noteLead(l);
  if (!x) return null;
  return { mot: x.n >= 70 ? "Bon profil" : x.n >= 45 ? "À vérifier" : "Profil faible", couleur: x.n >= 70 ? "var(--t-vert)" : x.n >= 45 ? "var(--t-orange)" : "var(--t-gris)" };
};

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

type Info = [nom: string, valeur: string | undefined, couleur?: string, pastille?: string];
/** Des infos : on touche n'importe où dessus pour remplir ou corriger. Ce qui manque est écrit « À demander ». */
const Bloc = ({ infos, onClick }: { infos: Info[]; onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Modifier ses infos" className="tel-infos">
    {infos.map(([t, v, couleur, pastille]) => (
      <span key={t}>
        <i>{t}</i>
        <b className={v ? "" : "orange"} style={couleur ? { color: couleur } : undefined}>
          {pastille && <u style={{ background: pastille }} />}
          {v || "À demander"}
        </b>
      </span>
    ))}
  </button>
);
/** Un thème des infos, avec son titre (Jonas, 28/12) : contact, maison, revenus, chantier. */
const Theme = ({ nom, icone, infos, onClick }: { nom: string; icone: ReactNode; infos: Info[]; onClick: () => void }) => (
  <div className="tel-theme" data-theme-info={nom}>
    <h3>
      {icone}
      {nom}
    </h3>
    <Bloc infos={infos} onClick={onClick} />
  </div>
);
const quandChantier = (ymd?: string, heure?: string) => (/^\d{4}-\d\d-\d\d/.test(ymd ?? "") ? `${jourLong(ymd!.slice(0, 10))}${heure ? ` à ${heure}` : ""}` : "");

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
  // Après la fiche, jamais en même temps : « retour » ferme d'abord la conversation, puis la fiche.
  useLayoutEffect(() => setFil(!commentaires ? "" : demande?.ecrire ? "ecrire" : "lire"), [demande]); // eslint-disable-line react-hooks/exhaustive-deps
  // Le mail reçu est affiché ici : le repère « Réponse » disparaît du tableau.
  useEffect(() => {
    if (lead.mailNonLu) patchLead(lead.id, email, { mailNonLu: false }).catch(() => {});
  }, [lead.id, lead.mailNonLu, email]);

  const f = lead.fields;
  const a = quandAppeler(lead);
  const s = statusInfo(lead.status);
  const tel = telHref(lead.phone);
  const profil = profilDe(lead);
  const messages = messagesDe(lead);
  const accueil = aAccueillir(lead) ? motsPour(lead, email).find((m) => m.k === "bienvenue") : undefined;
  const groupes = groupesDe(lead.board || LEADS_BOARD_ID);
  const groupe = groupes.find((g) => g.id === lead.group);
  const corriger = (ou?: string) => ouvrirFeuille("dossier", lead.id, undefined, ou);
  const contact: Info[] = [
    ["Téléphone", lead.phone && formatPhone(lead.phone)],
    ["Gmail", lead.email],
    ["Ville", [lead.postalCode, lead.city].filter(Boolean).join(" ")],
    ...(f.r_creneau ? [["Préfère être appelé", f.r_creneau] as Info] : []),
  ];
  const maison: Info[] = [
    ...(logementDe(lead) ? [["Logement", logementDe(lead)] as Info] : []),
    ["Chauffage", chauffageDe(lead)],
    ["Surface", surfaceDe(lead)],
  ];
  const tranche = trancheInfo(f.tranche || String(reponsesFacebook(lead)["Revenus"] ?? ""));
  const fiscal = Number(String(f.revenuFiscal ?? "").replace(/[^\d]/g, ""));
  const revenus: Info[] = [
    ["Personnes au foyer", f.foyerSite && f.foyerSite.replace(/\D+$/, "")],
    ["Profil d'aides", tranche?.name, undefined, tranche?.color],
    ...(fiscal ? [["Revenu fiscal", `${fiscal.toLocaleString("fr-FR")} €`] as Info] : []),
  ];
  const chantier: Info[] = [
    ["Pré-visite", quandChantier(f.dateVt, f.heureVt) || "Pas prévue", "var(--t-gris)"],
    ["Pose", f.pipeline === "Installé" && !f.datePose ? "Faite" : quandChantier(f.datePose, f.heurePose) || "Pas prévue", "var(--t-gris)"],
  ].map(([t, v, c]) => (v === "Pas prévue" ? [t, v, c] : [t, v]) as Info);
  const suivi: Info[] = [
    ["Suivi par", attribueA(lead) || "Personne"],
    ...(groupe ? [["Groupe", nomCourt(groupe.title)] as Info] : []),
    ...(profil ? [["Profil", profil.mot, profil.couleur] as Info] : []),
    ...(lead.createdAt ? [["Arrivé le", new Date(lead.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })] as Info] : []),
  ];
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
            {accueil && (
              <a href={lienMot(lead, accueil)} target="_blank" rel="noreferrer" data-bienvenue="" onClick={() => void noterMot(lead, accueil, email)} className="tel-carte accueil">
                <LogoWhatsApp taille={27} />
                <span>
                  Message de bienvenue
                  <small>Déjà écrit, avec la brochure</small>
                </span>
                <em>Envoyer</em>
              </a>
            )}
            <section className="tel-bloc">
              <h2>
                <span>Ses infos</span>
                <button type="button" onClick={() => corriger()} className="tel-modifier">
                  <Pencil size={15} strokeWidth={2.2} /> Modifier
                </button>
              </h2>
              <Theme nom="Contact" icone={<Phone />} infos={contact} onClick={() => corriger("Contact")} />
              <Theme nom="Maison" icone={<House />} infos={maison} onClick={() => corriger("Maison")} />
              <Theme nom="Revenus" icone={<Wallet />} infos={revenus} onClick={() => corriger("Revenus")} />
              <Theme nom="Chantier" icone={<Wrench />} infos={chantier} onClick={() => (NEWS_VIEWERS.includes(email.toLowerCase()) ? ouvrirFeuille("chantier", lead.id) : ouvrirClient(lead.id, { complete: true }))} />
            </section>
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
            <section className="tel-bloc">
              <h2>
                <span>Suivi</span>
              </h2>
              <Bloc infos={suivi} onClick={() => corriger("Suivi")} />
              {/* Leads du robot d'appel : l'enregistrement (functions/appelsRobot.js). */}
              {/^https:\/\//.test(f.r_ecouter ?? "") && (
                <a href={f.r_ecouter} target="_blank" rel="noreferrer" data-ecouter="" className="tel-rang">
                  <Headphones size={22} strokeWidth={1.9} />
                  <span>Écouter l'appel du robot</span>
                  <ChevronRight size={19} strokeWidth={2.2} />
                </a>
              )}
              <button type="button" onClick={() => ouvrirClient(lead.id, { complete: true })} className="tel-rang">
                <FileText size={22} strokeWidth={1.9} />
                <span>Fiche complète</span>
                <ChevronRight size={19} strokeWidth={2.2} />
              </button>
            </section>
          </div>
        </div>
      </div>
      {fil && <Conversation lead={lead} email={email} ecrire={fil === "ecrire"} onFermer={() => setFil("")} />}
    </>
  );
}
