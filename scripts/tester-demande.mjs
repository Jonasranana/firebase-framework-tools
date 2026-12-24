// Ponctuel, lecture seule : demande à Firebase si les règles en service accepteraient une demande du site
// (simulation du service de règles, aucune écriture, aucune règle affichée).
import { createRequire } from "node:module";
const { google } = createRequire(new URL("../functions/package.json", import.meta.url))("googleapis");
const project = process.env.GCLOUD_PROJECT;
const client = await new google.auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] }).getClient();
const API = "https://firebaserules.googleapis.com/v1";
const rel = await client.request({ url: `${API}/projects/${project}/releases/cloud.firestore` });
const rs = await client.request({ url: `${API}/${rel.data.rulesetName}` });
const now = new Date().toISOString();
const base = { housingType: "Maison", ownerStatus: "Propriétaire", surface: 100, currentHeating: "Gaz", department: "33 - Gironde", address: "", postalCode: "33000", city: "", dpe: "", householdSize: "2", incomeBracket: "Bleu", projectTiming: "Dès que possible", projectType: "Pompe à chaleur", phone: "0600000000", email: "", consent: true, source: "landing-pac-meta", sessionId: "abc", mondaySynced: false };
const cas = {
  "prénom et nom (comme avant)": { name: "Test Fictif", simulationResult: "Bleu H1 — 0 € de reste à charge annoncé" },
  "prénom seul": { name: "Test", simulationResult: "Bleu H1 — 0 € de reste à charge annoncé" },
  "prénom de 2 lettres": { name: "Jo", simulationResult: "Bleu H1 — 0 € de reste à charge annoncé" },
  "électrique, radiateurs": { name: "Test", currentHeating: "Electrique", simulationResult: "Cas à étudier (appartement ou chauffage hors fioul/gaz) · Radiateurs à eau : ne sait pas" },
  "sans téléphone (témoin)": { name: "Test", phone: "" },
};
const cles = Object.keys(cas);
const testCases = cles.map((k) => ({ expectation: "ALLOW", request: { auth: null, method: "create", path: "/databases/(default)/documents/ip5_leads/essai", time: now, resource: { data: { ...base, ...cas[k], createdAt: now } } } }));
const r = await client.request({ url: `${API}/projects/${project}:test`, method: "POST", data: { source: rs.data.source, testSuite: { testCases } } });
if (r.data.issues?.length) console.log("Remarques sur les règles :", r.data.issues.length);
(r.data.testResults ?? []).forEach((t, i) => console.log(cles[i], "→", t.state === "SUCCESS" ? "ACCEPTÉE" : "refusée"));
