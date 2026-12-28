import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Lead, Opt } from "@/lib/crm";
import { ChevronDown } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import { useIsMobile } from "@/hooks/use-mobile";
import { nomCourt } from "@/lib/etiquetteTel";
import { dire } from "@/lib/telephone";

// ─────────────────────────────────────────────────────────────────────────
// « Ajouter un lead » : un carré propre avec seulement l'essentiel
// (nom, téléphone, code postal, ville, source, attribué à, statut).
// La fiche est créée dès que le téléphone est bon (bouton ou Entrée) ;
// si le numéro existe déjà, on propose d'ouvrir la fiche existante.
// ─────────────────────────────────────────────────────────────────────────
export type NouveauLead = { name: string; phone: string; postalCode: string; city: string; source: string; attribue: string; status: string };

// Numéro français → +33XXXXXXXXX (null si incomplet).
export function telValide(v: string): string | null {
  let d = v.replace(/[^\d+]/g, "");
  if (d.startsWith("+33")) d = "0" + d.slice(3);
  else if (d.startsWith("0033")) d = "0" + d.slice(4);
  else if (d.startsWith("33") && d.length === 11) d = "0" + d.slice(2);
  if (!/^0[1-9]\d{8}$/.test(d)) return null;
  return "+33" + d.slice(1);
}
const cle = (v: string) => (telValide(v) ?? v.replace(/\D/g, "")).slice(-9);

const SOURCES = [
  { key: "saisie-manuelle", label: "Saisie manuelle" },
  { key: "telephone", label: "Appel entrant" },
  { key: "bouche-a-oreille", label: "Bouche-à-oreille" },
  { key: "meta", label: "Facebook / Instagram" },
  { key: "site", label: "Site internet" },
];

export default function NouveauLeadDialog({
  groupe,
  leads,
  attribues,
  statuts,
  onCreate,
  onOpen,
  onClose,
}: {
  groupe: string;
  leads: Lead[];
  attribues: readonly Opt[];
  statuts: readonly Opt[];
  /** Rend l'identifiant de la fiche créée. */
  onCreate: (l: NouveauLead) => Promise<string>;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const [f, setF] = useState<NouveauLead>({ name: "", phone: "", postalCode: "", city: "", source: "saisie-manuelle", attribue: "", status: "a_appeler" });
  const [busy, setBusy] = useState(false);
  // Appli : une feuille du bas, l'essentiel d'abord (numéro, nom, ville), le reste sous « Plus de détails ».
  const appli = useIsMobile();
  const [details, setDetails] = useState(false);
  const [err, setErr] = useState("");
  const tel = telValide(f.phone);
  const doublon = useMemo(() => (tel ? leads.find((l) => l.phone && cle(l.phone) === cle(tel)) : undefined), [tel, leads]);
  const set = (k: keyof NouveauLead) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const ok = !!tel && !doublon && !busy;
  const creer = async () => {
    if (!ok || !tel) return;
    setBusy(true);
    setErr("");
    try {
      const id = await onCreate({ ...f, name: f.name.trim() || tel, phone: tel, city: f.city.trim(), postalCode: f.postalCode.trim() });
      onClose();
      if (appli) {
        onOpen(id);
        dire("Client ajouté");
      }
    } catch (e) {
      console.error(e);
      setErr("Impossible de créer la fiche. Réessayez.");
      setBusy(false);
    }
  };
  if (appli) {
    const Liste = ({ nom, k, options }: { nom: string; k: keyof NouveauLead; options: { key: string; label: string }[] }) => (
      <label className="tel-champ choix">
        <span>{nom}</span>
        <select value={f[k]} onChange={set(k)}>
          {options.map((o) => (
            <option key={o.key} value={o.key}>
              {nomCourt(o.label)}
            </option>
          ))}
        </select>
        <ChevronDown size={19} />
      </label>
    );
    return (
      <FeuilleBas titre="Nouveau client" sousTitre="Son numéro suffit." onFermer={onClose}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void creer();
          }}
        >
          <label className="tel-champ">
            <span>Téléphone</span>
            <input autoFocus type="tel" inputMode="tel" autoComplete="off" value={f.phone} onChange={set("phone")} />
          </label>
          {doublon && (
            <p className="tel-aide">
              Ce numéro existe déjà : {doublon.name || "fiche sans nom"}.{" "}
              <button type="button" onClick={() => (onClose(), onOpen(doublon.id))}>
                Ouvrir sa fiche
              </button>
            </p>
          )}
          <label className="tel-champ">
            <span>Nom</span>
            <input autoComplete="off" autoCapitalize="words" value={f.name} onChange={set("name")} />
          </label>
          <div className="tel-champs">
            <label className="tel-champ">
              <span>Ville</span>
              <input autoComplete="off" autoCapitalize="words" value={f.city} onChange={set("city")} />
            </label>
            <label className="tel-champ">
              <span>Code postal</span>
              <input inputMode="numeric" autoComplete="off" value={f.postalCode} onChange={set("postalCode")} />
            </label>
            {details && (
              <>
                {Liste({ nom: "Suivi par", k: "attribue", options: [{ key: "", label: "Personne" }, ...attribues.filter((o) => o.label && !o.off)] })}
                {Liste({ nom: "Étiquette", k: "status", options: statuts.filter((o) => o.label && !o.off) as { key: string; label: string }[] })}
                {Liste({ nom: "D'où vient-il ?", k: "source", options: SOURCES })}
              </>
            )}
          </div>
          {err && <p className="tel-aide">{err}</p>}
          <button type="submit" disabled={!ok} className="tel-gros">
            {busy ? "Création…" : "Enregistrer"}
          </button>
          {!details && (
            <button type="button" onClick={() => setDetails(true)} className="tel-lien">
              Plus de détails
            </button>
          )}
        </form>
      </FeuilleBas>
    );
  }
  const champ = "w-full text-[15px] bg-white text-gray-900 border border-gray-300 rounded-xl px-3 py-2.5 outline-none focus:border-[#1f4b7f] focus:ring-2 focus:ring-[#1f4b7f]/15";
  const lab = "block text-[12px] font-bold text-gray-500 mb-1";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="ltr" className="max-w-lg w-[calc(100vw-16px)] max-h-[92dvh] overflow-y-auto bg-white text-gray-900 rounded-2xl p-0">
        <div className="px-6 pt-5 pb-3 border-b border-gray-100">
          <DialogTitle className="text-lg font-extrabold">＋ Ajouter un lead</DialogTitle>
          <p className="text-xs text-gray-500 mt-0.5">Groupe : {groupe}. Seul le téléphone est obligatoire.</p>
        </div>
        <form
          className="px-6 py-4 grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            creer();
          }}
        >
          <div className="col-span-2">
            <label className={lab}>Téléphone *</label>
            <input autoFocus inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="06 12 34 56 78" className={`${champ} text-lg font-semibold tracking-wide`} />
            {f.phone && !tel && <p className="text-[12px] text-[#d97706] mt-1">Numéro incomplet (10 chiffres).</p>}
            {tel && !doublon && <p className="text-[12px] text-[#059669] mt-1">✓ Numéro valide</p>}
            {doublon && (
              <p className="text-[12px] text-[#dc2626] mt-1">
                Ce numéro existe déjà : <b>{doublon.name || "fiche sans nom"}</b>.{" "}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpen(doublon.id);
                  }}
                  className="font-bold text-[#1f4b7f] underline"
                >
                  Ouvrir la fiche
                </button>
              </p>
            )}
          </div>
          <div className="col-span-2">
            <label className={lab}>Nom et prénom</label>
            <input value={f.name} onChange={set("name")} placeholder="Jean Dupont" className={champ} />
          </div>
          <div>
            <label className={lab}>Code postal</label>
            <input inputMode="numeric" value={f.postalCode} onChange={set("postalCode")} placeholder="13100" className={champ} />
          </div>
          <div>
            <label className={lab}>Ville</label>
            <input value={f.city} onChange={set("city")} placeholder="Aix-en-Provence" className={champ} />
          </div>
          <div>
            <label className={lab}>Attribué à</label>
            <select value={f.attribue} onChange={set("attribue")} className={champ}>
              <option value="">Personne</option>
              {attribues.filter((o) => o.label && !o.off).map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={lab}>Statut</label>
            <select value={f.status} onChange={set("status")} className={champ}>
              {statuts.filter((o) => o.label && !o.off).map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className={lab}>Source</label>
            <div className="flex flex-wrap gap-1.5">
              {SOURCES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setF({ ...f, source: s.key })}
                  className={`text-[13px] font-semibold rounded-full px-3 py-1.5 border ${f.source === s.key ? "bg-[#1f4b7f] text-white border-[#1f4b7f]" : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {err && <p className="col-span-2 text-sm text-[#dc2626]">{err}</p>}
          <div className="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="text-sm font-semibold text-gray-600 rounded-xl px-4 py-2.5 hover:bg-gray-100">
              Annuler
            </button>
            <button type="submit" disabled={!ok} className="font-bold text-white disabled:opacity-40 rounded-xl bg-[#1f4b7f] px-5 py-2.5 text-sm hover:bg-[#173a5e]">
              {busy ? "Création…" : "Créer la fiche"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
