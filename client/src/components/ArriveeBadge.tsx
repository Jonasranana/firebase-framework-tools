// Pastille « date d'arrivée du lead » à côté du nom (tableau Pac Pac et appli téléphone) :
// on voit d'un coup d'œil les leads les plus récents, notamment dans le groupe NRP (demande de Jonas, 30/11).
// Vert : aujourd'hui / hier · bleu : moins d'une semaine · ambre : moins d'un mois · gris : plus ancien.
const J = 86400000;
// Un seul formateur pour toutes les lignes (en créer un par ligne coûtait cher à l'ouverture du tableau).
const FMT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" });
const jourParis = (t: number) => FMT.format(t);

export function arrivee(createdAt: string, now = Date.now()) {
  const t = Date.parse(createdAt);
  if (!t) return null;
  const jours = Math.round((Date.parse(jourParis(now)) - Date.parse(jourParis(t))) / J);
  const d = jourParis(t);
  const date = `${d.slice(8, 10)}/${d.slice(5, 7)}${d.slice(0, 4) !== jourParis(now).slice(0, 4) ? `/${d.slice(2, 4)}` : ""}`;
  const texte = jours <= 0 ? "Aujourd'hui" : jours === 1 ? "Hier" : jours < 7 ? `Il y a ${jours} j` : date;
  const style = jours <= 1 ? { background: "#dcfce7", color: "#166534" } : jours < 7 ? { background: "#e0ecff", color: "#1f4b7f" } : jours <= 30 ? { background: "#fef3c7", color: "#92400e" } : { background: "#f3f4f6", color: "#6b7280" };
  // Colonne étroite du tableau : « 31/12 » (sans l'année) tant qu'il n'y a pas de doute.
  const court = jours <= 0 ? "Auj." : jours < 7 ? texte.replace("Il y a ", "") : jours < 330 ? date.slice(0, 5) : date;
  return { texte, court, style, titre: `Lead arrivé le ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` };
}

export default function ArriveeBadge({ createdAt, className = "", compact = false }: { createdAt: string; className?: string; compact?: boolean }) {
  const a = arrivee(createdAt);
  if (!a) return null;
  // Version courte pour la colonne « Arrivée » du tableau : « Auj. », « Hier », « 3 j », « 20/11 ».
  if (compact)
    return (
      <span title={a.titre} className={`inline-flex items-center justify-center rounded-md ${a.court.length > 5 ? "" : "px-1.5"} py-0.5 text-[11px] leading-none whitespace-nowrap tabular-nums ${a.style.background === "#dcfce7" ? "font-bold" : "font-medium text-gray-500"} ${className}`} style={a.style.background === "#dcfce7" ? a.style : undefined}>
        {a.court}
      </span>
    );
  return (
    <span title={a.titre} className={`shrink-0 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10.5px] font-bold leading-none whitespace-nowrap ${className}`} style={a.style}>
      📥 {a.texte}
    </span>
  );
}
