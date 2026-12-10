// Lecture seule, ponctuel (10/12) : questions du formulaire Facebook reçues dans les derniers leads (réponses de qualification, sans nom, téléphone ni e-mail).
import admin from "../functions/node_modules/firebase-admin/lib/index.js";
admin.initializeApp();
const db = admin.firestore();
const s = await db.collection("crm_leads").where("source", "==", "formulaire-facebook").orderBy("createdAt", "desc").limit(6).get();
for (const d of s.docs) {
  const x = d.data();
  console.log("LEAD", x.createdAt?.toDate?.().toISOString?.() ?? "", "| CP", (x.postalCode || "").slice(0, 2) + "xxx", "| fields", JSON.stringify(Object.keys(x.fields ?? {})));
  for (const [k, v] of Object.entries(x.details ?? {})) console.log("  Q", JSON.stringify(k), "=>", JSON.stringify(String(v).slice(0, 60)));
}
