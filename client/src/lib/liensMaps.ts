// Liens Google Maps (nouvel onglet, sans clé) pour les tournées de Loan.
// Lien Google Maps : un lieu (adresse si connue, sinon ville + code postal).
export const lienLieu = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
/** Y aller : l'itinéraire depuis là où on est. */
export const lienAller = (dest: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=driving`;
// Lien Google Maps : trajet départ → clients dans l'ordre → retour au départ.
export function lienTrajet(depart: { lat: number; lng: number }, etapes: string[], retour = true) {
  const o = `${depart.lat},${depart.lng}`;
  const pts = etapes.slice(0, 9); // Google Maps accepte 9 étapes dans un lien
  const dest = retour ? o : pts.pop() ?? o;
  const w = pts.length ? `&waypoints=${encodeURIComponent(pts.join("|"))}` : "";
  return `https://www.google.com/maps/dir/?api=1&origin=${o}&destination=${encodeURIComponent(dest)}${w}&travelmode=driving`;
}
export const lieuDe = (d: { adresse?: string; ville: string; cp: string }) => (d.adresse ? d.adresse : `${d.ville} ${d.cp}`.trim());
