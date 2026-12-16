// ─────────────────────────────────────────────────────────────────────────
// Constructeur de formulaires (Terrain), façon Kizeo : on donne un nom, on
// ajoute des parties et des questions en cliquant sur un type de champ, des
// rubriques photo, et on choisit si la signature du client est obligatoire.
// Le client, la date, le technicien, les signatures et le PDF au nom d'IP5
// sont ajoutés tout seuls (mêmes que les formulaires d'IP5).
// ─────────────────────────────────────────────────────────────────────────
import { useState } from "react";
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Camera,
  Check,
  CircleDot,
  Hash,
  Loader2,
  Plus,
  ToggleLeft,
  Trash2,
  Type,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  enregistrerFormulaire,
  nouvelId,
  problemes,
  TYPES_CHAMP,
  type ChampPerso,
  type FormPerso,
  type PartiePerso,
  type TypeChamp,
} from "@/lib/formulairesPerso";

const ICONE: Record<TypeChamp, [LucideIcon, string]> = {
  texte: [Type, "#2563eb"],
  long: [AlignLeft, "#0891b2"],
  nombre: [Hash, "#7c3aed"],
  date: [CalendarDays, "#db2777"],
  choix: [CircleDot, "#ea580c"],
  ouinon: [ToggleLeft, "#16a34a"],
};
const inputCls = "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-[14px] focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]/30";
const deplacer = <T,>(t: T[], i: number, d: number) => {
  const j = i + d;
  if (j < 0 || j >= t.length) return t;
  const c = [...t];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
};

function Interrupteur({ actif, onChange, label }: { actif: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!actif)} className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-gray-600" aria-pressed={actif}>
      <span className={`relative h-4 w-7 rounded-full transition-colors ${actif ? "bg-emerald-500" : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${actif ? "left-3.5" : "left-0.5"}`} />
      </span>
      {label}
    </button>
  );
}

function BoutonsOrdre({ onHaut, onBas, onSuppr, haut, bas }: { onHaut: () => void; onBas: () => void; onSuppr: () => void; haut: boolean; bas: boolean }) {
  const b = "rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <span className="flex shrink-0 items-center">
      <button type="button" className={b} onClick={onHaut} disabled={!haut} aria-label="Monter">
        <ArrowUp size={15} />
      </button>
      <button type="button" className={b} onClick={onBas} disabled={!bas} aria-label="Descendre">
        <ArrowDown size={15} />
      </button>
      <button type="button" className={`${b} hover:!text-red-600`} onClick={onSuppr} aria-label="Retirer">
        <Trash2 size={15} />
      </button>
    </span>
  );
}

function LigneChamp({ c, set, ordre }: { c: ChampPerso; set: (c: ChampPerso) => void; ordre: React.ReactNode }) {
  const [I, couleur] = ICONE[c.type];
  const nom = TYPES_CHAMP.find((t) => t.type === c.type)?.nom;
  return (
    <li className="rounded-xl border border-[#e6eaf2] bg-white p-2.5" data-champ-perso>
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `${couleur}14`, color: couleur }} title={nom}>
          <I size={16} />
        </span>
        <input className={inputCls} value={c.label} placeholder={`Question (${nom?.toLowerCase()})`} onChange={(e) => set({ ...c, label: e.target.value })} autoFocus={!c.label} />
        {ordre}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 pl-10">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{nom}</span>
        <Interrupteur actif={!!c.obligatoire} onChange={(v) => set({ ...c, obligatoire: v })} label="Obligatoire" />
      </div>
      {c.type === "choix" && (
        <div className="mt-2 pl-10 space-y-1.5">
          {(c.options ?? []).map((o, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <CircleDot size={13} className="shrink-0 text-gray-300" />
              <input
                className={`${inputCls} !py-1.5`}
                value={o}
                placeholder={`Choix ${i + 1}`}
                onChange={(e) => set({ ...c, options: (c.options ?? []).map((x, j) => (j === i ? e.target.value : x)) })}
              />
              <button type="button" onClick={() => set({ ...c, options: (c.options ?? []).filter((_, j) => j !== i) })} className="rounded-md p-1 text-gray-400 hover:text-red-600" aria-label="Retirer ce choix">
                <X size={14} />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => set({ ...c, options: [...(c.options ?? []), ""] })} className="text-[12px] font-bold text-[#1f4b7f]">
            + Ajouter un choix
          </button>
        </div>
      )}
    </li>
  );
}

export default function ConstructeurFormulaire({
  depart,
  email,
  onFermer,
  onEnregistre,
}: {
  depart: FormPerso;
  email: string;
  onFermer: () => void;
  onEnregistre: (f: FormPerso) => void;
}) {
  const [f, setF] = useState<FormPerso>(depart);
  const [partieActive, setPartieActive] = useState(depart.parties[0]?.id ?? "");
  const [essaye, setEssaye] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [confirmeSuppr, setConfirmeSuppr] = useState(false);
  const pbs = problemes(f);
  const nouveau = !depart.nom;

  const setPartie = (id: string, p: Partial<PartiePerso>) => setF((x) => ({ ...x, parties: x.parties.map((y) => (y.id === id ? { ...y, ...p } : y)) }));
  const ajouterChamp = (type: TypeChamp) => {
    let cible = f.parties.find((p) => p.id === partieActive) ?? f.parties[f.parties.length - 1];
    if (!cible) {
      cible = { id: nouvelId("p_"), titre: "Informations", champs: [] };
      setF((x) => ({ ...x, parties: [cible!] }));
      setPartieActive(cible.id);
    }
    const c: ChampPerso = { key: nouvelId("c_"), label: "", type, ...(type === "choix" ? { options: ["", ""] } : {}) };
    const id = cible.id;
    setF((x) => ({ ...x, parties: x.parties.map((y) => (y.id === id ? { ...y, champs: [...y.champs, c] } : y)) }));
  };

  const palette = (compact: boolean) => (
    <div className={`grid gap-1.5 ${compact ? "grid-cols-3" : "grid-cols-2"}`}>
      {TYPES_CHAMP.map((t) => {
        const [I, couleur] = ICONE[t.type];
        return (
          <button
            key={t.type}
            type="button"
            onClick={() => ajouterChamp(t.type)}
            className={`flex items-center gap-2 rounded-xl border border-[#e6eaf2] bg-white text-left font-semibold text-gray-700 hover:border-gray-300 hover:bg-gray-50 ${compact ? "px-2 py-1.5 text-[11.5px]" : "px-2.5 py-2 text-[12.5px]"}`}
            data-type-champ={t.type}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md" style={{ background: `${couleur}14`, color: couleur }}>
              <I size={14} />
            </span>
            {t.nom}
          </button>
        );
      })}
    </div>
  );

  const enregistrer = async (g: FormPerso = f) => {
    setEssaye(true);
    if (!g.supprime && problemes(g).length) return;
    setEnvoi(true);
    setErreur("");
    try {
      await enregistrerFormulaire(g, email);
      onEnregistre(g);
    } catch (e) {
      console.error(e);
      setErreur("L'enregistrement n'a pas abouti (réseau ?). Réessayez : rien n'est perdu sur cet écran.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#e6eaf2] bg-[#f4f6fa] overflow-clip" dir="ltr" data-constructeur>
      <div className="bg-white border-b border-[#e6eaf2] px-4 py-3 flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1f4b7f] text-white">
          <Plus size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-bold leading-tight text-[#1f4b7f]">{nouveau ? "Nouveau formulaire" : `Modifier « ${depart.nom} »`}</h2>
          <p className="text-xs text-gray-500">Le client, la date, le technicien, les signatures et le PDF IP5 sont ajoutés tout seuls.</p>
        </div>
        <button onClick={onFermer} aria-label="Fermer" className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100">
          <X size={18} />
        </button>
      </div>

      <div className="grid gap-3 p-3 lg:p-4 lg:grid-cols-[1fr_300px] items-start">
        <div className="space-y-3 min-w-0">
          <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={`block text-xs font-semibold mb-1 ${essaye && !f.nom.trim() ? "text-red-600" : "text-gray-500"}`}>Nom du formulaire</span>
              <input className={inputCls} value={f.nom} placeholder="ex. Mise en service clim" onChange={(e) => setF({ ...f, nom: e.target.value })} data-nom-formulaire />
            </label>
            <label className="block">
              <span className="block text-xs font-semibold mb-1 text-gray-500">Sous-titre du PDF (facultatif)</span>
              <input className={inputCls} value={f.description ?? ""} placeholder="ex. Installation d'une climatisation" onChange={(e) => setF({ ...f, description: e.target.value })} />
            </label>
          </section>

          {f.parties.map((p, pi) => (
            <section
              key={p.id}
              onClick={() => setPartieActive(p.id)}
              className={`rounded-2xl border bg-white p-4 space-y-2.5 ${partieActive === p.id ? "border-[#1f4b7f]/40 ring-2 ring-[#1f4b7f]/10" : "border-[#e6eaf2]"}`}
              data-partie-perso
            >
              <div className="flex items-center gap-2">
                <input
                  className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 py-1 text-[15px] font-bold text-gray-900 hover:border-gray-200 focus:border-gray-200 focus:outline-none"
                  value={p.titre}
                  placeholder="Titre de la partie"
                  onChange={(e) => setPartie(p.id, { titre: e.target.value })}
                />
                <span className="text-[11px] font-semibold text-gray-400">{p.champs.length} question{p.champs.length > 1 ? "s" : ""}</span>
                <BoutonsOrdre
                  haut={pi > 0}
                  bas={pi < f.parties.length - 1}
                  onHaut={() => setF({ ...f, parties: deplacer(f.parties, pi, -1) })}
                  onBas={() => setF({ ...f, parties: deplacer(f.parties, pi, 1) })}
                  onSuppr={() => setF({ ...f, parties: f.parties.filter((y) => y.id !== p.id) })}
                />
              </div>
              {p.champs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gray-200 px-3 py-4 text-center text-[13px] text-gray-400">
                  {partieActive === p.id ? "Choisissez un type de champ pour ajouter une question ici." : "Touchez ici, puis choisissez un type de champ."}
                </p>
              ) : (
                <ul className="space-y-2">
                  {p.champs.map((c, ci) => (
                    <LigneChamp
                      key={c.key}
                      c={c}
                      set={(n) => setPartie(p.id, { champs: p.champs.map((y) => (y.key === c.key ? n : y)) })}
                      ordre={
                        <BoutonsOrdre
                          haut={ci > 0}
                          bas={ci < p.champs.length - 1}
                          onHaut={() => setPartie(p.id, { champs: deplacer(p.champs, ci, -1) })}
                          onBas={() => setPartie(p.id, { champs: deplacer(p.champs, ci, 1) })}
                          onSuppr={() => setPartie(p.id, { champs: p.champs.filter((y) => y.key !== c.key) })}
                        />
                      }
                    />
                  ))}
                </ul>
              )}
              {partieActive === p.id && (
                <div className="lg:hidden pt-1">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400">Ajouter une question</p>
                  {palette(true)}
                </div>
              )}
            </section>
          ))}
          <button
            type="button"
            onClick={() => {
              const p = { id: nouvelId("p_"), titre: "", champs: [] };
              setF({ ...f, parties: [...f.parties, p] });
              setPartieActive(p.id);
            }}
            className="w-full rounded-2xl border border-dashed border-gray-300 bg-white/60 py-3 text-[13px] font-bold text-[#1f4b7f] hover:bg-white"
          >
            + Ajouter une partie
          </button>

          <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: "#7c3aed14", color: "#7c3aed" }}>
                <Camera size={17} />
              </span>
              <h3 className="flex-1 text-[15px] font-bold text-gray-900">Photos</h3>
            </div>
            <ul className="space-y-2">
              {f.photos.map((ph, i) => (
                <li key={ph.key} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#e6eaf2] p-2.5">
                  <input
                    className={`${inputCls} flex-1 min-w-[10rem]`}
                    value={ph.label}
                    placeholder="ex. Unité extérieure"
                    onChange={(e) => setF({ ...f, photos: f.photos.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)) })}
                  />
                  <Interrupteur actif={!!ph.obligatoire} onChange={(v) => setF({ ...f, photos: f.photos.map((y, j) => (j === i ? { ...y, obligatoire: v } : y)) })} label="Obligatoire" />
                  <BoutonsOrdre
                    haut={i > 0}
                    bas={i < f.photos.length - 1}
                    onHaut={() => setF({ ...f, photos: deplacer(f.photos, i, -1) })}
                    onBas={() => setF({ ...f, photos: deplacer(f.photos, i, 1) })}
                    onSuppr={() => setF({ ...f, photos: f.photos.filter((_, j) => j !== i) })}
                  />
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setF({ ...f, photos: [...f.photos, { key: nouvelId("ph_"), label: "", obligatoire: false }] })} className="text-[12px] font-bold text-[#1f4b7f]">
              + Ajouter une rubrique photo
            </button>
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-3">
          <section className="hidden lg:block rounded-2xl border border-[#e6eaf2] bg-white p-4">
            <h3 className="text-[13px] font-bold text-gray-900">Ajouter une question</h3>
            <p className="mb-2.5 text-[12px] text-gray-500">
              Dans « {f.parties.find((p) => p.id === partieActive)?.titre.trim() || "la partie choisie"} »
            </p>
            {palette(false)}
          </section>

          <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-2">
            <h3 className="text-[13px] font-bold text-gray-900">Signature du client</h3>
            <div className="flex gap-1.5">
              {(["facultative", "obligatoire"] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setF({ ...f, signatureClient: o })}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-[12.5px] font-semibold ${f.signatureClient === o ? "border-[#1f4b7f] bg-[#edf2f8] text-[#1f4b7f]" : "border-gray-200 text-gray-500"}`}
                >
                  {o === "facultative" ? "Facultative" : "Obligatoire"}
                </button>
              ))}
            </div>
            <p className="text-[11.5px] text-gray-400">La signature du technicien est toujours demandée.</p>
            <div className="pt-1">
              <Interrupteur actif={f.actif} onChange={(v) => setF({ ...f, actif: v })} label={f.actif ? "Visible dans Terrain" : "Caché (brouillon)"} />
            </div>
          </section>

          {essaye && pbs.length > 0 && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-700">
              <p className="font-bold">Il manque encore :</p>
              <ul className="list-disc pl-5">
                {pbs.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          )}
          {erreur && <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">{erreur}</p>}

          <button
            type="button"
            onClick={() => enregistrer()}
            disabled={envoi}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#f97316] hover:bg-[#ea580c] py-3 text-[15px] font-bold text-white disabled:opacity-60"
            data-enregistrer-formulaire
          >
            {envoi ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />} Enregistrer le formulaire
          </button>
          {!nouveau &&
            (confirmeSuppr ? (
              <div className="rounded-xl border border-red-200 bg-white p-3 text-[12.5px] text-gray-700 space-y-2">
                <p>Retirer ce formulaire de Terrain ? Les PDF déjà envoyés restent dans les fiches.</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => enregistrer({ ...f, supprime: true, actif: false })} className="rounded-lg bg-red-600 px-3 py-1.5 font-bold text-white">
                    Oui, retirer
                  </button>
                  <button type="button" onClick={() => setConfirmeSuppr(false)} className="rounded-lg border border-gray-200 px-3 py-1.5 font-semibold text-gray-600">
                    Annuler
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmeSuppr(true)} className="w-full text-center text-[12px] font-semibold text-gray-400 hover:text-red-600">
                Retirer ce formulaire
              </button>
            ))}
        </aside>
      </div>
    </div>
  );
}
