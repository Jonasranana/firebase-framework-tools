import { useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare, Phone, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useLeads } from "@/lib/crmStore";
import { chercherClients } from "@/lib/chercherClients";
import { allerPage, clientsRecents, groupesPacPac, lieuxDe, ouvrirClient, tableauAffiche } from "@/lib/ficheClient";
import { ReglagesPacPac } from "@/components/ClientHote";
import { LEADS_BOARD_ID, statusInfo, telHref, type Lead } from "@/lib/crm";
import { formatPhone } from "@/lib/crm";

// Recherche d'un client depuis n'importe quelle page (barre du haut, ou Ctrl + K) : demande de Jonas
// du 24/12, « tu peux trouver ces clients-là partout dans l'application ».
export default function RechercheClient({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Chercher un client"
        title="Chercher un client (Ctrl + K)"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-full border border-[#e6eaf2] bg-[#f6f8fb] text-[13px] text-gray-500 hover:border-[#c9d5e4] hover:bg-white lg:w-56 lg:justify-start lg:rounded-lg lg:px-3 2xl:w-72"
      >
        <Search size={16} className="shrink-0" />
        <span className="hidden lg:inline">Chercher un client</span>
        <kbd className="ml-auto hidden rounded border border-[#dfe5ee] bg-white px-1.5 text-[11px] font-semibold text-gray-400 lg:inline">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          dir="ltr"
          className="top-0 flex max-h-[100dvh] max-w-full translate-y-0 flex-col gap-0 overflow-hidden bg-white p-0 text-gray-900 max-sm:h-[100dvh] max-sm:rounded-none sm:top-[10vh] sm:max-h-[76vh] sm:max-w-2xl sm:rounded-2xl"
        >
          <DialogTitle className="sr-only">Chercher un client</DialogTitle>
          <DialogDescription className="sr-only">Par nom, téléphone, ville ou e-mail</DialogDescription>
          {open && <Resultats email={email} fermer={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Resultats({ email, fermer }: { email: string; fermer: () => void }) {
  const { data, partiel } = useLeads();
  const [q, setQ] = useState("");
  const [n, setN] = useState(0);
  const [, redessiner] = useState(0);
  const [sansTableau] = useState(() => tableauAffiche() === null);
  const liste = useRef<HTMLUListElement>(null);
  const groupes = useMemo(groupesPacPac, []);
  const trouves = useMemo(() => {
    if (!data) return [];
    if (q.trim()) return chercherClients(q, data, 1, 20);
    const parId = new Map(data.map((l) => [l.id, l]));
    return clientsRecents().map((id) => parId.get(id)).filter((l): l is Lead => !!l);
  }, [data, q]);
  useEffect(() => setN(0), [q]);
  useEffect(() => {
    liste.current?.children[n]?.scrollIntoView({ block: "nearest" });
  }, [n]);

  const ouvrir = (id: string, bulle = false) => {
    fermer();
    ouvrirClient(id, { bulle });
  };

  return (
    <>
      {sansTableau && <ReglagesPacPac email={email} onPretes={redessiner} />}
      <div className="flex items-center gap-3 border-b border-[#eceef3] py-3 pl-4 pr-12">
        <Search size={18} className="shrink-0 text-gray-400" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setN((x) => Math.min(x + 1, trouves.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setN((x) => Math.max(x - 1, 0));
            } else if (e.key === "Enter" && trouves[n]) {
              e.preventDefault();
              ouvrir(trouves[n].id, e.shiftKey);
            }
          }}
          placeholder="Nom, téléphone, ville ou e-mail"
          aria-label="Chercher un client"
          className="min-w-0 flex-1 bg-transparent text-[16px] outline-none"
        />
      </div>
      <div className="crm-scroll min-h-0 flex-1 overflow-y-auto p-2">
        {!q.trim() && trouves.length > 0 && <p className="px-2.5 pb-1 pt-1.5 text-[12px] font-semibold text-gray-500">Derniers clients ouverts</p>}
        {!trouves.length && (
          <p className="px-3 py-10 text-center text-[13.5px] text-gray-500">
            {!data ? "Chargement des clients…" : !q.trim() ? "Tapez les premières lettres du nom, ou 4 chiffres du téléphone." : partiel ? "Recherche en cours…" : "Aucun client trouvé."}
          </p>
        )}
        <ul ref={liste}>
          {trouves.map((l, i) => {
            const st = (l.board || LEADS_BOARD_ID) === LEADS_BOARD_ID ? statusInfo(l.status) : null;
            const tel = telHref(l.phone);
            return (
              <li key={l.id} data-resultat={l.id} onMouseMove={() => n !== i && setN(i)} className={`flex items-center gap-2 rounded-xl px-2.5 py-2 ${i === n ? "bg-[#f1f5fa]" : ""}`}>
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => ouvrir(l.id)} className="block w-full text-left">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[14.5px] font-bold text-gray-900">{l.name || "Sans nom"}</span>
                      {st?.label && (
                        <span className="max-w-[45%] shrink-0 truncate rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: st.hex }}>
                          {st.label}
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-[12.5px] text-gray-500">{[l.phone ? formatPhone(l.phone) : "", l.city].filter(Boolean).join(" · ") || "Pas de coordonnées"}</span>
                  </button>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {lieuxDe(l, email, groupes).map((x) => (
                      <button
                        key={x.label}
                        type="button"
                        onClick={() => {
                          fermer();
                          allerPage(x.page, x.recherche);
                        }}
                        title="Voir ce client dans cette page"
                        className="max-w-full truncate rounded-full border border-[#dfe5ee] bg-white px-2 py-0.5 text-[11.5px] font-semibold text-[#1f4b7f] hover:bg-[#edf2f8]"
                      >
                        {x.label}
                      </button>
                    ))}
                  </span>
                </div>
                {tel && (
                  <a href={tel} title="Appeler" aria-label={`Appeler ${l.name}`} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e6eaf2] bg-white text-[#0f7a55] hover:bg-[#eefaf4]">
                    <Phone size={16} />
                  </a>
                )}
                <button type="button" onClick={() => ouvrir(l.id, true)} title="Ouvrir la bulle" aria-label={`Ouvrir la bulle de ${l.name}`} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#e6eaf2] bg-white text-[#1f4b7f] hover:bg-[#edf2f8]">
                  <MessageSquare size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="hidden border-t border-[#eceef3] px-4 py-2 text-[12px] text-gray-500 sm:block">Entrée : ouvrir la fiche · Maj + Entrée : ouvrir la bulle</p>
    </>
  );
}
