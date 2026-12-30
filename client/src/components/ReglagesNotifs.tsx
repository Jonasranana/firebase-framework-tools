import { Fragment, useEffect, useState } from "react";
import { ListChecks, AlarmClock, AtSign, Bell, CalendarDays, MessageCircle, Send, Sparkles, UserPlus, type LucideIcon } from "lucide-react";
import { LogoClaudio } from "@/components/appli/Logos";
import { BlocReglages, Inter, LigneReglage } from "@/components/appli/Reglages";
import { useIsMobile } from "@/hooks/use-mobile";
import { canUseIa, setIaFiches, useIaFiches } from "@/components/RelanceIA";
import { DEFAULT_PREFS, groupesPour, disablePush, enablePush, pushStatus, pushSupport, savePushPrefs, testPush, type PushPrefs } from "@/lib/crmPush";

const ICONES: Record<string, LucideIcon> = { leads: UserPlus, rappels: AlarmClock, messages: MessageCircle, tags: AtSign, planning: CalendarDays };
/** L'icône d'un type : les deux types de Claudio portent son logo. */
const Icone = ({ k }: { k: string }) => {
  const I = ICONES[k] ?? Bell;
  return k === "claude" || k === "demande" ? <LogoClaudio size={22} className="text-[#dd6a2e]" /> : <I />;
};

/** Appli : « Assistant IA dans les fiches », dans les Paramètres (sur ordinateur, il est sous les notifications). */
export function AssistantIA({ email }: { email: string }) {
  const actif = useIaFiches();
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  if (!canUseIa(email)) return null;
  const changer = async (v: boolean) => {
    setBusy(true);
    setErreur("");
    try {
      await setIaFiches(v, email);
    } catch {
      setErreur("Impossible de changer le réglage de l'IA.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <BlocReglages titre="Fiches des clients" aide={erreur || "Pour toute la direction. Coupé, les propositions déjà faites restent dans les fiches."}>
      <LigneReglage icone={<Sparkles />} titre="Assistant IA" aide="Analyse le client et prépare la relance" droite={<Inter nom="Assistant IA dans les fiches" actif={actif} busy={busy} onChange={changer} />} />
    </BlocReglages>
  );
}

// Réglages des notifications de cet appareil : les mêmes dans la cloche et dans la page « Paramètres ».
export default function ReglagesNotifs({ email = "", onChange }: { email?: string; onChange?: (actives: boolean) => void }) {
  const appli = useIsMobile();
  const [liste, setListe] = useState(false); // le choix par type, fermé au départ
  const iaFiches = useIaFiches();
  const [iaBusy, setIaBusy] = useState(false);
  const support = pushSupport();
  const groupes = groupesPour(email);
  const types = groupes.flatMap((g) => g.kinds);
  const [enabled, setEnabled] = useState(false);
  const [lu, setLu] = useState(false);
  const [prefs, setPrefs] = useState<PushPrefs>(DEFAULT_PREFS);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (support !== "ok") return;
    pushStatus().then((s) => {
      setEnabled(s.enabled);
      setPrefs(s.prefs);
      setLu(true);
    });
  }, [support]);

  const activer = async () => {
    setBusy(true);
    setMsg("");
    try {
      await enablePush(prefs);
      setEnabled(true);
      await testPush().catch(() => {});
      setMsg("✅ Activé ! Une notification de test vient d'être envoyée.");
    } catch (e) {
      const m = String((e as Error)?.message ?? e);
      setMsg(
        m === "refus" || (typeof Notification !== "undefined" && Notification.permission === "denied")
          ? "Notifications bloquées. Autorisez-les dans les réglages du navigateur (cadenas à côté de l'adresse → Notifications), puis réessayez."
          : "Impossible d'activer les notifications sur cet appareil. Réessayez dans un instant.",
      );
    } finally {
      setBusy(false);
    }
  };
  const changer = async (k: keyof PushPrefs) => {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next);
    if (enabled) await savePushPrefs(next).catch(() => setMsg("Choix non enregistré, réessayez."));
  };
  const couper = async () => {
    setBusy(true);
    await disablePush();
    setEnabled(false);
    setBusy(false);
    setMsg("Notifications désactivées sur cet appareil.");
  };

  useEffect(() => onChange?.(enabled), [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  if (appli)
    return (
      <BlocReglages
        titre="Notifications"
        aide={
          msg ||
          (support === "ios-install" ? (
            <>
              Sur iPhone : ouvrez <b>ip5energie.fr/admin</b> dans Safari, touchez <b>Partager</b>, puis <b>« Sur l'écran d'accueil »</b>. Ouvrez le CRM depuis cette icône et revenez ici.
            </>
          ) : support === "unsupported" ? (
            "Ce navigateur ne permet pas les notifications. Utilisez Chrome sur Android, ou Safari sur iPhone."
          ) : undefined)
        }
      >
        <LigneReglage
          repere="notifications"
          icone={<Bell />}
          titre="Recevoir les notifications"
          aide={busy || (support === "ok" && !lu) ? "Un instant…" : support !== "ok" ? "Pas disponibles ici" : enabled ? "Activées sur ce téléphone" : "Coupées sur ce téléphone"}
          droite={support === "ok" && <Inter nom="Notifications" actif={enabled} busy={busy || !lu} onChange={(v) => void (v ? activer() : couper())} />}
        />
        {support === "ok" && enabled && (
          <LigneReglage repere="lesquelles" icone={<ListChecks />} titre="Choisir lesquelles" aide={`${types.filter((k) => prefs[k.key]).length} sur ${types.length}`} onClick={() => setListe((x) => !x)} />
        )}
        {support === "ok" && enabled && liste && (
          <div className="rg-suite">
            {groupes.map((g) => (
              <Fragment key={g.titre}>
                <h3>{g.titre}</h3>
                {g.kinds.map((k) => (
                  <LigneReglage key={k.key} repere={k.key} icone={<Icone k={k.key} />} titre={k.label} aide={k.hint} droite={<Inter nom={k.label} actif={prefs[k.key]} busy={!enabled} onChange={() => void changer(k.key)} />} />
                ))}
              </Fragment>
            ))}
          </div>
        )}
        {support === "ok" && enabled && (
          <LigneReglage icone={<Send />} titre="Envoyer un essai" onClick={() => testPush().then(() => setMsg("Notification d'essai envoyée.")).catch(() => setMsg("Essai impossible."))} />
        )}
      </BlocReglages>
    );

  return (
    <div className="space-y-3">
        <div>
          <p className="font-extrabold">Notifications sur cet appareil</p>
          <p className="text-xs text-gray-500">Comme une vraie appli, même CRM fermé.</p>
        </div>

        {support === "ios-install" && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            Sur iPhone : ouvrez <b>ip5energie.fr/admin</b> dans <b>Safari</b>, touchez <b>Partager</b> puis <b>« Sur l'écran d'accueil »</b>. Ouvrez le CRM depuis cette icône, puis revenez ici.
          </p>
        )}
        {support === "unsupported" && <p className="rounded-xl bg-gray-100 p-3 text-sm text-gray-700">Ce navigateur ne permet pas les notifications. Utilisez Chrome (Android, ordinateur) ou Safari (iPhone).</p>}

        {support === "ok" && (
          <>
            <div className="space-y-3">
              {groupes.map((g) => (
                <div key={g.titre} data-groupe-notif={g.titre}>
                  <p className="px-2 text-xs font-bold text-gray-500">{g.titre}</p>
                  {g.kinds.map((k) => (
                    <label key={k.key} className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-gray-50 cursor-pointer">
                      <input type="checkbox" checked={prefs[k.key]} onChange={() => changer(k.key)} className="mt-1 h-4 w-4 accent-[#1f4b7f]" />
                      <span>
                        <span className="block text-sm font-semibold">{k.label}</span>
                        <span className="block text-xs text-gray-500">{k.hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
            {!enabled ? (
              <button onClick={activer} disabled={busy} className="w-full rounded-xl bg-[#f97316] px-3 py-2.5 text-sm font-bold text-white hover:bg-[#ea580c] disabled:opacity-50">
                {busy ? "Activation…" : "Activer les notifications"}
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => testPush().then(() => setMsg("Notification de test envoyée.")).catch(() => setMsg("Test impossible."))} className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold hover:bg-gray-50">
                  Tester
                </button>
                <button onClick={couper} disabled={busy} className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50">
                  Désactiver
                </button>
              </div>
            )}
          </>
        )}
        {msg && <p className="text-xs font-medium text-gray-700">{msg}</p>}
        {email && canUseIa(email) && (
          <div className="border-t border-gray-100 pt-3">
            <label className="flex items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-gray-50 cursor-pointer">
              <input
                type="checkbox"
                checked={iaFiches}
                disabled={iaBusy}
                onChange={async (e) => {
                  setIaBusy(true);
                  try {
                    await setIaFiches(e.target.checked, email);
                  } catch {
                    setMsg("Impossible de changer le réglage de l'IA.");
                  } finally {
                    setIaBusy(false);
                  }
                }}
                className="mt-1 h-4 w-4 accent-violet-600"
              />
              <span>
                <span className="block text-sm font-semibold">🤖 Assistant IA dans les fiches</span>
                <span className="block text-xs text-gray-500">
                  Bouton « Analyser et planifier la relance » sous les messages, pour toute la direction. Coupé : les propositions déjà faites par l'IA restent dans les fiches.
                </span>
              </span>
            </label>
          </div>
        )}
    </div>
  );
}
