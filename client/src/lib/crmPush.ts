import { ASSISTANT } from "@/lib/assistant";
import { estJonas } from "@/lib/pagesCrm";
import { chargerFonctions } from "@/lib/demo";
import { getEspaceProApp } from "@/lib/espacePro";
import { dansAppliIos, demanderIphone } from "@/lib/appliIos";

// ─────────────────────────────────────────────────────────────────────────
// Notifications du CRM sur cet appareil (appli installée depuis Chrome, ou
// Safari sur iPhone). Le jeton de l'appareil est enregistré côté serveur par
// la fonction crmPushToken (functions/crmPush.js), avec les choix de
// notifications. Le service worker /crm-sw.js les affiche.
// ─────────────────────────────────────────────────────────────────────────
export type PushPrefs = { leads: boolean; mails: boolean; rappels: boolean; messages: boolean; whatsapp: boolean; tags: boolean; planning: boolean; claude: boolean; demande: boolean };
export const DEFAULT_PREFS: PushPrefs = { leads: true, mails: true, rappels: true, messages: true, whatsapp: true, tags: true, planning: true, claude: true, demande: true };
type PushKind = { key: keyof PushPrefs; label: string; hint: string };
/** Les réglages, rangés par groupe (Jonas, 30/12). `jonas` : groupe montré à Jonas seulement, le serveur n'envoie ces notifications qu'à lui. */
export const PUSH_GROUPES: { titre: string; jonas?: boolean; kinds: PushKind[] }[] = [
  {
    titre: "Clients",
    kinds: [
      { key: "leads", label: "Nouveaux leads", hint: "Site et formulaire Facebook" },
      { key: "mails", label: "Mails des clients", hint: "Un client écrit à contact@" },
      { key: "rappels", label: "Rappels", hint: "20 min avant l'heure d'appeler" },
    ],
  },
  {
    titre: "Équipe",
    kinds: [
      { key: "messages", label: "Commentaires", hint: "Chaque message sur une fiche" },
      { key: "whatsapp", label: "WhatsApp envoyés", hint: "Quelqu'un a écrit à un client" },
      { key: "tags", label: "Quand on me cite", hint: "Avec @ dans une discussion" },
    ],
  },
  { titre: "Chantiers", kinds: [{ key: "planning", label: "Planning de demain", hint: "Chaque soir à 19 h" }] },
  { titre: ASSISTANT, kinds: [{ key: "claude", label: `${ASSISTANT} a répondu`, hint: "Sur la fiche d'un client" }] },
  { titre: "Pour vous seul", jonas: true, kinds: [{ key: "demande", label: `Questions pour ${ASSISTANT}`, hint: "Quelqu'un attend une réponse" }] },
];
export const groupesPour = (email: string) => PUSH_GROUPES.filter((g) => !g.jonas || estJonas(email));

const LS_TOKEN = "crm-push-token";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;

export type PushSupport = "ok" | "ios-install" | "unsupported";
export function pushSupport(): PushSupport {
  if (dansAppliIos()) return "ok";
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("Notification" in window)) {
    return isIos() && !isStandalone() ? "ios-install" : "unsupported";
  }
  if (isIos() && !isStandalone()) return "ios-install";
  return "PushManager" in window ? "ok" : "unsupported";
}

async function call(data: Record<string, unknown>) {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  const r = await httpsCallable(getFunctions(app, "europe-west9"), "crmPushToken")(data);
  return r.data as { ok: boolean; registered?: boolean; prefs?: PushPrefs };
}

const savedToken = () => {
  try {
    return localStorage.getItem(LS_TOKEN) || "";
  } catch {
    return "";
  }
};

export async function registerSw() {
  return navigator.serviceWorker.register("/crm-sw.js", { scope: "/" });
}

// État sur cet appareil : activé ou non, et choix enregistrés.
export async function pushStatus(): Promise<{ enabled: boolean; prefs: PushPrefs }> {
  const token = savedToken();
  const permis = dansAppliIos() ? await demanderIphone("notifs-etat").catch(() => "denied") : token ? Notification.permission : "default";
  if (!token || permis !== "granted") return { enabled: false, prefs: DEFAULT_PREFS };
  try {
    const r = await call({ action: "get", token });
    // Appli Apple : le jeton de l'iPhone peut changer ; on enregistre le nouveau sans rien demander.
    if (r.registered && dansAppliIos()) {
      const neuf = await demanderIphone("notifs-activer").catch(() => token);
      if (neuf !== token) await enregistrer(neuf, r.prefs ?? DEFAULT_PREFS, "iPhone (appli Apple)");
    }
    return { enabled: !!r.registered, prefs: { ...DEFAULT_PREFS, ...r.prefs } };
  } catch {
    return { enabled: false, prefs: DEFAULT_PREFS };
  }
}

// Demande l'autorisation, récupère le jeton de l'appareil et l'enregistre.
export async function enablePush(prefs: PushPrefs): Promise<void> {
  if (dansAppliIos()) {
    const token = await demanderIphone("notifs-activer").catch((e) => {
      throw new Error(/refus/.test(String(e?.message ?? e)) ? "refus" : "token");
    });
    return enregistrer(token, prefs, "iPhone (appli Apple)");
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("refus");
  const reg = await registerSw();
  await navigator.serviceWorker.ready;
  const app = await getEspaceProApp();
  const m = await import("firebase/messaging");
  if (!(await m.isSupported())) throw new Error("unsupported");
  const token = await m.getToken(m.getMessaging(app), { serviceWorkerRegistration: reg });
  if (!token) throw new Error("token");
  const device = `${isIos() ? "iPhone" : /android/i.test(navigator.userAgent) ? "Android" : "Ordinateur"}${isStandalone() ? " (appli)" : ""}`;
  await enregistrer(token, prefs, device);
}

async function enregistrer(token: string, prefs: PushPrefs, device: string) {
  const old = savedToken();
  if (old && old !== token) await call({ action: "unregister", token: old }).catch(() => {});
  try {
    localStorage.setItem(LS_TOKEN, token);
  } catch {
    /* non essentiel */
  }
  await call({ action: "register", token, prefs, device });
}

export async function savePushPrefs(prefs: PushPrefs) {
  const token = savedToken();
  if (token) await call({ action: "prefs", token, prefs });
}

export async function disablePush() {
  const token = savedToken();
  if (token) await call({ action: "unregister", token }).catch(() => {});
  try {
    localStorage.removeItem(LS_TOKEN);
  } catch {
    /* non essentiel */
  }
}

export async function testPush() {
  const token = savedToken();
  if (token) await call({ action: "test", token });
}
