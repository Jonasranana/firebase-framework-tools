// Demande de Jonas du 9/12 : « ya que moi qui peux voir et faire ça ».
// Les règles « quand l'étiquette change » (crm_automations) ne sont plus lisibles ni modifiables depuis un navigateur :
// tout passe par la fonction `automatismes` (Jonas seulement) et les fonctions du serveur.
// APPLY=true pour publier ; sinon essai à blanc (affiche l'ancien et le nouveau bloc, rien n'est changé).
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const project = process.env.GCLOUD_PROJECT;
const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const client = await auth.getClient();
const API = "https://firebaserules.googleapis.com/v1";
const rel = await client.request({ url: `${API}/projects/${project}/releases/cloud.firestore` });
const rs = await client.request({ url: `${API}/${rel.data.rulesetName}` });
const files = rs.data.source.files;
const file = files.find((f) => f.content.includes("match /databases/")) ?? files[0];
const c = file.content;
const debut = c.indexOf("match /crm_automations/");
if (debut < 0) { console.error("Bloc crm_automations introuvable : arrêt sans rien changer."); process.exit(1); }
const ligne = c.lastIndexOf("\n", debut) + 1;
let i = c.indexOf("{", debut + "match /crm_automations/".length + 1);
let prof = 0, fin = -1;
for (let k = i; k < c.length; k++) { if (c[k] === "{") prof++; else if (c[k] === "}") { prof--; if (prof === 0) { fin = k + 1; break; } } }
if (fin < 0) { console.error("Fin du bloc introuvable : arrêt."); process.exit(1); }
const ancien = c.slice(ligne, fin);
const retrait = " ".repeat(debut - ligne);
const nouveau = `${retrait}// ⚡ Règles « quand l'étiquette change » : serveur seulement (fonction automatismes, Jonas seulement), 9/12/2026.\n${retrait}match /crm_automations/{id} {\n${retrait}  allow read, write: if false;\n${retrait}}`;
console.log("ANCIEN BLOC :\n" + ancien + "\nNOUVEAU BLOC :\n" + nouveau);
if (c.indexOf("match /crm_automations/", fin) >= 0) { console.error("Deuxième bloc crm_automations : arrêt."); process.exit(1); }
if (String(process.env.APPLY) !== "true") { console.log("Essai à blanc : règles inchangées."); process.exit(0); }
const content = c.slice(0, ligne) + nouveau + c.slice(fin);
const nv = await client.request({ url: `${API}/projects/${project}/rulesets`, method: "POST", data: { source: { files: [{ name: file.name, content }] } } });
await client.request({ url: `${API}/projects/${project}/releases/cloud.firestore`, method: "PATCH", data: { release: { name: `projects/${project}/releases/cloud.firestore`, rulesetName: nv.data.name } } });
const relu = await client.request({ url: `${API}/projects/${project}/releases/cloud.firestore` });
console.log(`Règles publiées : ${relu.data.rulesetName === nv.data.name ? "OK" : "ÉCHEC"}`);
