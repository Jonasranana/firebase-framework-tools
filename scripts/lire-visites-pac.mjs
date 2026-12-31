// Lecture seule, ponctuel : d'où viennent les visites de /pac ? Nombres seulement (ni adresse IP, ni nom).
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const req = createRequire(new URL("../functions/package.json", import.meta.url));
const { GoogleAuth } = req("google-auth-library");
const P = process.env.GCLOUD_PROJECT;
const c = await new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] }).getClient();
const jours = (a, b) => { const o = []; for (let d = new Date(a + "T12:00Z"); d <= new Date(b + "T12:00Z"); d.setUTCDate(d.getUTCDate() + 1)) o.push(d.toISOString().slice(0, 10)); return o; };
// 1) Compteur du site
for (const j of jours("2026-12-14", "2026-12-31")) {
  const r = await c.request({ url: `https://firestore.googleapis.com/v1/projects/${P}/databases/(default)/documents/site_entonnoir/${j}`, validateStatus: () => true });
  const f = r.data?.fields ?? {};
  for (const [s, v] of Object.entries(f)) {
    if (s === "ab_titre") { console.log("AB", j, JSON.stringify(Object.fromEntries(Object.entries(v.mapValue.fields).map(([k, x]) => [k, Object.fromEntries(Object.entries(x.mapValue.fields).map(([a, n]) => [a, +n.integerValue]))])))); continue; }
    if (/^landing-pac|simulateur/.test(s)) console.log("CPT", j, s, Object.entries(v.mapValue?.fields ?? {}).map(([k, n]) => `${k}=${n.integerValue}`).join(" "));
  }
}
// 2) Journal des appels du compteur : type de navigateur, par jour
const lignes = [];
for (const j of jours("2026-12-14", "2026-12-31")) {
  let t;
  do {
    const r = await c.request({ url: "https://logging.googleapis.com/v2/entries:list", method: "POST", validateStatus: () => true, data: { resourceNames: [`projects/${P}`], pageSize: 1000, pageToken: t, filter: `resource.type="cloud_run_revision" AND resource.labels.service_name="compteretape" AND httpRequest.requestMethod="POST" AND timestamp>="${j}T00:00:00+01:00" AND timestamp<="${j}T23:59:59.999+01:00"` } });
    if (r.status !== 200) { console.log("JOURNAL refusé", r.status); break; }
    for (const e of r.data.entries ?? []) { const h = e.httpRequest; lignes.push({ j, t: +new Date(e.timestamp), ua: h.userAgent ?? "", ip: createHash("sha256").update((h.remoteIp ?? "") + "|" + (h.userAgent ?? "")).digest("hex"), ipSeule: createHash("sha256").update(h.remoteIp ?? "").digest("hex"), v6: /:/.test(h.remoteIp ?? "") }); }
    t = r.data.nextPageToken;
  } while (t);
}
console.log("JOURNAL lignes", lignes.length);
const genre = (u) => /Headless/i.test(u) ? "robot-headless" : /bot|crawl|spider|facebookexternal|meta-external|Lighthouse|python|curl|node/i.test(u) ? "robot" : /FBAN|FBAV|FB_IAB/.test(u) ? (/Instagram/.test(u) ? "appli-insta" : "appli-fb") : /Instagram/.test(u) ? "appli-insta" : /Mobile|Android|iPhone/.test(u) ? "tel-navigateur" : /iPad/.test(u) ? "ipad" : "ordinateur";
lignes.sort((a, b) => a.t - b.t);
// visite = même appareil, moins de 30 min d'écart
const ouvertes = new Map(), visites = [];
for (const l of lignes) { const v = ouvertes.get(l.ip); if (v && l.t - v.fin < 18e5) { v.n++; v.fin = l.t; } else { const x = { j: l.j, g: genre(l.ua), n: 1, deb: l.t, fin: l.t, ip: l.ip, ipSeule: l.ipSeule, h: new Date(l.t + 36e5).getUTCHours() }; ouvertes.set(l.ip, x); visites.push(x); } }
for (const j of jours("2026-12-14", "2026-12-31")) {
  const V = visites.filter((v) => v.j === j); const o = {};
  for (const v of V) { const g = (o[v.g] ??= { visites: 0, seules: 0, appels: 0 }); g.visites++; g.appels += v.n; if (v.n === 1) g.seules++; }
  const parIp = {}; for (const v of V) parIp[v.ipSeule] = (parIp[v.ipSeule] ?? 0) + 1;
  console.log("JOUR", j, "appareils", new Set(V.map((v) => v.ip)).size, "reviennent", Object.values(parIp).filter((n) => n >= 3).length, "max/adresse", Math.max(0, ...Object.values(parIp)), JSON.stringify(o));
}
const per = { avant: ["2026-12-17", "2026-12-23"], apres: ["2026-12-25", "2026-12-30"] };
for (const [k, [a, b]] of Object.entries(per)) {
  const V = visites.filter((v) => v.j >= a && v.j <= b && !v.g.startsWith("robot")); const H = Array(24).fill(0); V.forEach((v) => H[v.h]++);
  console.log("HEURES", k, H.join(","));
  const D = {}; V.forEach((v) => { const d = v.n === 1 ? "1 seul appel" : (v.fin - v.deb) < 1e4 ? "<10s" : (v.fin - v.deb) < 6e4 ? "<1min" : "+"; D[d] = (D[d] ?? 0) + 1; });
  console.log("DUREE", k, JSON.stringify(D));
}
for (const [k, [a, b]] of Object.entries(per)) {
  const V = visites.filter((v) => v.j >= a && v.j <= b && !v.g.startsWith("robot")); const o = {};
  for (const v of V) { const x = (o[v.g] ??= { visites: 0, repondent: 0, vont_au_bout: 0 }); x.visites++; if (v.n >= 4) x.repondent++; if (v.n >= 12) x.vont_au_bout++; }
  console.log("GENRE", k, JSON.stringify(o));
}
console.log("FINI");
