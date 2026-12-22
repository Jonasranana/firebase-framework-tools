// Lecture seule, ponctuel (22/12) : chaque envoi des formulaires Facebook est-il dans le CRM ? (dates et oui/non seulement)
import { createRequire } from "node:module";
const require = createRequire(new URL("../functions/package.json", import.meta.url));
require("firebase-admin/app").initializeApp();
const db = require("firebase-admin/firestore").getFirestore();
const G = "https://graph.facebook.com/v21.0", T = process.env.META_PAGE_TOKEN;
const g = async (p, o) => { const r = await fetch(`${G}/${p}?${new URLSearchParams(o)}`); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(`${r.status} ${j.error?.message ?? ""}`); return j; };
const pages = (await g("me/accounts", { fields: "id,name,access_token", access_token: T })).data ?? [];
const access_token = (pages.find((p) => /ip5/i.test(p.name)) ?? pages[0]).access_token;
const k9 = (s) => String(s ?? "").replace(/\D/g, "").slice(-9);
const fiches = (await db.collection("crm_leads").select("phone", "deletedAt", "group", "source").get()).docs.map((d) => ({ id: d.id, ...d.data() }));
for (const f of ["2233475627519498", "1098684746321721"]) for (const l of (await g(`${f}/leads`, { fields: "id,created_time,field_data", limit: "100", access_token })).data ?? []) {
  if (l.created_time < "2026-11-20") continue;
  const tel = k9(l.field_data.find((x) => /phone|t.l.phone/i.test(x.name))?.values?.[0]);
  const x = fiches.find((d) => d.id === `fb_${l.id}`);
  const memes = tel.length === 9 ? fiches.filter((d) => k9(d.phone) === tel) : [];
  console.log("ENVOI", f.slice(0, 4), l.created_time.slice(0, 16), "fiche:", x ? (x.deletedAt ? "corbeille" : "oui") : "NON", "| fiches au meme numero:", JSON.stringify(memes.filter((d) => d.id !== `fb_${l.id}`).map((d) => [d.source, d.group, !!d.deletedAt])));
}
process.exit(0);
