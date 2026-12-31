import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Bloc from "@/components/appli/Bloc";
import { EcranVisible } from "@/components/appli/Ecran";
import { appelsDepuis } from "@/lib/bilanAppels";
import { aParis, type Lead } from "@/lib/crm";
import { crmFirestore } from "@/lib/crmDb";
import { memberName, useTeam } from "@/lib/crmTeam";
import { DEMO } from "@/lib/demo";
import { allerPage } from "@/lib/ficheClient";
import { nouveauxLeads } from "@/lib/fileAppel";
import { useGarde } from "@/lib/garde";
import { dansListe, estPose, estSigne } from "@/lib/listesCarole";
import { ilYa } from "@/lib/maJournee";
import { PAGE_TITLES } from "@/lib/menuCrm";
import type { MetaJour } from "@/lib/metaExport";
import { ymdOf } from "@/lib/rappel";
import { useSortie } from "@/lib/sortie";
import { majTel, useRetour } from "@/lib/telephone";

/**
 * « L'entreprise », pour Jonas : une page entière (30/12). Chaque chiffre a sa phrase, qui dit ce qu'il veut dire ou ce
 * qu'il faut faire ; toucher la ligne mène au détail, « retour » ramène ici. En bas, ce qu'on peut améliorer dans l'appli.
 */
type JourActivite = { jour: string; pages?: Record<string, number> };
type Automatismes = { taches: { titre: string; actif: boolean; enRetard?: boolean }[]; idees?: { texte: string; nom: string; fait: boolean }[] };
const J = 86400000;
const s = (n: number) => (n > 1 ? "s" : "");
const euros = (n: number) => `${Math.round(n)}\u00a0€`;

function useDirection(visible: boolean) {
  const [pub, setPub] = useGarde<MetaJour[]>("jour-pub", []);
  const [activite, setActivite] = useGarde<JourActivite[]>("jour-activite", []);
  const [auto, setAuto] = useGarde<Automatismes | null>("automatismes", null);
  const lu = useRef(0);
  useEffect(() => {
    if (!visible || DEMO || Date.now() - lu.current < 15 * 60000) return;
    lu.current = Date.now();
    const depuis = (n: number) => ymdOf(aParis(Date.now() - n * J));
    void (async () => {
      const { m, db } = await crmFirestore();
      const lire = async <T,>(col: string, n: number) => (await m.getDocs(m.query(m.collection(db, col), m.where("jour", ">=", depuis(n))))).docs.map((d: { data: () => unknown }) => d.data() as T);
      lire<MetaJour>("crm_meta_jours", 16).then(setPub, () => {});
      lire<JourActivite>("crm_activite", 21).then((l) => setActivite(l.map(({ jour, pages }) => ({ jour, pages }))), () => {});
    })().catch(() => {});
    import("@/pages/Automatismes").then((x) => x.lireListe()).then(setAuto, () => {});
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  return { pub, activite, auto };
}
const PAGES_SUIVIES = ["praimy", "bets", "parrainage", "loan", "terrain", "renta", "appels", "marges", "bareme", "rge", "documents", "actus"] as const;

type Couleur = "rouge" | "vert" | "";
const Ligne = ({ cle, n, t, phrase, couleur = "", onClick }: { cle: string; n: ReactNode; t: string; phrase: string; couleur?: Couleur; onClick: () => void }) => (
  <button type="button" data-ligne-entreprise={cle} onClick={onClick}>
    <strong className={couleur}>{n}</strong>
    <span>
      <b>{t}</b>
      <small>{phrase}</small>
    </span>
    <ChevronRight size={20} strokeWidth={2.2} aria-hidden />
  </button>
);

export default function Entreprise({ all, now, ligne }: { all: Lead[]; now: number; ligne: boolean }) {
  const visible = useContext(EcranVisible);
  const { pub, activite, auto } = useDirection(visible);
  const equipe = useTeam();
  const [ouvert, setOuvert] = useState(false);
  const auj = ymdOf(aParis(now));
  const c = useMemo(() => {
    const vivants = all.filter((l) => !l.deletedAt && l.group !== "test");
    const pacpac = vivants.filter((l) => l.board === "leads");
    const appels = appelsDepuis(vivants, now - 26 * 3600000).filter((a) => a.jour === auj);
    const parQui = new Map<string, number>();
    for (const a of appels) parQui.set(a.par, (parQui.get(a.par) ?? 0) + 1);
    const recus = (de: number, a: number) => pacpac.filter((l) => !/^(led_anciens|rdv_mebarek|contacts)$/.test(l.group) && now - Date.parse(l.createdAt) >= de * J && now - Date.parse(l.createdAt) < a * J).length;
    const signes = pacpac.filter((l) => estSigne(l) && now - (Date.parse(l.statusChangedAt || "") || 0) < 30 * J);
    const attend = nouveauxLeads(pacpac, now).filter((a) => a.quand !== "plus" && a.quand !== "auj");
    return {
      appels: appels.length,
      parQui: Array.from(parQui).sort((a, b) => b[1] - a[1]),
      attend: attend.length,
      vieux: attend.reduce((x, a) => Math.min(x, Date.parse(a.l.createdAt) || now), now),
      semaine: recus(0, 7),
      avant: recus(7, 14),
      signes: signes.length,
      sansPose: signes.filter((l) => !l.fields.datePose && !estPose(l)).length,
      marges: pacpac.filter((l) => dansListe(l, "marges", now)).length,
    };
  }, [all, auj, Math.floor(now / 300000)]); // eslint-disable-line react-hooks/exhaustive-deps

  // La pub : les sept derniers jours connus, comparés aux sept d'avant.
  const p = useMemo(() => {
    const l = pub.filter((j) => j.canal !== "autre");
    const dernier = l.reduce((x, j) => (j.jour > x ? j.jour : x), "");
    const fin = Date.parse(`${dernier}T12:00:00Z`);
    const somme = (de: number, a: number) => l.filter((j) => { const e = (fin - Date.parse(`${j.jour}T12:00:00Z`)) / J; return e >= de && e < a; }).reduce((x, j) => ({ d: x.d + (j.depense || 0), n: x.n + (j.leads || 0) }), { d: 0, n: 0 });
    return { dernier, la: somme(0, 7), avant: somme(7, 14) };
  }, [pub]);
  const prix = p.la.n ? p.la.d / p.la.n : 0;
  const prixAvant = p.avant.n ? p.avant.d / p.avant.n : 0;

  const idees = (auto?.idees ?? []).filter((i) => !i.fait);
  const retards = (auto?.taches ?? []).filter((t) => t.actif && t.enRetard);
  // Pages que personne n'a ouvertes en trois semaines : à simplifier ou à retirer du menu.
  const vues = new Set(activite.flatMap((j) => Object.keys(j.pages ?? {})));
  const oubliees = activite.length > 20 ? PAGES_SUIVIES.filter((x) => !vues.has(x)) : [];
  const liste = (l: string[], max = 3) => l.slice(0, max).join(", ") + (l.length > max ? ` et ${l.length - max} autre${s(l.length - max)}` : "");
  const ecart = c.semaine - c.avant;
  const clients = () => majTel({ onglet: "liste", groupe: "nouveaux" });

  return (
    <>
      <Bloc cle="entreprise" ligne={ligne} dessin="entreprise" t="L'entreprise" sous={`${c.appels} appel${s(c.appels)}, ${c.semaine} lead${s(c.semaine)} en 7 j`} onClick={() => setOuvert(true)} />
      {ouvert && (
        <Page visible={visible} onFermer={() => setOuvert(false)}>
          <h2>Aujourd'hui</h2>
          <section>
            <Ligne cle="attend" n={c.attend} couleur={c.attend ? "rouge" : "vert"} t={c.attend > 1 ? "Leads pas encore appelés" : "Lead pas encore appelé"} phrase={c.attend ? `${c.attend > 1 ? "Le plus ancien est arrivé" : "Il est arrivé"} ${ilYa(c.vieux, now)}. À appeler en premier.` : "Tout le monde a été appelé."} onClick={clients} />
            <Ligne cle="appels" n={c.appels} t={`Appel${s(c.appels)} noté${s(c.appels)}`} phrase={c.parQui.length ? `${c.parQui.map(([e, n]) => `${memberName(e, equipe?.find((m) => m.email === e)?.name || e.split("@")[0]).split(/\s+/)[0]} ${n}`).join(", ")}.` : "Un appel compte quand la réponse est notée dans la fiche."} onClick={() => allerPage("appels")} />
          </section>
          <h2>Ces 7 derniers jours</h2>
          <section>
            <Ligne cle="semaine" n={c.semaine} t={c.semaine > 1 ? "Nouveaux leads" : "Nouveau lead"} phrase={ecart ? `${Math.abs(ecart)} de ${ecart > 0 ? "plus" : "moins"} que les 7 jours d'avant.` : "Autant que les 7 jours d'avant."} onClick={clients} />
            {p.dernier && (
              <Ligne
                cle="pub"
                n={prix ? euros(prix) : p.la.n}
                couleur={prix && prixAvant ? (prix <= prixAvant ? "vert" : prix > prixAvant * 1.3 ? "rouge" : "") : ""}
                t={prix ? "Prix d'un lead de la pub" : "Lead de la pub"}
                phrase={`${euros(p.la.d)} dépensés, ${p.la.n} lead${s(p.la.n)}.${prix && prixAvant ? ` C'était ${euros(prixAvant)} la semaine d'avant.` : ""} Compté par Meta jusqu'au ${Number(p.dernier.slice(8))}/${p.dernier.slice(5, 7)}.`}
                onClick={() => allerPage("renta")}
              />
            )}
          </section>
          <h2>Ces 30 derniers jours</h2>
          <section>
            <Ligne cle="signes" n={c.signes} t={c.signes > 1 ? "Clients signés" : "Client signé"} phrase={!c.signes ? "Personne n'est passé en «\u00a0signé\u00a0»." : c.sansPose ? `${c.sansPose} sans date de pose : à organiser.` : "Tous ont une date de pose."} onClick={() => majTel({ onglet: "agenda", planning: "organiser" })} />
            {c.marges > 0 && <Ligne cle="marges" n={c.marges} t={`Signé${s(c.marges)} sans marge notée`} phrase="Depuis le début. Sans la marge, on ne voit pas ce que rapporte la pub." onClick={() => allerPage("renta")} />}
          </section>
          {(idees.length > 0 || retards.length > 0 || oubliees.length > 0) && (
            <>
              <h2>Améliorer l'appli</h2>
              <section>
                {retards.length > 0 && <Ligne cle="retards" n={retards.length} couleur="rouge" t={`Automatisme${s(retards.length)} en retard`} phrase={`${liste(retards.map((t) => t.titre))}.`} onClick={() => allerPage("automatismes")} />}
                {idees.length > 0 && <Ligne cle="idees" n={idees.length} t={`Idée${s(idees.length)} de l'équipe`} phrase={`${idees[0].nom} : «\u00a0${idees[0].texte.length > 90 ? `${idees[0].texte.slice(0, 90).trim()}…` : idees[0].texte}\u00a0»`} onClick={() => allerPage("automatismes")} />}
                {oubliees.length > 0 && <Ligne cle="oubliees" n={oubliees.length} t={`Page${s(oubliees.length)} jamais ouverte${s(oubliees.length)}`} phrase={`Depuis trois semaines : ${liste(oubliees.map((x) => PAGE_TITLES[x] ?? x))}.`} onClick={() => allerPage("activite")} />}
              </section>
            </>
          )}
        </Page>
      )}
    </>
  );
}

/** Elle reste ouverte derrière la page où l'on va : au retour, on la retrouve. */
function Page({ visible, onFermer, children }: { visible: boolean; onFermer: () => void; children: ReactNode }) {
  const { part, fermer } = useSortie(onFermer, 210);
  useRetour(visible, fermer);
  return createPortal(
    <div className={`tel-couche ${part ? "part" : ""}`} data-page-entreprise="" role="dialog" aria-label="L'entreprise" dir="ltr" hidden={!visible}>
      <header className="tel-haut">
        <div className="tel-titre">
          <button type="button" onClick={fermer} aria-label="Retour" className="tel-retour">
            <ChevronLeft size={28} strokeWidth={2.2} />
          </button>
          <h1>L'entreprise</h1>
        </div>
      </header>
      <div className="tel-corps">
        <div className="tel-blanc fiche tel-entreprise">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
