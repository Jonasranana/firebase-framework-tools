// Doublures du serveur pour la démonstration : aucun appel réseau, aucun mail, aucun SMS.
import { COMPTE_DEMO } from "@/lib/demo";
import { ajouterNote } from "./base";
import { EQUIPE, NOTIFS } from "./clients";

let equipe = EQUIPE.map((x) => ({ ...x }));
let notifs = NOTIFS();
let reglages: any = null;

const REPONSES: Record<string, (d: any) => any> = {
  manageTeam: (d) => {
    if (d?.action === "update-profile") equipe = equipe.map((x) => (x.email === (d.email || COMPTE_DEMO) ? { ...x, ...d } : x));
    return { members: equipe };
  },
  crmNotifs: (d) => {
    if (d?.action === "read") notifs = notifs.map((n) => (n.id === d.id ? { ...n, read: true } : n));
    if (d?.action === "readAll") notifs = notifs.map((n) => ({ ...n, read: true }));
    return { items: notifs, unread: notifs.filter((n) => !n.read).length };
  },
  crmPushToken: (d) => {
    if (d?.prefs) reglages = d.prefs;
    if (d?.action === "unregister") reglages = null;
    return { ok: true, registered: !!reglages, ...(reglages ? { prefs: reglages } : {}) };
  },
  postUpdate: async (d) => {
    if (d?.kind === "lead") await ajouterNote(d.id, { text: d.text, by: COMPTE_DEMO, kind: "note" });
    return { ok: true };
  },
  demanderClaude: async (d) => {
    await ajouterNote(d.leadId, { by: COMPTE_DEMO, kind: "claude", text: d.question });
    return { ok: true };
  },
  sendLeadMessage: async (d) => {
    await ajouterNote(d.leadId, { by: COMPTE_DEMO, kind: "message", text: d.channel === "sms" ? `💬 SMS envoyé (démonstration) : ${d.text ?? ""}` : `✉️ Mail envoyé (démonstration) : ${d.subject ?? ""}` });
    return { ok: true };
  },
  listLeadTemplates: () => ({ templates: [{ key: "Relance", subject: "Votre projet de pompe à chaleur", sms: "Bonjour, ici IP5 Énergie. Quand pouvons-nous vous rappeler ?" }] }),
  getTwilioBalance: () => ({ balance: 20, currency: "EUR" }),
  parrainageSms: () => ({ ok: true, solde: { montant: 20, devise: "EUR", prixSms: 0.08 } }),
  listPraimyDossiers: () => ({ items: [] }),
  automatismes: () => ({ taches: [], regles: [], idees: [], peutModifier: false }),
};

export const fonctions = {
  getFunctions: () => ({}),
  httpsCallable: (_f: unknown, nom: string) => async (d: unknown) => {
    await new Promise((r) => setTimeout(r, 150));
    const f = REPONSES[nom];
    if (!f) throw new Error("Pas disponible dans la démonstration.");
    return { data: await f(d) };
  },
};

const fichiersMemoire = new Map<string, { blob: Blob; url: string }>();
const poser = (r: { path: string }, blob: Blob) => void fichiersMemoire.set(r.path, { blob, url: blob.type === "application/pdf" ? "/demo/document.pdf" : URL.createObjectURL(blob) });
export const fichiers = {
  getStorage: () => ({}),
  ref: (_s: unknown, path: string) => ({ path }),
  uploadBytes: async (r: { path: string }, b: Blob) => poser(r, b),
  uploadBytesResumable: (r: { path: string }, b: Blob) => ({
    on: (_e: string, suivi: (s: any) => void, _ko: unknown, fini: () => void) =>
      setTimeout(() => {
        poser(r, b);
        suivi({ bytesTransferred: b.size, totalBytes: b.size });
        fini();
      }, 300),
  }),
  getMetadata: async (r: { path: string }) => ({ size: fichiersMemoire.get(r.path)?.blob.size ?? 0 }),
  getDownloadURL: async (r: { path: string }) => fichiersMemoire.get(r.path)?.url ?? "",
};
