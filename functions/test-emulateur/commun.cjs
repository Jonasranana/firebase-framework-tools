// Environnement de test : Firestore émulé (règles de production), Meta et Gmail simulés. Aucun appel réel.
const { createRequire } = require("node:module");
const ROOT = process.env.IP5_ROOT || require("node:path").resolve(__dirname, "../..");
const req = createRequire(ROOT + "/functions/package.json");
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8085";
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || "demo-ip5";
process.env.FIREBASE_CONFIG = JSON.stringify({ projectId: process.env.GCLOUD_PROJECT });
for (const k of ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "META_VERIFY_TOKEN", "META_PAGE_TOKEN", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER", "MONDAY_API_TOKEN", "GEMINI_API_KEY", "OPENAI_API_KEY", "PRAIMY_API_KEY"]) process.env[k] = process.env[k] || "test-" + k;
process.env.GMAIL_SENDER_EMAIL = "boite-test@exemple.invalid";
process.env.META_APP_SECRET = "secret-test";

// Gmail simulé : boîte de test en mémoire, pannes programmables.
const gmail = { boite: [], pannes: 0, crashApresEnvoi: 0, listes: 0, delai: 0 };
const fauxGoogle = {
  auth: { OAuth2: class { setCredentials() {} }, GoogleAuth: class { async getClient() { return {}; } } },
  gmail: () => ({
    users: {
      messages: {
        send: async ({ requestBody }) => {
          if (gmail.delai) await new Promise((r) => setTimeout(r, gmail.delai));
          if (gmail.pannes > 0) { gmail.pannes--; throw new Error("Gmail indisponible (simulé)"); }
          const raw = Buffer.from(String(requestBody.raw).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
          // Contenu décodé (les parties MIME en base64 sont décodées, comme Gmail le fait pour la recherche).
          const parties = raw.split(/\r?\n\r?\n/).map((b) => (/^[A-Za-z0-9+/=\r\n]+$/.test(b.trim()) && b.trim().length > 20 ? Buffer.from(b.replace(/\s/g, ""), "base64").toString("utf8") : b));
          gmail.boite.push(raw + "\n" + parties.join("\n"));
          if (gmail.crashApresEnvoi > 0) { gmail.crashApresEnvoi--; const e = new Error("Coupure du serveur juste après l'acceptation par Gmail (simulée)"); e.crash = true; throw e; }
          return { data: { id: "m" + gmail.boite.length, threadId: "t" + gmail.boite.length } };
        },
        list: async ({ q }) => {
          gmail.listes++;
          const ref = (/"([^"]+)"/.exec(q) || [])[1];
          return { data: { messages: gmail.boite.filter((m) => ref && m.includes(ref)).map((_, i) => ({ id: "m" + i })) } };
        },
      },
      threads: { get: async () => ({ data: {} }) },
    },
  }),
  sheets: () => ({}), drive: () => ({}),
};
const gp = req.resolve("googleapis");
require.cache[gp] = { id: gp, filename: gp, loaded: true, exports: { google: fauxGoogle } };

// Meta simulé : réponse par destination (pixel / ensemble) programmable.
const meta = { appels: [], reponses: {}, leads: {} };
const vraiFetch = globalThis.fetch;
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url);
  if (/^http:\/\/127\.0\.0\.1/.test(u)) return vraiFetch(url, opt);
  if (/graph\.facebook\.com\/v[\d.]+\/(\d+)\/events/.test(u)) {
    const pixel = /\/(\d+)\/events/.exec(u)[1];
    const body = JSON.parse(opt.body);
    meta.appels.push({ pixel, event_id: body.data[0].event_id, event_name: body.data[0].event_name, value: body.data[0].custom_data?.value, event_time: body.data[0].event_time });
    const r = (meta.reponses[pixel] || []).shift() || { status: 200, body: { events_received: 1, fbtrace_id: "x" } };
    if (r.reseau) throw new Error("ECONNRESET (simulé)");
    return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => JSON.stringify(r.body) };
  }
  if (/graph\.facebook\.com\/[^/]+\/(\d+)\?/.test(u) || /graph\.facebook\.com\/(?:v[\d.]+\/)?\d+\?access_token/.test(u)) {
    const id = /\/(\d+)\?/.exec(u)[1];
    const l = meta.leads[id];
    return { ok: !!l, status: l ? 200 : 404, json: async () => l || { error: { message: "inconnu" } }, text: async () => JSON.stringify(l || {}) };
  }
  throw new Error("Appel réseau non prévu dans le test : " + u);
};
const admin = req("firebase-admin");
module.exports = { req, gmail, meta, ROOT, admin };
