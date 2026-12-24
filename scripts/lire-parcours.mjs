// Lecture seule, ponctuel : compteurs anonymes de visites (site_entonnoir). Nombres seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/index.js", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp({ projectId: "kachoto-7554c" });
const s = await getFirestore().collection("site_entonnoir").get();
const docs = s.docs.filter((d) => d.id >= "2026-12-09").sort((a, b) => a.id.localeCompare(b.id));
for (const d of docs) console.log("JOUR", d.id, JSON.stringify(d.data()));
