import { useState, type ReactNode } from "react";
import { ALargeSmall, Mail, Monitor, Moon, Palette, RefreshCw, ShieldCheck, Sun, Users, Zap } from "lucide-react";
import { BarrePage, CARTE, Onglets, TitreSection } from "@/components/BarrePage";
import { ReglageAppel, ReglageWhatsApp } from "@/components/AppelTel";
import { BlocReglages, ChoixReglage, Inter, LigneReglage } from "@/components/appli/Reglages";
import Avatar from "@/components/Avatar";
import VerrouIphone from "@/components/VerrouIphone";
import ReglagesNotifs, { AssistantIA } from "@/components/ReglagesNotifs";
import { useGrandTexte } from "@/lib/crmTheme";
import { DEMO } from "@/lib/demo";
import Automatismes from "@/pages/Automatismes";
import ProfileDialog from "@/pages/ProfileDialog";
import TeamPage from "@/pages/TeamPage";
import { useMailbox } from "@/pages/MailSyncStatus";
import type { PageTools } from "@/pages/AdminShell";
import type { SideItem } from "@/lib/crmSidebar";
import { useIsMobile } from "@/hooks/use-mobile";
import { appareilTactile, changerVersion } from "@/lib/telephone";
import { useTeam } from "@/lib/crmTeam";
import { ouvrirClient } from "@/lib/ficheClient";

// « Paramètres » (demande de Jonas du 24/12 : « de vrais paramètres ») : tous les réglages du CRM au
// même endroit. Les réglages d'affichage et les notifications sont propres à chaque appareil.
type Onglet = "moi" | "equipe" | "automatismes" | "mails" | "pages";

const lire = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const ecrire = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* non essentiel */
  }
};

function Reglage({ titre, aide, children }: { titre: string; aide?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-gray-900">{titre}</p>
        {aide && <p className="text-[12.5px] text-gray-500">{aide}</p>}
      </div>
      {children}
    </div>
  );
}

function Choix<T extends string>({ valeur, options, onChange, nom }: { valeur: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; nom: string }) {
  return (
    <div role="radiogroup" aria-label={nom} className="inline-flex rounded-lg bg-gray-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={valeur === o.id}
          onClick={() => onChange(o.id)}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold ${valeur === o.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function Parametres({ email, tools, onNavigate }: { email: string; tools: PageTools; onNavigate: (it: SideItem) => void }) {
  const [onglet, setOnglet] = useState<Onglet>("moi");
  const mobile = useIsMobile();
  const autres = mobile ? [] : tools.pagesHorsMenu;
  if (mobile) return <ParametresTel email={email} tools={tools} onNavigate={onNavigate} />;
  return (
    <div data-parametres={onglet}>
      <BarrePage>
        <Onglets<Onglet>
          items={[
            { id: "moi", label: "Mon CRM" },
            { id: "equipe", label: "Équipe et accès" },
            ...(DEMO ? [] : ([{ id: "automatismes", label: "Automatismes" }, { id: "mails", label: "Boîte mail" }] as const)),
            ...(autres.length ? ([{ id: "pages", label: "Autres pages" }] as const) : []),
          ]}
          actif={onglet}
          onChange={setOnglet}
        />
      </BarrePage>
      {onglet === "moi" && <MonCrm email={email} tools={tools} />}
      {onglet === "equipe" && <TeamPage email={email} onOpenLead={(id) => ouvrirClient(id)} />}
      {onglet === "automatismes" && <Automatismes />}
      {onglet === "mails" && <BoiteMail email={email} />}
      {onglet === "pages" && (
        <ul className={`${CARTE} divide-y divide-[#eef1f6]`}>
          {autres.map((it) => (
            <li key={it.id}>
              <button type="button" data-page={it.page} onClick={() => onNavigate(it)} className="flex w-full items-center px-4 py-3 text-left text-[14px] font-semibold text-gray-900 hover:bg-[#f8fafc] hover:text-[#1f4b7f]">
                {it.title}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Appli : tous les réglages sur un seul écran, comme les réglages d'un téléphone. Équipe et Automatismes s'ouvrent dans leur page.
function ParametresTel({ email, tools, onNavigate }: { email: string; tools: PageTools; onNavigate: (it: SideItem) => void }) {
  const [grand, basculerGrand] = useGrandTexte();
  const equipe = useTeam();
  const moi = equipe?.find((m) => m.email === email.toLowerCase());
  const [edite, setEdite] = useState(false);
  const aller = (page: "equipe" | "automatismes", title: string) => onNavigate({ id: page, page, title } as SideItem);
  return (
    <div data-parametres="appli" className="rg-liste">
      <div className="tel-bloc rg rg-profil">
        <LigneReglage
          repere="profil"
          icone={undefined}
          titre={
            <span className="flex items-center gap-4">
              <Avatar name={moi?.name || email} photoUrl={moi?.photoUrl} size={60} />
              <span className="min-w-0">
                {moi?.name || email}
                <small>{[moi?.title, moi?.phone].filter(Boolean).join(" · ") || email}</small>
                <small className="lien">Modifier mon profil</small>
              </span>
            </span>
          }
          onClick={moi ? () => setEdite(true) : undefined}
        />
      </div>
      <BlocReglages titre="Ce téléphone">
        <ReglageAppel />
        <ReglageWhatsApp />
        <LigneReglage
          icone={<Palette />}
          titre="Couleurs"
          droite={
            <ChoixReglage
              nom="Couleurs du CRM"
              valeur={tools.theme}
              onChange={() => tools.basculerTheme()}
              options={[
                { id: "clair", label: <><Sun size={15} /> Clair</> },
                { id: "sombre", label: <><Moon size={15} /> Sombre</> },
              ]}
            />
          }
        />
        <LigneReglage repere="grand-texte" icone={<ALargeSmall />} titre="Grand texte" aide="Tout est écrit plus gros" droite={<Inter nom="Grand texte" actif={grand} onChange={basculerGrand} />} />
        <LigneReglage repere="ordinateur" icone={<Monitor />} titre="Version ordinateur" aide="La page complète, en plus petit" onClick={() => changerVersion(true)} />
      </BlocReglages>
      <VerrouIphone />
      <ReglagesNotifs email={email} />
      <BlocReglages titre="L'entreprise">
        <LigneReglage repere="equipe" icone={<Users />} titre="Équipe et accès" aide={equipe ? `${equipe.length} personnes` : "Qui a accès au CRM"} onClick={() => aller("equipe", "Équipe")} />
        {!DEMO && <LigneReglage repere="automatismes" icone={<Zap />} titre="Automatismes" aide="Ce que le CRM fait seul" onClick={() => aller("automatismes", "Automatismes")} />}
        {!DEMO && <LigneMails email={email} />}
      </BlocReglages>
      <AssistantIA email={email} />
      <BlocReglages titre="À propos">
        <LigneReglage icone={<ShieldCheck />} titre="Politique de confidentialité" href="/confidentialite#appli" />
      </BlocReglages>
      {edite && moi && <ProfileDialog key={moi.email} member={moi} open onClose={() => setEdite(false)} />}
    </div>
  );
}

function LigneMails({ email }: { email: string }) {
  const { label, message, bad, busy, refresh } = useMailbox(email);
  return (
    <LigneReglage
      repere="mails"
      icone={<Mail />}
      titre="Mails de contact@"
      aide={busy ? "Lecture en cours…" : bad ? `${label}${message ? ` : ${message}` : ""}` : label.replace("Mails : jamais lus", "Jamais lus").replace(/^Mails /, "Lus ")}
      alerte={bad}
      droite={
        <button type="button" onClick={refresh} disabled={busy} aria-label="Lire les nouveaux mails maintenant" className="rg-bouton">
          <RefreshCw size={19} strokeWidth={2.1} className={busy ? "animate-spin" : ""} />
        </button>
      }
    />
  );
}

function MonCrm({ email, tools }: { email: string; tools: PageTools }) {
  const moi = useTeam()?.find((m) => m.email === email.toLowerCase());
  const [edite, setEdite] = useState(false);
  const [vue, setVue] = useState<"tableau" | "liste">(lire("crm-leads-view") === "liste" ? "liste" : "tableau");
  return (
    <div className="grid items-start gap-3 lg:grid-cols-2">
      <div className="space-y-3">
      <section className={`${CARTE} p-4`}>
        <TitreSection>Mon profil</TitreSection>
        <div className="mt-3 flex items-center gap-3">
          <Avatar name={moi?.name || email} photoUrl={moi?.photoUrl} size={56} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold text-gray-900">{moi?.name || email}</p>
            <p className="truncate text-[13px] text-gray-500">{[moi?.title, moi?.phone].filter(Boolean).join(" · ") || "Équipe IP5"}</p>
            <p className="truncate text-[13px] text-gray-500">{email}</p>
          </div>
        </div>
        <button type="button" disabled={!moi} onClick={() => setEdite(true)} className="mt-3 rounded-lg border border-[#dfe5ee] px-3 py-2 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#f1f5fa] disabled:opacity-50">
          Modifier mon profil et ma photo
        </button>
        {edite && moi && <ProfileDialog key={moi.email} member={moi} open onClose={() => setEdite(false)} />}
      </section>

      <section className={`${CARTE} px-4 pb-1 pt-4`}>
        <TitreSection>Affichage sur cet appareil</TitreSection>
        <div className="mt-1 divide-y divide-[#eef1f6]">
          <Reglage titre="Couleurs du CRM">
            <Choix
              nom="Couleurs du CRM"
              valeur={tools.theme}
              onChange={(v) => v !== tools.theme && tools.basculerTheme()}
              options={[
                { id: "clair", label: <><Sun size={14} /> Clair</> },
                { id: "sombre", label: <><Moon size={14} /> Sombre</> },
              ]}
            />
          </Reglage>
          {appareilTactile() && (
            <Reglage titre="Version du CRM" aide="Appli comme sur le téléphone, ou page complète">
              <Choix nom="Version du CRM" valeur="ordi" onChange={(v) => v === "appli" && changerVersion(false)} options={[{ id: "appli", label: "Appli" }, { id: "ordi", label: "Ordinateur" }]} />
            </Reglage>
          )}
          <>
              <Reglage titre="Menu de gauche" aide="Sur ordinateur">
                <Choix nom="Menu de gauche" valeur={tools.compact ? "reduit" : "ouvert"} onChange={(v) => tools.setCompact(v === "reduit")} options={[{ id: "ouvert", label: "Ouvert" }, { id: "reduit", label: "Réduit" }]} />
              </Reglage>
              <Reglage titre="Pac Pac sur ordinateur" aide="La vue affichée quand on l'ouvre">
                <Choix nom="Pac Pac sur ordinateur" valeur={vue} onChange={(v) => (setVue(v), ecrire("crm-leads-view", v))} options={[{ id: "tableau", label: "Tableau" }, { id: "liste", label: "Liste" }]} />
              </Reglage>
          </>
        </div>
      </section>
      </div>

      <div className="space-y-3">
      <VerrouIphone />
      <section className={`${CARTE} p-4`}>
        <ReglagesNotifs email={email} />
      </section>
      <section className={`${CARTE} p-4 text-[14px]`}>
        <TitreSection>Vos données</TitreSection>
        <a href="/confidentialite#appli" target="_blank" rel="noopener" className="mt-2 flex min-h-[44px] items-center font-bold text-[#1f4b7f]">Politique de confidentialité</a>
      </section>
      </div>
    </div>
  );
}

function BoiteMail({ email }: { email: string }) {
  const { label, message, bad, busy, refresh } = useMailbox(email);
  return (
    <section className={`${CARTE} p-4`}>
      <TitreSection>Boîte contact@ip5energie.com</TitreSection>
      <p className="mt-1 max-w-3xl text-[13.5px] text-gray-600">Les mails reçus et envoyés sont rangés tout seuls dans la bulle du client, avec leurs pièces jointes.</p>
      <p className={`mt-3 text-[14px] font-semibold ${bad ? "text-red-700" : "text-gray-900"}`}>{label}</p>
      {message && <p className="text-[13px] text-gray-500">{message}</p>}
      <button type="button" onClick={refresh} disabled={busy} className="mt-3 rounded-lg border border-[#dfe5ee] px-3 py-2 text-[13px] font-bold text-[#1f4b7f] hover:bg-[#f1f5fa] disabled:opacity-50">
        {busy ? "Lecture en cours…" : "Lire les nouveaux mails maintenant"}
      </button>
    </section>
  );
}
