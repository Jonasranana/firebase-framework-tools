// ─────────────────────────────────────────────────────────────────────────
// PV de pose : formulaire à remplir sur le téléphone du poseur, depuis la
// fiche du client. À l'envoi : PDF au nom d'IP5 + photos rangés dans les
// Documents de la fiche, ligne d'historique, et (si coché) fiche « Installé ».
// Les réponses écrites sont gardées sur l'appareil tant que rien n'est envoyé.
// ─────────────────────────────────────────────────────────────────────────
import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Check, ClipboardCheck, Loader2, Trash2, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { crmFirestore } from "@/lib/crmDb";
import { getEspaceProApp } from "@/lib/espacePro";
import { CRM_DOCUMENTS_COLLECTION } from "@/lib/crmDocs";
import { memberName } from "@/lib/crmTeam";
import { SUIVI_KEY, suiviOf } from "@/lib/suiviPraimy";
import type { Lead } from "@/lib/crm";
import {
  ANCIENS_CHAUFFAGES,
  CONTROLES,
  DEVENIR_ANCIEN,
  GROUPES_PHOTOS,
  MARQUES_PAC,
  construirePvPdf,
  dataUrlVersBlob,
  manquesPv,
  pvVide,
  reduirePhoto,
  type PhotoPv,
  type PvData,
  type Reponse,
} from "@/lib/pvPose";

const inputCls =
  "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[15px] focus:outline-none focus:ring-2 focus:ring-[#1f4b7f]/30";
const cleBrouillon = (id: string) => `crm-pv-pose:${id}`;
const nomFichier = (s: string) => s.replace(/[^\w.\- àâäçéèêëîïôöùûüÿ]/gi, "_").slice(0, 80);

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e6eaf2] bg-white p-4 space-y-3">
      <h3 className="text-sm font-bold text-[#1f4b7f]">{titre}</h3>
      {children}
    </section>
  );
}

function Champ({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-semibold text-gray-500 mb-1">{label}</span>
      {children}
    </label>
  );
}

function OuiNon({ value, onChange, oui = "Oui", non = "Non", large = false }: { value: Reponse; onChange: (v: Reponse) => void; oui?: string; non?: string; large?: boolean }) {
  const b = (v: Reponse, txt: string, on: string) => (
    <button
      type="button"
      onClick={() => onChange(value === v ? "" : v)}
      className={`flex-1 rounded-xl border-2 py-2 text-sm font-bold ${value === v ? on : "border-gray-200 text-gray-500 bg-white"}`}
    >
      {txt}
    </button>
  );
  return (
    <div className={`flex gap-2 shrink-0 ${large ? "w-full" : "w-[150px]"}`}>
      {b("oui", oui, "border-emerald-500 bg-emerald-50 text-emerald-700")}
      {b("non", non, "border-red-400 bg-red-50 text-red-600")}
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

export default function PvPose({
  lead,
  email,
  onClose,
  enregistrerFiche,
}: {
  lead: Lead;
  email: string;
  onClose: () => void;
  // Mise à jour de la fiche (même fonction que le reste de la fiche client).
  enregistrerFiche: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const depart = useMemo<PvData>(() => {
    const base: PvData = {
      ...pvVide(),
      clientNom: lead.name,
      telephone: lead.phone,
      codePostal: lead.postalCode,
      ville: lead.city,
      adresse: lead.details?.Adresse || lead.details?.adresse || lead.fields?.adresse || "",
      technicien: lead.fields?.poseur || memberName(email, ""),
      signataire: lead.name,
    };
    try {
      const b = JSON.parse(localStorage.getItem(cleBrouillon(lead.id)) || "null");
      if (b && typeof b === "object") return { ...base, ...b, controles: { ...(b.controles ?? {}) } };
    } catch {
      /* pas de brouillon lisible */
    }
    return base;
  }, [lead.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [d, setD] = useState<PvData>(depart);
  const [photos, setPhotos] = useState<PhotoPv[]>([]);
  const [sigClient, setSigClient] = useState<string | null>(null);
  const [sigTech, setSigTech] = useState<string | null>(null);
  const [installe, setInstalle] = useState(true);
  const [etape, setEtape] = useState("");
  const [erreur, setErreur] = useState("");
  const [fini, setFini] = useState(false);
  const [essaye, setEssaye] = useState(false);
  const [ajoutEnCours, setAjoutEnCours] = useState(0);
  // Ce qui est déjà parti : en cas de coupure, « Réessayer » ne renvoie pas deux fois.
  const fait = useRef<{ photos: Set<string>; pdf: boolean; fiche: boolean }>({ photos: new Set(), pdf: false, fiche: false });

  useEffect(() => {
    try {
      localStorage.setItem(cleBrouillon(lead.id), JSON.stringify(d));
    } catch {
      /* stockage indisponible : tant pis pour le brouillon */
    }
  }, [d, lead.id]);

  const set = <K extends keyof PvData>(k: K, v: PvData[K]) => setD((x) => ({ ...x, [k]: v }));
  const manques = manquesPv(d, photos, sigClient, sigTech);
  const envoi = !!etape;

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
    if (manques.length || !sigClient || !sigTech) return;
    setErreur("");
    try {
      const app = await getEspaceProApp();
      const st = await import("firebase/storage");
      const { m, db } = await crmFirestore();
      const storage = st.getStorage(app);
      const dossier = `crm/leads/${lead.id}`;
      const indexer = async (name: string, blob: Blob, category: string, path: string) => {
        const ref = st.ref(storage, path);
        await st.uploadBytes(ref, blob, { contentType: blob.type });
        const url = await st.getDownloadURL(ref);
        await m.addDoc(m.collection(db, CRM_DOCUMENTS_COLLECTION), {
          ownerType: "lead",
          ownerId: lead.id,
          ownerName: lead.name,
          name,
          category,
          size: blob.size,
          contentType: blob.type,
          path,
          url,
          source: "upload",
          uploadedBy: email,
          createdAt: m.serverTimestamp(),
        });
      };

      let i = 0;
      for (const p of photos) {
        i++;
        if (fait.current.photos.has(p.id)) continue;
        setEtape(`Envoi des photos (${i}/${photos.length})…`);
        const g = GROUPES_PHOTOS.find((x) => x.key === p.groupe)?.court ?? "Photo";
        const name = nomFichier(`PV pose - ${g} ${i}.jpg`);
        await indexer(name, await dataUrlVersBlob(p.dataUrl), "Photos du chantier", `${dossier}/${Date.now()}_${name}`);
        fait.current.photos.add(p.id);
      }

      if (!fait.current.pdf) {
        setEtape("Fabrication du PDF…");
        const pdf = await construirePvPdf(d, photos, sigClient, sigTech);
        setEtape("Envoi du PDF…");
        const name = nomFichier(`PV de pose - ${d.clientNom} - ${d.datePose.split("-").reverse().join("-")}.pdf`);
        await indexer(name, pdf, "Dossier CEE / MaPrimeRénov'", `${dossier}/${Date.now()}_${name}`);
        fait.current.pdf = true;
      }

      if (!fait.current.fiche) {
        setEtape("Mise à jour de la fiche…");
        const pac = [d.marque, d.modele].filter(Boolean).join(" ");
        const texte =
          `📋 PV de pose rempli par ${d.technicien} : ${pac}, n° de série ${d.serieExt}, ` +
          (d.reserves === "oui" ? `réception avec réserves (${d.reservesTexte.trim()})` : "réception sans réserve") +
          `. PDF et ${photos.length} photo${photos.length > 1 ? "s" : ""} dans les Documents.`;
        const patch: Record<string, unknown> = {
          notes: m.arrayUnion({
            id: Math.random().toString(36).slice(2, 10),
            text: texte,
            by: email,
            at: new Date().toISOString(),
            kind: "note",
          }),
        };
        if (installe) {
          patch["fields.pipeline"] = "Installé";
          patch["fields.datePose"] = d.datePose;
          const suivi = suiviOf(lead);
          if (!suivi.includes("installe")) patch[`fields.${SUIVI_KEY}`] = [...suivi, "installe"].join(",");
        }
        await enregistrerFiche(patch);
        fait.current.fiche = true;
      }

      try {
        localStorage.removeItem(cleBrouillon(lead.id));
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

  return (
    <Dialog open onOpenChange={(o) => !o && !envoi && onClose()}>
      <DialogContent
        className="!flex flex-col p-0 gap-0 max-w-xl w-full h-[100dvh] sm:h-[92vh] overflow-y-auto bg-[#f4f6fa] sm:rounded-2xl [&>button:last-child]:hidden"
        dir="ltr"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="sticky top-0 z-10 shrink-0 bg-[#1f4b7f] text-white px-4 py-3 flex items-center gap-2">
          <ClipboardCheck size={18} />
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-base font-bold leading-tight">PV de pose</DialogTitle>
            <p className="text-xs text-blue-100 truncate">{lead.name}</p>
          </div>
          {!envoi && (
            <button onClick={onClose} aria-label="Fermer" className="p-1.5 rounded-lg hover:bg-white/10">
              <X size={18} />
            </button>
          )}
        </div>

        {fini ? (
          <div className="p-6 text-center space-y-3">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Check size={28} />
            </div>
            <p className="text-lg font-bold text-gray-800">PV de pose envoyé</p>
            <p className="text-sm text-gray-600">
              Le PDF et les photos sont dans les Documents de la fiche.
              {installe ? " La fiche est passée en « Installé »." : ""}
            </p>
            <button onClick={onClose} className="w-full rounded-xl py-3 font-bold bg-[#f97316] hover:bg-[#ea580c] text-white">
              Fermer
            </button>
          </div>
        ) : (
          <div className="p-3 space-y-3 pb-8">
            <Bloc titre="Le client">
              <Champ label="Nom">
                <input className={inputCls} value={d.clientNom} onChange={(e) => set("clientNom", e.target.value)} />
              </Champ>
              <Champ label="Adresse du chantier">
                <input className={inputCls} value={d.adresse} onChange={(e) => set("adresse", e.target.value)} placeholder="N° et rue" />
              </Champ>
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <Champ label="Code postal">
                  <input className={inputCls} inputMode="numeric" value={d.codePostal} onChange={(e) => set("codePostal", e.target.value)} />
                </Champ>
                <Champ label="Ville">
                  <input className={inputCls} value={d.ville} onChange={(e) => set("ville", e.target.value)} />
                </Champ>
              </div>
            </Bloc>

            <Bloc titre="La pose">
              <div className="grid grid-cols-2 gap-2">
                <Champ label="Date de pose">
                  <input type="date" className={inputCls} value={d.datePose} onChange={(e) => set("datePose", e.target.value)} />
                </Champ>
                <Champ label="Technicien">
                  <input className={inputCls} value={d.technicien} onChange={(e) => set("technicien", e.target.value)} />
                </Champ>
              </div>
              <Champ label="Marque de la pompe à chaleur">
                <div className="flex flex-wrap gap-1.5">
                  {MARQUES_PAC.map((mq) => (
                    <button
                      key={mq}
                      type="button"
                      onClick={() => set("marque", mq)}
                      className={`rounded-full border-2 px-3 py-1.5 text-sm font-semibold ${d.marque === mq ? "border-[#1f4b7f] bg-[#1f4b7f] text-white" : "border-gray-200 bg-white text-gray-600"}`}
                    >
                      {mq}
                    </button>
                  ))}
                </div>
              </Champ>
              <div className="grid grid-cols-[1fr_96px] gap-2">
                <Champ label="Modèle">
                  <input className={inputCls} value={d.modele} onChange={(e) => set("modele", e.target.value)} placeholder="ex. Alféa Excellia 11" />
                </Champ>
                <Champ label="Puissance (kW)">
                  <input className={inputCls} inputMode="decimal" value={d.puissance} onChange={(e) => set("puissance", e.target.value)} />
                </Champ>
              </div>
              <Champ label="N° de série de l'unité extérieure">
                <input className={inputCls} value={d.serieExt} onChange={(e) => set("serieExt", e.target.value.toUpperCase())} autoCapitalize="characters" />
              </Champ>
              <Champ label="N° de série de l'unité intérieure (si elle en a un)">
                <input className={inputCls} value={d.serieInt} onChange={(e) => set("serieInt", e.target.value.toUpperCase())} autoCapitalize="characters" />
              </Champ>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-700">Ballon d'eau chaude installé ?</span>
                <OuiNon value={d.ballon} onChange={(v) => set("ballon", v)} />
              </div>
              {d.ballon === "oui" && (
                <Champ label="Capacité du ballon (litres)">
                  <input className={inputCls} inputMode="numeric" value={d.ballonLitres} onChange={(e) => set("ballonLitres", e.target.value)} />
                </Champ>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Champ label="Ancien chauffage">
                  <select className={inputCls} value={d.ancien} onChange={(e) => set("ancien", e.target.value)}>
                    <option value="">—</option>
                    {ANCIENS_CHAUFFAGES.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </Champ>
                <Champ label="Il a été">
                  <select className={inputCls} value={d.devenirAncien} onChange={(e) => set("devenirAncien", e.target.value)}>
                    <option value="">—</option>
                    {DEVENIR_ANCIEN.map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                  </select>
                </Champ>
              </div>
            </Bloc>

            <Bloc titre="Contrôles">
              <ul className="divide-y divide-gray-100">
                {CONTROLES.map((c) => (
                  <li key={c.key} className="flex items-center justify-between gap-3 py-2">
                    <span className={`text-sm ${essaye && !d.controles[c.key] ? "text-red-600 font-semibold" : "text-gray-700"}`}>{c.label}</span>
                    <OuiNon value={d.controles[c.key] ?? ""} onChange={(v) => set("controles", { ...d.controles, [c.key]: v })} />
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => set("controles", Object.fromEntries(CONTROLES.map((c) => [c.key, d.controles[c.key] || "oui"])))}
                className="text-xs font-bold text-[#1f4b7f]"
              >
                Tout mettre à « Oui » (ce qui n'a pas de réponse)
              </button>
            </Bloc>

            <Bloc titre="Photos">
              {GROUPES_PHOTOS.map((g) => {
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
            </Bloc>

            <Bloc titre="Réception des travaux">
              <OuiNon value={d.reserves === "non" ? "oui" : d.reserves === "oui" ? "non" : ""} onChange={(v) => set("reserves", v === "oui" ? "non" : v === "non" ? "oui" : "")} oui="Sans réserve" non="Avec réserves" large />
              {d.reserves === "oui" && (
                <Champ label="Les réserves du client">
                  <textarea className={`${inputCls} resize-none`} rows={3} value={d.reservesTexte} onChange={(e) => set("reservesTexte", e.target.value)} />
                </Champ>
              )}
              <Champ label="Observations (facultatif)">
                <textarea className={`${inputCls} resize-none`} rows={2} value={d.observations} onChange={(e) => set("observations", e.target.value)} />
              </Champ>
            </Bloc>

            <Bloc titre="Signatures">
              <Champ label="Nom de la personne qui signe pour le client">
                <input className={inputCls} value={d.signataire} onChange={(e) => set("signataire", e.target.value)} />
              </Champ>
              <div>
                <span className="block text-xs font-semibold text-gray-500 mb-1">Signature du client</span>
                <Signature onChange={setSigClient} />
              </div>
              <div>
                <span className="block text-xs font-semibold text-gray-500 mb-1">Signature du technicien</span>
                <Signature onChange={setSigTech} />
              </div>
            </Bloc>

            <label className="flex items-start gap-2 rounded-2xl border border-[#e6eaf2] bg-white p-3 text-sm text-gray-700">
              <input type="checkbox" className="mt-1" checked={installe} onChange={(e) => setInstalle(e.target.checked)} />
              <span>
                Passer la fiche en « Installé » avec la date de pose.
                <span className="block text-xs text-gray-400">Le client recevra ensuite la demande d'avis Google, si cet automatisme est activé.</span>
              </span>
            </label>

            {essaye && manques.length > 0 && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <p className="font-bold">Il manque encore :</p>
                <ul className="list-disc pl-5">
                  {manques.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            )}
            {erreur && <p className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{erreur}</p>}

            <button
              onClick={envoyer}
              disabled={envoi || ajoutEnCours > 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold bg-[#f97316] hover:bg-[#ea580c] text-white disabled:opacity-60"
            >
              {envoi ? <Loader2 size={18} className="animate-spin" /> : <Check size={18} />}
              {envoi ? etape : erreur ? "Réessayer" : "Valider et envoyer le PV"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
