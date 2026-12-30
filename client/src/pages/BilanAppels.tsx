import Repli from "@/components/appli/Repli";
import { useMemo, useState } from "react";
import { CalendarClock, Phone, PhoneMissed, ThumbsDown, ThumbsUp } from "lucide-react";
import { BarrePage, CARTE, Onglets, TexteBarre, TitreSection } from "@/components/BarrePage";
import NomClient from "@/components/NomClient";
import { appelsDepuis, compter, type Appel, type ReponseAppel } from "@/lib/bilanAppels";
import { aParis } from "@/lib/crm";
import { useLeads } from "@/lib/crmStore";
import { memberName } from "@/lib/crmTeam";
import { ymdOf } from "@/lib/rappel";

// ─────────────────────────────────────────────────────────────────────────
// « Appels » (Jonas, 29/12) : combien d'appels chacun a faits, et ce que les clients ont répondu. Lecture seule
// (calcul dans lib/bilanAppels.ts). La même page à l'ordinateur et dans l'appli.
// ─────────────────────────────────────────────────────────────────────────
type Periode = "auj" | "hier" | "7" | "30";
const PERIODES: { id: Periode; label: string }[] = [
  { id: "auj", label: "Aujourd'hui" },
  { id: "hier", label: "Hier" },
  { id: "7", label: "7 jours" },
  { id: "30", label: "30 jours" },
];
// Les mêmes couleurs et icônes que « Alors ? » après un appel.
const REPONSES: { r: ReponseAppel; t: string; I: typeof Phone; hex: string }[] = [
  { r: "oui", t: "Intéressés", I: ThumbsUp, hex: "#037f4c" },
  { r: "rappeler", t: "À rappeler", I: CalendarClock, hex: "#7c3aed" },
  { r: "pasrep", t: "Pas répondu", I: PhoneMissed, hex: "#a16207" },
  { r: "non", t: "Pas intéressés", I: ThumbsDown, hex: "#be123c" },
  { r: "autre", t: "Rappelés", I: Phone, hex: "#1f4b7f" },
];
const heure = (t: number) => {
  const d = aParis(t);
  return `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
};
const jourDe = (ymd: string, long = false) => new Date(`${ymd}T12:00:00`).toLocaleDateString("fr-FR", long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric" });
// Le compte contact@ sert à plusieurs personnes : on le dit au lieu d'inventer un prénom.
const nomDe = (e: string) => (e.startsWith("contact@") ? "Compte contact@" : memberName(e, e.split("@")[0].replace(/^./, (x) => x.toUpperCase())).split(" ")[0]);
const pct = (n: number, sur: number) => (sur ? `${Math.round((n / sur) * 100)} %` : "0 %");

export default function BilanAppels() {
  const { data } = useLeads();
  const [periode, setPeriode] = useState<Periode>("auj");
  const aujourdhui = ymdOf(aParis());
  // Tout le mois une seule fois ; changer de période ne relit rien.
  const mois = useMemo(() => appelsDepuis(data ?? [], Date.now() - 31 * 86400000), [data]);
  const jours = useMemo(() => {
    const n = periode === "30" ? 30 : periode === "7" ? 7 : 1;
    return Array.from({ length: n }, (_, i) => {
      const d = aParis();
      d.setDate(d.getDate() - (n - 1 - i) - (periode === "hier" ? 1 : 0));
      return ymdOf(d);
    });
  }, [periode, aujourdhui]);
  const appels = useMemo(() => mois.filter((a) => a.jour >= jours[0] && a.jour <= jours[jours.length - 1]), [mois, jours]);
  const c = compter(appels);
  const personnes = useMemo(() => {
    const t = new Map<string, Appel[]>();
    for (const a of appels) t.set(a.par, [...(t.get(a.par) ?? []), a]);
    return Array.from(t).sort((a, b) => b[1].length - a[1].length);
  }, [appels]);
  const interesses = useMemo(() => {
    const vus = new Set<string>();
    return [...appels].reverse().filter((a) => a.r === "oui" && !vus.has(a.lead.id) && vus.add(a.lead.id));
  }, [appels]);
  const parJour = jours.map((j) => ({ j, n: appels.filter((a) => a.jour === j).length }));
  const max = Math.max(1, ...parJour.map((x) => x.n));

  return (
    <div className="w-full space-y-3" data-bilan-appels={c.total}>
      <BarrePage className="!mb-0">
        <Onglets items={PERIODES} actif={periode} onChange={setPeriode} />
        <span className="ml-auto">
          <TexteBarre>Un appel compte quand sa réponse est notée dans le CRM.</TexteBarre>
        </span>
      </BarrePage>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["Appels", c.total, ""],
            ["Ont répondu", c.joints, pct(c.joints, c.total)],
            ["Intéressés", c.oui, pct(c.oui, c.total)],
          ] as const
        ).map(([t, n, p]) => (
          <div key={t} className={`${CARTE} px-3 py-2.5`}>
            <p className="truncate text-[12px] text-gray-500">{t}</p>
            <p className="text-2xl font-extrabold text-gray-900">
              {n} {p && c.total > 0 && <span className="whitespace-nowrap text-[13px] font-semibold text-gray-500">{p}</span>}
            </p>
          </div>
        ))}
      </div>

      {!c.total ? (
        <p className={`${CARTE} px-4 py-8 text-center text-sm text-gray-500`}>{periode === "auj" ? "Pas encore d'appel noté aujourd'hui." : "Aucun appel noté sur cette période."}</p>
      ) : (
        <>
          <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
            {personnes.map(([mail, l]) => {
              const p = compter(l);
              return (
                <Repli key={mail} cle="personne" t={nomDe(mail)} sous={`${p.total} appel${p.total > 1 ? "s" : ""}, ${p.oui} intéressé${p.oui > 1 ? "s" : ""}`}>
                <section data-bilan-personne={nomDe(mail)} className={`${CARTE} px-4 py-3`}>
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 className="truncate text-[17px] font-bold text-gray-900">{nomDe(mail)}</h2>
                    <p className="shrink-0 text-[15px] font-bold text-gray-900">
                      {p.total} appel{p.total > 1 ? "s" : ""}
                    </p>
                  </div>
                  <p className="text-[12.5px] text-gray-500">
                    {jours.length === 1 ? `De ${heure(l[0].at)} à ${heure(l[l.length - 1].at)}` : `Dernier : ${jourDe(l[l.length - 1].jour)} à ${heure(l[l.length - 1].at)}`}
                  </p>
                  <ul className="mt-2 space-y-2">
                    {REPONSES.filter((x) => x.r !== "autre" || p.autre).map(({ r, t, I, hex }) => (
                      <li key={r} className="grid grid-cols-[18px_104px_1fr_28px] items-center gap-2 text-[13.5px] text-gray-700">
                        <I size={16} strokeWidth={2.2} style={{ color: hex }} aria-hidden />
                        <span className="whitespace-nowrap">{t}</span>
                        <span className="h-2 overflow-hidden rounded bg-gray-100">
                          <i className="block h-full rounded" style={{ width: `${(p[r] / p.total) * 100}%`, background: hex }} />
                        </span>
                        <b className="text-right tabular-nums text-gray-900">{p[r]}</b>
                      </li>
                    ))}
                  </ul>
                </section>
                </Repli>
              );
            })}
          </div>

          {jours.length > 1 && (
            <Repli cle="jours" t="Appels par jour" sous={`Le plus : ${max} dans la journée`}>
            <section className={`${CARTE} px-4 py-3`}>
              <TitreSection>Appels par jour</TitreSection>
              <div className="mt-3 flex h-36 items-stretch gap-[3px] sm:gap-2" data-bilan-jours="">
                {parJour.map(({ j, n }, i) => (
                  <div key={j} title={`${jourDe(j, true)} : ${n} appel${n > 1 ? "s" : ""}`} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                    {n > 0 && (jours.length <= 7 || n === max) && <span className="text-[12px] font-bold tabular-nums text-gray-900">{n}</span>}
                    <i className="mt-0.5 block w-full max-w-[34px] shrink-0 rounded-t bg-[#3576b5]" style={{ height: n ? Math.max(3, (n / max) * 92) : 0 }} />
                    <span className="h-5 w-full overflow-visible whitespace-nowrap border-t border-gray-200 pt-1 text-center text-[11px] leading-none text-gray-500">
                      {jours.length <= 7 ? jourDe(j) : (parJour.length - 1 - i) % 7 === 0 ? Number(j.slice(8)) : ""}
                    </span>
                  </div>
                ))}
              </div>
            </section>
            </Repli>
          )}

          {interesses.length > 0 && (
            <section className={`${CARTE} px-4 py-3`}>
              <TitreSection>Les intéressés</TitreSection>
              <ul className="mt-1 divide-y divide-gray-100" data-bilan-interesses="">
                {interesses.slice(0, 30).map((a) => (
                  <li key={a.lead.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <NomClient id={a.lead.id} nom={a.lead.name} className="text-[14.5px] font-semibold text-gray-900" bulle={false} />
                    </div>
                    <span className="shrink-0 text-[12.5px] text-gray-500">
                      {nomDe(a.par)}, {jours.length > 1 ? `${jourDe(a.jour)} à ` : ""}
                      {heure(a.at)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
