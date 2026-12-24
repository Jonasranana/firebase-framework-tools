// Ponctuel, lecture seule : ce que les règles en service exigent pour le nom et le résultat affiché d'une demande du site.
// Aucune écriture ; seules les lignes de ces deux champs sont affichées.
import { createRequire } from "node:module";
const { google } = createRequire(new URL("../functions/package.json", import.meta.url))("googleapis");
const project = process.env.GCLOUD_PROJECT;
const client = await new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] }).getClient();
const API = "https://firebaserules.googleapis.com/v1";
const rel = await client.request({ url: `${API}/projects/${project}/releases/cloud.firestore` });
const rs = await client.request({ url: `${API}/${rel.data.rulesetName}` });
const t = rs.data.source.files.map((f) => f.content).join("\n");
const d = t.indexOf("match /ip5_leads/");
const bloc = t.slice(d, t.indexOf("match /", d + 10));
const fonctions = [...new Set([...bloc.matchAll(/\b([a-zA-Z_]\w*)\(/g)].map((m) => m[1]))].map((n) => { const k = t.indexOf(`function ${n}(`); return k < 0 ? "" : t.slice(k, t.indexOf("\n    }", k) + 6); }).join("\n");
const lignes = (bloc + "\n" + fonctions).split("\n").map((l) => l.trim()).filter((l) => /\bname\b|simulationResult|hasOnly|allow create/.test(l));
console.log("bloc trouvé →", d >= 0, "· lignes →", lignes.length);
lignes.forEach((l) => console.log("→", l.slice(0, 160)));
