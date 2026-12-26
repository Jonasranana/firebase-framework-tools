// Ponctuel (26/12) : contrôle en LECTURE SEULE des règles, fonctions et réglages de connexion réellement en vigueur.
// Rien n'est écrit. Le résultat sort chiffré : les journaux de ce dépôt sont publics.
import { createRequire } from "node:module";
import { createHash, createCipheriv, publicEncrypt, randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const PUB = Buffer.from("LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlJQm9qQU5CZ2txaGtpRzl3MEJBUUVGQUFPQ0FZOEFNSUlCaWdLQ0FZRUFwdUpibkVMb2Z2VHl5OGMxaG1VQwpMR2hhOGlyWXprdnpEZjFUajZ0MmE4SUkzL3ZXQm81VEQ2dTNkYzJBODF5NXFJZk5uSXdoSXQxekRYa09HSFd1CnkvN1FJL2h6Z1F4WGZMaFhkcld0RENtR0RxeEhGdllPRUR3dXJ5U1JSNU9SVFQ5NEd5N1lLK0lPa0srVWo2UnEKUTAya0UrT2VRVGY3aGduYUF1MHVaOFFsbTZBeWoycjd3UHRuMENrNGd5UVhQTTh2V281OVFzcjBEUEFtYmVJLwp2RjF1bG5FOE1qRldpRHdvMmJuNkJETUlKcEFad0NtQ0VJcDI5KzEvZU84VlVOY2dpa0k5ejBqYVhKME5QL3pYCjVsZFE4SXBhZDBGeC9rdzJYYlJ0aXZSMytEU3VGY044NWhNNmxvRHdQV0VJcFY2MU5ONkdHZHl3eGZQTU83V3UKZmF4VmRaWWZEN2t5ZzM0QVdjcktnY1dBVGpKSnNUUTg3QXF5WTFBVDNPSGFjTDFicHFHQjhEV0UzNUN1aFlXbAp5VytYM29mby82NHVjNnUwZUQ2ZW5rQ1hSbjd5TjIzcERyN2RWbWd0UTUzcTFwNGpBdWFmbC8yUXRMMkd5WkxJCkdmTkpUb3NWQ05hMjA0KzBCYzYvb3BTbkViZWtObEcyYm1hV1hQSlFlR1UxQWdNQkFBRT0KLS0tLS1FTkQgUFVCTElDIEtFWS0tLS0tCg==", "base64").toString();
const P = process.env.GCLOUD_PROJECT;
const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const c = await auth.getClient();
const out = {};
const lire = async (nom, opts) => {
  try {
    return (await c.request(opts)).data;
  } catch (e) {
    out[`erreur ${nom}`] = `${e.response?.status ?? ""} ${String(e.response?.data?.error?.message ?? e.message).slice(0, 200)}`;
    return null;
  }
};
const R = "https://firebaserules.googleapis.com/v1";
const rel = await lire("releases", { url: `${R}/projects/${P}/releases?pageSize=100` });
const colls = await lire("collections", { url: `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents:listCollectionIds`, method: "POST", data: { pageSize: 300 } });
out.collections = colls?.collectionIds ?? [];
const comptes = {
  anonyme: null,
  demo: { uid: "x-demo", token: { email: "demo@ip5energie.fr", email_verified: false, firebase: { sign_in_provider: "password" } } },
  demoVerifie: { uid: "x-demo", token: { email: "demo@ip5energie.fr", email_verified: true, firebase: { sign_in_provider: "password" } } },
  inconnu: { uid: "x-inconnu", token: { email: "inconnu@exemple.fr", email_verified: true, firebase: { sign_in_provider: "google.com" } } },
  retire: { uid: "x-retire", token: { email: "ancien@exemple.fr", email_verified: true, crm: false } },
  equipe: { uid: "x-equipe", token: { email: "membre@exemple.fr", email_verified: true, crm: true } },
  equipeNonVerifie: { uid: "x-equipe2", token: { email: "membre@exemple.fr", email_verified: false, crm: true } },
};
out.regles = [];
for (const r of rel?.releases ?? []) {
  const rs = await lire(`ruleset ${r.name}`, { url: `${R}/${r.rulesetName}` });
  if (!rs) continue;
  const stockage = /storage/.test(r.name);
  const chemins = stockage
    ? ["crm/leads/x/f.pdf", "crm/rge/x/f.pdf", "crm/x.pdf", "crm/profils/x.jpg", "crm/monday/x.pdf", "autre/x.pdf", "x.pdf"].map((x) => `/b/${r.name.split("/").pop()}/o/${x}`)
    : [...out.collections, "collection_inventee"].flatMap((k) => [`/databases/(default)/documents/${k}/x`, `/databases/(default)/documents/${k}/x/sous/y`]);
  const cas = [];
  for (const [qui, a] of Object.entries(comptes))
    for (const path of chemins)
      for (const method of ["get", "list", "create", "update", "delete"]) {
        const data = { name: "x", texte: "x", email: "x@exemple.fr" };
        const request = { path, method, time: new Date().toISOString(), ...(a ? { auth: a } : {}) };
        if (/create|update/.test(method)) request.resource = stockage ? { size: 10, contentType: "application/pdf", name: path.split("/o/")[1] } : { data };
        cas.push({ qui, path, method, t: { expectation: "DENY", request, resource: stockage ? { size: 10, name: path.split("/o/")[1] } : { data }, expressionReportLevel: "NONE" } });
      }
  const permis = {};
  let testes = 0;
  for (let i = 0; i < cas.length; i += 200) {
    const lot = cas.slice(i, i + 200);
    const d = await lire(`test ${i}`, { url: `${R}/${r.rulesetName}:test`, method: "POST", data: { testSuite: { testCases: lot.map((x) => x.t) } } });
    (d?.testResults ?? []).forEach((x, k) => {
      testes++;
      if (x.state !== "SUCCESS") (permis[lot[k].qui] ??= []).push(`${lot[k].method} ${lot[k].path.replace("/databases/(default)/documents", "")}`);
    });
  }
  out.regles.push({ nom: r.name, maj: r.updateTime, source: rs.source.files.map((f) => f.content).join("\n"), cas: cas.length, testes, permis });
}
const conf = await lire("connexion", { url: `https://identitytoolkit.googleapis.com/admin/v2/projects/${P}/config`, headers: { "x-goog-user-project": P } });
if (conf) out.connexion = { signIn: { ...conf.signIn, hashConfig: undefined, phoneNumber: { enabled: conf.signIn?.phoneNumber?.enabled } }, client: { permissions: conf.client?.permissions }, blocking: conf.blockingFunctions, protection: conf.emailPrivacyConfig, motDePasse: conf.passwordPolicyConfig, type: conf.subtype };
const seau = await lire("seaux", { url: `https://storage.googleapis.com/storage/v1/b?project=${P}` });
out.seauxPublics = [];
for (const b of seau?.items ?? []) {
  const iam = await lire(`iam ${b.name}`, { url: `https://storage.googleapis.com/storage/v1/b/${b.name}/iam` });
  out.seauxPublics.push([b.name, (iam?.bindings ?? []).filter((x) => x.members.some((m) => /^all/.test(m))).map((x) => `${x.role} ${x.members.filter((m) => /^all/.test(m))}`)]);
}
const f = await lire("fonctions", { url: `https://cloudfunctions.googleapis.com/v2/projects/${P}/locations/-/functions?pageSize=300` });
out.fonctions = (f?.functions ?? []).map((x) => ({ nom: x.name.split("/").pop(), lieu: x.name.split("/")[3], maj: x.updateTime, appelable: "deployment-callable" in (x.labels ?? {}), evenement: x.eventTrigger?.eventType, etat: x.state, url: x.serviceConfig?.uri }));
// Le code en ligne est-il celui du dépôt ? Comparaison fichier par fichier, sur une fonction appelable.
const une = (f?.functions ?? []).find((x) => /claimTeamAccess$/.test(x.name));
const src = une?.buildConfig?.source?.storageSource;
if (src) {
  const z = await lire("source", { url: `https://storage.googleapis.com/storage/v1/b/${src.bucket}/o/${encodeURIComponent(src.object)}?alt=media${src.generation ? `&generation=${src.generation}` : ""}`, responseType: "arraybuffer" });
  if (z) {
    const d = mkdtempSync(`${process.env.RUNNER_TEMP}/src-`);
    writeFileSync(`${d}/s.zip`, Buffer.from(z));
    execFileSync("unzip", ["-q", `${d}/s.zip`, "-d", `${d}/c`]);
    const h = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
    out.codeEnLigne = readdirSync(`${d}/c`).filter((n) => /\.js$/.test(n)).map((n) => [n, existsSync(`functions/${n}`) ? (h(`${d}/c/${n}`) === h(`functions/${n}`) ? "identique" : "DIFFÉRENT") : "absent du dépôt"]);
  }
}
// Qui a réellement l'accès au CRM, et combien de comptes existent en tout.
const comptesFb = [];
let page = "";
do {
  const d = await lire("comptes", { url: `https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:batchGet?maxResults=1000${page ? `&nextPageToken=${page}` : ""}`, headers: { "x-goog-user-project": P } });
  comptesFb.push(...(d?.users ?? []));
  page = d?.nextPageToken ?? "";
} while (page);
const avecAcces = (u) => /"crm":true/.test(u.customAttributes ?? "");
out.accesParCompte = comptesFb.filter(avecAcces).map((u) => ({ email: u.email, verifie: !!u.emailVerified, desactive: !!u.disabled, par: (u.providerUserInfo ?? []).map((x) => x.providerId), dernier: u.lastLoginAt && new Date(+u.lastLoginAt).toISOString().slice(0, 10) }));
out.demo = comptesFb.filter((u) => u.email === "demo@ip5energie.fr").map((u) => ({ verifie: !!u.emailVerified, cree: new Date(+u.createdAt).toISOString() }));
const parMois = {};
for (const u of comptesFb) for (const x of u.providerUserInfo?.length ? u.providerUserInfo : [{ providerId: "aucun" }]) { const k = `${new Date(+u.createdAt).toISOString().slice(0, 7)} ${x.providerId}`; parMois[k] = (parMois[k] ?? 0) + 1; }
out.comptes = { total: comptesFb.length, parMois };
const D = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
out.equipe = ((await lire("equipe", { url: `${D}/crm_team?pageSize=100` }))?.documents ?? []).map((d) => ({ email: d.name.split("/").pop(), nom: d.fields?.name?.stringValue, ajoutePar: d.fields?.addedBy?.stringValue }));
out.signaturesGonflage = ((await lire("signatures", { url: `${D}/gonflage_signatures?pageSize=300&mask.fieldPaths=statut` }))?.documents ?? []).length;
const cle = randomBytes(32), iv = randomBytes(12);
const ch = createCipheriv("aes-256-gcm", cle, iv);
const corps = Buffer.concat([ch.update(JSON.stringify(out)), ch.final(), ch.getAuthTag()]);
console.log("DEBUT" + [publicEncrypt(PUB, cle), iv, corps].map((b) => b.toString("base64")).join(".") + "FIN");
