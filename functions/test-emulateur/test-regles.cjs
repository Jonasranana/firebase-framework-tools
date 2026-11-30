// Droits Firestore (règles de production chargées dans l'émulateur), appels REST comme le ferait le navigateur.
const B = "http://127.0.0.1:8085/v1/projects/demo-ip5/databases/(default)/documents";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jeton = (email) => `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: "https://securetoken.google.com/demo-ip5", aud: "demo-ip5", sub: email, user_id: email, email, email_verified: true, auth_time: 1, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600, firebase: { sign_in_provider: "google.com" } })}.`;
const res = [];
const appel = async (qui, methode, chemin, corps) => {
  const h = { "Content-Type": "application/json", ...(qui ? { Authorization: `Bearer ${jeton(qui)}` } : {}) };
  const r = await fetch(`${B}/${chemin}`, { method: methode, headers: h, body: corps ? JSON.stringify(corps) : undefined });
  return r.status;
};
(async () => {
  // Données de départ écrites en administrateur (contourne les règles).
  const adm = { "Content-Type": "application/json", Authorization: "Bearer owner" };
  for (const p of ["crm_meta_alertes/fb_1", "crm_meta_capi_envoyes/x_lead/destinations/111111", "crm_suivi/AbCdEfGhJkLmNpQrStUvWxYz", "crm_leads/L1"]) {
    const [col, ...rest] = p.split("/"); const parent = p.split("/").slice(0, -1).join("/"); const id = p.split("/").pop();
    await fetch(`${B}/${parent}?documentId=${id}`, { method: "POST", headers: adm, body: JSON.stringify({ fields: { status: { stringValue: "pending" } } }) });
  }
  const champs = { fields: { status: { stringValue: "sent" } } };
  const cas = [
    ["équipe (Jonas)", "jonassitbon8@gmail.com"],
    ["inconnu connecté", "pirate@exemple.invalid"],
    ["non connecté", null],
  ];
  for (const [nom, qui] of cas) {
    for (const p of ["crm_meta_alertes/fb_1", "crm_meta_capi_envoyes/x_lead/destinations/111111", "crm_suivi/AbCdEfGhJkLmNpQrStUvWxYz"]) {
      const lire = await appel(qui, "GET", p);
      const ecrire = await appel(qui, "PATCH", p, champs);
      const creer = await appel(qui, "POST", p.split("/").slice(0, -1).join("/") + "?documentId=nouveau", champs);
      res.push(`${lire === 403 && ecrire === 403 && creer === 403 ? "✅" : "❌"} ${nom} sur ${p.split("/")[0]}${p.includes("destinations") ? "/…/destinations" : ""} : lecture ${lire}, modification ${ecrire}, création ${creer}`);
    }
  }
  const temoin = await appel("jonassitbon8@gmail.com", "GET", "crm_leads/L1");
  res.push(`${temoin === 200 ? "✅" : "❌"} témoin : l'équipe lit bien crm_leads (${temoin}) — le jeton de test est accepté`);
  console.log(res.join("\n"));
})();
