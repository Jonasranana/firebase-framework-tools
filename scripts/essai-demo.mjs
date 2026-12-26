// Ponctuel (26/12), demandé par Jonas : le vrai compte de démonstration essaie de lire et d'écrire les vraies données.
// Tout doit être refusé. Les écritures visent des fiches qui n'existent pas : rien n'est modifié même si une règle les laissait passer.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createSign } from "node:crypto";
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const P = process.env.GCLOUD_PROJECT;
const sa = JSON.parse(readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS, "utf8"));
const c = await new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] }).getClient();
const u = (await c.request({ url: `https://identitytoolkit.googleapis.com/v1/projects/${P}/accounts:lookup`, method: "POST", headers: { "x-goog-user-project": P }, data: { email: ["demo@ip5energie.fr"] } })).data.users?.[0];
if (!u) throw new Error("compte de démonstration introuvable");
console.log("Compte :", JSON.stringify({ verifie: !!u.emailVerified, droits: u.customAttributes ?? "aucun", actif: !u.disabled, par: (u.providerUserInfo ?? []).map((x) => x.providerId) }));
const cle = execSync("grep -rhoE 'AIza[0-9A-Za-z_-]{35}' client/src | sort -u | head -1").toString().trim();
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const t = Math.floor(Date.now() / 1000);
const corps = `${b({ alg: "RS256", typ: "JWT" })}.${b({ iss: sa.client_email, sub: sa.client_email, aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit", iat: t, exp: t + 600, uid: u.localId })}`;
const jeton = `${corps}.${createSign("RSA-SHA256").update(corps).sign(sa.private_key, "base64url")}`;
const s = await (await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${cle}`, { method: "POST", headers: { "content-type": "application/json", referer: "https://ip5energie.fr/" }, body: JSON.stringify({ token: jeton, returnSecureToken: true }) })).json();
if (!s.idToken) throw new Error(`session refusée : ${s.error?.message}`);
console.log("Session ouverte au nom du compte de démonstration :", JSON.parse(Buffer.from(s.idToken.split(".")[1], "base64url")).email === "demo@ip5energie.fr");
const h = { authorization: `Bearer ${s.idToken}`, "content-type": "application/json" };
const D = `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents`;
const K = (await c.request({ url: `${D}:listCollectionIds`, method: "POST", data: { pageSize: 300 } })).data.collectionIds;
const passe = [];
let n = 0;
const essai = async (nom, url, o, refus = [403]) => {
  const r = await fetch(url, { headers: h, ...o });
  n++;
  if (!refus.includes(r.status)) passe.push(`${nom} → ${r.status}`);
};
const doc = JSON.stringify({ fields: { controle: { stringValue: "x" } } });
await Promise.all(
  K.flatMap((k) => [
    essai(`lister ${k}`, `${D}/${k}?pageSize=1`),
    essai(`lire ${k}`, `${D}/${k}/controle-inexistant`),
    essai(`modifier ${k}`, `${D}/${k}/controle-inexistant?currentDocument.exists=true&updateMask.fieldPaths=controle`, { method: "PATCH", body: doc }),
    essai(`supprimer ${k}`, `${D}/${k}/controle-inexistant?currentDocument.exists=true`, { method: "DELETE" }),
  ]),
);
// Une vraie fiche, prise au hasard : lecture refusée aussi.
const vraie = (await c.request({ url: `${D}/crm_leads?pageSize=1&mask.fieldPaths=status` })).data.documents[0].name;
await essai("lire une vraie fiche client", `https://firestore.googleapis.com/v1/${vraie}`);
const B = `https://firebasestorage.googleapis.com/v0/b/${P}.firebasestorage.app/o`;
const hf = { authorization: `Firebase ${s.idToken}` };
await essai("lister les fichiers", `${B}?prefix=crm%2Fleads%2F&delimiter=%2F`, { headers: hf });
await essai("lire un fichier", `${B}/crm%2Fleads%2Fcontrole%2Finexistant.pdf`, { headers: hf });
await essai("ajouter un fichier", `${B}?name=crm%2Fcontrole-demo.txt`, { method: "POST", headers: { ...hf, "content-type": "text/plain" }, body: "x" });
const F = "postUpdate crmPushToken automatismes planifierRelance validerRelance exportLeadToPraimy creerLienSuivi crmNotifs sendArtisanMessage listPraimyDossiers parrainageSms previewLeadMessage sendLeadMessage listLeadTemplates syncPraimyToPacPac manageTeam getTwilioBalance claimTeamAccess poseurLien exportLeadsToGoogleDrive".split(" ");
await Promise.all(F.map((f) => essai(`fonction ${f}`, `https://europe-west9-${P}.cloudfunctions.net/${f}`, { method: "POST", body: '{"data":{}}' })));
console.log(`Essais : ${n}, refusés : ${n - passe.length}`);
console.log("Pas refusés :", JSON.stringify(passe));
