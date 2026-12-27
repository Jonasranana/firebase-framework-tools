import { useState } from "react";
import { AlarmClock, Bell, CalendarDays, MessageSquareText, Tag, UserPlus, type LucideIcon } from "lucide-react";
import Avatar from "@/components/Avatar";
import { puceTel } from "@/components/ListeTel";
import { useTeam } from "@/lib/crmTeam";
import { markAllNotifsRead, markNotifRead, notifTime, useNotifs, type CrmNotif } from "@/lib/crmNotifs";

// Liste « Notifs » : une ligne par notification. À gauche, l'icône de son type (ou la photo de la personne
// avec l'icône dans le coin), puis le type en toutes lettres et l'heure, le titre et le message.
// Les non lues sont en bleu. Les pastilles du haut ne montrent qu'un seul type.
const TYPES: Record<string, { nom: string; plur: string; I: LucideIcon; c: string }> = {
  leads: { nom: "Nouveau lead", plur: "Leads", I: UserPlus, c: "#15883e" },
  rappels: { nom: "Rappel", plur: "Rappels", I: AlarmClock, c: "#c2410c" },
  messages: { nom: "Commentaire", plur: "Commentaires", I: MessageSquareText, c: "#1f6fb5" },
  tags: { nom: "On vous a tagué", plur: "Pour moi", I: Tag, c: "#7c3aed" },
  planning: { nom: "Planning", plur: "Planning", I: CalendarDays, c: "#0e7490" },
};
const AUTRE = { nom: "Info", plur: "Autres", I: Bell, c: "#64748b" };
// L'icône dit déjà le type : on enlève l'émoji du début du titre.
const EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}[\\uFE0F\\u200D]*)+\\s*", "u");
const sansEmoji = (t: string) => t.replace(EMOJI, "") || t;

export default function NotifsFeed({ onOpen, compact, cartes }: { onOpen: (n: CrmNotif) => void; compact?: boolean; /** Appli du téléphone : filtres et cartes comme les autres écrans. */ cartes?: boolean }) {
  const { items, unread, loaded } = useNotifs();
  const team = useTeam();
  const [type, setType] = useState("");
  const types = Object.keys(TYPES).filter((k) => items.some((n) => n.kind === k));
  const vus = type && types.includes(type) ? items.filter((n) => n.kind === type) : items;
  const puce = (on: boolean) => cartes ? puceTel(on) : `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] font-bold ${on ? "border-[#1f4b7f] bg-[#1f4b7f] text-white" : "border-[#e0e5ec] bg-white text-gray-700"}`;

  return (
    <div className="text-left" dir="ltr">
      <div className={`flex items-center justify-between gap-2 px-1 ${cartes ? "justify-end" : "pb-2"}`}>
        {!cartes && <p className="font-extrabold text-gray-900">
          Notifications {unread > 0 && <span className="ml-1 rounded-full bg-red-500 px-2 py-0.5 text-xs font-black text-white">{unread}</span>}
        </p>}
        {unread > 0 && (
          <button onClick={markAllNotifsRead} className="min-h-[36px] text-[13px] font-semibold text-sky-700 hover:underline">
            Tout marquer comme lu
          </button>
        )}
      </div>
      {types.length > 1 && (
        <div data-glisse="" className={`no-scrollbar relative mb-2 flex overflow-x-auto px-1 ${cartes ? "-mx-4 gap-[22px] !px-5" : "-mx-1 gap-1.5"}`}>
          <button onClick={() => setType("")} className={puce(!type)}>Toutes</button>
          {types.map((k) => {
            const { I, plur, c } = TYPES[k];
            return (
              <button key={k} data-type-notif={k} onClick={() => setType(type === k ? "" : k)} className={puce(type === k)}>
                {!cartes && <I size={15} style={{ color: type === k ? "#fff" : c }} />} {plur}
              </button>
            );
          })}
        </div>
      )}
      {!loaded && <p className="px-1 py-6 text-center text-sm text-gray-400">Chargement…</p>}
      {loaded && items.length === 0 && <p className="px-1 py-6 text-center text-sm text-gray-400">Aucune notification pour l'instant.</p>}
      <div className={`${cartes ? "space-y-2" : "divide-y divide-gray-100"} ${compact ? "max-h-[60vh] overflow-y-auto" : ""}`}>
        {vus.map((n) => {
          const who = n.by ? team?.find((m) => m.email === n.by.toLowerCase()) : undefined;
          const { I, nom, c } = TYPES[n.kind] ?? AUTRE;
          return (
            <button
              key={n.id}
              onClick={() => {
                if (!n.read) markNotifRead(n.id);
                onOpen(n);
              }}
              className={`flex w-full items-start gap-3 text-left transition-colors ${cartes ? "tel-carte px-3.5 py-3.5 active:opacity-70" : "rounded-xl px-2 py-3"} ${cartes ? "" : n.read ? "hover:bg-gray-50" : "bg-sky-50 hover:bg-sky-100"}`}
            >
              <span className="relative shrink-0">
                {who ? (
                  <>
                    <Avatar name={who.name} photoUrl={who.photoUrl} size={44} />
                    <span className="absolute -bottom-1 -right-1 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-white text-white" style={{ background: c }}>
                      <I size={11} strokeWidth={2.75} />
                    </span>
                  </>
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-full" style={cartes ? { background: `${c}1f`, color: c } : { background: c, color: "#fff" }}>
                    <I size={21} />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[12.5px]">
                  <span className="min-w-0 flex-1 truncate font-bold" style={{ color: c }}>{nom}</span>
                  <span className="shrink-0 font-semibold text-gray-500">{notifTime(n.at)}</span>
                  {!n.read && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-500" />}
                </span>
                <span className={`mt-0.5 block text-[15px] leading-snug ${n.read ? "font-semibold text-gray-800" : "font-extrabold text-gray-900"}`}>{sansEmoji(n.title)}</span>
                {n.body && <span className="mt-0.5 block whitespace-pre-line text-[13.5px] leading-snug text-gray-600 line-clamp-3">{n.body}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
