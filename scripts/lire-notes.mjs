// Lecture seule, ponctuel (22/12) : note des leads Facebook avant / après. Nombres et intitulés de questions seulement.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const av = require("../functions/_ancienneNote.js").noteLead, ap = require("../functions/prioritesJour.js").noteLead;
initializeApp({ credential: applicationDefault() });
const fs = (await getFirestore().collection("crm_leads").get()).docs.map((x) => x.data());
const c = (n) => (n == null ? "aucune" : n >= 70 ? "vert" : n >= 45 ? "orange" : "rouge");
const compte = (a) => JSON.stringify(a.reduce((o, x) => ((o[x] = (o[x] ?? 0) + 1), o), {}));
const fb = fs.filter((l) => l.details?.["Formulaire Meta"]), autres = fs.filter((l) => !l.details?.["Formulaire Meta"]);
console.log("NOTE fiches", fs.length, "facebook", fb.length, "source facebook sans marque", autres.filter((l) => /facebook/i.test(l.source ?? "") ).length);
console.log("NOTE avant", compte(fb.map((l) => c(av(l)))), "apres", compte(fb.map((l) => c(ap(l)))));
console.log("NOTE valeurs avant", compte(fb.map((l) => av(l))), "apres", compte(fb.map((l) => ap(l))));
console.log("NOTE autres fiches changees", autres.filter((l) => av(l) !== ap(l)).length);
const q = {}; for (const l of fb) for (const k of Object.keys(l.details)) q[k] = (q[k] ?? 0) + 1;
console.log("NOTE questions", JSON.stringify(q));
const rep = {}; for (const l of fb) for (const [k, v] of Object.entries(l.details)) if (/logement|projet|chauff|principale/i.test(k)) { const z = k.slice(0, 40) + " => " + v; rep[z] = (rep[z] ?? 0) + 1; }
console.log("NOTE reponses", JSON.stringify(rep));
