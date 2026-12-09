import { useState } from "react";
import { Zap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getEspaceProApp } from "@/lib/espacePro";

// ─────────────────────────────────────────────────────────────────────────
// Bouton « ⚡ Automatismes » en haut à droite du CRM (demande de Jonas du 9/12) :
// tous les automatismes, chacun avec son interrupteur. Visible seulement pour Jonas ;
// le serveur (fonction `automatismes`) refuse aussi tout autre compte.
// ─────────────────────────────────────────────────────────────────────────
export const AUTOMATISMES_VIEWERS = ["jonassitbon8@gmail.com"];

type Tache = { id: string; groupe?: string; titre: string; quand: string; detail: string; actif: boolean; note?: string };
type Regle = { id: string; nom: string; actif: boolean; fois: number };
type Donnees = { taches: Tache[]; regles: Regle[] };

async function appeler(data: Record<string, unknown>): Promise<Donnees> {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await import("firebase/functions");
  const r: any = await httpsCallable(getFunctions(app, "europe-west9"), "automatismes")(data);
  return r.data as Donnees;
}

function Interrupteur({ actif, busy, onClick, label }: { actif: boolean; busy: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={actif}
      aria-label={label}
      disabled={busy}
      onClick={onClick}
      data-actif={actif ? "oui" : "non"}
      className={`shrink-0 w-[118px] inline-flex items-center justify-between gap-2 rounded-full h-8 text-xs font-bold transition-colors disabled:opacity-50 ${
        actif ? "flex-row-reverse pl-3 pr-1 bg-[#00c875] text-white" : "pl-1 pr-3 bg-gray-200 text-gray-600"
      }`}
    >
      <span className="h-6 w-6 rounded-full bg-white shadow" />
      {actif ? "Activé" : "Désactivé"}
    </button>
  );
}

// Garde l'ordre de la liste du serveur, regroupé par partie.
function groupes(taches: Tache[]): [string, Tache[]][] {
  const m = new Map<string, Tache[]>();
  for (const t of taches) {
    const g = t.groupe || "Autres";
    if (!m.has(g)) m.set(g, []);
    m.get(g)!.push(t);
  }
  return Array.from(m.entries());
}

export default function AutomatismesBouton({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<Donnees | null>(null);
  const [busy, setBusy] = useState("");
  const [erreur, setErreur] = useState("");
  if (!AUTOMATISMES_VIEWERS.includes(email.toLowerCase())) return null;

  const charger = async (data: Record<string, unknown>, cle: string) => {
    setBusy(cle);
    setErreur("");
    try {
      setD(await appeler(data));
    } catch (e: any) {
      setErreur(e?.message || "Impossible de joindre le serveur.");
    } finally {
      setBusy("");
    }
  };
  const ouvrir = () => {
    setOpen(true);
    charger({ action: "liste" }, "liste");
  };

  const nbActifs = d ? d.taches.filter((t) => t.actif).length + d.regles.filter((r) => r.actif).length : 0;
  const nbTotal = d ? d.taches.length + d.regles.length : 0;

  return (
    <>
      <button
        type="button"
        onClick={ouvrir}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#fff4e0] text-[#b45f00] hover:bg-[#ffe7bf] text-sm font-semibold"
        title="Voir et activer / désactiver les automatismes"
      >
        <Zap size={16} className="fill-current" />
        <span className="hidden md:inline">Automatismes</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl bg-white text-gray-900 max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap size={18} className="text-[#fdab3d] fill-current" /> Automatismes
            </DialogTitle>
            <DialogDescription>
              Tout ce que le CRM fait tout seul. Visible seulement par toi.{d ? ` ${nbActifs} activés sur ${nbTotal}.` : ""}
            </DialogDescription>
          </DialogHeader>

          {erreur && <p className="text-sm text-red-600">{erreur}</p>}
          {!d && !erreur && <p className="text-sm text-gray-500">Chargement…</p>}

          {d && (
            <div className="space-y-5">
              {groupes(d.taches).map(([groupe, taches]) => (
                <section key={groupe}>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">{groupe}</h3>
                  <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
                    {taches.map((t) => (
                      <li key={t.id} className={`flex items-start gap-3 px-3 py-3 ${t.actif ? "" : "bg-gray-50"}`} data-automatisme={t.id}>
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm font-semibold ${t.actif ? "" : "text-gray-500"}`}>{t.titre}</div>
                          <div className="text-[11px] font-semibold text-[#2b5a8f] mt-0.5">🕐 {t.quand}</div>
                          <p className="text-xs text-gray-600 mt-1 leading-relaxed">{t.detail}</p>
                          {t.note && <p className="text-xs text-[#b45f00] bg-[#fff4e0] rounded px-2 py-1 mt-1.5">{t.note}</p>}
                        </div>
                        <Interrupteur
                          actif={t.actif}
                          busy={!!busy}
                          label={t.titre}
                          onClick={() => charger({ action: "basculer", id: t.id, actif: !t.actif }, t.id)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              <section>
                <h3 className="text-xs font-bold uppercase tracking-wide text-gray-500 mb-2">🏷️ Règles « quand l'étiquette change »</h3>
                <p className="text-xs text-gray-500 mb-2">Quand quelqu'un met cette étiquette sur une fiche, le CRM fait l'action tout seul (ex. : la fiche va dans « Pas éligibles »).</p>
                {d.regles.length === 0 ? (
                  <p className="text-sm text-gray-500">Aucune règle.</p>
                ) : (
                  <ul className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
                    {d.regles.map((r) => (
                      <li key={r.id} className={`flex items-center gap-3 px-3 py-2.5 ${r.actif ? "" : "bg-gray-50"}`} data-regle={r.id}>
                        <div className="flex-1 min-w-0">
                          <div className={`text-sm font-semibold ${r.actif ? "" : "text-gray-500"}`}>{r.nom}</div>
                          <div className="text-xs text-gray-500">Exécutée {r.fois} fois</div>
                        </div>
                        <Interrupteur
                          actif={r.actif}
                          busy={!!busy}
                          label={r.nom}
                          onClick={() => charger({ action: "basculerRegle", id: r.id, actif: !r.actif }, r.id)}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
