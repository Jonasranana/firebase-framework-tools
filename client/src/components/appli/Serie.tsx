import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, FileText, Pause, Play, SkipForward } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { extraitDe, messagesDe } from "@/components/appli/Fil";
import { ListeGroupes } from "@/components/appli/Groupes";
import { LigneMot, QuandRappeler, REPONSES } from "@/components/appli/Feuilles";
import { Combine } from "@/components/appli/Morceaux";
import { ajouterNote, noterResultat, poserRappel, type Resultat, type Retour } from "@/components/appli/actions";
import { formatPhone, statusInfo, telHref, type Lead } from "@/lib/crm";
import { useLeads } from "@/lib/crmStore";
import { chauffageDe, surfaceDe } from "@/lib/essentielClient";
import { nomCourt, nomEtiquette, teinte } from "@/lib/etiquetteTel";
import { groupesPacPac, ouvrirClient } from "@/lib/ficheClient";
import { moiDans } from "@/lib/fileAppel";
import { aAppelerDans, appelable, garderSerie, lireSerie, type Reponse, type Serie } from "@/lib/serieAppels";
import { aWhatsApp, motsPour } from "@/lib/motsWhatsApp";
import { useSortie } from "@/lib/sortie";
import { majTel, useRetour, useTel } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// « Appeler à la suite » (idée d'Alexis, 29/12) : un groupe, un nombre, et les appels s'enchaînent. Après chaque appel, un
// geste dit ce que le client a répondu ; le suivant part 4 secondes après, sauf « Pause ».
// Le téléphone garde la main sur l'appel lui-même : Android montre le numéro et attend le bouton vert, l'iPhone demande
// « Appeler ? ». Aucun site ni appli de ce type ne peut lancer l'appel sans ce geste.
// ─────────────────────────────────────────────────────────────────────────
const SECONDES = 4;

/** Posé une fois dans l'appli (AppliTelephone). */
export default function SerieTel({ email }: { email: string }) {
  const etat = useTel((e) => e.serie);
  const { data } = useLeads();
  const moi = moiDans(email);
  const [groupe, setGroupe] = useState("");
  const tous = data ?? [];
  const liste = useMemo(() => (etat === "choisir" && groupe ? aAppelerDans(tous, groupe, moi) : []), [etat, groupe]); // eslint-disable-line react-hooks/exhaustive-deps
  const groupes = useMemo(() => (etat === "choisir" ? groupesPacPac().map((g) => ({ id: g.id, titre: g.title, n: aAppelerDans(tous, g.id, moi).length })).filter((g) => g.n) : []), [etat, data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (etat !== "choisir") setGroupe("");
  }, [etat]);
  if (etat === "ouverte") return <Ecran email={email} moi={moi} tous={tous} />;
  if (etat !== "choisir") return null;
  const g = groupes.find((x) => x.id === groupe);
  if (!g)
    return (
      <FeuilleBas key="groupe" titre="Appeler quel groupe ?" haute onFermer={() => majTel({ serie: "" })}>
        <ListeGroupes groupes={groupes} actuel="" onChoisir={setGroupe} />
        {!groupes.length && <p className="tel-rien">Personne à appeler pour l'instant.</p>}
      </FeuilleBas>
    );
  return (
    <FeuilleBas key="nombre" titre="Combien d'appels ?" sousTitre={`${nomCourt(g.titre)} : ${g.n} à appeler`} onFermer={() => majTel({ serie: "" })}>
      <Nombres n={g.n} onChoisir={(n) => (garderSerie({ titre: nomCourt(g.titre), ids: liste.slice(0, n).map((l) => l.id), i: 0, rep: {}, le: Date.now() }), majTel({ serie: "ouverte" }))} />
      <p className="tel-aide">Les clients s'enchaînent tout seuls. Après chaque appel, touchez ce que le client a répondu.</p>
    </FeuilleBas>
  );
}

function Nombres({ n, onChoisir }: { n: number; onChoisir: (n: number) => void }) {
  const choix = [10, 20, 30, 50].filter((x) => x < n);
  if (n <= 50) choix.push(n);
  return (
    <div className="tel-choix">
      {choix.map((x) => (
        <button key={x} type="button" data-nombre={x} onClick={() => onChoisir(x)} className="tel-case">
          {x} appel{x > 1 ? "s" : ""}
          {x === n && <small>Tout le groupe</small>}
        </button>
      ))}
    </div>
  );
}

function Ecran({ email, moi, tous }: { email: string; moi: string; tous: Lead[] }) {
  const { part, fermer } = useSortie(() => majTel({ serie: "" }), 210);
  useRetour(true, fermer);
  const [serie, setSerie] = useState<Serie | null>(lireSerie);
  const [phase, setPhase] = useState<"compte" | "pause" | "appel" | "quand">("pause");
  const [reste, setReste] = useState(SECONDES);
  const [note, setNote] = useState("");
  const [retour, setRetour] = useState<Retour | null>(null);
  const [attend, setAttend] = useState(false);
  const lien = useRef<HTMLAnchorElement>(null);
  const dernier = useRef<Resultat>("oui");
  const parId = useMemo(() => new Map(tous.map((l) => [l.id, l])), [tous]);
  const fini = !serie || serie.i >= serie.ids.length;
  const lead = fini ? undefined : parId.get(serie.ids[serie.i]);

  // On touche « 30 appels » : le premier part comme les suivants. Une série reprise attend qu'on touche « Appeler ».
  useEffect(() => {
    if (serie && serie.i === 0 && Date.now() - serie.le < 3000) compter();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const compter = () => (setReste(SECONDES), setPhase("compte"));
  const appeler = () => (lien.current?.click(), setPhase("appel"));
  const lancer = useRef(appeler);
  lancer.current = appeler;
  useEffect(() => {
    if (phase !== "compte") return;
    const t = setInterval(() => setReste((x) => x - 1), 1000);
    // L'appli passe derrière, ou la fiche s'ouvre : rien ne part tout seul.
    const f = () => document.visibilityState === "hidden" && setPhase("pause");
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", f);
    };
  }, [phase, serie?.i]);
  useEffect(() => {
    if (phase !== "compte" || reste > 0) return;
    if (document.querySelector("[data-fiche-tel], .tel-feuille")) return setPhase("pause");
    lancer.current();
  }, [phase, reste]);

  const avancer = (r: Reponse, seul = false) => {
    if (!serie) return;
    const rep = { ...serie.rep, [serie.ids[serie.i]]: r };
    let i = serie.i + 1;
    // Quelqu'un d'autre s'en est occupé entre-temps : on passe.
    while (i < serie.ids.length && !(parId.get(serie.ids[i]) && appelable(parId.get(serie.ids[i])!, moi))) i++;
    const s = { ...serie, rep, i };
    garderSerie(i < s.ids.length ? s : null);
    setSerie(s);
    setNote("");
    setRetour(null);
    if (i >= s.ids.length || seul) return setPhase("pause");
    compter();
  };
  const repondre = async (r: Resultat) => {
    if (!lead || attend) return;
    if (note.trim()) void ajouterNote(lead, note.trim(), email);
    if (r === "pasrep" || r === "non") return void noterResultat(lead, r, email), avancer(r);
    setAttend(true);
    const x = await noterResultat(lead, r, email);
    setAttend(false);
    if (!x) return;
    setRetour(x);
    setPhase("quand");
  };
  const apresQuand = () => avancer(dernier.current);

  const mot = lead && aWhatsApp(lead.phone) ? motsPour(lead).find((m) => m.k === "injoignable") : undefined;
  // Il écrit dans WhatsApp : le client suivant est prêt, mais l'appel attend son retour.
  const ecrire = () => {
    if (!lead) return;
    if (note.trim()) void ajouterNote(lead, note.trim(), email);
    void noterResultat(lead, "pasrep", email);
    // Après le toucher : le lien WhatsApp doit encore être là quand le téléphone l'ouvre.
    setTimeout(() => avancer("pasrep", true), 0);
  };
  const n = serie?.ids.length ?? 0;
  const faits = Object.values(serie?.rep ?? {});
  const combien = (r: Reponse) => faits.filter((x) => x === r).length;
  const message = lead && messagesDe(lead).at(-1);
  return (
    <div data-serie={fini ? "fin" : phase} role="dialog" aria-label="Appels à la suite" className={`tel-couche ${part ? "part" : ""}`} dir="ltr">
      <header className="tel-haut">
        <div className="tel-qui">
          <button type="button" onClick={fermer} aria-label="Retour" className="tel-retour">
            <ChevronLeft size={27} strokeWidth={2.2} />
          </button>
          <div>
            <h1>{fini ? "Série terminée" : `Appel ${serie.i + 1} sur ${n}`}</h1>
            <p>{serie?.titre}</p>
          </div>
        </div>
        <div className="tel-avance" aria-hidden>
          <i style={{ width: `${n ? (Math.min(serie!.i, n) / n) * 100 : 100}%` }} />
        </div>
      </header>
      <div className="tel-corps">
        <div className="tel-blanc fiche tel-serie">
          {fini || !lead ? (
            <>
              <section className="tel-bloc" data-bilan="">
                {fini ? (
                  <ul>
                    {REPONSES.map(({ r, t, I, hex }) => (
                      <li key={r}>
                        <i className="tel-pastille" style={teinte(hex)}>
                          <I size={20} strokeWidth={2.1} />
                        </i>
                        {t} <b>{combien(r)}</b>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Ce client n'est plus dans la liste.</p>
                )}
              </section>
              <button type="button" className="tel-gros" onClick={() => (fini ? majTel({ serie: "choisir" }) : avancer("passe", true))}>
                {fini ? "Une autre série" : "Client suivant"}
              </button>
              {fini && (
                <button type="button" className="tel-lien" onClick={fermer}>
                  Fermer
                </button>
              )}
            </>
          ) : (
            <>
              <section className="tel-bloc" data-serie-client={lead.id}>
                <h2>{lead.name || "Sans nom"}</h2>
                <p>{[lead.city, chauffageDe(lead), surfaceDe(lead)].filter(Boolean).join(" · ") || formatPhone(lead.phone)}</p>
                <p>
                  {formatPhone(lead.phone)} · {nomEtiquette(statusInfo(lead.status).label) || "Pas d'étiquette"}
                </p>
                {message && <blockquote>{extraitDe(message)}</blockquote>}
                <button type="button" className="tel-lien" data-serie-fiche="" onClick={() => (phase === "compte" && setPhase("pause"), ouvrirClient(lead.id))}>
                  <FileText size={17} strokeWidth={2.1} /> Voir sa fiche
                </button>
              </section>
              {phase === "quand" ? (
                <section className="tel-bloc" data-serie-quand="">
                  <h2>Quand le rappeler ?</h2>
                  <QuandRappeler lead={lead} onChoisir={(m) => (void poserRappel(lead, m, email, retour ?? undefined), apresQuand())} onSans={apresQuand} />
                </section>
              ) : phase === "appel" ? (
                <section className="tel-bloc" data-serie-alors="">
                  <h2>Alors ?</h2>
                  <div className="tel-choix">
                    {REPONSES.map(({ r, t, I, hex }) => (
                      <button key={r} type="button" data-resultat={r} disabled={attend} onClick={() => ((dernier.current = r), void repondre(r))} className="tel-case res">
                        <i className="tel-pastille" style={teinte(hex)}>
                          <I size={22} strokeWidth={2.1} />
                        </i>
                        {t}
                      </button>
                    ))}
                  </div>
                  {/* Pas répondu et un mot sur WhatsApp, en un seul geste, comme après un appel normal. */}
                  {mot && (
                    <div className="tel-serie-mot">
                      <LigneMot lead={lead} email={email} mot={{ ...mot, titre: "Pas répondu, je lui écris", aide: "WhatsApp : « Quand pouvons-nous vous rappeler ? »" }} onClick={ecrire} />
                    </div>
                  )}
                  <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Une note, si besoin" aria-label="Une note, si besoin" />
                </section>
              ) : null}
              <a ref={lien} href={telHref(lead.phone) ?? undefined} data-serie-appel="" hidden={phase === "quand"} onClick={() => setPhase("appel")} className={phase === "appel" ? "tel-lien" : "tel-gros vert"}>
                <Combine taille={phase === "appel" ? 16 : 20} /> {phase === "appel" ? "Rappeler ce numéro" : phase === "compte" ? `Appel dans ${Math.max(reste, 1)}…` : "Appeler"}
              </a>
              {(phase === "compte" || phase === "pause") && (
                <div className="tel-choix">
                  <button type="button" data-serie-pause="" onClick={() => (phase === "compte" ? setPhase("pause") : compter())} className="tel-case ronde">
                    {phase === "compte" ? <Pause size={18} strokeWidth={2.4} /> : <Play size={18} strokeWidth={2.4} />} {phase === "compte" ? "Pause" : "Reprendre"}
                  </button>
                  <button type="button" data-serie-passer="" onClick={() => avancer("passe", phase === "pause")} className="tel-case ronde">
                    <SkipForward size={18} strokeWidth={2.4} /> Passer
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** « + » → « Des appels à la suite », ou la série laissée en route. */
export const ouvrirSerie = () => majTel({ serie: lireSerie() ? "ouverte" : "choisir" });
