// Récupère la configuration Firebase de l'application « CRM IP5 (iPhone) » (jamais gardée dans le dépôt).
// Appels directs à Google, avec une limite de temps : l'outil firebase-tools est resté bloqué 40 min sur un Mac Intel.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createSign } from "node:crypto";
const PROJET = "kachoto-7554c", APPLI = "fr.ip5energie.crm";
const cle = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"));

async function appel(url, options = {}) {
  for (let essai = 1; ; essai++) {
    try {
      const r = await fetch(url, { ...options, signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.json();
      if (r.status < 500 || essai === 3) throw Object.assign(new Error(`Refus de Google (${r.status})`), { fin: true });
    } catch (e) {
      if (e.fin || essai === 3) throw e;
    }
    await new Promise((ok) => setTimeout(ok, 3000));
  }
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const t = Math.floor(Date.now() / 1000);
const corps = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
  iss: cle.client_email,
  scope: "https://www.googleapis.com/auth/firebase.readonly",
  aud: "https://oauth2.googleapis.com/token",
  iat: t,
  exp: t + 600,
})}`;
const { access_token } = await appel("https://oauth2.googleapis.com/token", {
  method: "POST",
  body: new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: `${corps}.${createSign("RSA-SHA256").update(corps).sign(cle.private_key, "base64url")}`,
  }),
});
const base = `https://firebase.googleapis.com/v1beta1/projects/${PROJET}/iosApps`;
const entetes = { headers: { authorization: `Bearer ${access_token}` } };
const appli = ((await appel(`${base}?pageSize=100`, entetes)).apps || []).find((a) => a.bundleId === APPLI);
if (!appli) throw new Error("Application introuvable dans Firebase");
const plist = Buffer.from((await appel(`${base}/${appli.appId}/config`, entetes)).configFileContents, "base64").toString();
if (!/<key>CLIENT_ID<\/key>/.test(plist)) throw new Error("Connexion Google absente de la configuration");
mkdirSync("Config", { recursive: true });
writeFileSync("Config/GoogleService-Info.plist", plist);
console.log("Connexion Google : configurée");
