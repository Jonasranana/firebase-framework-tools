// Déclare l'identifiant fr.ip5energie.crm chez Apple, avec les notifications. Peut être relancé sans risque.
import { createPrivateKey, sign } from "node:crypto";
const { APPLE_ISSUER_ID: iss, APPLE_KEY_ID: kid, APPLE_KEY_P8: p8 } = process.env;
if (!iss || !kid || !p8) throw new Error(`Manque dans GitHub : ${[!iss && "APPLE_ISSUER_ID", !kid && "APPLE_KEY_ID", !p8 && "APPLE_KEY_P8"].filter(Boolean).join(", ")}`);
if (kid.trim() === "2M85K7T3L3") throw new Error("APPLE_KEY_ID est encore celui de l'ancienne clé, à remplacer.");
const ID = "fr.ip5energie.crm";
const b = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const corps = `${b({ alg: "ES256", kid, typ: "JWT" })}.${b({ iss, iat: now, exp: now + 900, aud: "appstoreconnect-v1" })}`;
const jeton = `${corps}.${sign("sha256", Buffer.from(corps), { key: createPrivateKey(p8), dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
async function api(chemin, data) {
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/${chemin}`, {
    method: data ? "POST" : "GET",
    headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
    body: data && JSON.stringify({ data }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Apple ${r.status} : ${(j.errors ?? []).map((e) => e.detail || e.title).join(" / ")}`);
  return j.data;
}
let app = (await api(`bundleIds?filter[identifier]=${ID}`)).find((x) => x.attributes.identifier === ID);
if (!app) app = await api("bundleIds", { type: "bundleIds", attributes: { identifier: ID, name: "CRM IP5", platform: "IOS" } });
const cap = await api(`bundleIds/${app.id}/bundleIdCapabilities`);
if (!cap.some((c) => c.attributes.capabilityType === "PUSH_NOTIFICATIONS"))
  await api("bundleIdCapabilities", { type: "bundleIdCapabilities", attributes: { capabilityType: "PUSH_NOTIFICATIONS" }, relationships: { bundleId: { data: { type: "bundleIds", id: app.id } } } });
const fiche = await api(`apps?filter[bundleId]=${ID}`);
console.log(`Identifiant Apple prêt, notifications activées. Fiche App Store Connect : ${fiche.length ? "créée" : "à créer"}.`);
