import { useEffect, useMemo, useState } from "react";
import { Bell, ChevronRight, Settings2 } from "lucide-react";
import FeuilleBas from "@/components/FeuilleBas";
import ReglagesNotifs from "@/components/ReglagesNotifs";
import { Attente } from "@/components/appli/Ecran";
import PagesTel, { type PageTel } from "@/components/appli/Pages";
import { EtiquetteTel, LigneTel, ListeTel, jourLong } from "@/components/appli/Morceaux";
import { markAllNotifsRead, markNotifRead, useNotifs, type CrmNotif } from "@/lib/crmNotifs";
import { pushStatus, pushSupport } from "@/lib/crmPush";
import { ymdOf } from "@/lib/rappel";

// Notifications de l'appli : un onglet par type, une ligne par notification, rangées par jour.
const TYPES: Record<string, { nom: string; onglet: string; hex: string }> = {
  leads: { nom: "Nouveau lead", onglet: "Leads", hex: "#e8602f" },
  messages: { nom: "Commentaire", onglet: "Commentaires", hex: "#3576b5" },
  tags: { nom: "Pour vous", onglet: "Pour vous", hex: "#7c3aed" },
  rappels: { nom: "Rappel", onglet: "Rappels", hex: "#b45309" },
  planning: { nom: "Planning", onglet: "Planning", hex: "#0e7490" },
};
const EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}[\\uFE0F\\u200D]*)+\\s*", "u");
const sansEmoji = (t: string) => t.replace(EMOJI, "") || t;
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

export default function NotifsTel({ email, onOuvrir }: { email: string; onOuvrir: (n: CrmNotif) => void }) {
  const { items, unread, loaded } = useNotifs();
  const [page, setPage] = useState("tout");
  const support = pushSupport();
  const [actives, setActives] = useState(true);
  const [reglages, setReglages] = useState(false);
  useEffect(() => {
    if (support === "ok") pushStatus().then((s) => setActives(s.enabled)).catch(() => {});
  }, [support]);

  const contenu = (k: string) => {
    const vus = k === "tout" ? items : items.filter((n) => n.kind === k);
    const jours: [string, CrmNotif[]][] = [];
    for (const n of vus) {
      const j = ymdOf(new Date(n.at));
      if (jours[jours.length - 1]?.[0] !== j) jours.push([j, []]);
      jours[jours.length - 1][1].push(n);
    }
    return (
      <>
        {support !== "unsupported" && !actives && (
          <button type="button" onClick={() => setReglages(true)} className="tel-gros" style={{ justifyContent: "flex-start", marginTop: 12 }}>
            <Bell size={22} className="shrink-0" /> <span style={{ flex: 1, textAlign: "left" }}>Recevoir les notifications</span> <ChevronRight size={19} />
          </button>
        )}
        {!loaded && <Attente />}
        {loaded && !vus.length && <p className="tel-rien">Rien pour l'instant.</p>}
        {jours.map(([j, l], i) => (
          <div key={j}>
            <h2 className="tel-section">
              <span>{jourLong(j)}</span>
              {!i && unread > 0 && (
                <button type="button" onClick={() => void markAllNotifsRead()} className="tel-choixqui">
                  Tout marquer lu
                </button>
              )}
            </h2>
            <ListeTel
              liste={l}
              ligne={(n) => {
                const t = TYPES[n.kind] ?? { nom: "Info", hex: "#64748b" };
                return (
                  <LigneTel
                    key={n.id}
                    data-notif={n.kind}
                    haute
                    nonLu={!n.read}
                    nom={sansEmoji(n.title)}
                    etiquette={<EtiquetteTel texte={t.nom} hex={t.hex} />}
                    texte={n.body}
                    droite={<time>{heure(n.at)}</time>}
                    onOuvrir={() => {
                      if (!n.read) void markNotifRead(n.id);
                      onOuvrir(n);
                    }}
                  />
                );
              }}
            />
          </div>
        ))}
        {support !== "unsupported" && (
          <button type="button" onClick={() => setReglages(true)} className="tel-rang" style={{ marginTop: 14 }}>
            <Settings2 size={22} strokeWidth={1.9} />
            <span>Réglages des notifications</span>
            <ChevronRight size={19} strokeWidth={2.2} />
          </button>
        )}
      </>
    );
  };
  const pages: PageTel[] = useMemo(() => [{ k: "tout", t: "Tout" }, ...Object.keys(TYPES).filter((k) => items.some((n) => n.kind === k)).map((k) => ({ k, t: TYPES[k].onglet }))].map((p) => ({ ...p, contenu: () => contenu(p.k) })), [items, loaded, actives, unread]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PagesTel nom="Notifications" couche pages={pages} page={pages.some((p) => p.k === page) ? page : "tout"} onPage={setPage} />
      {reglages && (
        <FeuilleBas titre="Notifications" sousTitre="Sur ce téléphone" onFermer={() => setReglages(false)}>
          <div className="tel-reglages">
            <ReglagesNotifs email={email} onChange={setActives} />
          </div>
        </FeuilleBas>
      )}
    </>
  );
}
