// Position exacte d'une adresse : Base Adresse Nationale (service public IGN, gratuit, sans clé,
// déjà utilisée sur le site). Seule l'adresse est envoyée, jamais le nom du client.
export type Lieu = { nom: string; lat: number; lng: number; score: number; type: string; cp: string };
export async function chercherLieux(q: string, options: { cp?: string; limite?: number; signal?: AbortSignal } = {}): Promise<Lieu[]> {
  if (q.trim().length < 3) return [];
  const p = new URLSearchParams({ q: q.trim(), limit: String(options.limite ?? 5), autocomplete: "1" });
  if (options.cp && /^\d{5}$/.test(options.cp)) p.set("postcode", options.cp);
  const r = await fetch(`https://data.geopf.fr/geocodage/search?${p}`, { signal: options.signal });
  if (!r.ok) throw new Error("adresse");
  const j = await r.json();
  return (j.features ?? []).map((f: any) => ({
    nom: String(f.properties?.label ?? ""),
    lat: Number(f.geometry?.coordinates?.[1]),
    lng: Number(f.geometry?.coordinates?.[0]),
    score: Number(f.properties?.score ?? 0),
    type: String(f.properties?.type ?? ""),
    cp: String(f.properties?.postcode ?? ""),
  })).filter((l: Lieu) => Number.isFinite(l.lat) && Number.isFinite(l.lng));
}
// La maison du client : une rue ou un numéro, sûre à 50 % au moins ; sinon rien (on garde la commune).
export async function placerAdresse(adresse: string, cp: string, ville: string): Promise<{ lat: number; lng: number } | null> {
  const l = (await chercherLieux([adresse, cp, ville].filter(Boolean).join(" "), { cp, limite: 1 }))[0];
  return l && l.score >= 0.5 && (l.type === "housenumber" || l.type === "street") ? { lat: l.lat, lng: l.lng } : null;
}
