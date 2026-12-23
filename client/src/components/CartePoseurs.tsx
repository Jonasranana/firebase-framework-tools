// Carte en relief de « Nos poseurs » et de l'application du poseur (demandes de Jonas du 23/12).
// De loin : la France inclinée, avec les départements. De près : le plan de l'IGN ou la vue du ciel,
// le relief et les bâtiments en volume. On peut tourner, incliner, zoomer jusqu'à la maison, chercher
// une ville ou une adresse et mettre la carte en plein écran. Tout est gratuit et sans clé :
// IGN Géoplateforme (plan, photos, adresses), OpenFreeMap / OpenStreetMap (bâtiments), Terrain Tiles (relief).
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Map as GLMap, Marker } from "maplibre-gl";
import { Box, Globe2, Home, Loader2, Map as IconePlan, Maximize2, Minimize2, Minus, Mountain, Orbit, Plus, RotateCcw, RotateCw, Satellite, Search, X } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";
import { chercherLieux, type Lieu } from "@/lib/adresses";
import { lienLieu } from "@/lib/liensMaps";

export type PointCarte = { id: string; lat: number; lng: number; nom: string; detail: string; couleur: string; numero?: number; attente?: boolean; precis?: boolean };
export type TrajetCarte = { id: string; couleur: string; pts: { lat: number; lng: number }[] };
export type DepartCarte = { id: string; nom: string; ville: string; lat: number; lng: number; couleur: string };

const FRANCE: [[number, number], [number, number]] = [[-5.2, 41.3], [9.7, 51.2]];
const VILLES: [string, number, number][] = [
  ["Paris", 48.857, 2.352], ["Lille", 50.63, 3.06], ["Strasbourg", 48.573, 7.752], ["Rennes", 48.117, -1.677], ["Nantes", 47.218, -1.553],
  ["Lyon", 45.764, 4.835], ["Bordeaux", 44.838, -0.579], ["Toulouse", 43.604, 1.444], ["Marseille", 43.296, 5.37], ["Dijon", 47.322, 5.041],
];
const ign = (couche: string, format: string) =>
  `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=normal&FORMAT=${format}&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;
const el = (html: string) => {
  const d = document.createElement("div");
  d.innerHTML = html.trim();
  return d.firstElementChild as HTMLElement;
};
const texte = (parent: HTMLElement, sel: string, t: string) => {
  const e = parent.querySelector(sel);
  if (e) e.textContent = t;
};
const Bouton = ({ titre, actif, onClick, children }: { titre: string; actif?: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} title={titre} aria-label={titre} aria-pressed={actif} className={`flex h-10 w-10 items-center justify-center transition-colors ${actif ? "bg-[#1f4b7f] text-white" : "bg-white text-[#33475f] hover:bg-gray-100"}`}>
    {children}
  </button>
);

export default function CartePoseurs({
  points,
  trajets,
  departs,
  choisi,
  onChoisir,
  cadrage,
  gestesLibres = false,
}: {
  points: PointCarte[];
  trajets: TrajetCarte[];
  departs: DepartCarte[];
  choisi: string | null;
  onChoisir: (id: string | null) => void;
  cadrage: string; // quand cette clé change, la carte se recadre sur ce qui est affiché
  gestesLibres?: boolean; // téléphone : un seul doigt suffit (carte seule à l'écran)
}) {
  const boite = useRef<HTMLDivElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const carte = useRef<GLMap | null>(null);
  const reperes = useRef<Marker[]>([]);
  const epingle = useRef<Marker | null>(null);
  const manege = useRef(0);
  const [gl, setGl] = useState<typeof import("maplibre-gl") | null>(null);
  const [prete, setPrete] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [vue3d, setVue3d] = useState(true);
  const [photo, setPhoto] = useState(false);
  const [relief, setRelief] = useState(true);
  const [tourne, setTourne] = useState(false);
  const [plein, setPlein] = useState(false);
  const [q, setQ] = useState("");
  const [lieux, setLieux] = useState<Lieu[] | null>(null);
  const [cherche, setCherche] = useState(false);
  const onChoisirRef = useRef(onChoisir);
  onChoisirRef.current = onChoisir;

  useEffect(() => {
    let annule = false;
    import("maplibre-gl").then((m) => !annule && setGl(((m as any).default ?? m) as any)).catch(() => setErreur(true));
    return () => {
      annule = true;
    };
  }, []);

  useEffect(() => {
    if (!gl || !boite.current || carte.current) return;
    let map: GLMap;
    // Épaisseur de la France : le même dessin répété un peu plus bas, en plus foncé.
    const tranche = [14, 12, 10, 8, 6, 4, 2].map((y, i) => ({
      id: `tranche-${y}`,
      type: "fill" as const,
      source: "dep",
      maxzoom: 9,
      paint: {
        "fill-color": i === 0 ? "#7f9bbb" : "#a3b9d2",
        "fill-antialias": false,
        "fill-translate": [0, y] as [number, number],
        "fill-translate-anchor": "viewport" as const,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 7, 1, 8.5, 0] as any,
      },
    }));
    try {
      map = new gl.Map({
        container: boite.current,
        style: {
          version: 8,
          sources: {
            dep: { type: "geojson", data: "/data/departements.json" },
            plan: { type: "raster", tiles: [ign("GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2", "image/png")], tileSize: 256, maxzoom: 19, attribution: "© IGN" },
            photo: { type: "raster", tiles: [ign("ORTHOIMAGERY.ORTHOPHOTOS", "image/jpeg")], tileSize: 256, maxzoom: 19, attribution: "© IGN" },
            bati: { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' },
            relief: { type: "raster-dem", tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"], encoding: "terrarium", tileSize: 256, maxzoom: 14, attribution: "Relief : Terrain Tiles" },
          },
          layers: [
            { id: "mer", type: "background", paint: { "background-color": "#dce9f5" } },
            ...tranche,
            { id: "terre", type: "fill", source: "dep", paint: { "fill-color": ["match", ["%", ["to-number", ["slice", ["get", "c"], 1, 2], 5], 3], 0, "#fbfdff", 1, "#f4f8fc", "#eef4fa"], "fill-antialias": false } },
            { id: "frontieres", type: "line", source: "dep", paint: { "line-color": "#c3d2e3", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 8, 1.6] } },
            { id: "plan", type: "raster", source: "plan", minzoom: 7, paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 8.5, 1] } },
            { id: "photo", type: "raster", source: "photo", minzoom: 5, layout: { visibility: "none" }, paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 5.5, 0, 6.5, 1] } },
            {
              id: "batiments", type: "fill-extrusion", source: "bati", "source-layer": "building", minzoom: 14,
              paint: {
                "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 5], 0, "#f3eee6", 30, "#dfe6ee", 100, "#c5d3e2"],
                "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 15, ["coalesce", ["get", "render_height"], 5]],
                "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
                "fill-extrusion-opacity": 0.92,
              },
            },
          ],
        },
        bounds: FRANCE,
        fitBoundsOptions: { padding: 18, pitch: 45, bearing: -6 },
        pitch: 45,
        bearing: -6,
        minZoom: 3.5,
        maxZoom: 20,
        maxPitch: 80,
        attributionControl: { compact: true },
        cooperativeGestures: !gestesLibres && window.matchMedia("(pointer: coarse)").matches,
        locale: { "CooperativeGesturesHandler.MobileHelpText": "Deux doigts pour bouger et tourner la carte" },
      });
    } catch {
      setErreur(true); // appareil sans WebGL
      return;
    }
    carte.current = map;
    map.touchZoomRotate.enableRotation();
    map.touchPitch.enable();
    for (const [nom, lat, lng] of VILLES) {
      const e = el(`<span class="crm-carte-ville"></span>`);
      e.textContent = nom;
      new gl.Marker({ element: e, anchor: "center" }).setLngLat([lng, lat]).addTo(map);
    }
    const zoom = () => boite.current?.classList.toggle("crm-carte-pres", map.getZoom() > 7.4);
    map.on("zoom", zoom);
    map.on("load", () => {
      map.addSource("trajets", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      const trait = { "line-cap": "round", "line-join": "round" } as const;
      map.addLayer({ id: "trajets-ombre", type: "line", source: "trajets", layout: trait, paint: { "line-color": "#122f4d", "line-opacity": 0.18, "line-width": 7, "line-blur": 4, "line-translate": [0, 4] } }, "batiments");
      map.addLayer({ id: "trajets-blanc", type: "line", source: "trajets", layout: trait, paint: { "line-color": "#ffffff", "line-width": 6 } }, "batiments");
      map.addLayer({ id: "trajets", type: "line", source: "trajets", layout: trait, paint: { "line-color": ["get", "couleur"], "line-width": 3.5 } }, "batiments");
      setPrete(true);
    });
    map.on("click", () => onChoisirRef.current(null));
    const stop = () => setTourne(false);
    for (const ev of ["mousedown", "touchstart", "wheel"] as const) map.on(ev, stop);
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(boite.current);
    if (import.meta.env.DEV) (window as any).__carte = map;
    return () => {
      ro.disconnect();
      cancelAnimationFrame(manege.current);
      map.remove();
      carte.current = null;
      setPrete(false);
    };
  }, [gl]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = carte.current;
    if (!gl || !map || !prete) return;
    (map.getSource("trajets") as any)?.setData({
      type: "FeatureCollection",
      features: trajets.filter((t) => t.pts.length > 1).map((t) => ({ type: "Feature", properties: { couleur: t.couleur }, geometry: { type: "LineString", coordinates: t.pts.map((p) => [p.lng, p.lat]) } })),
    });
    reperes.current.forEach((m) => m.remove());
    reperes.current = [];
    for (const d of departs) {
      const e = el(`<div class="crm-carte-depart"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 9.5V21h14V9.5"/></svg><span></span></div>`);
      e.style.background = d.couleur;
      texte(e, "span", d.nom);
      e.title = `${d.nom} part de ${d.ville}`;
      reperes.current.push(new gl.Marker({ element: e, anchor: "top", offset: [0, 8] }).setLngLat([d.lng, d.lat]).addTo(map));
    }
    for (const p of points) {
      const e = el(
        `<button type="button" class="crm-carte-repere"><svg viewBox="0 0 34 44" width="34" height="44"><ellipse cx="17" cy="41" rx="7" ry="2.6" fill="#122f4d" opacity=".25"/><path d="M17 40C17 40 31 25.5 31 15.5A14 14 0 1 0 3 15.5C3 25.5 17 40 17 40Z" fill="currentColor" stroke="#fff" stroke-width="2"/><path d="M9 9.5a10 10 0 0 1 9-4.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/>${p.numero ? "" : `<circle cx="17" cy="15.5" r="5" fill="#fff"/>`}</svg><b></b><i></i></button>`,
      );
      e.style.color = p.couleur;
      texte(e, "b", p.numero ? String(p.numero) : "");
      texte(e, "i", p.nom);
      e.setAttribute("aria-label", `${p.nom}, ${p.detail}`);
      e.title = `${p.nom} · ${p.detail}`;
      if (p.id === choisi) e.classList.add("choisi");
      e.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onChoisirRef.current(p.id);
      });
      reperes.current.push(new gl.Marker({ element: e, anchor: "bottom" }).setLngLat([p.lng, p.lat]).addTo(map));
    }
  }, [gl, prete, points, trajets, departs, choisi]);

  const toutVoir = () => {
    const map = carte.current;
    if (!gl || !map) return;
    setTourne(false);
    const pts = [...points, ...trajets.flatMap((t) => t.pts)];
    const vue = { pitch: vue3d ? 45 : 0, bearing: vue3d ? -6 : 0, duration: 800 };
    if (!pts.length) return void map.fitBounds(FRANCE, { padding: 18, ...vue });
    const b = new gl.LngLatBounds();
    [...pts, ...departs].forEach((p) => b.extend([p.lng, p.lat]));
    map.fitBounds(b, { padding: { top: 100, bottom: 60, left: 60, right: 80 }, maxZoom: 8.6, ...vue });
  };
  // Recadrage : seulement quand on change de poseur, de semaine ou de nombre de clients.
  useEffect(() => {
    if (prete) toutVoir();
  }, [gl, prete, cadrage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Plan ou vue du ciel ; bâtiments un peu transparents sur la photo pour voir le toit.
  useEffect(() => {
    const map = carte.current;
    if (!map || !prete) return;
    map.setLayoutProperty("photo", "visibility", photo ? "visible" : "none");
    map.setLayoutProperty("plan", "visibility", photo ? "none" : "visible");
    map.setLayoutProperty("batiments", "visibility", vue3d ? "visible" : "none");
    map.setPaintProperty("batiments", "fill-extrusion-opacity", photo ? 0.45 : 0.92);
  }, [prete, photo, vue3d]);

  // Relief : seulement de près (de loin, la France reste un dessin plat en épaisseur).
  useEffect(() => {
    const map = carte.current;
    if (!map || !prete) return;
    const regler = () => {
      const veut = relief && vue3d && map.getZoom() >= 9;
      if (veut !== !!map.getTerrain()) map.setTerrain(veut ? { source: "relief", exaggeration: 1.25 } : null);
    };
    regler();
    map.on("zoomend", regler);
    return () => void map.off("zoomend", regler);
  }, [prete, relief, vue3d]);

  // « Faire tourner » : la carte tourne doucement jusqu'à ce qu'on la touche.
  useEffect(() => {
    const map = carte.current;
    if (!map || !prete || !tourne) return;
    let avant = performance.now();
    const pas = (t: number) => {
      map.setBearing(map.getBearing() + ((t - avant) / 1000) * 12);
      avant = t;
      manege.current = requestAnimationFrame(pas);
    };
    manege.current = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(manege.current);
  }, [prete, tourne]);

  useEffect(() => {
    const map = carte.current;
    if (map && plein) map.cooperativeGestures.disable();
    else if (map && !gestesLibres && window.matchMedia("(pointer: coarse)").matches) map.cooperativeGestures.enable();
    if (!plein) return;
    // Couche du dessus du navigateur : la barre et le menu du CRM ne passent plus devant.
    const c = cadre.current as any;
    if (c?.showPopover) {
      c.setAttribute("popover", "manual");
      c.showPopover();
    }
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPlein(false);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      if (c?.hasAttribute("popover")) {
        c.hidePopover();
        c.removeAttribute("popover");
      }
    };
  }, [plein, gestesLibres]);

  // Recherche d'une ville ou d'une adresse.
  useEffect(() => {
    if (q.trim().length < 3) return setLieux(null);
    const c = new AbortController();
    const t = setTimeout(async () => {
      setCherche(true);
      try {
        setLieux(await chercherLieux(q, { signal: c.signal }));
      } catch {
        if (!c.signal.aborted) setLieux([]);
      } finally {
        if (!c.signal.aborted) setCherche(false);
      }
    }, 300);
    return () => {
      c.abort();
      clearTimeout(t);
    };
  }, [q]);

  const voler = (p: { lat: number; lng: number }, z: number) => {
    setTourne(false);
    carte.current?.flyTo({ center: [p.lng, p.lat], zoom: z, pitch: vue3d ? 62 : 0, bearing: vue3d ? 25 : 0, speed: 1.6, essential: true });
  };
  const allerA = (l: Lieu) => {
    voler(l, l.type === "housenumber" ? 18 : l.type === "street" ? 16.5 : 13.5);
    epingle.current?.remove();
    if (gl && carte.current) epingle.current = new gl.Marker({ color: "#d92d20" }).setLngLat([l.lng, l.lat]).addTo(carte.current);
    setQ("");
    setLieux(null);
  };
  const tourner = (a: number) => carte.current?.easeTo({ bearing: carte.current.getBearing() + a, duration: 450 });
  const passer3d = () => {
    const v = !vue3d;
    setVue3d(v);
    carte.current?.easeTo({ pitch: v ? 55 : 0, bearing: v ? carte.current.getBearing() : 0, duration: 600 });
  };
  const sel = points.find((p) => p.id === choisi);
  const bloc = "pointer-events-auto overflow-hidden rounded-xl border border-black/10 shadow-[0_4px_14px_rgba(18,47,77,.18)] divide-y divide-gray-100";

  return (
    <div ref={cadre} className={plein ? "fixed inset-0 z-[70] m-0 h-[100dvh] w-screen max-w-none overflow-hidden border-0 bg-[#dce9f5] p-0" : "relative h-full w-full overflow-hidden rounded-xl bg-[#dce9f5]"} data-carte-poseurs="" data-garder-couleurs="" dir="ltr">
      <div ref={boite} style={{ width: "100%", height: "100%" }} />
      {erreur ? (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm font-semibold text-gray-600">La carte ne peut pas s'afficher sur cet appareil. Le planning fonctionne quand même.</p>
      ) : (
        <div className="pointer-events-none absolute inset-0 z-20 p-2.5">
          <div className="pointer-events-auto absolute left-2.5 top-2.5 w-[min(300px,calc(100%-76px))]">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && lieux?.[0] && allerA(lieux[0])} placeholder="Ville ou adresse" data-carte-recherche="" className="h-10 w-full rounded-xl border border-black/10 bg-white pl-9 pr-9 text-[14px] text-gray-900 shadow-[0_4px_14px_rgba(18,47,77,.18)] outline-none focus:ring-2 focus:ring-[#1f4b7f]/40" />
              {cherche ? <Loader2 size={15} className="absolute right-3 top-3 animate-spin text-gray-400" /> : q && <button type="button" onClick={() => setQ("")} aria-label="Effacer" className="absolute right-2 top-2 rounded p-1 text-gray-400 hover:text-gray-700"><X size={15} /></button>}
            </div>
            {lieux && (
              <ul className="mt-1 max-h-60 overflow-y-auto rounded-xl border border-black/10 bg-white py-1 shadow-lg">
                {lieux.map((l) => <li key={l.nom + l.lat}><button type="button" onClick={() => allerA(l)} data-carte-lieu="" className="block w-full px-3 py-2 text-left text-[13.5px] text-gray-800 hover:bg-[#edf2f8]">{l.nom}</button></li>)}
                {!lieux.length && <li className="px-3 py-2 text-[13px] text-gray-500">Aucun lieu trouvé.</li>}
              </ul>
            )}
          </div>

          <div className="absolute right-2.5 top-2.5 flex flex-col items-end gap-2" data-carte-boutons="">
            <div className={bloc}>
              <Bouton titre="Zoomer" onClick={() => carte.current?.zoomIn()}><Plus size={18} /></Bouton>
              <Bouton titre="Dézoomer" onClick={() => carte.current?.zoomOut()}><Minus size={18} /></Bouton>
            </div>
            <div className={bloc}>
              <Bouton titre="Tourner à gauche" onClick={() => tourner(-35)}><RotateCcw size={17} /></Bouton>
              <Bouton titre="Tourner à droite" onClick={() => tourner(35)}><RotateCw size={17} /></Bouton>
              <Bouton titre={tourne ? "Arrêter de tourner" : "Faire tourner la carte"} actif={tourne} onClick={() => setTourne(!tourne)}><Orbit size={17} /></Bouton>
            </div>
            <div className={bloc}>
              <Bouton titre={vue3d ? "Vue à plat" : "Vue en 3D"} actif={vue3d} onClick={passer3d}><Box size={17} /></Bouton>
              {vue3d && <Bouton titre={relief ? "Enlever le relief" : "Montrer le relief"} actif={relief} onClick={() => setRelief(!relief)}><Mountain size={17} /></Bouton>}
              <Bouton titre={photo ? "Voir le plan" : "Vue du ciel"} actif={photo} onClick={() => setPhoto(!photo)}>{photo ? <IconePlan size={17} /> : <Satellite size={17} />}</Bouton>
            </div>
            <div className={bloc}>
              <Bouton titre="Tout voir" onClick={toutVoir}><Globe2 size={17} /></Bouton>
              <Bouton titre={plein ? "Quitter le plein écran" : "Plein écran"} onClick={() => setPlein(!plein)}>{plein ? <Minimize2 size={17} /> : <Maximize2 size={17} />}</Bouton>
            </div>
          </div>

          {sel && (
            <div className="pointer-events-auto absolute bottom-8 left-2.5 max-w-[calc(100%-76px)] rounded-xl border border-black/10 bg-white p-3 shadow-lg" data-carte-client="">
              <b className="block truncate pr-5 text-[14px] text-gray-900">{sel.nom}</b>
              <span className="block truncate text-[12.5px] text-gray-500">{sel.detail}</span>
              <button type="button" onClick={() => onChoisir(null)} aria-label="Fermer" className="absolute right-2 top-2 text-gray-400 hover:text-gray-700"><X size={14} /></button>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => { if (sel.precis) setPhoto(true); voler(sel, sel.precis ? 18.3 : 13); }} data-carte-maison="" className="inline-flex items-center gap-1.5 rounded-lg bg-[#1f4b7f] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#173a5e]"><Home size={14} /> {sel.precis ? "Voir la maison" : "Voir la ville"}</button>
                <a href={lienLieu(`${sel.lat},${sel.lng}`)} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-[#1a73e8] hover:underline">Google Maps</a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
