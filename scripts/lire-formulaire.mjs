// Lecture seule, ponctuel (22/12) : réglages du formulaire Facebook et dates des envois (aucune réponse ni donnée de client).
const G = "https://graph.facebook.com/v21.0", T = process.env.META_PAGE_TOKEN;
const g = async (p, o) => { const r = await fetch(`${G}/${p}?${new URLSearchParams(o)}`); const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(`${r.status} ${j.error?.message ?? ""}`); return j; };
const essai = async (nom, f) => { try { await f(); } catch (e) { console.log("KO", nom, e.message); } };
const pages = (await g("me/accounts", { fields: "id,name,access_token", access_token: T })).data ?? [];
const page = pages.find((p) => /ip5/i.test(p.name)) ?? pages[0];
const access_token = page.access_token;
await essai("abonnement", async () => { const a = (await g(`${page.id}/subscribed_apps`, { access_token })).data ?? []; console.log("ABONNEMENT", JSON.stringify(a.map((x) => x.subscribed_fields))); });
const forms = (await g(`${page.id}/leadgen_forms`, { fields: "id,name,status,leads_count,created_time", limit: "50", access_token })).data ?? [];
for (const f of forms) console.log("FORM", f.id, f.status, f.leads_count, f.created_time, f.name);
const id = "1098684746321721";
for (const champ of ["status", "locale", "is_optimized_for_quality", "block_display_for_non_targeted_viewer", "allow_organic_lead", "organic_leads_count", "expired_leads_count", "questions", "context_card", "thank_you_page", "privacy_policy_url", "follow_up_action_url", "legal_content", "question_page_custom_headline"])
  await essai(champ, async () => { const j = await g(id, { fields: champ, access_token }); console.log("CHAMP", champ, JSON.stringify(j[champ] ?? null).slice(0, 2500)); });
await essai("envois", async () => { const l = (await g(`${id}/leads`, { fields: "created_time", limit: "100", access_token })).data ?? []; console.log("ENVOIS", JSON.stringify(l.map((x) => x.created_time.slice(0, 16)))); });
const v3 = "2233475627519498";
for (const champ of ["is_optimized_for_quality", "block_display_for_non_targeted_viewer", "questions", "context_card", "thank_you_page", "disqualified_thank_you_page", "is_phone_sms_verify_enabled", "question_page_custom_headline", "expired_leads_count"])
  await essai("V3 " + champ, async () => { const j = await g(v3, { fields: champ, access_token }); console.log("CHAMP V3", champ, JSON.stringify(j[champ] ?? null).slice(0, 6000)); });
await essai("envois V3", async () => { const l = (await g(`${v3}/leads`, { fields: "created_time,ad_name,campaign_name,is_organic", limit: "100", access_token })).data ?? []; console.log("ENVOIS V3", JSON.stringify(l.map((x) => [x.created_time.slice(0, 16), x.ad_name, x.is_organic]))); });
await essai("envois V2 pub", async () => { const l = (await g(`${id}/leads`, { fields: "created_time,ad_name,is_organic", limit: "3", access_token })).data ?? []; console.log("ENVOIS V2pub", JSON.stringify(l.map((x) => [x.created_time.slice(0, 16), x.ad_name, x.is_organic]))); });
