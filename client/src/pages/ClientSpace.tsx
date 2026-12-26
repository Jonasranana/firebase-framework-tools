import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Camera, Check, CheckCircle2, ChevronLeft, FileText, Loader2, Lock, Mail, Minus, Phone, Plus, ShieldCheck, Smartphone, Sparkles, Upload } from "lucide-react";
import { CreneauAppel, PageLayout } from "./ip5-sections";
import { getEspaceProApp } from "@/lib/espacePro";
import IsometricHouseIllustration from "@/components/IsometricHouseIllustration";
import { IsometricIncomeIllustration, type ProfilAides } from "@/components/IsometricStepScenes";

// ─────────────────────────────────────────────────────────────────────────
// Espace client (/mon-espace), demande de Jonas du 21/12 : le client se connecte
// (Google, code par SMS ou e-mail + mot de passe), est accueilli par son prénom,
// voit son projet étape par étape et dépose son avis d'imposition pour découvrir
// son profil d'aides. Le serveur (functions/espaceClient.js) retrouve sa fiche :
// lien personnel du mail de bienvenue (?d=<jeton>), sinon e-mail vérifié ou téléphone.
// Fermé tant que crm_settings/client_space n'est pas activé.
// ─────────────────────────────────────────────────────────────────────────

type Etape = { cle: string; titre: string; texte: string; etat: "fait" | "en_cours" | "a_venir"; date?: string };
type Profil = { cle: ProfilAides; nom: string; couleur: string; libelle: string };
type Vue = {
  prenom: string;
  surface: number;
  codePostal: string;
  foyer: number | null;
  avis: { recu: boolean; le?: string; profil: Profil | null };
  creneau?: string;
  appelFait?: boolean;
  etapes: Etape[];
  manque?: { nom: boolean; tel: boolean };
  lienSuivi?: string;
};

// Lien de suivi du dossier (partenaire) : dès qu'il existe, il s'affiche en grand.
function LienSuiviCarte({ lien }: { lien: string }) {
  return (
    <div className="rounded-3xl bg-gradient-to-br from-[#0f2a47] to-[#2b5a8f] p-5 sm:p-7 text-white shadow-[0_8px_30px_-12px_rgba(15,42,71,0.35)]">
      <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Nouveau</p>
      <h2 className="text-xl sm:text-2xl font-extrabold mt-1">Votre lien de suivi est prêt</h2>
      <p className="text-blue-100 text-sm mt-1 mb-4">Suivez votre dossier en direct, étape par étape, jusqu'à la pose de votre pompe à chaleur.</p>
      <a href={lien} target="_blank" rel="noopener noreferrer" className={`${BOUTON_ORANGE} w-full sm:w-auto`}>
        Suivre mon dossier <ArrowRight size={18} />
      </a>
    </div>
  );
}

// Le client choisit lui-même le moment de l'appel de Carole (utile le soir et le week-end) :
// même grille de créneaux que le mail de bienvenue, le rappel se programme dans Pac Pac.
function ChoixAppel({ vue, surChoix }: { vue: Vue; surChoix: (libelle: string) => void }) {
  const [jeton, setJeton] = useState<string | null>(null);
  useEffect(() => {
    if (vue.creneau || vue.appelFait) return;
    appeler("rdv")
      .then((r) => setJeton(r?.jeton ?? null))
      .catch(() => setJeton(null));
  }, [vue.creneau, vue.appelFait]);
  if (vue.appelFait) return null;
  if (vue.creneau)
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5 dark:bg-emerald-950/30 dark:border-emerald-900">
        <p className="font-bold text-emerald-800 dark:text-emerald-300">📅 Carole vous appelle {vue.creneau.charAt(0).toLowerCase() + vue.creneau.slice(1)}.</p>
        <p className="mt-1 text-sm text-emerald-700 dark:text-emerald-400">Pensez à décrocher : l'appel peut venir d'un numéro inconnu.</p>
      </div>
    );
  if (!jeton) return null;
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:bg-slate-900 dark:border-slate-800">
      <p className="text-lg font-extrabold text-[#0f2a47] dark:text-white">Quand Carole peut-elle vous appeler ?</p>
      <p className="mt-1 mb-4 text-sm text-slate-600 dark:text-slate-400">Choisissez le jour et l'heure qui vous arrangent : 5 minutes suffisent pour préparer votre pré-visite gratuite.</p>
      <CreneauAppel jeton={jeton} onChoisi={surChoix} />
    </div>
  );
}

const CLE_JETON = "ip5-espace-jeton";
const lireJeton = () => {
  try {
    const d = new URLSearchParams(window.location.search).get("d") ?? "";
    if (/^[A-Za-z0-9]{24}$/.test(d)) {
      localStorage.setItem(CLE_JETON, d);
      return d;
    }
    return localStorage.getItem(CLE_JETON) ?? "";
  } catch {
    return "";
  }
};
const ymd = (iso?: string) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

const PHRASE_PROFIL: Record<ProfilAides, string> = {
  bleu: "Vous faites partie des foyers qui reçoivent les aides les plus élevées. Carole vous donne le montant exact lors de son appel*.",
  jaune: "Vous faites partie des foyers qui reçoivent des aides très élevées. Carole vous donne le montant exact lors de son appel*.",
  violet: "Vous avez droit à des aides importantes. Carole vous donne le montant exact lors de son appel*.",
  rose: "Vous avez droit à la prime énergie (CEE). Carole vous donne le montant exact lors de son appel*.",
};

async function appeler(action: string, data: Record<string, unknown> = {}) {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await import("firebase/functions");
  const r: any = await httpsCallable(getFunctions(app, "europe-west9"), "espaceClient", { timeout: 120000 })({ action, jeton: lireJeton(), ...data });
  return r.data as { ouvert: boolean; vue?: Vue | null; profil?: Profil | null; jeton?: string | null };
}

// Photo réduite à 2 000 px en JPEG (un avis photographié pèse souvent 5 à 10 Mo).
async function preparerFichier(f: File): Promise<{ type: string; b64: string }> {
  const enB64 = (b: Blob) =>
    new Promise<string>((ok, ko) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(",")[1] ?? "");
      r.onerror = () => ko(r.error);
      r.readAsDataURL(b);
    });
  if (f.type === "application/pdf") return { type: f.type, b64: await enB64(f) };
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    if (blob) return { type: "image/jpeg", b64: await enB64(blob) };
  } catch {
    /* format non lu par le navigateur (HEIC…) : envoyé tel quel */
  }
  return { type: f.type || "image/jpeg", b64: await enB64(f) };
}

const CARTE = "bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_8px_30px_-12px_rgba(15,42,71,0.18)]";
const CHAMP = "w-full px-4 py-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 focus:border-[#2b5a8f] focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-900/40 outline-none text-gray-900 dark:text-white placeholder-slate-400 transition";
const BOUTON_ORANGE = "inline-flex items-center justify-center gap-2 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold rounded-full px-6 py-3.5 shadow-lg shadow-orange-500/25 transition disabled:opacity-60";

// ── Connexion ────────────────────────────────────────────────────────────
function Connexion({ auth }: { auth: { a: any; inst: any } }) {
  const [mode, setMode] = useState<"choix" | "sms" | "email">("choix");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [tel, setTel] = useState("");
  const [code, setCode] = useState("");
  const [confirmation, setConfirmation] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [nouveau, setNouveau] = useState(true);
  const captcha = useRef<any>(null);
  const avecLien = !!lireJeton();

  const erreur = (e: any) => {
    const c = String(e?.code ?? "");
    setMsg(
      c.includes("invalid-credential") || c.includes("wrong-password") ? "E-mail ou mot de passe incorrect."
        : c.includes("email-already-in-use") ? "Un compte existe déjà avec cet e-mail : choisissez « J'ai déjà un compte »."
        : c.includes("weak-password") ? "Mot de passe trop court (8 caractères minimum)."
        : c.includes("invalid-phone") ? "Numéro de téléphone invalide."
        : c.includes("invalid-verification-code") ? "Code incorrect, vérifiez le SMS."
        : c.includes("too-many-requests") ? "Trop d'essais, patientez quelques minutes."
        : c.includes("popup-closed") ? ""
        : c.includes("operation-not-allowed") ? "Ce mode de connexion n'est pas encore activé. Essayez un autre moyen ou appelez-nous."
        : "La connexion n'a pas abouti. Réessayez ou appelez-nous au 06 95 92 04 09.",
    );
  };
  const lancer = async (f: () => Promise<void>) => {
    setBusy(true);
    setMsg("");
    try {
      await f();
    } catch (e) {
      erreur(e);
    } finally {
      setBusy(false);
    }
  };

  const google = () =>
    lancer(async () => {
      const p = new auth.a.GoogleAuthProvider();
      p.setCustomParameters({ prompt: "select_account" });
      await auth.a.signInWithPopup(auth.inst, p);
    });

  const envoyerSms = () =>
    lancer(async () => {
      const chiffres = tel.replace(/\D/g, "");
      const e164 = chiffres.startsWith("33") ? `+${chiffres}` : chiffres.startsWith("0") ? `+33${chiffres.slice(1)}` : `+33${chiffres}`;
      if (!/^\+33[1-9]\d{8}$/.test(e164)) throw { code: "invalid-phone" };
      if (!captcha.current) captcha.current = new auth.a.RecaptchaVerifier(auth.inst, "ip5-captcha", { size: "invisible" });
      setConfirmation(await auth.a.signInWithPhoneNumber(auth.inst, e164, captcha.current));
    });
  const validerCode = () => lancer(async () => void (await confirmation.confirm(code.trim())));

  const parEmail = () =>
    lancer(async () => {
      if (nouveau) {
        const c = await auth.a.createUserWithEmailAndPassword(auth.inst, email.trim(), mdp);
        await auth.a.sendEmailVerification(c.user).catch(() => {});
      } else await auth.a.signInWithEmailAndPassword(auth.inst, email.trim(), mdp);
    });

  return (
    <div className="max-w-md mx-auto">
      <div className={`${CARTE} overflow-hidden`}>
        <div className="bg-gradient-to-br from-[#0f2a47] via-[#173a5e] to-[#2b5a8f] px-6 pt-7 pb-6 text-white">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/10 rounded-full px-3 py-1 mb-3">
            <Lock size={12} /> Espace client sécurisé
          </p>
          <h1 className="text-2xl font-extrabold leading-tight">{avecLien ? "Votre espace projet vous attend" : "Créez votre espace projet"}</h1>
          <p className="text-blue-100 text-sm mt-2">En 30 secondes, gratuit. Suivez votre projet de pompe à chaleur étape par étape et faites avancer votre dossier d'aides.</p>
        </div>
        <div className="p-6 space-y-3">
          {mode === "choix" && (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-300 text-center pb-1">Première visite ou déjà inscrit : choisissez simplement comment vous connecter.</p>
              <button disabled={busy} onClick={google} className="w-full flex items-center justify-center gap-3 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 rounded-xl py-3.5 font-semibold text-slate-800 dark:text-white bg-white dark:bg-slate-800 transition">
                <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
                  <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
                  <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                  <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                  <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
                </svg>
                Continuer avec Google
              </button>
              <button disabled={busy} onClick={() => setMode("sms")} className="w-full flex items-center justify-center gap-3 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 rounded-xl py-3.5 font-semibold text-slate-800 dark:text-white bg-white dark:bg-slate-800 transition">
                <Smartphone size={19} className="text-[#2b5a8f]" /> Recevoir un code par SMS
              </button>
              <button disabled={busy} onClick={() => setMode("email")} className="w-full flex items-center justify-center gap-3 border-2 border-slate-200 dark:border-slate-700 hover:border-slate-300 rounded-xl py-3.5 font-semibold text-slate-800 dark:text-white bg-white dark:bg-slate-800 transition">
                <Mail size={19} className="text-[#2b5a8f]" /> Avec mon e-mail
              </button>
            </>
          )}

          {mode === "sms" && (
            <>
              <button onClick={() => { setMode("choix"); setConfirmation(null); setMsg(""); }} className="inline-flex items-center gap-1 text-sm text-slate-500 font-semibold"><ChevronLeft size={16} /> Retour</button>
              {!confirmation ? (
                <>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Votre numéro de portable</label>
                  <input type="tel" inputMode="tel" autoComplete="tel" placeholder="06 12 34 56 78" value={tel} onChange={(e) => setTel(e.target.value)} className={CHAMP} />
                  <button disabled={busy || tel.replace(/\D/g, "").length < 9} onClick={envoyerSms} className={`${BOUTON_ORANGE} w-full`}>
                    {busy ? <Loader2 size={18} className="animate-spin" /> : <>Recevoir mon code <ArrowRight size={18} /></>}
                  </button>
                </>
              ) : (
                <>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">Code reçu par SMS</label>
                  <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className={`${CHAMP} text-center text-2xl tracking-[0.5em] font-bold`} />
                  <button disabled={busy || code.length !== 6} onClick={validerCode} className={`${BOUTON_ORANGE} w-full`}>
                    {busy ? <Loader2 size={18} className="animate-spin" /> : <>Me connecter <ArrowRight size={18} /></>}
                  </button>
                </>
              )}
            </>
          )}

          {mode === "email" && (
            <form onSubmit={(e) => { e.preventDefault(); parEmail(); }} className="space-y-3">
              <button type="button" onClick={() => { setMode("choix"); setMsg(""); }} className="inline-flex items-center gap-1 text-sm text-slate-500 font-semibold"><ChevronLeft size={16} /> Retour</button>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-semibold">
                <button type="button" onClick={() => setNouveau(true)} className={`rounded-lg py-2 ${nouveau ? "bg-white dark:bg-slate-700 shadow text-[#0f2a47] dark:text-white" : "text-slate-500"}`}>Première visite</button>
                <button type="button" onClick={() => setNouveau(false)} className={`rounded-lg py-2 ${!nouveau ? "bg-white dark:bg-slate-700 shadow text-[#0f2a47] dark:text-white" : "text-slate-500"}`}>J'ai déjà un compte</button>
              </div>
              <input type="email" required autoComplete="email" placeholder="Votre e-mail" value={email} onChange={(e) => setEmail(e.target.value)} className={CHAMP} />
              <input type="password" required minLength={8} autoComplete={nouveau ? "new-password" : "current-password"} placeholder={nouveau ? "Choisissez un mot de passe (8 caractères)" : "Votre mot de passe"} value={mdp} onChange={(e) => setMdp(e.target.value)} className={CHAMP} />
              <button disabled={busy} className={`${BOUTON_ORANGE} w-full`}>
                {busy ? <Loader2 size={18} className="animate-spin" /> : <>{nouveau ? "Créer mon espace" : "Me connecter"} <ArrowRight size={18} /></>}
              </button>
              {!nouveau && (
                <button type="button" onClick={() => lancer(async () => { await auth.a.sendPasswordResetEmail(auth.inst, email.trim()); setMsg("C'est envoyé : regardez vos e-mails pour choisir un nouveau mot de passe."); })} className="w-full text-sm text-[#2b5a8f] font-semibold">
                  Mot de passe oublié ?
                </button>
              )}
            </form>
          )}
          {msg && <p className="text-sm text-center text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 rounded-xl px-3 py-2.5">{msg}</p>}
          <div id="ip5-captcha" />
        </div>
      </div>
      <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500 mt-4">
        <ShieldCheck size={14} /> Vos informations restent chez IP5 Énergie et ne servent qu'à votre dossier.
      </p>
    </div>
  );
}

// ── Coordonnées manquantes (espace créé sans demande sur le site) ─────────
function Coordonnees({ vue, surOk }: { vue: Vue; surOk: (v: Vue) => void }) {
  const [nom, setNom] = useState("");
  const [tel, setTel] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const m = vue.manque!;
  const pret = (!m.nom || nom.trim().length >= 2) && (!m.tel || tel.replace(/\D/g, "").length >= 9);
  const envoyer = async () => {
    setBusy(true);
    setMsg("");
    try {
      const r = await appeler("coordonnees", { nom: nom.trim(), tel: tel.trim() });
      if (r.vue) surOk(r.vue);
    } catch {
      setMsg("Vérifiez votre numéro (ex. : 06 12 34 56 78) et réessayez.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${CARTE} p-5 sm:p-7`}>
      <p className="text-xs font-bold uppercase tracking-wider text-[#f97316] mb-1">Pour commencer</p>
      <h2 className="text-xl font-extrabold text-[#0f2a47] dark:text-white">Comment Carole peut-elle vous joindre ?</h2>
      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-4">Votre conseillère vous appelle 5 minutes pour préparer votre pré-visite gratuite.</p>
      <div className="grid sm:grid-cols-2 gap-3">
        {m.nom && <input autoComplete="name" placeholder="Prénom et nom" value={nom} onChange={(e) => setNom(e.target.value)} className={CHAMP} />}
        {m.tel && <input type="tel" inputMode="tel" autoComplete="tel" placeholder="Votre téléphone" value={tel} onChange={(e) => setTel(e.target.value)} className={CHAMP} />}
      </div>
      {msg && <p className="text-sm text-red-600 mt-2">{msg}</p>}
      <button disabled={!pret || busy} onClick={envoyer} className={`${BOUTON_ORANGE} w-full mt-4`}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <>Enregistrer <ArrowRight size={18} /></>}
      </button>
    </div>
  );
}

// ── Avis d'imposition ────────────────────────────────────────────────────
function DepotAvis({ vue, surRecu }: { vue: Vue; surRecu: (v: Vue, p: Profil | null) => void }) {
  const [fichier, setFichier] = useState<File | null>(null);
  const [rfr, setRfr] = useState("");
  const [foyer, setFoyer] = useState(vue.foyer ?? 2);
  const [cp, setCp] = useState(vue.codePostal ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const pret = !!fichier && rfr.replace(/\D/g, "").length >= 1 && /^(\d{5}|2[AB]\d{3})$/i.test(cp.trim());

  const envoyer = async () => {
    if (!fichier) return;
    setBusy(true);
    setMsg("");
    try {
      const f = await preparerFichier(fichier);
      if (f.b64.length > 11_000_000) throw new Error("Fichier trop lourd (8 Mo au plus).");
      const r = await appeler("avis", { ...f, rfr: rfr.replace(/\D/g, ""), foyer, codePostal: cp.trim().toUpperCase() });
      if (r.vue) surRecu(r.vue, r.profil ?? null);
    } catch (e: any) {
      setMsg(e?.message?.includes("lourd") ? e.message : "L'envoi n'a pas abouti. Vérifiez votre connexion et réessayez.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${CARTE} p-5 sm:p-7`}>
      <div className="flex items-center gap-4">
        <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#f59e0b] to-[#f97316] text-white flex items-center justify-center shrink-0 shadow-lg shadow-orange-500/25"><FileText size={28} /></span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-[#f97316]">Étape 1 · à faire maintenant</p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#0f2a47] dark:text-white leading-tight">Envoyez votre avis d'imposition</h2>
          <p className="text-sm text-slate-500 mt-0.5">2 minutes, depuis votre téléphone. Une photo suffit.</p>
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-3 mt-4">
        {[
          ["💶", "Il fixe vos aides", "Votre revenu fiscal de référence décide de votre profil d'aides (Bleu, Jaune, Violet ou Rose)."],
          ["⚡", "Il fait gagner du temps", "Avec lui, nous montons votre dossier d'aides sans attendre."],
          ["🔒", "Il reste chez nous", "Il ne sert qu'à votre dossier et n'est jamais partagé ailleurs."],
        ].map(([i, t, d]) => (
          <div key={t} className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4">
            <p className="text-xl">{i}</p>
            <p className="font-bold text-[#0f2a47] dark:text-white mt-1">{t}</p>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{d}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        <div>
          <p className="font-semibold text-slate-800 dark:text-slate-100 mb-2">1. La première page de votre dernier avis</p>
          <input ref={inputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />
          <button type="button" onClick={() => inputRef.current?.click()} className={`w-full rounded-2xl border-2 border-dashed px-4 py-5 flex items-center gap-4 text-left transition ${fichier ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-300 dark:border-slate-600 hover:border-[#2b5a8f] bg-white dark:bg-slate-900"}`}>
            <span className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${fichier ? "bg-emerald-500 text-white" : "bg-blue-50 dark:bg-slate-800 text-[#2b5a8f]"}`}>
              {fichier ? <Check size={24} /> : <Camera size={24} />}
            </span>
            <span className="min-w-0">
              <span className="block font-bold text-[#0f2a47] dark:text-white truncate">{fichier ? fichier.name : "Prendre une photo ou choisir un PDF"}</span>
              <span className="block text-sm text-slate-500">{fichier ? "Touchez pour changer de fichier" : "Photo bien nette, à plat, toute la page visible"}</span>
            </span>
          </button>
        </div>

        <div>
          <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">2. Votre revenu fiscal de référence</p>
          <p className="text-sm text-slate-500 mb-2">Sur la première page, dans le cadre « Vos références », ligne « Revenu fiscal de référence ».</p>
          <div className="relative">
            <input inputMode="numeric" placeholder="Ex. : 24 500" value={rfr} onChange={(e) => setRfr(e.target.value.replace(/[^\d\s]/g, ""))} className={`${CHAMP} pr-10 text-lg font-semibold`} />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 font-semibold">€</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mb-2">3. Personnes au foyer</p>
            <div className="flex items-center justify-between rounded-xl border-2 border-slate-200 dark:border-slate-700 px-2 py-1.5">
              <button type="button" aria-label="Une de moins" onClick={() => setFoyer((n) => Math.max(1, n - 1))} className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center"><Minus size={18} /></button>
              <span className="text-xl font-extrabold text-[#0f2a47] dark:text-white">{foyer}</span>
              <button type="button" aria-label="Une de plus" onClick={() => setFoyer((n) => Math.min(12, n + 1))} className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center"><Plus size={18} /></button>
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100 mb-2">4. Code postal</p>
            <input inputMode="numeric" maxLength={5} placeholder="Ex. : 33000" value={cp} onChange={(e) => setCp(e.target.value)} className={CHAMP} />
          </div>
        </div>

        {msg && <p className="text-sm text-red-600">{msg}</p>}
        <button disabled={!pret || busy} onClick={envoyer} className={`${BOUTON_ORANGE} w-full text-base`}>
          {busy ? <><Loader2 size={18} className="animate-spin" /> Envoi en cours…</> : <><Upload size={18} /> Envoyer et voir mon profil d'aides</>}
        </button>
      </div>
    </div>
  );
}

// ── Résultat après l'envoi ───────────────────────────────────────────────
function ProfilRecu({ vue, profil, frais }: { vue: Vue; profil: Profil | null; frais: boolean }) {
  const [montre, setMontre] = useState<ProfilAides | null>(frais ? null : profil?.cle ?? null);
  useEffect(() => {
    if (!frais) return;
    const t = setTimeout(() => setMontre(profil?.cle ?? null), 450);
    try {
      navigator.vibrate?.([12, 40, 20]);
    } catch {
      /* rien */
    }
    return () => clearTimeout(t);
  }, [frais, profil?.cle]);
  return (
    <div className={`${CARTE} overflow-hidden`}>
      <div className="px-5 sm:px-7 pt-6 text-center">
        <span className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-sm font-bold rounded-full px-3 py-1">
          <CheckCircle2 size={16} /> {frais ? "C'est bien reçu !" : "Avis d'imposition reçu"}
        </span>
        <h2 className="text-2xl font-extrabold text-[#0f2a47] dark:text-white mt-3">
          {profil ? <>Vous êtes dans le profil <span style={{ color: profil.couleur }}>{profil.nom}</span></> : "Merci, nous avons votre document"}
        </h2>
        {profil && <p className="text-slate-500 mt-1">Foyer aux {profil.libelle}</p>}
      </div>
      <div className="h-[150px] sm:h-[180px] mt-2">
        <IsometricIncomeIllustration activeProfile={montre} surface={vue.surface} />
      </div>
      <div className="px-5 sm:px-7 pb-6">
        {profil && <p className="text-[15px] text-slate-700 dark:text-slate-200 text-center max-w-lg mx-auto">{PHRASE_PROFIL[profil.cle]}</p>}
        <p className="text-xs text-slate-400 text-center mt-3">* D'après le revenu fiscal indiqué ; Carole le vérifie sur votre document. Montant exact selon votre logement et les aides en vigueur.</p>
      </div>
    </div>
  );
}

// ── Parcours ─────────────────────────────────────────────────────────────
function Parcours({ etapes }: { etapes: Etape[] }) {
  return (
    <div className={`${CARTE} p-5 sm:p-7`}>
      <h2 className="text-lg font-extrabold text-[#0f2a47] dark:text-white mb-1">Comment se passe la suite</h2>
      <p className="text-sm text-slate-500 mb-5">Nous nous occupons de tout, de A à Z. Vous suivez chaque étape ici.</p>
      <ol className="relative">
        {etapes.map((e, i) => (
          <li key={e.cle} className="flex gap-4 pb-5 last:pb-0 relative">
            {i < etapes.length - 1 && <span className={`absolute left-[15px] top-8 bottom-0 w-0.5 ${e.etat === "fait" ? "bg-emerald-400" : "bg-slate-200 dark:bg-slate-700"}`} />}
            <span className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${e.etat === "fait" ? "bg-emerald-500 text-white" : e.etat === "en_cours" ? "bg-[#f97316] text-white ring-4 ring-orange-100 dark:ring-orange-900/40" : "bg-slate-100 dark:bg-slate-800 text-slate-400"}`}>
              {e.etat === "fait" ? <Check size={16} /> : i + 1}
            </span>
            <div className={`pt-1 ${e.etat === "a_venir" ? "opacity-60" : ""}`}>
              <p className="font-bold text-[#0f2a47] dark:text-white">
                {e.titre}
                {e.etat === "en_cours" && <span className="ml-2 text-[11px] font-bold uppercase tracking-wide text-[#f97316]">En cours</span>}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300">{e.texte}</p>
              {e.date && <p className="text-sm font-semibold text-[#173a5e] dark:text-blue-300 mt-0.5">Date prévue : {ymd(e.date)}</p>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Carole() {
  return (
    <div className={`${CARTE} p-5 sm:p-6 flex items-center gap-4`}>
      <span className="w-14 h-14 rounded-full bg-gradient-to-br from-[#173a5e] to-[#2b5a8f] text-white flex items-center justify-center text-xl font-extrabold shrink-0">C</span>
      <div className="min-w-0">
        <p className="font-extrabold text-[#0f2a47] dark:text-white">Carole, votre conseillère</p>
        <p className="text-sm text-slate-600 dark:text-slate-300">Une question ? Appelez Carole au{" "}
          <a href="tel:+33695920409" className="font-bold text-[#173a5e] dark:text-blue-300 whitespace-nowrap">06 95 92 04 09</a>.
        </p>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────
export default function ClientSpace() {
  const [auth, setAuth] = useState<{ a: any; inst: any } | null>(null);
  const [user, setUser] = useState<any>(undefined);
  const [etat, setEtat] = useState<"charge" | "ferme" | "introuvable" | "ok" | "erreur">("charge");
  const [vue, setVue] = useState<Vue | null>(null);
  const [frais, setFrais] = useState(false);

  useEffect(() => {
    lireJeton();
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex, nofollow";
    document.head.appendChild(m);
    let stop = () => {};
    (async () => {
      const app = await getEspaceProApp();
      const a = await import("firebase/auth");
      const inst = a.getAuth(app);
      inst.languageCode = "fr";
      setAuth({ a, inst });
      stop = a.onAuthStateChanged(inst, (u: any) => setUser(u ?? null));
    })();
    return () => {
      m.remove();
      stop();
    };
  }, []);

  useEffect(() => {
    if (user === undefined) return;
    setEtat("charge");
    if (!user) {
      // Pas connecté : le serveur dit seulement si l'espace est fermé (ouvert, il répond « connectez-vous »).
      appeler("voir").then((r) => setEtat(r.ouvert ? "ok" : "ferme")).catch(() => setEtat("ok"));
      return;
    }
    appeler("voir")
      .then((r) => {
        if (!r.ouvert) return setEtat("ferme");
        if (!r.vue) return setEtat("introuvable");
        setVue(r.vue);
        setEtat("ok");
      })
      .catch(() => setEtat("erreur"));
  }, [user]);

  const avancement = useMemo(() => (vue ? vue.etapes.filter((e) => e.etat === "fait").length / vue.etapes.length : 0), [vue]);
  const sortir = () => auth?.a.signOut(auth.inst);

  return (
    <PageLayout title="Mon espace client — IP5 Énergie">
      <div className="min-h-screen bg-gradient-to-b from-[#eef4fa] to-slate-50 dark:from-slate-950 dark:to-slate-950 pt-28 lg:pt-36 pb-16 px-4">
        {(user === undefined || etat === "charge") && (
          <div className="flex justify-center py-24"><Loader2 className="animate-spin text-[#2b5a8f]" size={32} /></div>
        )}
        {user === null && etat === "ok" && auth && <Connexion auth={auth} />}

        {user !== undefined && etat !== "charge" && etat !== "ok" && (
          <div className={`${CARTE} max-w-md mx-auto p-7 text-center space-y-3`}>
            <Sparkles className="mx-auto text-[#f97316]" />
            <p className="font-extrabold text-lg text-[#0f2a47] dark:text-white">
              {etat === "ferme" ? "L'espace client est fermé pour le moment" : etat === "introuvable" ? "Nous ne trouvons pas encore votre dossier" : "Un petit souci de connexion"}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {etat === "introuvable"
                ? "Réessayez dans un instant. Si le problème continue, appelez Carole au 06 95 92 04 09."
                : etat === "ferme"
                  ? "Carole, votre conseillère, suit votre dossier : appelez-la au 06 95 92 04 09, ou envoyez votre avis d'imposition à contact@ip5energie.com."
                  : "Réessayez dans un instant ou appelez-nous au 06 95 92 04 09."}
            </p>
            {user && !user.emailVerified && user.email && etat === "introuvable" && (
              <p className="text-xs text-slate-500">Pensez à valider votre adresse avec le lien reçu par e-mail, puis rechargez la page.</p>
            )}
            {user && <button onClick={sortir} className="text-sm text-slate-500 underline">Utiliser un autre compte</button>}
          </div>
        )}

        {user && etat === "ok" && vue && (
          <div className="max-w-[1500px] mx-auto lg:px-6">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <p className="text-sm font-semibold text-[#2b5a8f] dark:text-blue-300">Votre espace IP5 Énergie</p>
                <h1 className="text-[28px] sm:text-4xl font-extrabold text-[#0f2a47] dark:text-white leading-tight">
                  Bonjour{vue.prenom ? ` ${vue.prenom}` : ""} 👋
                </h1>
                <p className="text-slate-600 dark:text-slate-300 mt-1">Voici où en est votre projet de pompe à chaleur.</p>
              </div>
              <button onClick={sortir} className="hidden sm:inline text-sm text-slate-500 hover:text-slate-700 underline shrink-0">Se déconnecter</button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-5 items-start">
              <div className="space-y-5 min-w-0">
                <div className={`${CARTE} overflow-hidden`}>
                  <div className="h-[150px] sm:h-[190px] bg-gradient-to-b from-[#eaf2fb] to-white dark:from-slate-800 dark:to-slate-900">
                    <IsometricHouseIllustration surface={vue.surface} compact />
                  </div>
                  <div className="px-5 sm:px-7 pb-5">
                    <div className="flex items-center justify-between text-sm font-semibold mb-2">
                      <span className="text-[#0f2a47] dark:text-white">Avancement de votre projet</span>
                      <span className="text-[#f97316]">{Math.round(avancement * 100)} %</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-[#f97316] transition-[width] duration-700" style={{ width: `${Math.max(8, avancement * 100)}%` }} />
                    </div>
                  </div>
                </div>
                <div className="lg:hidden">
                  <ChoixAppel vue={vue} surChoix={(c) => setVue({ ...vue, creneau: c })} />
                </div>
                {vue.lienSuivi && <LienSuiviCarte lien={vue.lienSuivi} />}
                {vue.manque && (vue.manque.nom || vue.manque.tel) && <Coordonnees vue={vue} surOk={setVue} />}
                {vue.avis.recu ? (
                  <ProfilRecu vue={vue} profil={vue.avis.profil} frais={frais} />
                ) : (
                  <DepotAvis vue={vue} surRecu={(v) => { setVue(v); setFrais(true); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
                )}
              </div>
              <div className="space-y-5 min-w-0 lg:sticky lg:top-28">
                <div className="hidden lg:block">
                  <ChoixAppel vue={vue} surChoix={(c) => setVue({ ...vue, creneau: c })} />
                </div>
                <Parcours etapes={vue.etapes} />
                <Carole />
                <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                  <FileText size={14} /> Pose par un artisan RGE QualiPAC · aides déduites de votre devis
                </div>
                <button onClick={sortir} className="sm:hidden w-full text-sm text-slate-500 underline">Se déconnecter</button>
              </div>
            </div>
            <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400 mt-8"><Phone size={12} /> IP5 Conseils (IP5 Énergie) · 45 rue de Maubeuge, 75009 Paris</p>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
