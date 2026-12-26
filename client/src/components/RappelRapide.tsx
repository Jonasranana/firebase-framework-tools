import { useState } from "react";
import FeuilleBas from "@/components/FeuilleBas";
import { RAPPEL_HEURE_KEY, rappelShort, ymdOf } from "@/lib/rappel";
import type { Lead } from "@/lib/crm";

// Programmer un rappel au téléphone : un jour, une heure, enregistrer.
const dans = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const HEURES = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00"];

export default function RappelRapide({ lead, onSave, onFermer }: { lead: Lead; onSave: (date: string, heure: string) => void | Promise<void>; onFermer: () => void }) {
  const lundi = dans((8 - new Date().getDay()) % 7 || 7);
  const jours = [
    { t: "Aujourd'hui", d: ymdOf(new Date()) },
    { t: "Demain", d: ymdOf(dans(1)) },
    { t: "Après-demain", d: ymdOf(dans(2)) },
    { t: "Lundi", d: ymdOf(lundi) },
  ].filter((x, i, a) => a.findIndex((y) => y.d === x.d) === i);
  const [jour, setJour] = useState(lead.rappelLe || "");
  const [heure, setHeure] = useState(lead.fields[RAPPEL_HEURE_KEY] ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [err, setErr] = useState("");
  const puce = (on: boolean) => `h-12 rounded-xl text-[15px] font-bold active:scale-[.97] transition-transform ${on ? "bg-[#1f4b7f] text-white" : "bg-[#f1f4f8] text-gray-800"}`;
  const enregistrer = async (d: string, h: string) => {
    setEnvoi(true);
    setErr("");
    try {
      await onSave(d, h);
      onFermer();
    } catch {
      setErr("Rappel pas enregistré. Réessayez.");
      setEnvoi(false);
    }
  };
  return (
    <FeuilleBas titre="Programmer un rappel" sousTitre={lead.name || "Sans nom"} onFermer={onFermer}>
      <div className="grid grid-cols-2 gap-2">
        {jours.map((x) => (
          <button key={x.d} onClick={() => setJour(x.d)} className={puce(jour === x.d)}>
            {x.t}
          </button>
        ))}
      </div>
      <label className="mt-2 flex h-12 items-center justify-between rounded-xl bg-[#f1f4f8] px-3 text-[15px] font-bold text-gray-800">
        Autre jour
        <input type="date" min={ymdOf(new Date())} value={jour} onChange={(e) => setJour(e.target.value)} className="bg-transparent text-right font-semibold outline-none" />
      </label>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {HEURES.map((h) => (
          <button key={h} onClick={() => setHeure(h)} className={puce(heure === h)}>
            {h.replace(":00", " h").replace(/^0/, "")}
          </button>
        ))}
      </div>
      <label className="mt-2 flex h-12 items-center justify-between rounded-xl bg-[#f1f4f8] px-3 text-[15px] font-bold text-gray-800">
        Autre heure
        <input type="time" step={300} value={heure} onChange={(e) => setHeure(e.target.value)} className="bg-transparent text-right font-semibold outline-none" />
      </label>
      {err && <p className="mt-3 text-[14px] font-semibold text-red-600">{err}</p>}
      <button
        onClick={() => enregistrer(jour, heure)}
        disabled={!jour || !heure || envoi}
        className="mt-4 h-[52px] w-full rounded-2xl bg-[#f97316] text-[16px] font-extrabold text-white active:bg-[#ea580c] disabled:opacity-40"
      >
        {envoi ? "Enregistrement…" : jour && heure ? `Rappeler ${rappelShort(jour, heure).replace(/^./, (c) => c.toLowerCase())}` : "Choisissez un jour et une heure"}
      </button>
      {lead.rappelLe && (
        <button onClick={() => enregistrer("", "")} disabled={envoi} className="mt-1 h-12 w-full text-[15px] font-bold text-red-600">
          Enlever le rappel
        </button>
      )}
    </FeuilleBas>
  );
}
