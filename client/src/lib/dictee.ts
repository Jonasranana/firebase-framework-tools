import { useCallback, useEffect, useRef, useState } from "react";

// Parler au lieu d'écrire : la reconnaissance vocale du téléphone (Chrome sur Android et ordinateur, Safari), en français.
// Rien n'est installé et aucun son n'est gardé : on ne reçoit que le texte. Quand l'appareil ne sait pas faire (appli
// iPhone, micro refusé), `possible` passe à faux : le micro du clavier fait alors la même chose.
type Reco = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
const Classe = (): (new () => Reco) | undefined => {
  const w = window as unknown as Record<string, new () => Reco>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const joindre = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

export function useDictee(onTexte: (t: string) => void) {
  const [possible, setPossible] = useState(() => !!Classe());
  const [ecoute, setEcoute] = useState(false);
  const reco = useRef<Reco | null>(null);
  const actif = useRef(false);
  const essais = useRef(0); // relances de suite sans rien entendre
  const acquis = useRef(""); // ce qui est déjà compris
  const encours = useRef(""); // la phrase qu'on est en train de dire
  const fini = useRef<((t: string) => void) | null>(null);
  const dire = useRef(onTexte);
  dire.current = onTexte;

  const lancer = useCallback(() => {
    const R = Classe();
    if (!R) return;
    const r = new R();
    reco.current = r;
    r.lang = "fr-FR";
    // Une phrase à la fois, relancée aussitôt : en continu, Chrome sur Android répète les mots.
    r.continuous = false;
    r.interimResults = true;
    const depart = Date.now();
    r.onresult = (e) => {
      essais.current = 0;
      encours.current = Array.from(e.results, (x) => x[0].transcript).join(" ");
      dire.current(joindre(acquis.current, encours.current));
    };
    r.onerror = (e) => {
      if (/not-allowed|service-not-allowed|audio-capture|language/.test(e.error)) {
        actif.current = false;
        setPossible(false);
      } else if (e.error === "network") actif.current = false;
    };
    r.onend = () => {
      // Le micro se coupe aussitôt, plusieurs fois de suite : on arrête au lieu d'insister.
      if (Date.now() - depart < 900 && ++essais.current > 3) actif.current = false;
      acquis.current = joindre(acquis.current, encours.current);
      encours.current = "";
      if (actif.current) return lancer();
      reco.current = null;
      setEcoute(false);
      fini.current?.(acquis.current);
      fini.current = null;
    };
    try {
      r.start();
    } catch {
      actif.current = false;
      setPossible(false);
      setEcoute(false);
    }
  }, []);

  /** On parle à la suite de ce qui est déjà écrit. */
  const parler = useCallback(
    (deja: string) => {
      acquis.current = deja;
      encours.current = "";
      actif.current = true;
      essais.current = 0;
      setEcoute(true);
      lancer();
    },
    [lancer],
  );
  /** Arrête, et rend le texte complet (les derniers mots arrivent parfois juste après). */
  const arreter = useCallback(
    () =>
      new Promise<string>((ok) => {
        actif.current = false;
        const r = reco.current;
        if (!r) return ok(joindre(acquis.current, encours.current));
        const garde = setTimeout(() => {
          fini.current = null;
          setEcoute(false);
          ok(joindre(acquis.current, encours.current));
        }, 1500);
        fini.current = (t) => (clearTimeout(garde), ok(t));
        r.stop();
      }),
    [],
  );
  useEffect(
    () => () => {
      actif.current = false;
      if (reco.current) {
        reco.current.onend = null;
        reco.current.abort();
      }
    },
    [],
  );
  return { possible, ecoute, parler, arreter };
}
