// Ponctuel (26/12), accord de Jonas : règle Firestore resserrée, création de comptes fermée, espace client fermé. Retiré après usage.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const P = process.env.GCLOUD_PROJECT;
const c = await new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] }).getClient();
const h = { "x-goog-user-project": P };
const R = "https://firebaserules.googleapis.com/v1";
const etape = async (nom, f) => {
  try {
    console.log(`${nom} : ${await f()}`);
  } catch (e) {
    process.exitCode = 1;
    console.log(`${nom} : ÉCHEC ${e.response?.status ?? ""} ${String(e.response?.data?.error?.message ?? e.message).slice(0, 160)}`);
  }
};
const enVigueur = async () => {
  const rel = (await c.request({ url: `${R}/projects/${P}/releases/cloud.firestore` })).data;
  return (await c.request({ url: `${R}/${rel.rulesetName}` })).data.source.files;
};
await etape("Règle", async () => {
  const files = await enVigueur();
  const avant = "    match /gonflage_signatures/{token} {\n      allow read: if true;\n";
  const apres = "    match /gonflage_signatures/{token} {\n      allow get: if true;\n      allow list: if isTeam();\n";
  const f = files.find((x) => x.content.includes("match /databases/"));
  if (f.content.includes(apres)) return "déjà faite";
  if (f.content.split(avant).length !== 2) throw new Error("texte attendu introuvable, rien changé");
  const source = { files: files.map((x) => ({ name: x.name, content: x === f ? x.content.replace(avant, apres) : x.content })) };
  const rs = (await c.request({ url: `${R}/projects/${P}/rulesets`, method: "POST", data: { source } })).data;
  await c.request({ url: `${R}/projects/${P}/releases/cloud.firestore`, method: "PATCH", data: { release: { name: `projects/${P}/releases/cloud.firestore`, rulesetName: rs.name } } });
  const relu = (await enVigueur()).find((x) => x.content.includes("match /databases/")).content;
  return relu === f.content.replace(avant, apres) ? "publiée et relue" : "publiée, relecture DIFFÉRENTE";
});
await etape("Création de comptes", async () => {
  const url = `https://identitytoolkit.googleapis.com/admin/v2/projects/${P}/config`;
  await c.request({ url: `${url}?updateMask=client.permissions.disabledUserSignup`, method: "PATCH", headers: h, data: { client: { permissions: { disabledUserSignup: true } } } });
  return (await c.request({ url, headers: h })).data.client?.permissions?.disabledUserSignup === true ? "fermée et relue" : "NON fermée";
});
await etape("Espace client", async () => {
  const url = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents/crm_settings/client_space`;
  await c.request({ url: `${url}?updateMask.fieldPaths=enabled&currentDocument.exists=true`, method: "PATCH", data: { fields: { enabled: { booleanValue: false } } } });
  return (await c.request({ url })).data.fields.enabled.booleanValue === false ? "fermé et relu" : "NON fermé";
});
