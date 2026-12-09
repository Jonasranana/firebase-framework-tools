// ⚡ Automatismes, sur l'émulateur avec les règles de production :
// 1) crm_automatismes fermé à tous les navigateurs (même Jonas : seul le serveur) ;
// 2) la fonction `automatismes` refuse tout autre compte que Jonas, et Jonas peut tout basculer ;
// 3) un choix de Jonas est bien lu par estActif (ce que lisent les tâches programmées).
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8085";
const B = "http://127.0.0.1:8085/v1/projects/demo-ip5/databases/(default)/documents";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jeton = (email) => `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: "https://securetoken.google.com/demo-ip5", aud: "demo-ip5", sub: email, user_id: email, email, email_verified: true, auth_time: 1, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, firebase: { sign_in_provider: "google.com" } })}.`;
const appel = async (qui, methode, chemin, corps) => (await fetch(`${B}/${chemin}`, { method: methode, headers: { "Content-Type": "application/json", ...(qui ? { Authorization: `Bearer ${jeton(qui)}` } : {}) }, body: corps ? JSON.stringify(corps) : undefined })).status;
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp({ projectId: "demo-ip5" });
const db = getFirestore();
const build = require("../automatismes");
class HttpsError extends Error { constructor(c, m) { super(m); this.code = c; } }
const { automatismes } = build({ db, onCall: (_o, f) => f, HttpsError, FieldValue });
const req = (email, data) => ({ auth: email ? { token: { email, email_verified: true } } : undefined, data });
const res = [];
const ok = (cond, txt) => { res.push(`${cond ? "✅" : "❌"} ${txt}`); return cond; };
(async () => {
  await db.doc("crm_automatismes/etat").set({ actif: {} });
  await db.doc("crm_automations/r1").set({ name: "Déjà appelé → Pas éligibles", enabled: true, runs: 0 });
  await db.doc("crm_leads/L1").set({ name: "Test" });
  const comptes = ["jonassitbon8@gmail.com", "alexis.sitbon@gmail.com", "carol.sitbon05@gmail.com", "contact@ip5energie.com", "pirate@exemple.invalid", null];
  for (const qui of comptes) {
    const l = await appel(qui, "GET", "crm_automatismes/etat");
    const e = await appel(qui, "PATCH", "crm_automatismes/etat", { fields: { x: { stringValue: "1" } } });
    ok(l === 403 && e === 403, `navigateur ${qui ?? "non connecté"} sur crm_automatismes : lecture ${l}, écriture ${e}`);
  }
  for (const qui of comptes) {
    const l = await appel(qui, "GET", "crm_automations/r1");
    const e = await appel(qui, "PATCH", "crm_automations/r1?updateMask.fieldPaths=enabled", { fields: { enabled: { booleanValue: true } } });
    res.push(`ℹ️ navigateur ${qui ?? "non connecté"} sur crm_automations (règles « étiquette ») : lecture ${l}, écriture ${e}`);
  }
  ok((await appel("carol.sitbon05@gmail.com", "GET", "crm_leads/L1")) === 200, "témoin : le jeton de test est accepté (l'équipe lit crm_leads)");
  for (const qui of comptes.slice(1)) {
    let refus = false;
    try { await automatismes(req(qui, { action: "liste" })); } catch (e) { refus = e.code === "permission-denied"; }
    ok(refus, `fonction automatismes refusée à ${qui ?? "non connecté"}`);
  }
  let r = await automatismes(req("jonassitbon8@gmail.com", { action: "liste" }));
  ok(r.taches.length === build.LISTE.length && r.regles.length === 1, `Jonas voit ${r.taches.length} automatismes et ${r.regles.length} règle`);
  ok(r.taches.find((t) => t.id === "recyclerNrp").actif === false && r.taches.find((t) => t.id === "smsApresNrp").actif === true, "état de départ = valeur du code (matin de Mebarek coupé, SMS NRP actif)");
  r = await automatismes(req("jonassitbon8@gmail.com", { action: "basculer", id: "smsApresNrp", actif: false }));
  ok(r.taches.find((t) => t.id === "smsApresNrp").actif === false, "Jonas coupe « SMS après 2 NRP »");
  ok((await build.estActif(db, "smsApresNrp", true)) === false, "la tâche lit bien « coupée »");
  r = await automatismes(req("jonassitbon8@gmail.com", { action: "basculer", id: "recyclerNrp", actif: true }));
  ok((await build.estActif(db, "recyclerNrp", false)) === true, "Jonas peut rallumer une tâche coupée dans le code (matin de Mebarek)");
  r = await automatismes(req("jonassitbon8@gmail.com", { action: "basculerRegle", id: "r1", actif: false }));
  ok(r.regles[0].actif === false && (await db.doc("crm_automations/r1").get()).get("enabled") === false, "Jonas coupe une règle « étiquette »");
  // Alarme en pause : l'activer enlève la pause.
  await db.doc("crm_boards/alarme_leads").set({ pauseJusqu: new Date(Date.now() + 5 * 86400000).toISOString(), active: false });
  r = await automatismes(req("jonassitbon8@gmail.com", { action: "liste" }));
  ok(r.taches.find((t) => t.id === "alarmeLeads").actif === false, "alarme en pause affichée « désactivée » avec sa date");
  await automatismes(req("jonassitbon8@gmail.com", { action: "basculer", id: "alarmeLeads", actif: true }));
  ok((await db.doc("crm_boards/alarme_leads").get()).get("pauseJusqu") === undefined, "activer l'alarme enlève la pause");
  // Conversions Meta : même interrupteur que la page Rentabilité Meta, le jeton reste.
  await db.doc("crm_meta_capi_config/reglages").set({ actif: true, token: "jeton-fictif" });
  await automatismes(req("jonassitbon8@gmail.com", { action: "basculer", id: "metaCapi", actif: false }));
  const capi = (await db.doc("crm_meta_capi_config/reglages").get()).data();
  ok(capi.actif === false && capi.token === "jeton-fictif", "conversions Meta coupées, jeton gardé");
  // Tâches de nuit lancées par GitHub : l'interrupteur est lu par scripts/automatisme-actif.mjs.
  const { execFileSync } = require("child_process");
  const fs = require("fs");
  const porte = (id) => {
    const out = require("path").join(require("os").tmpdir(), `gate-${id}`);
    fs.writeFileSync(out, "");
    execFileSync("node", [require("path").join(__dirname, "../../scripts/automatisme-actif.mjs"), id], { env: { ...process.env, GITHUB_EVENT_NAME: "schedule", GITHUB_OUTPUT: out, GCLOUD_PROJECT: "demo-ip5" }, stdio: "pipe" });
    return fs.readFileSync(out, "utf8").trim();
  };
  await automatismes(req("jonassitbon8@gmail.com", { action: "basculer", id: "purgeCorbeille", actif: false }));
  ok(porte("purgeCorbeille") === "actif=false", "vidage de la corbeille désactivé : la tâche de nuit ne tourne pas");
  ok(porte("sauvegardeCrm") === "actif=true", "sauvegarde sans choix : elle tourne");
  console.log(res.join("\n"));
  process.exit(res.some((x) => x.startsWith("❌")) ? 1 : 0);
})();
