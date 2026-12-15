// ─────────────────────────────────────────────────────────────────────────
// Écran commun des formulaires de terrain (pré-visite, PV de pose…), fait
// pour le téléphone. À l'envoi : photos + PDF au nom d'IP5 rangés dans les
// Documents du client, puis (client du CRM seulement) ligne d'historique et
// mise à jour de la fiche. Les réponses écrites restent sur l'appareil tant
// que rien n'est envoyé ; « Réessayer » ne renvoie pas ce qui est déjà parti.
// ─────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, ClipboardCheck, Loader2, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { crmFirestore } from "@/lib/crmDb";
import { getEspaceProApp } from "@/lib/espacePro";
import { CRM_DOCUMENTS_COLLECTION } from "@/lib/crmDocs";
import type { Lead } from "@/lib/crm";
import {
  construirePdf,
  dataUrlVersBlob,
  manques as calculerManques,
  reduirePhoto,
  visible,
  type ChampDef,
  type FormDef,
  type PhotoForm,
  type Valeurs,
} from "@/lib/formTerrain";

const inputCls =
  "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]/30";
const nomFichier = (s: string) => s.replace(/[^\w.\- àâäçéèêëîïôöùûüÿ]/gi, "_").slice(0, 80);

function OuiNon({ value, onChange, large = false, options = ["Oui", "Non"] }: { value: string; onChange: (v: string) => void; large?: boolean; options?: string[] }) {
  const style = (o: string, i: number) =>
    value !== o
      ? "border-gray-200 text-gray-500 bg-white"
      : i === 0
        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
        : "border-red-400 bg-red-50 text-red-600";
  return (
    <div className={`flex gap-2 shrink-0 ${large ? "w-full" : "w-[150px]"}`}>
      {options.map((o, i) => (
        <button key={o} type="button" onClick={() => onChange(value === o ? "" : o)} className={`flex-1 rounded-xl border-2 py-2 text-sm font-bold ${style(o, i)}`}>
          {o}
        </button>
      ))}
    </div>
  );
}

// Signature au doigt (coordonnées ramenées à la taille réelle du dessin).
function Signature({ onChange }: { onChange: (v: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const trace = useRef(false);
  const vide = useRef(true);
  const pos = (e: React.PointerEvent) => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };
  const debut = (e: React.PointerEvent) => {
    trace.current = true;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const ctx = ref.current!.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const bouge = (e: React.PointerEvent) => {
    if (!trace.current) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = pos(e);
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    vide.current = false;
  };
  const fin = () => {
    if (!trace.current) return;
    trace.current = false;
    onChange(vide.current ? null : ref.current!.toDataURL("image/png"));
  };
  const effacer = () => {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    vide.current = true;
    onChange(null);
  };
  return (
    <div>
      <canvas
        ref={ref}
        width={600}
        height={220}
        data-signature
        className="w-full h-36 bg-gray-50 border-2 border-dashed border-gray-300 rounded-2xl touch-none"
        onPointerDown={debut}
        onPointerMove={bouge}
        onPointerUp={fin}
        onPointerCancel={fin}
        onPointerLeave={fin}
      />
      <button type="button" onClick={effacer} className="mt-1 text-xs font-bold text-gray-400 hover:text-gray-600">
        Effacer
      </button>
    </div>
  );
}

function ChampSaisie({ c, v, set, rouge, dansListe }: { c: ChampDef; v: Valeurs; set: (k: string, x: string) => void; rouge: boolean; dansListe: boolean }) {
  const val = v[c.key] ?? "";
  const titre = (
    <span className={`block text-xs font-semibold mb-1 ${rouge ? "text-red-600" : "text-gray-500"}`}>
      {c.label}
      {c.unite ? ` (${c.unite})` : ""}
    </span>
  );
  if (c.type === "ouinon")
    return (
      <div className={`flex items-center justify-between gap-3 ${dansListe ? "py-2" : ""}`}>
        <span className={`text-sm ${rouge ? "text-red-600 font-semibold" : "text-gray-700"}`}>{c.label}</span>
        <OuiNon value={val} onChange={(x) => set(c.key, x)} />
      </div>
    );
  if (c.type === "choix" && (c.options?.length ?? 0) === 2)
    return (
      <div>
        {titre}
        <OuiNon value={val} onChange={(x) => set(c.key, x)} options={c.options} large />
      </div>
    );
  if (c.type === "choix")
    return (
      <div>
        {titre}
        <div className="flex flex-wrap gap-1.5">
          {c.options!.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => set(c.key, val === o ? "" : o)}
              className={`rounded-full border-2 px-3 py-1.5 text-sm font-semibold ${val === o ? "border-[#1f4b7f] bg-[#1f4b7f] text-white" : "border-gray-200 bg-white text-gray-600"}`}
            >
              {o}
            </button>
          ))}
        </div>
      </div>
    );
  return (
    <label className="block">
      {titre}
      {c.type === "long" ? (
        <textarea className={`${inputCls} resize-none`} rows={3} value={val} placeholder={c.placeholder} onChange={(e) => set(c.key, e.target.value)} />
      ) : (
        <input
          className={inputCls}
          type={c.type === "date" ? "date" : "text"}
          inputMode={c.type === "nombre" ? "decimal" : undefined}
          autoCapitalize={c.majuscules ? "characters" : undefined}
          value={val}
          placeholder={c.placeholder}
          onChange={(e) => set(c.key, c.majuscules ? e.target.value.toUpperCase() : e.target.value)}
        />
      )}
    </label>
  );
}

export default function FormulaireTerrain({
  def,
  lead,
  libre = false,
  email,
  onClose,
  enregistrerFiche,
  dansLaPage = false,
}: {
  def: FormDef;
  // Client du CRM, ou client tapé à la main (libre = true : pas de fiche à mettre à jour).
  lead: Lead;
  libre?: boolean;
  email: string;
  onClose: () => void;
  enregistrerFiche?: (patch: Record<string, unknown>) => Promise<void>;
  // true : affiché directement dans la page (rubrique Terrain), sans fenêtre ni fond assombri.
  dansLaPage?: boolean;
}) {
  const cle = `crm-form-${def.id}:${lead.id}`;
  const depart = useMemo<Valeurs>(() => {
    const base = def.prefill(lead, email);
    try {
      const b = JSON.parse(localStorage.getItem(cle) || "null");
      if (b && typeof b === "object") return { ...base, ...b };
    } catch {
      /* pas de brouillon lisible */
    }
    return base;
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps

  const [v, setV] = useState<Valeurs>(depart);
  const [photos, setPhotos] = useState<PhotoForm[]>([]);
  const [sigClient, setSigClient] = useState<string | null>(null);
  const [sigTech, setSigTech] = useState<string | null>(null);
  const [caseCochee, setCaseCochee] = useState(true);
  const [etape, setEtape] = useState("");
  const [erreur, setErreur] = useState("");
  const [fini, setFini] = useState(false);
  const [essaye, setEssaye] = useState(false);
  const [ajoutEnCours, setAjoutEnCours] = useState(0);
  const fait = useRef<{ photos: Set<string>; pdf: boolean; fiche: boolean }>({ photos: new Set(), pdf: false, fiche: false });

  useEffect(() => {
    try {
      localStorage.setItem(cle, JSON.stringify(v));
    } catch {
      /* stockage indisponible */
    }
  }, [v, cle]);

  const set = (k: string, x: string) => setV((o) => ({ ...o, [k]: x }));
  const manques = calculerManques(def, v, photos, sigClient, sigTech);
  const envoi = !!etape;
  const vide = (c: ChampDef) => essaye && !!c.obligatoire && visible(c, v) && !String(v[c.key] ?? "").trim();

  const ajouterPhotos = async (groupe: string, files: FileList | null) => {
    if (!files?.length) return;
    const liste = Array.from(files);
    setAjoutEnCours((n) => n + liste.length);
    for (const f of liste) {
      try {
        const r = await reduirePhoto(f);
        setPhotos((p) => [...p, { id: Math.random().toString(36).slice(2, 10), groupe, ...r }]);
      } catch {
        setErreur("Une photo n'a pas pu être lue. Reprenez-la.");
      } finally {
        setAjoutEnCours((n) => n - 1);
      }
    }
  };

  const envoyer = async () => {
    setEssaye(true);
    if (manques.length || !sigTech) return;
    setErreur("");
    try {
      const app = await getEspaceProApp();
      const st = await import("firebase/storage");
      const { m, db } = await crmFirestore();
      const storage = st.getStorage(app);
      const dossier = `crm/leads/${lead.id}`;
      const nomClient = String(v.clientNom || lead.name).trim();
      const indexer = async (name: string, blob: Blob, category: string, extra: Record<string, unknown> = {}) => {
        const path = `${dossier}/${Date.now()}_${name}`;
        const ref = st.ref(storage, path);
        await st.uploadBytes(ref, blob, { contentType: blob.type });
        const url = await st.getDownloadURL(ref);
        await m.addDoc(m.collection(db, CRM_DOCUMENTS_COLLECTION), {
          ownerType: "lead",
          ownerId: lead.id,
          ownerName: nomClient,
          name,
          category,
          size: blob.size,
          contentType: blob.type,
          path,
          url,
          source: "upload",
          uploadedBy: email,
          createdAt: m.serverTimestamp(),
          ...extra,
        });
      };

      let i = 0;
      for (const p of photos) {
        i++;
        if (fait.current.photos.has(p.id)) continue;
        setEtape(`Envoi des photos (${i}/${photos.length})…`);
        const g = def.photos.find((x) => x.key === p.groupe)?.court ?? "Photo";
        await indexer(nomFichier(`${def.nom} - ${g} ${i}.jpg`), await dataUrlVersBlob(p.dataUrl), "Photos du chantier");
        fait.current.photos.add(p.id);
      }

      if (!fait.current.pdf) {
        setEtape("Fabrication du PDF…");
        const pdf = await construirePdf(def, v, photos, sigClient, sigTech);
        setEtape("Envoi du PDF…");
        const name = nomFichier(`${def.nom} - ${nomClient} - ${String(v.date ?? "").split("-").reverse().join("-")}.pdf`);
        await indexer(name, pdf, def.categoriePdf, {
          formulaire: def.id,
          formulaireDate: v.date ?? "",
          formulairePar: v.technicien ?? "",
          formulaireLibre: libre,
        });
        fait.current.pdf = true;
      }

      if (!libre && enregistrerFiche && !fait.current.fiche) {
        setEtape("Mise à jour de la fiche…");
        const patch: Record<string, unknown> = {
          ...(def.patch?.(v, lead) ?? {}),
          ...(def.caseFinale && caseCochee ? def.caseFinale.patch(v, lead) : {}),
          notes: m.arrayUnion({
            id: Math.random().toString(36).slice(2, 10),
            text: def.note(v, photos.length),
            by: email,
            at: new Date().toISOString(),
            kind: "note",
          }),
        };
        await enregistrerFiche(patch);
        fait.current.fiche = true;
      }

      try {
        localStorage.removeItem(cle);
      } catch {
        /* rien */
      }
      setFini(true);
    } catch (e) {
      console.error(e);
      setErreur("L'envoi n'a pas abouti (réseau ?). Gardez cette page ouverte et appuyez sur « Réessayer » : rien n'est perdu, et ce qui est déjà parti ne repartira pas.");
    } finally {
      setEtape("");
    }
  };

  const Titre = dansLaPage ? "h2" : DialogTitle;
  const corps = (
      <>
        <div className={`${dansLaPage ? "" : "sticky top-0 z-10 "}shrink-0 bg-[#1f4b7f] text-white px-4 py-3 flex items-center gap-2`}>
          <ClipboardCheck size={18} />
          <div className="min-w-0 flex-1">
            <Titre className="text-base font-bold leading-tight">{def.nom}</Titre>
            <p className="text-xs text-blue-100 truncate">
              {v.clientNom || lead.name}
              {libre ? " · client hors CRM" : ""}
            </p>
          </div>
          {!envoi && (
            <button onClick={onClose} aria-label="Fermer" className="p-1.5 rounded-lg hover:bg-white/10">
              <X size={18} />
            </button>
          )}
        </div>

        {fini ? (
          <div className="p-6 text-center space-y-3 w-full max-w-md mx-auto">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Check size={28} />
            </div>
            <p className="text-lg font-bold text-gray-800">{def.nom} : c'est envoyé</p>
            <p className="text-sm text-gray-600">
              {libre
                ? "Le PDF et les photos sont enregistrés. Retrouvez-les dans la page Terrain, « Derniers formulaires »."
                : "Le PDF et les photos sont dans les Documents de la fiche."}
              {!libre && def.caseFinale && caseCochee ? " La fiche est passée en « Installé »." : ""}
            </p>
            <button onClick={onClose} className="w-full rounded-xl py-3 font-bold bg-[#f97316] hover:bg-[#ea580c] text-white">
              Fermer
            </button>
          </div>
        ) : (
          <div className={dansLaPage ? "p-3 lg:p-4 pb-8 grid gap-3 items-start lg:grid-cols-2" : "p-3 space-y-3 pb-8"}>
            {def.sections.map((s) => {
              const champs = s.champs.filter((c) => visible(c, v));
              return (
                <section key={s.titre} className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-3">
                  <h3 className="text-sm font-bold text-[#1f4b7f]">{s.titre}</h3>
                  {s.toutOui ? (
                    <>
                      <ul className="divide-y divide-gray-100">
                        {champs.map((c) => (
                          <li key={c.key}>
                            <ChampSaisie c={c} v={v} set={set} rouge={vide(c)} dansListe />
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={() => setV((o) => ({ ...o, ...Object.fromEntries(champs.map((c) => [c.key, o[c.key] || "Oui"])) }))}
                        className="text-xs font-bold text-[#1f4b7f]"
                      >
                        Tout mettre à « Oui » (ce qui n'a pas de réponse)
                      </button>
                    </>
                  ) : (
                    <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                      {champs.map((c) => (
                        <div key={c.key} className={c.demi ? "col-span-1" : "col-span-2"}>
                          <ChampSaisie c={c} v={v} set={set} rouge={vide(c)} dansListe={false} />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}

            <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#1f4b7f]">Photos</h3>
              {def.photos.map((g) => {
                const liste = photos.filter((p) => p.groupe === g.key);
                const manque = essaye && g.obligatoire && !liste.length;
                return (
                  <div key={g.key}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm ${manque ? "text-red-600 font-semibold" : "text-gray-700"}`}>
                        {g.label}
                        {g.obligatoire && <span className="text-gray-400"> · obligatoire</span>}
                      </span>
                      <label className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1f4b7f]/30 bg-white px-3 py-1.5 text-sm font-bold text-[#1f4b7f] cursor-pointer">
                        <Camera size={15} /> Photo
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            ajouterPhotos(g.key, e.target.files);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    {liste.length > 0 && (
                      <div className="mt-2 grid grid-cols-4 gap-1.5">
                        {liste.map((p) => (
                          <div key={p.id} className="relative">
                            <img src={p.dataUrl} alt="" className="w-full aspect-square object-cover rounded-lg" />
                            <button
                              type="button"
                              onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}
                              aria-label="Retirer la photo"
                              className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              {ajoutEnCours > 0 && (
                <p className="text-xs text-gray-500 inline-flex items-center gap-1">
                  <Loader2 size={12} className="animate-spin" /> Préparation des photos…
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#1f4b7f]">Signatures</h3>
              <label className="block">
                <span className="block text-xs font-semibold text-gray-500 mb-1">Nom de la personne qui signe pour le client</span>
                <input className={inputCls} value={v.signataire ?? ""} onChange={(e) => set("signataire", e.target.value)} />
              </label>
              <div>
                <span className="block text-xs font-semibold text-gray-500 mb-1">
                  Signature du client{def.signatureClient === "facultative" ? " (s'il est présent)" : ""}
                </span>
                <Signature onChange={setSigClient} />
              </div>
              <div>
                <span className="block text-xs font-semibold text-gray-500 mb-1">Signature du technicien</span>
                <Signature onChange={setSigTech} />
              </div>
            </section>

            {def.caseFinale && !libre && (
              <label className="lg:col-span-2 flex items-start gap-2 rounded-2xl border border-[#e6eaf2] bg-white p-3 text-sm text-gray-700">
                <input type="checkbox" className="mt-1" checked={caseCochee} onChange={(e) => setCaseCochee(e.target.checked)} />
                <span>
                  {def.caseFinale.label}
                  {def.caseFinale.aide && <span className="block text-xs text-gray-400">{def.caseFinale.aide}</span>}
                </span>
              </label>
            )}

            {essaye && manques.length > 0 && (
              <div className="lg:col-span-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <p className="font-bold">Il manque encore :</p>
                <ul className="list-disc pl-5">
                  {manques.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            {erreur && <p className="lg:col-span-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{erreur}</p>}

            <button
              onClick={envoyer}
              disabled={envoi || ajoutEnCours > 0}
              className="lg:col-span-2 w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold bg-[#f97316] hover:bg-[#ea580c] text-white disabled:opacity-60"
            >
              {envoi ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
              {envoi ? etape : erreur ? "Réessayer" : `Valider et envoyer`}
            </button>
          </div>
        )}
      </>
  );

  if (dansLaPage) {
    return (
      <div className="rounded-2xl border border-[#e6eaf2] bg-[#f4f6fa] overflow-clip" dir="ltr" data-formulaire-dans-la-page>
        {corps}
      </div>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !envoi && onClose()}>
      <DialogContent
        className="!flex flex-col p-0 gap-0 max-w-xl w-full h-[100dvh] sm:h-[92vh] overflow-y-auto bg-[#f4f6fa] sm:rounded-2xl [&>button:last-child]:hidden"
        dir="ltr"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {corps}
      </DialogContent>
    </Dialog>
  );
}
