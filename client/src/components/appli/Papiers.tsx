import { useState, type ReactNode } from "react";
import { Camera, Check, ChevronDown, ChevronRight, FileText, Trash2, X } from "lucide-react";
import { Charge } from "@/components/appli/Ecran";
import { formatShortDate } from "@/lib/crm";
import { DOC_CATEGORIES, isImage, type CrmDocument, type DocCategory } from "@/lib/crmDocs";

// ─────────────────────────────────────────────────────────────────────────
// Les documents d'un client dans l'appli (Jonas, 29/12) : une ligne par papier, « Reçu » ou « Manque » ; prendre en photo,
// demander le reste par WhatsApp, choisir un fichier. Après une photo, on touche le papier que c'est. L'envoi et le
// rangement restent ceux de pages/DocumentsPanel.tsx.
// ─────────────────────────────────────────────────────────────────────────
type Envoi = { key: string; name: string; progress: number; error?: string };
const TYPES = "image/*,application/pdf";
const nomDe = (c: DocCategory) => (c === "Facture énergie" ? "Facture d'énergie" : c);

const Choisir = ({ children, className, capture, plusieurs, accept, onFichiers, ...reste }: { children: ReactNode; className: string; capture?: boolean; plusieurs?: boolean; accept?: string; onFichiers: (f: File[]) => void; [data: `data-${string}`]: string }) => (
  <label className={className} {...reste}>
    {children}
    <input
      type="file"
      className="hidden"
      accept={accept}
      multiple={plusieurs}
      {...(capture ? { capture: "environment" as const } : {})}
      onChange={(e) => {
        const f = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (f.length) onFichiers(f);
      }}
    />
  </label>
);

export default function PapiersAppli({ docs, manque, requis, envois, erreur, demander, onAjouter, onCategorie, onRetirer, onOublier }: { docs: CrmDocument[] | null; manque: DocCategory[]; requis: DocCategory[]; envois: Envoi[]; erreur: string; demander?: ReactNode; onAjouter: (f: File[], c?: DocCategory) => void; onCategorie: (d: CrmDocument, c: DocCategory) => void; onRetirer: (d: CrmDocument) => void; onOublier: (key: string) => void }) {
  const [photo, setPhoto] = useState<File[] | null>(null);
  const [tous, setTous] = useState(false);
  if (!docs) return <Charge lignes={3} className="tel-aide" />;

  // « C'est quel document ? » : ce qui manque d'abord.
  if (photo) {
    const choix: DocCategory[] = [...manque, ...requis.filter((c) => !manque.includes(c)), "Photos du chantier", "Autre"];
    return (
      <div data-quel-document="">
        <p className="tel-aide" style={{ marginTop: 4 }}>C'est quel document ?</p>
        {choix.map((c) => (
          <button key={c} type="button" className="tel-rang" onClick={() => (onAjouter(photo, c), setPhoto(null))}>
            <span>{nomDe(c)}</span>
            {manque.includes(c) && <small>Manque</small>}
            <ChevronRight size={19} strokeWidth={2.2} />
          </button>
        ))}
        <button type="button" className="tel-lien" onClick={() => setPhoto(null)}>
          Annuler la photo
        </button>
      </div>
    );
  }

  return (
    <div data-papiers="">
      <p className="tel-aide" style={{ marginTop: 4 }}>
        {!manque.length ? "Tout est là." : manque.length === requis.length ? `Il manque les ${requis.length} documents` : `Il manque ${manque.length} document${manque.length > 1 ? "s" : ""} sur ${requis.length}`}
      </p>
      {requis.map((c) => {
        const d = docs.find((x) => x.category === c);
        return (
          <div key={c} className={`tel-papier ${d ? "recu" : ""}`} data-papier={c}>
            <i>{d ? <Check size={18} strokeWidth={3} /> : <X size={17} strokeWidth={3} />}</i>
            <span>
              {nomDe(c)}
              <small>{d ? `Reçu le ${formatShortDate(d.createdAt)}` : "Manque"}</small>
            </span>
            {d ? (
              <a href={d.url} target="_blank" rel="noreferrer">
                Voir
              </a>
            ) : (
              <Choisir className="ajout" plusieurs accept={TYPES} onFichiers={(f) => onAjouter(f, c)}>
                Ajouter
              </Choisir>
            )}
          </div>
        );
      })}

      {envois.map((u) => (
        <div key={u.key} className="tel-transfert" role="status">
          <span>{u.name}</span>
          {u.error ? (
            <button type="button" onClick={() => onOublier(u.key)}>
              {u.error}, fermer
            </button>
          ) : (
            <b>{Math.round(u.progress * 100)} %</b>
          )}
          {!u.error && <i style={{ transform: `scaleX(${u.progress})` }} />}
        </div>
      ))}
      {erreur && <p className="tel-aide" style={{ color: "var(--t-rouge)" }}>{erreur}</p>}

      <Choisir className="tel-gros" capture accept="image/*" data-photo="" onFichiers={setPhoto}>
        <Camera size={23} strokeWidth={2.1} /> Prendre en photo
      </Choisir>
      {manque.length > 0 && demander}
      <Choisir className="tel-lien fichier" plusieurs onFichiers={(f) => onAjouter(f)}>
        Choisir un fichier du téléphone
      </Choisir>

      {docs.length > 0 && (
        <>
          <button type="button" className="tel-rang" data-tous-fichiers="" aria-expanded={tous} onClick={() => setTous(!tous)}>
            <span>Tous ses fichiers</span>
            <small>{docs.length}</small>
            <ChevronDown size={19} strokeWidth={2.2} style={{ transform: tous ? "rotate(180deg)" : undefined }} />
          </button>
          {tous &&
            docs.map((d) => (
              <div key={d.id} className="tel-fichier">
                <a href={d.url} target="_blank" rel="noreferrer" aria-label={`Ouvrir ${d.name}`}>
                  {isImage(d) ? <img src={d.url} alt="" loading="lazy" /> : <FileText size={22} strokeWidth={1.9} />}
                </a>
                <span>
                  <a href={d.url} target="_blank" rel="noreferrer">
                    {d.name}
                  </a>
                  <label>
                    {nomDe(d.category)} <ChevronDown size={14} strokeWidth={2.4} />
                    <select aria-label={`Rangement de ${d.name}`} value={d.category} onChange={(e) => onCategorie(d, e.target.value as DocCategory)}>
                      {DOC_CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </span>
                <button type="button" aria-label={`Supprimer ${d.name}`} onClick={() => onRetirer(d)}>
                  <Trash2 size={19} strokeWidth={1.9} />
                </button>
              </div>
            ))}
        </>
      )}
    </div>
  );
}
