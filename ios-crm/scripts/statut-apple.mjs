// Lit chez Apple où en est l'appli. Lecture seule : que des GET, rien n'est envoyé ni modifié.
import { createPrivateKey, sign } from "node:crypto";
const { APPLE_ISSUER_ID: iss, APPLE_KEY_ID: kid, APPLE_KEY_P8: p8 } = process.env;
if (!iss || !kid || !p8) throw new Error("Clés Apple absentes.");
if (kid.trim() === "2M85K7T3L3") throw new Error("APPLE_KEY_ID est encore celui de l'ancienne clé, à remplacer.");
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const corps = `${b({ alg: "ES256", kid, typ: "JWT" })}.${b({ iss, iat: now, exp: now + 600, aud: "appstoreconnect-v1" })}`;
const jeton = `${corps}.${sign("sha256", Buffer.from(corps), { key: createPrivateKey(p8), dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
async function lire(chemin) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${chemin}`, { headers: { Authorization: `Bearer ${jeton}` }, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Apple ${r.status} : ${(j.errors ?? []).map((e) => e.detail || e.title).join(" / ")}`);
  return j.data;
}
const essai = async (nom, f) => { try { await f(); } catch (e) { console.log(`${nom} : ${e.message}`); } };
const app = (await lire("apps?filter[bundleId]=fr.ip5energie.crm")).find((a) => a.attributes.bundleId === "fr.ip5energie.crm");
if (!app) throw new Error("Appli introuvable.");
await essai("Versions", async () => {
  for (const { attributes: v } of await lire(`apps/${app.id}/appStoreVersions?limit=5`))
    console.log(`VERSION ${v.versionString} | etat ${v.appVersionState ?? v.appStoreState} | publication ${v.releaseType}`);
});
await essai("Envois", async () => {
  for (const s of await lire(`reviewSubmissions?filter[app]=${app.id}&limit=10`)) {
    console.log(`ENVOI ${s.attributes.submittedDate} | etat ${s.attributes.state}`);
    for (const i of await lire(`reviewSubmissions/${s.id}/items`)) console.log(`  element ${i.attributes.state}`);
  }
});
