import type { CSSProperties } from "react";
import Avatar from "@/components/Avatar";
import { LogoGmail, LogoWhatsApp } from "@/components/appli/Logos";
import { Dessin, DESSIN_NOTIF } from "@/components/appli/Dessins";
import type { CrmNotif } from "@/lib/crmNotifs";
import { memberName, useTeam } from "@/lib/crmTeam";
import type { Canal } from "@/lib/envois";

// La photo de la personne, avec le logo de ce qu'elle a envoyé collé en bas à droite (Jonas, 30/12). La boîte contact@ et
// les envois automatiques n'ont pas de photo : le logo prend toute la place.
const LogoSms = ({ taille = 31 }: { taille?: number }) => (
  <svg data-garder-couleurs="" width={taille} height={taille} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#3b82f6" d="M12 2.5C6.2 2.5 1.8 6.3 1.8 11c0 2.6 1.4 4.9 3.6 6.5L4.6 21.5l4.6-2.2c.9.2 1.8.3 2.8.3 5.8 0 10.2-3.8 10.2-8.5S17.8 2.5 12 2.5Z" />
    <circle cx="7.7" cy="11.1" r="1.4" fill="#fff" />
    <circle cx="12" cy="11.1" r="1.4" fill="#fff" />
    <circle cx="16.3" cy="11.1" r="1.4" fill="#fff" />
  </svg>
);
const LOGOS = { whatsapp: LogoWhatsApp, gmail: LogoGmail, sms: LogoSms };

/** Pas une personne : la boîte contact@, ou une automatisation. */
const sansVisage = (by: string) => !by.includes("@") || /^contact@/i.test(by);

export default function PhotoAuteur({ by, client, canal, taille = 40 }: { by: string; /** Message venu du client : ses initiales. */ client?: string; canal?: Canal; taille?: number }) {
  const equipe = useTeam();
  const Logo = canal && LOGOS[canal];
  const nom = client ?? equipe?.find((m) => m.email.toLowerCase() === by.toLowerCase())?.name ?? memberName(by);
  const photo = client === undefined ? equipe?.find((m) => m.email.toLowerCase() === by.toLowerCase())?.photoUrl : undefined;
  const seul = client === undefined && sansVisage(by);
  return (
    <span data-photo-auteur={canal ?? ""} className="photo-auteur" style={{ "--p": `${taille}px` } as CSSProperties}>
      {seul ? <i className="logo-seul">{Logo ? <Logo taille={Math.round(taille * 0.6)} /> : <img src="/crm-app-192.png" alt="" />}</i> : <Avatar name={nom} photoUrl={photo} size={taille} className={client === undefined ? "" : "du-client"} />}
      {!seul && Logo && (
        <i className="logo-colle">
          <Logo taille={Math.round(taille * 0.34)} />
        </i>
      )}
    </span>
  );
}

/** Une notification : la photo de la personne avec le dessin du type collé dessus (Jonas, 30/12) ; un mail de client, ses
 *  initiales et le logo de Gmail. Rien de personne (rappel, nouveau lead, planning…) : le dessin en grand. */
export function PhotoNotif({ n, client = "", taille }: { n: CrmNotif; client?: string; taille: number }) {
  const equipe = useTeam();
  const dessin = DESSIN_NOTIF[n.kind] ?? "cloche";
  const mail = n.kind === "mails";
  const by = (n.by ?? "").toLowerCase();
  const membre = by && !sansVisage(by) ? equipe?.find((m) => m.email.toLowerCase() === by) : undefined;
  const nom = mail ? client || n.title.match(/^\S+\s+(.+) a écrit un mail/)?.[1] || "Client" : membre?.name ?? "";
  if (!nom)
    return (
      <span data-photo-notif="" className="photo-auteur dessin" style={{ "--p": `${taille}px` } as CSSProperties}>
        <Dessin d={dessin} size={taille} />
      </span>
    );
  return (
    <span data-photo-notif={n.kind} className="photo-auteur" style={{ "--p": `${taille}px` } as CSSProperties}>
      <Avatar name={nom} photoUrl={membre?.photoUrl} size={taille} className={mail ? "du-client" : ""} />
      <i className="logo-colle">{mail ? <LogoGmail taille={Math.round(taille * 0.34)} /> : n.kind === "whatsapp" ? <LogoWhatsApp taille={Math.round(taille * 0.34)} /> : <Dessin d={dessin} size={Math.round(taille * 0.4)} />}</i>
    </span>
  );
}
