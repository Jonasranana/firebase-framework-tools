import React, { useEffect, useRef, useState } from "react";

// Choix de la surface dans le simulateur : grand chiffre, curseur et
// raccourcis (80, 100, 120, 150 m²).
// - Un raccourci fait défiler le chiffre jusqu'à la nouvelle valeur (~250 ms).
// - Pendant qu'on glisse le curseur, le chiffre grossit un peu et brille en doré.
// - Sur téléphone, petite vibration à chaque palier de 10 m² franchi au curseur.

const MIN = 30;
const MAX = 300;

function useChiffreAnime(cible: number, instantane: boolean) {
  const [valeur, setValeur] = useState(cible);
  const courante = useRef(cible);
  useEffect(() => {
    if (instantane) {
      courante.current = cible;
      setValeur(cible);
      return;
    }
    const depart = courante.current;
    if (depart === cible) return;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 250);
      const e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(depart + (cible - depart) * e);
      courante.current = v;
      setValeur(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cible, instantane]);
  return valeur;
}

export default function SurfacePicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [glisse, setGlisse] = useState(false);
  const affiche = useChiffreAnime(value, glisse);
  const dernierPalier = useRef(Math.floor(value / 10));

  // Fin du glisser, même si le doigt quitte le curseur.
  useEffect(() => {
    if (!glisse) return;
    const fin = () => setGlisse(false);
    window.addEventListener("pointerup", fin);
    window.addEventListener("pointercancel", fin);
    window.addEventListener("touchend", fin);
    return () => {
      window.removeEventListener("pointerup", fin);
      window.removeEventListener("pointercancel", fin);
      window.removeEventListener("touchend", fin);
    };
  }, [glisse]);

  const auCurseur = (v: number) => {
    const palier = Math.floor(v / 10);
    if (palier !== dernierPalier.current) {
      dernierPalier.current = palier;
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(8);
    }
    onChange(v);
  };

  const pct = ((value - MIN) / (MAX - MIN)) * 100;
  return (
    <>
      <div className="mb-6">
        <span
          className="inline-block text-6xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#0f2b4a] to-[#2b5a8f] tabular-nums"
          style={{
            transform: glisse ? "scale(1.06)" : "scale(1)",
            filter: glisse ? "drop-shadow(0 0 10px rgba(246, 211, 101, 0.75))" : "none",
            transition: "transform 0.2s ease, filter 0.2s ease",
          }}
        >
          {affiche}
        </span>
        <span className="text-2xl font-bold text-slate-400 ml-1">m²</span>
      </div>
      <input
        type="range"
        min={MIN}
        max={MAX}
        step="10"
        value={value}
        aria-label="Surface à chauffer en mètres carrés"
        onPointerDown={() => setGlisse(true)}
        onTouchStart={() => setGlisse(true)}
        onBlur={() => setGlisse(false)}
        onChange={(e) => auCurseur(Number(e.target.value))}
        className="ip5-range w-full mb-5"
        style={{ background: `linear-gradient(90deg, #2b5a8f 0%, #06b6d4 ${pct}%, #e2e8f0 ${pct}%)` }}
      />
      <div className="flex justify-center gap-2 mb-7">
        {[80, 100, 120, 150].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              dernierPalier.current = Math.floor(m / 10);
              onChange(m);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${value === m ? "bg-[#173a5e] text-white border-[#173a5e]" : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"}`}
          >
            {m} m²
          </button>
        ))}
      </div>
    </>
  );
}
