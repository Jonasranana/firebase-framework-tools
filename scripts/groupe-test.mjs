// Ponctuel (demande de Jonas du 28/12) : groupe « 🧪 Test » à la fin de Pac Pac, avec deux clients de test.
// ECRIRE=oui pour écrire. Nombres seulement dans le journal.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
initializeApp();
const db = getFirestore(), ECRIRE = process.env.ECRIRE === "oui", LOT = "2026-12-28-test";
const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
// Les deux numéros sont déjà affichés sur le site : la ligne WhatsApp et celle de la conseillère.
const ligne = "+" + lire("client/src/pages/site-chrome.tsx").match(/wa\.me\/(33[67]\d{8})/)[1];
const conseillere = "+33" + lire("functions/messageLead.js").match(/0([67](?: \d\d){4})/)[1].replace(/ /g, "");
const GROUPE = { id: "test", title: "🧪 Test", color: "#ff5ac4" };
const FICHES = [["test_1", "Alexis (client test)", ligne], ["test_2", "Carole (client test)", conseillere]];
if (FICHES.some(([, , t]) => !/^\+33[67]\d{8}$/.test(t)) || ligne === conseillere) throw new Error("numéros illisibles");

const ref = db.doc("crm_boards/leads");
const t9 = (v) => String(v ?? "").replace(/\D/g, "").slice(-9);
const groupes = (await ref.get()).get("groups") ?? [];
console.log("GROUPES", groupes.length, "derniers", groupes.slice(-4).map((g) => g.id).join(" "), "couleurs", groupes.map((g) => g.color).join(" "));
const F = (await db.collection("crm_leads").select("phone", "group", "board", "deletedAt", "createdAt", "source").get()).docs;
for (const [id, , tel] of FICHES) {
  const m = F.filter((d) => t9(d.get("phone")) === t9(tel)), a = m.filter((d) => !d.get("deletedAt"));
  console.log("NUMERO", id, "deja", m.length, "dont actives", a.length, a.map((d) => `${d.get("board") || "leads"}/${d.get("group")}`).join(" "));
}
// Mail du lundi : combien de fiches de la semaine du 21 au 27/12 sont de vrais leads ?
const de = Date.UTC(2026, 11, 20, 23), fin = Date.UTC(2026, 11, 27, 23), src = {};
for (const d of F) {
  const c = d.get("createdAt")?.toMillis?.() || Date.parse(d.get("createdAt") || "") || 0;
  if (d.get("deletedAt") || (d.get("board") ?? "leads") !== "leads" || c < de || c >= fin) continue;
  const s = String(d.get("source") || "vide").replace(/-dep-\w+/, "");
  src[s] = (src[s] ?? 0) + 1;
}
console.log("SEMAINE", Object.values(src).reduce((x, y) => x + y, 0), JSON.stringify(src));

if (ECRIRE) {
  await db.runTransaction(async (t) => {
    const g = (await t.get(ref)).get("groups");
    if (!Array.isArray(g) || !g.length) throw new Error("groupes illisibles");
    if (g.some((x) => x.id === GROUPE.id)) return;
    t.set(db.doc(`crm_rangement/${LOT}`), { le: FieldValue.serverTimestamp(), quoi: "groupe Test ajouté à la fin", groupesAvant: g });
    t.update(ref, { groups: [...g, GROUPE], updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation" });
  });
  for (const [id, name, phone] of FICHES) {
    const d = db.doc(`crm_leads/${id}`);
    if ((await d.get()).exists) continue;
    const at = new Date().toISOString();
    await d.create({
      name, phone, email: "", postalCode: "", city: "", type: "PAC", source: "test", projet: "", status: "vide", group: GROUPE.id, board: "leads",
      // « non » : rien ne part chez Meta, même si on essaie l'étiquette « Signé ».
      fields: { vientDeMeta: "non" }, details: {},
      notes: [{ id: `n_${id}`, by: "automation", kind: "statut", at, text: "🧪 Client de test : on peut tout essayer sur cette fiche" }],
      createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(), updatedBy: "automation",
    });
  }
  const g = (await ref.get()).get("groups");
  const relu = await db.getAll(...FICHES.map(([id]) => db.doc(`crm_leads/${id}`)));
  console.log("RELU groupes", g.length, "dernier", g[g.length - 1].id, "fiches", relu.filter((s, i) => s.exists && s.get("phone") === FICHES[i][2] && s.get("group") === "test").length, "sur", FICHES.length);
}
process.exit(0);
