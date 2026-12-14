// Grande carte des tournées de Loan (demande de Jonas du 11/12) : vraie carte qu'on
// peut zoomer et déplacer (fond OpenStreetMap, gratuit, sans clé), une couleur par semaine,
// un point par client. Cliquer une semaine la montre seule ; boutons pour ouvrir le trajet
// ou un client dans Google Maps (nouvel onglet, aucune clé nécessaire).
import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, X } from "lucide-react";
import type { Map as LMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ParamsLoan, Resultat } from "@/lib/tourneesLoan";
import { lienLieu, lienTrajet, lieuDe } from "@/lib/liensMaps";

const jourFr = (iso: string) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "—");
const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export default function CarteTournees({
  res,
  params,
  couleurs,
  onClose,
  semaineDepart = null,
}: {
  res: Resultat;
  params: ParamsLoan;
  couleurs: string[];
  onClose: () => void;
  semaineDepart?: number | null;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);
  const [L, setL] = useState<typeof import("leaflet") | null>(null);
  const [sem, setSem] = useState<number | null>(semaineDepart);
  const [horsPlan, setHorsPlan] = useState(true);
  const couleur = (n: number) => couleurs[(n - 1) % couleurs.length];
  const avecPoses = useMemo(() => res.tournees.filter((t) => t.refs.length), [res]);

  useEffect(() => {
    let annule = false;
    import("leaflet").then((m) => !annule && setL(m.default ?? (m as any)));
    return () => {
      annule = true;
    };
  }, []);

  // Création de la carte.
  useEffect(() => {
    if (!L || !boxRef.current || mapRef.current) return;
    const map = L.map(boxRef.current, { zoomControl: true, preferCanvas: true }).setView([46.6, 2.4], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    mapRef.current = map;
    layerRef.current = L.layerGroup().addTo(map);
    setTimeout(() => map.invalidateSize(), 50);
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [L]);

  // Dessin : traits des semaines, points des clients, départ.
  useEffect(() => {
    const map = mapRef.current;
    const g = layerRef.current;
    if (!L || !map || !g) return;
    g.clearLayers();
    const bornes: [number, number][] = [[params.departLat, params.departLng]];
    for (const t of res.tournees) {
      if (!t.refs.length) continue;
      const on = sem === null || sem === t.n;
      if (!on && sem !== null) continue;
      L.polyline(
        t.trace.map((p) => [p.lat, p.lng] as [number, number]),
        { color: couleur(t.n), weight: sem === t.n ? 5 : 3, opacity: 0.85 },
      ).addTo(g);
    }
    for (const l of res.lignes) {
      if (!l.pt) continue;
      const dansSem = sem === null || l.tournee === sem;
      if (!dansSem && (l.tournee || !horsPlan || sem !== null)) continue;
      if (!l.tournee && !horsPlan) continue;
      const c = l.d.fait ? "#111827" : l.tournee ? couleur(l.tournee) : l.tropLoin ? "#f59e0b" : "#9ca3af";
      const lieu = lieuDe(l.d);
      const m = L.circleMarker([l.pt.lat, l.pt.lng], { radius: l.tournee ? 8 : 6, color: "#fff", weight: 2, fillColor: c, fillOpacity: 1 }).addTo(g);
      m.bindTooltip(`${esc(l.d.client)} · ${esc(l.d.ville)}`, { direction: "top", offset: [0, -6] });
      m.bindPopup(
        `<div style="font-size:13px;line-height:1.4"><b>${esc(l.d.client)}</b><br>${esc(l.d.ville)} (${esc(l.d.cp)})<br>` +
          (l.tournee ? `Semaine ${l.tournee} · ${esc(jourFr(l.date ?? ""))}` : l.d.fait ? "Déjà posé" : l.tropLoin ? "Trop loin pour l'instant" : "Pas dans le plan") +
          `<br><a href="${lienLieu(lieu)}" target="_blank" rel="noopener" style="color:#1a73e8;font-weight:600">Ouvrir dans Google Maps ↗</a></div>`,
      );
      if (dansSem) bornes.push([l.pt.lat, l.pt.lng]);
    }
    const dep = L.marker([params.departLat, params.departLng], {
      icon: L.divIcon({
        className: "",
        html: `<div style="background:#111827;color:#fff;font:700 11px system-ui;padding:3px 7px;border-radius:6px;white-space:nowrap;transform:translate(-50%,-50%);display:inline-block">🏠 ${esc(params.depart)}</div>`,
      }),
    });
    dep.addTo(g);
    if (bornes.length > 1) map.fitBounds(L.latLngBounds(bornes), { padding: [40, 40], maxZoom: 11 });
  }, [L, res, params, sem, horsPlan]);

  const tSel = sem !== null ? res.tournees.find((t) => t.n === sem) : null;
  const etapesSel = tSel ? tSel.refs.map((r) => res.lignes.find((l) => l.d.ref === r)!).filter(Boolean) : [];

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 flex items-stretch justify-center p-0 sm:p-4" dir="ltr" onClick={onClose}>
      <div className="bg-white w-full max-w-[1500px] sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col md:flex-row" onClick={(e) => e.stopPropagation()}>
        {/* Liste des semaines */}
        <aside className="md:w-[320px] shrink-0 border-b md:border-b-0 md:border-r border-gray-200 md:flex md:flex-col max-h-[45vh] md:max-h-none overflow-y-auto md:overflow-visible">
          <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
            <h2 className="text-base font-extrabold text-gray-900 mr-auto">Carte des tournées</h2>
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500" aria-label="Fermer">
              <X size={18} />
            </button>
          </div>
          <div className="md:flex-1 md:overflow-y-auto p-2 space-y-1 text-sm">
            <button
              onClick={() => setSem(null)}
              className={`w-full text-left rounded-xl px-3 py-2 font-semibold ${sem === null ? "bg-[#1f4b7f] text-white" : "hover:bg-gray-50 text-gray-800"}`}
            >
              Toutes les semaines
            </button>
            {avecPoses.map((t) => (
              <button
                key={t.n}
                onClick={() => setSem(t.n)}
                className={`w-full text-left rounded-xl px-3 py-2 border ${sem === t.n ? "border-gray-300 bg-gray-50" : "border-transparent hover:bg-gray-50"}`}
              >
                <span className="flex items-center gap-2 font-bold text-gray-900">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: couleur(t.n) }} />
                  Semaine {t.n}
                  <span className="ml-auto text-xs font-semibold text-gray-500">
                    {t.refs.length} pose{t.refs.length > 1 ? "s" : ""}
                  </span>
                </span>
                <span className="block pl-5 text-xs text-gray-500">
                  {jourFr(t.debut)} → {jourFr(t.fin)} · {Math.round(t.km).toLocaleString("fr-FR")} km
                </span>
              </button>
            ))}
            <label className="flex items-center gap-2 px-3 pt-2 text-xs text-gray-600">
              <input type="checkbox" checked={horsPlan} onChange={(e) => setHorsPlan(e.target.checked)} />
              Montrer aussi les clients hors plan (gris, orange)
            </label>
          </div>
          {tSel && (
            <div className="border-t border-gray-100 p-3 space-y-2 text-sm">
              <ol className="space-y-1">
                {etapesSel.map((l, i) => (
                  <li key={l.d.ref} className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full text-[11px] font-bold text-white flex items-center justify-center shrink-0" style={{ background: couleur(tSel.n) }}>
                      {i + 1}
                    </span>
                    <span className="min-w-0 truncate">
                      <b>{l.d.client}</b> <span className="text-gray-500">· {l.d.ville} · {jourFr(l.date ?? "")}</span>
                    </span>
                    <a href={lienLieu(lieuDe(l.d))} target="_blank" rel="noopener" className="ml-auto text-[#1a73e8] shrink-0" title="Ouvrir dans Google Maps">
                      <ExternalLink size={14} />
                    </a>
                  </li>
                ))}
              </ol>
              <a
                href={lienTrajet({ lat: params.departLat, lng: params.departLng }, etapesSel.map((l) => lieuDe(l.d)), params.retourWeekend)}
                target="_blank"
                rel="noopener"
                className="flex items-center justify-center gap-2 w-full rounded-xl bg-[#1a73e8] hover:bg-[#1557b0] text-white font-bold px-3 py-2"
              >
                Voir le trajet dans Google Maps <ExternalLink size={14} />
              </a>
            </div>
          )}
        </aside>
        <div ref={boxRef} className="flex-1 min-h-[60vh] md:min-h-0 bg-[#e5e7eb]" />
      </div>
    </div>
  );
}
