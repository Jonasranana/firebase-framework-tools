// Lecture seule : règles Firestore en vigueur (pour les tester dans l'émulateur). Rien n'est publié.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const client = await auth.getClient();
const API = "https://firebaserules.googleapis.com/v1";
const rel = await client.request({ url: `${API}/projects/${process.env.GCLOUD_PROJECT}/releases/cloud.firestore` });
const rs = await client.request({ url: `${API}/${rel.data.rulesetName}` });
console.log("RULESET", rel.data.rulesetName, rel.data.updateTime);
for (const f of rs.data.source.files) console.log(`=====FICHIER ${f.name}=====\n${f.content}\n=====FIN=====`);
