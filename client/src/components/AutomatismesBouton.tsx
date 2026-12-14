import { useState } from "react";
import { Lightbulb, Lock, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getEspaceProApp } from "@/lib/espacePro";

// ─────────────────────────────────────────────────────────────────────────
// Bouton « ⚡ Automatismes » en haut à droite du CRM (demande de Jonas du 9/12) :
// tous les automatismes, chacun avec son interrupteur. Toute l'équipe voit la liste et
// peut proposer une idée d'automatisme (demande du 9/12) ; seul Jonas peut activer,
// désactiver ou marquer une idée « faite » : le serveur (fonction `automatismes`) le vérifie.
// ─────────────────────────────────────────────────────────────────────────

type Tache = { id: string; groupe?: string; titre: string; quand: string; detail: string; actif: boolean; note?: string };
type Regle = { id: string; nom: string; actif: boolean; fois: number };
type Idee = { id: string; texte: string; nom: string; le: string; fait: boolean };
type Donnees = { taches: Tache[]; regles: Regle[]; idees?: Idee[]; peutModifier?: boolean };

const dateIdee = (iso: string) => {
  const t = Date.parse(iso);
  return t ? new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }) : "";
};

async function appeler(data: Record<string, unknown>): Promise<Donnees> {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await import("firebase/functions");
  const r: any = await httpsCallable(getFunctions(app, "europe-west9"), "automatismes")(data);
  return r.data as Donnees;
}

function Interrupteur({ actif, busy, onClick, label, verrou }: { actif: boolean; busy: boolean; onClick: () => void; label: string; verrou?: boolean }) {
  if (verrou) {
    return (
      <span
        role="status"
        aria-label={`${label} : ${actif ? "activé" : "désactivé"}`}
        title="Seul Jonas peut modifier"
        data-actif={actif ? "oui" : "non"}
        className={`shrink-0 w-[118px] inline-flex items-center justify-center gap-1.5 rounded-full h-8 text-xs font-bold ${
          actif ? "bg-[#e3f8ee] text-[#007a47]" : "bg-gray-100 text-gray-500"
        }`}
      >
        <Lock size={11} /> {actif ? "Activé" : "Désactivé"}
      </span>
    );
  }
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
  const [idee, setIdee] = useState("");
  if (!email) return null;

  const charger = async (data: Record<string, unknown>, cle: string) => {
    setBusy(cle);
    setErreur("");
    try {
      setD(await appeler(data));
      return true;
    } catch (e: any) {
      setErreur(e?.message || "Impossible de joindre le serveur.");
      return false;
    } finally {
      setBusy("");
    }
  };
  const envoyerIdee = async () => {
    const t = idee.trim();
    if (t.length < 3) return;
    if (await charger({ action: "idee", texte: t }, "idee")) setIdee("");
  };
  const verrou = !d?.peutModifier;
  const idees = d?.idees ?? [];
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
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#eef3fa] text-[#1f4b7f] hover:bg-[#e1eaf5] text-sm font-semibold"
        title="Voir les automatismes et proposer une idée"
      >
        <Zap size={16} className="text-[#f59e0b] fill-current" />
        <span className="hidden md:inline">Automatismes</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl bg-white text-gray-900 max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap size={18} className="text-[#fdab3d] fill-current" /> Automatismes
            </DialogTitle>
            <DialogDescription>
              Tout ce que le CRM fait tout seul.{d ? ` ${nbActifs} activés sur ${nbTotal}.` : ""}
              {d && verrou && " Seul Jonas peut activer ou désactiver : propose ton idée ci-dessous."}
            </DialogDescription>
          </DialogHeader>

          {erreur && <p className="text-sm text-red-600">{erreur}</p>}
          {!d && !erreur && <p className="text-sm text-gray-500">Chargement…</p>}

          {d && (
            <div className="space-y-5">
              <section className="rounded-lg border border-[#ffd27a] bg-[#fffaf0] p-3" data-idees>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#8a4b00]">
                  <Lightbulb size={16} /> Une idée d'automatisme ?
                </h3>
                <p className="text-xs text-[#8a4b00]/80 mt-0.5">
                  Écris ce que le CRM pourrait faire tout seul. Toute l'équipe la verra, et Jonas décidera s'il la met en place.
                </p>
                <textarea
                  value={idee}
                  onChange={(e) => setIdee(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  placeholder="Ex. : envoyer un SMS au client la veille de la pose"
                  className="mt-2 w-full rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#fdab3d]"
                />
                <div className="flex justify-end mt-1.5">
                  <button
                    type="button"
                    onClick={envoyerIdee}
                    disabled={!!busy || idee.trim().length < 3}
                    className="h-8 px-3 rounded-md bg-[#fdab3d] text-white text-sm font-semibold hover:bg-[#f29a1f] disabled:opacity-50"
                  >
                    {busy === "idee" ? "Envoi…" : "Envoyer l'idée"}
                  </button>
                </div>
                {idees.length > 0 && (
                  <ul className="mt-2 space-y-1.5">
                    {idees.map((i) => (
                      <li key={i.id} data-idee={i.id} className={`rounded-md border px-2.5 py-2 text-sm ${i.fait ? "bg-[#e3f8ee] border-[#b5ebd1]" : "bg-white border-gray-200"}`}>
                        <div className="flex items-start gap-2">
                          <p className="flex-1 min-w-0 whitespace-pre-wrap break-words">{i.texte}</p>
                          {i.fait && <span className="shrink-0 text-[11px] font-bold text-[#007a47]">✓ Mis en place</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-500">
                          <span>{i.nom} · {dateIdee(i.le)}</span>
                          {!verrou && (
                            <span className="ml-auto flex gap-2">
                              <button type="button" disabled={!!busy} className="font-semibold text-[#007a47] hover:underline disabled:opacity-50" onClick={() => charger({ action: "ideeFaite", id: i.id, actif: !i.fait }, i.id)}>
                                {i.fait ? "Pas encore fait" : "Marquer fait"}
                              </button>
                              <button type="button" disabled={!!busy} className="font-semibold text-gray-500 hover:text-red-600 hover:underline disabled:opacity-50" onClick={() => charger({ action: "ideeRetirer", id: i.id }, i.id)}>
                                Retirer
                              </button>
                            </span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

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
                          verrou={verrou}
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
                          verrou={verrou}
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
