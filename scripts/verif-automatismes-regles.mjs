// Ponctuel (9/12) : copie les règles Firestore en vigueur dans un fichier local pour l'émulateur. Rien n'est publié.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const client = await auth.getClient();
const API = "https://firebaserules.googleapis.com/v1";
const rel = await client.request({ url: `${API}/projects/${process.env.GCLOUD_PROJECT}/releases/cloud.firestore` });
const rs = await client.request({ url: `${API}/${rel.data.rulesetName}` });
const file = rs.data.source.files.find((f) => f.content.includes("match /databases/")) ?? rs.data.source.files[0];
writeFileSync(process.argv[2], file.content);
console.log(`Règles en vigueur lues (${file.content.split("\n").length} lignes, mises à jour le ${rel.data.updateTime}).`);
