// Lecture seule, ponctuel (22/12) : couleur des étiquettes « Nouveau lead » / « RDV » de Pac Pac.
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
initializeApp({ credential: applicationDefault() });
const d = (await getFirestore().doc("crm_boards/leads_columns").get()).data();
const vu = (o, p = "") => {
  if (!o || typeof o !== "object") return;
  const t = String(o.label ?? o.title ?? "");
  if (/nouveau lead|rdv|rendez|rappel/i.test(t) || /nouveau_lead/.test(String(o.key ?? "") + p)) console.log("COULEUR", p, JSON.stringify({ key: o.key, label: o.label ?? o.title, hex: o.hex ?? o.color }));
  for (const [k, v] of Object.entries(o)) vu(v, `${p}/${k}`);
};
vu(d); console.log("FIN");
