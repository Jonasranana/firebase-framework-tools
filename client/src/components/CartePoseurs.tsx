// Carte en relief de « Nos poseurs » (demande de Jonas du 23/12) : la France inclinée, avec les
// départements, une couleur par poseur et un repère par client. De loin, un dessin clair ; en
// zoomant, le vrai plan (OpenStreetMap, gratuit, sans clé) apparaît. MapLibre : aucune clé payante.
// Contours des départements : IGN / Etalab (Licence Ouverte), simplifiés dans /data/departements.json.
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export type PointCarte = { id: string; lat: number; lng: number; nom: string; detail: string; couleur: string; numero?: number; attente?: boolean };
export type TrajetCarte = { id: string; couleur: string; pts: { lat: number; lng: number }[] };
export type DepartCarte = { id: string; nom: string; ville: string; lat: number; lng: number; couleur: string };

const FRANCE: [[number, number], [number, number]] = [[-5.2, 41.3], [9.7, 51.2]];
const VILLES: [string, number, number][] = [
  ["Paris", 48.857, 2.352], ["Lille", 50.63, 3.06], ["Strasbourg", 48.573, 7.752], ["Rennes", 48.117, -1.677], ["Nantes", 47.218, -1.553],
  ["Lyon", 45.764, 4.835], ["Bordeaux", 44.838, -0.579], ["Toulouse", 43.604, 1.444], ["Marseille", 43.296, 5.37], ["Dijon", 47.322, 5.041],
];
const el = (html: string) => {
  const d = document.createElement("div");
  d.innerHTML = html.trim();
  return d.firstElementChild as HTMLElement;
};
const texte = (parent: HTMLElement, sel: string, t: string) => {
  const e = parent.querySelector(sel);
  if (e) e.textContent = t;
};

export default function CartePoseurs({
  points,
  trajets,
  departs,
  choisi,
  onChoisir,
  cadrage,
}: {
  points: PointCarte[];
  trajets: TrajetCarte[];
  departs: DepartCarte[];
  choisi: string | null;
  onChoisir: (id: string | null) => void;
  cadrage: string; // quand cette clé change, la carte se recadre sur ce qui est affiché
}) {
  const boite = useRef<HTMLDivElement>(null);
  const carte = useRef<GLMap | null>(null);
  const reperes = useRef<Marker[]>([]);
  const [gl, setGl] = useState<typeof import("maplibre-gl") | null>(null);
  const [prete, setPrete] = useState(false);
  const [erreur, setErreur] = useState(false);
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
            dep: { type: "geojson", data: "/data/departements.json", attribution: "IGN / Etalab" },
            osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' },
          },
          layers: [
            { id: "mer", type: "background", paint: { "background-color": "#dce9f5" } },
            ...tranche,
            { id: "terre", type: "fill", source: "dep", paint: { "fill-color": ["match", ["%", ["to-number", ["slice", ["get", "c"], 1, 2], 5], 3], 0, "#fbfdff", 1, "#f4f8fc", "#eef4fa"], "fill-antialias": false } },
            { id: "frontieres", type: "line", source: "dep", paint: { "line-color": "#c3d2e3", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 8, 1.6] } },
            { id: "plan", type: "raster", source: "osm", minzoom: 7, paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 8.5, 1], "raster-saturation": -0.25 } },
          ],
        },
        bounds: FRANCE,
        fitBoundsOptions: { padding: 18, pitch: 45, bearing: -6 },
        pitch: 45,
        bearing: -6,
        minZoom: 3.5,
        maxZoom: 18,
        maxPitch: 65,
        attributionControl: { compact: true },
        cooperativeGestures: window.matchMedia("(pointer: coarse)").matches,
        locale: { "CooperativeGesturesHandler.MobileHelpText": "Deux doigts pour bouger la carte", "NavigationControl.ZoomIn": "Zoomer", "NavigationControl.ZoomOut": "Dézoomer", "NavigationControl.ResetBearing": "Tourner / incliner (clic : remettre droit)" },
      });
    } catch {
      setErreur(true); // appareil sans WebGL
      return;
    }
    carte.current = map;
    map.addControl(new gl.NavigationControl({ visualizePitch: true }), "top-right");
    for (const [nom, lat, lng] of VILLES) {
      const e = el(`<span class="crm-carte-ville"></span>`);
      e.textContent = nom;
      new gl.Marker({ element: e, anchor: "center" }).setLngLat([lng, lat]).addTo(map);
    }
    const zoom = () => boite.current?.classList.toggle("crm-carte-pres", map.getZoom() > 7.4);
    map.on("zoom", zoom);
    map.on("load", () => {
      map.addSource("trajets", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "trajets-ombre", type: "line", source: "trajets", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#122f4d", "line-opacity": 0.18, "line-width": 7, "line-blur": 4, "line-translate": [0, 4] } });
      map.addLayer({ id: "trajets-blanc", type: "line", source: "trajets", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": 6 } });
      map.addLayer({ id: "trajets", type: "line", source: "trajets", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "couleur"], "line-width": 3.5 } });
      setPrete(true);
    });
    map.on("click", () => onChoisirRef.current(null));
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(boite.current);
    return () => {
      ro.disconnect();
      map.remove();
      carte.current = null;
      setPrete(false);
    };
  }, [gl]);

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

  // Recadrage : seulement quand on change de poseur, de semaine ou de nombre de clients.
  useEffect(() => {
    const map = carte.current;
    if (!gl || !map || !prete) return;
    const pts = [...points, ...trajets.flatMap((t) => t.pts)];
    if (!pts.length) {
      map.fitBounds(FRANCE, { padding: 18, pitch: 45, bearing: -6, duration: 700 });
      return;
    }
    const b = new gl.LngLatBounds();
    [...pts, ...departs].forEach((p) => b.extend([p.lng, p.lat]));
    map.fitBounds(b, { padding: { top: 90, bottom: 60, left: 70, right: 70 }, pitch: 45, bearing: -6, maxZoom: 8.6, duration: 700 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, prete, cadrage]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#dce9f5]" data-carte-poseurs="" data-garder-couleurs="">
      <div ref={boite} style={{ width: "100%", height: "100%" }} />
      {erreur && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm font-semibold text-gray-600">La carte ne peut pas s'afficher sur cet appareil. Le planning à côté fonctionne quand même.</p>}
    </div>
  );
}
