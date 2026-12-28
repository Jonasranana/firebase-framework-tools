import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AlarmClock, ChevronLeft, ChevronRight, FileText, Headphones, Mail, MessageCircle, Pencil } from "lucide-react";
import AvisGoogle from "@/components/AvisGoogle";
import Fil, { auteurDe, dernierMessage, extraitDe } from "@/components/appli/Fil";
import { Combine, EtiquetteTel, Section, WhatsAppPlein, jourLong } from "@/components/appli/Morceaux";
import { LEADS_BOARD_ID, formatPhone, statusInfo, telHref, type Lead } from "@/lib/crm";
import { chauffageDe, surfaceDe } from "@/lib/essentielClient";
import { nomCourt } from "@/lib/etiquetteTel";
import { groupesDe, ouvrirClient } from "@/lib/ficheClient";
import { attribueA, quandAppeler } from "@/lib/fileAppel";
import { noterMot } from "@/components/appli/actions";
import { aAccueillir, aWhatsApp, lienMot, motsPour } from "@/lib/motsWhatsApp";
import { noteLead, reponsesFacebook } from "@/lib/noteLead";
import { useSortie } from "@/lib/sortie";
import { ouvrirFeuille, useRetour } from "@/lib/telephone";
import { trancheInfo } from "@/lib/tranche";
import { dayLabel, estMessage } from "@/pages/LeadChat";
import { patchLead } from "@/pages/LeadsCRM";

// ─────────────────────────────────────────────────────────────────────────
// La fiche d'un client dans l'appli, faite pour quelqu'un qui n'est pas à l'aise avec un téléphone (Jonas, 27 et
// 28/12). En haut, toujours visibles : son nom, son étiquette et deux onglets. « Ses infos » : Appeler, quatre gestes
// avec leur nom, puis ses infos rangées par thème. « Commentaires » : une vraie conversation (Fil.tsx). On touche
// l'onglet ou on glisse. Affichée par components/ClientHote.tsx, par-dessus n'importe quel écran.
// ─────────────────────────────────────────────────────────────────────────

// Qualité du lead en un mot (mêmes seuils que la colonne « Note »).
const profilDe = (l: Lead) => {
  const x = noteLead(l);
  if (!x) return null;
  return { mot: x.n >= 70 ? "Bon profil" : x.n >= 45 ? "À vérifier" : "Profil faible", couleur: x.n >= 70 ? "var(--t-vert)" : x.n >= 45 ? "var(--t-orange)" : "var(--t-gris)" };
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

type Info = [nom: string, valeur: string | undefined, couleur?: string];
/** Un thème : on touche n'importe où dessus pour remplir ou corriger. Ce qui manque est écrit « À demander ». */
const Bloc = ({ infos, cases, onClick }: { infos: Info[]; cases?: boolean; onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Modifier ses infos" className={cases ? "tel-cases" : "tel-infos"}>
    {infos.map(([t, v, couleur]) => (
      <span key={t}>
        <i>{t}</i>
        <b className={v ? "" : "orange"} style={couleur ? { color: couleur } : undefined}>
          {v || "À demander"}
        </b>
      </span>
    ))}
  </button>
);

const ONGLETS = ["infos", "commentaires"] as const;
export default function FicheTel({ lead, email, commentaires, demande, onFermer }: { lead: Lead; email: string; /** Ouverte sur les commentaires (notification, bulle). */ commentaires?: boolean; /** Change à chaque ouverture demandée. */ demande?: unknown; onFermer: () => void }) {
  const { part, fermer } = useSortie(onFermer, 210);
  useRetour(true, fermer);
  const [onglet, setOnglet] = useState(commentaires ? 1 : 0);
  const cadre = useRef<HTMLDivElement>(null);
  const placer = (n: number, doux = true) => {
    const c = cadre.current;
    c?.scrollTo({ left: n * c.clientWidth, behavior: doux && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "auto" });
  };
  const actuel = useRef(onglet);
  actuel.current = onglet;
  useLayoutEffect(() => {
    setOnglet(commentaires ? 1 : 0);
    placer(commentaires ? 1 : 0, false);
  }, [demande]); // eslint-disable-line react-hooks/exhaustive-deps
  // Le téléphone tourne : on reste sur le même onglet.
  useEffect(() => {
    const o = new ResizeObserver(() => placer(actuel.current, false));
    if (cadre.current) o.observe(cadre.current);
    return () => o.disconnect();
  }, []);
  // On quitte la conversation : le clavier se ferme.
  useEffect(() => {
    if (onglet === 0 && document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur();
  }, [onglet]);
  // Le mail reçu est affiché ici : le repère « Réponse » disparaît du tableau.
  useEffect(() => {
    if (lead.mailNonLu) patchLead(lead.id, email, { mailNonLu: false }).catch(() => {});
  }, [lead.id, lead.mailNonLu, email]);

  const f = lead.fields;
  const a = quandAppeler(lead);
  const s = statusInfo(lead.status);
  const tel = telHref(lead.phone);
  const profil = profilDe(lead);
  const dernier = dernierMessage(lead);
  const accueil = aAccueillir(lead) ? motsPour(lead, email).find((m) => m.k === "bienvenue") : undefined;
  const nombre = (lead.notes ?? []).filter(estMessage).length;
  const groupes = groupesDe(lead.board || LEADS_BOARD_ID);
  const groupe = groupes.find((g) => g.id === lead.group);
  const corriger = () => ouvrirFeuille("dossier", lead.id);
  const contact: Info[] = [
    ["Téléphone", lead.phone && formatPhone(lead.phone)],
    ["Mail", lead.email],
    ["Ville", [lead.postalCode, lead.city].filter(Boolean).join(" ")],
    ...(f.r_creneau ? [["Préfère être appelé", f.r_creneau] as Info] : []),
  ];
  const maison: Info[] = [
    ["Chauffage", chauffageDe(lead)],
    ["Surface", surfaceDe(lead)],
    ["Personnes", f.foyerSite && f.foyerSite.replace(/\D+$/, "")],
    ["Revenus", trancheInfo(f.tranche || String(reponsesFacebook(lead)["Revenus"] ?? ""))?.name],
  ];
  const suivi: Info[] = [
    ["Suivi par", attribueA(lead) || "Personne"],
    ...(groupe ? [["Groupe", nomCourt(groupe.title)] as Info] : []),
    ...(profil ? [["Profil", profil.mot, profil.couleur] as Info] : []),
    ...(lead.createdAt ? [["Arrivé le", new Date(lead.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })] as Info] : []),
  ];
  return (
    <div data-plein-ecran="" data-fiche-tel="" role="dialog" aria-label={lead.name || "Client"} className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
      <header className="tel-haut">
        <div className="tel-qui">
          <button type="button" onClick={fermer} aria-label="Retour" className="tel-retour">
            <ChevronLeft size={28} strokeWidth={2.2} />
          </button>
          <div>
            <h1>{lead.name || "Sans nom"}</h1>
            <EtiquetteTel texte={s.label} hex={s.hex} de={lead.name} fleche onClick={() => ouvrirFeuille("etiquette", lead.id)} />
          </div>
          {tel && (
            <a href={tel} data-client={lead.id} aria-label="Appeler" aria-hidden={onglet === 0} tabIndex={onglet ? 0 : -1} className={`tel-rond ${onglet ? "" : "cache"}`}>
              <Combine taille={20} />
            </a>
          )}
        </div>
        <div role="tablist" className="tel-deuxonglets">
          {["Ses infos", "Commentaires"].map((t, n) => (
            <button key={t} type="button" role="tab" data-onglet-fiche={ONGLETS[n]} aria-selected={onglet === n} onClick={() => (setOnglet(n), placer(n))}>
              {t}
              {n === 1 && nombre > 0 && <sup>{nombre}</sup>}
            </button>
          ))}
        </div>
      </header>
      <div ref={cadre} className="tel-pages" onScroll={(e) => e.target === e.currentTarget && setOnglet(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}>
        <section role="tabpanel" aria-label="Ses infos" aria-hidden={onglet !== 0} className="tel-page">
          <div className="tel-tete">
            {tel ? (
              <a href={tel} data-client={lead.id} className="tel-go">
                <Combine taille={20} /> Appeler
              </a>
            ) : (
              <button type="button" className="tel-go sans" onClick={corriger}>
                Ajouter son numéro
              </button>
            )}
            <div className="tel-gestes">
              {aWhatsApp(lead.phone) && (
                <Geste nom="WhatsApp" onClick={() => ouvrirFeuille("ecrire", lead.id)}>
                  <WhatsAppPlein taille={25} />
                </Geste>
              )}
              <Geste nom="Mail" onClick={() => ouvrirClient(lead.id, { bulle: true, mail: true })}>
                <Mail size={23} strokeWidth={1.9} />
              </Geste>
              <Geste nom="Rappel" onClick={() => ouvrirFeuille("rappel", lead.id)}>
                <AlarmClock size={23} strokeWidth={1.9} />
              </Geste>
              <Geste nom="Documents" nombre={lead.docCount} onClick={() => ouvrirFeuille("documents", lead.id)}>
                <FileText size={23} strokeWidth={1.9} />
              </Geste>
            </div>
          </div>
          <div className="tel-blanc">
            {lead.rappelLe && (
              <button type="button" data-rappel="" onClick={() => ouvrirFeuille("rappel", lead.id)} className={`tel-carte ${a.quand === "retard" ? "retard" : ""}`}>
                <AlarmClock size={22} strokeWidth={1.9} />
                <span>
                  {a.quand === "retard" ? "Rappel en retard" : "À rappeler"}
                  <small>{`${jourLong(a.ymd)}${a.heure ? ` à ${a.heure}` : ""}`}</small>
                </span>
                <em>Changer</em>
              </button>
            )}
            {accueil && (
              <a href={lienMot(lead, accueil)} target="_blank" rel="noreferrer" data-bienvenue="" onClick={() => void noterMot(lead, accueil, email)} className="tel-carte accueil">
                <WhatsAppPlein taille={24} />
                <span>
                  Message de bienvenue
                  <small>Déjà écrit, avec la brochure</small>
                </span>
                <em>Envoyer</em>
              </a>
            )}
            {dernier && (
              <button type="button" data-dernier="" onClick={() => (setOnglet(1), placer(1))} className="tel-carte">
                <MessageCircle size={22} strokeWidth={1.9} />
                <span>
                  {auteurDe(dernier, email)}, {dayLabel(dernier.at).toLowerCase()}
                  <small>{extraitDe(dernier)}</small>
                </span>
                <ChevronRight size={18} strokeWidth={2.2} />
              </button>
            )}
            <Section
              droite={
                <button type="button" onClick={corriger} className="tel-modifier">
                  <Pencil size={15} strokeWidth={2.2} /> Modifier
                </button>
              }
            >
              Contact
            </Section>
            <Bloc infos={contact} onClick={corriger} />
            <Section>Sa maison</Section>
            <Bloc cases infos={maison} onClick={corriger} />
            <Section>Suivi</Section>
            <Bloc infos={suivi} onClick={corriger} />
            <div style={{ marginTop: 12 }}>
              <AvisGoogle lead={lead} email={email} appli />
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
            </div>
          </div>
        </section>
        <section role="tabpanel" aria-label="Commentaires" aria-hidden={onglet !== 1} className="tel-page chat">
          <Fil lead={lead} email={email} />
        </section>
      </div>
    </div>
  );
}
