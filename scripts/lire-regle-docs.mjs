// Lecture seule, ponctuel (15/12) : règles Firestore et Storage en vigueur pour crm_documents et crm/leads.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { google } = require("googleapis");
const project = process.env.GCLOUD_PROJECT;
const auth = new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] });
const client = await auth.getClient();
const API = "https://firebaserules.googleapis.com/v1";
for (const rel of ["cloud.firestore", "firebase.storage/kachoto-7554c.appspot.com", "firebase.storage/kachoto-7554c.firebasestorage.app"]) {
  try {
    const r = await client.request({ url: `${API}/projects/${project}/releases/${rel}` });
    const rs = await client.request({ url: `${API}/${r.data.rulesetName}` });
    const txt = rs.data.source.files.map((f) => f.content).join("\n");
    const lignes = txt.split("\n");
    console.log("=== " + rel);
    lignes.forEach((l, i) => { if (/crm_documents|crm\/leads|leads\/\{|function isTeam|function isCrm/.test(l)) console.log("REGLE " + lignes.slice(i, i + 8).join(" ⏎ ")); });
  } catch (e) { console.log("=== " + rel + " : " + (e.response?.status || e.message)); }
}
