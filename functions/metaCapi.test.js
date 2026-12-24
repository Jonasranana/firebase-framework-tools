const test = require("node:test");
const assert = require("node:assert/strict");
const factory = require("./metaCapi");
test("reprend uniquement la destination refusée", async (t) => {
  const receipts = new Set();
  const calls = [];
  const updates = [];
  const db = {
    doc(path) { return {
      get: async () => ({ exists: receipts.has(path), data: () => ({ actif: true, token: "test", ensembleFormulaire: "123456 234567" }) }),
      set: async () => receipts.add(path),
      update: async value => updates.push(value),
    }; },
    collection: () => ({ add: async () => {} }),
  };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, JSON.parse(options.body).data[0].event_id]);
    return { ok: true, text: async () => JSON.stringify({ events_received: calls.length === 2 ? 0 : 1 }) };
  });
  const trigger = (_, handler) => handler;
  const { metaCapiLeadFormulaire } = factory({ db, logger: { warn() {} }, FieldValue: { serverTimestamp: Date.now }, onDocumentCreated: trigger, onDocumentUpdated: trigger });
  const event = { time: new Date().toISOString(), params: { leadId: "fb_123456" }, data: { data: () => ({}) } };
  await assert.rejects(metaCapiLeadFormulaire(event), /en échec/);
  assert.equal(updates.length, 0);
  await metaCapiLeadFormulaire(event);
  assert.equal(updates.length, 1);
  assert.equal(calls.length, 3);
  assert.deepEqual(calls[1], calls[2]);
  assert.notEqual(calls[0][0], calls[2][0]);
});

test("valorisation des signatures selon la marge saisie", async t => {
  const purchases = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const event = JSON.parse(options.body).data[0];
    if (event.event_name === "Purchase") purchases.push(event.custom_data.value);
    return { ok: true, text: async () => '{"events_received":1}' };
  });
  const db = {
    doc: () => ({
      get: async () => ({ exists: false, data: () => ({ actif: true, token: "test", pixels: "123456" }) }),
      set: async () => {}, update: async () => {},
    }),
    collection: () => ({ add: async () => {} }),
  };
  const trigger = (_, handler) => handler;
  const { metaCapiEtapeLead } = factory({ db, logger: {}, FieldValue: { serverTimestamp: Date.now }, onDocumentCreated: trigger, onDocumentUpdated: trigger });
  for (const margeNette of [0, "0,00 €", "1 234,50 €", "", undefined]) {
    await metaCapiEtapeLead({
      time: "2026-11-30T08:00:00Z", params: { leadId: "test" },
      data: { before: { data: () => ({ status: "nouveau" }) },
        after: { data: () => ({ status: "signé", fields: { vientDeMeta: "oui", margeNette } }) } },
    });
  }
  assert.deepEqual(purchases, [0, 0, 1234.5, 2500, 2500]);
});

test("refus définitif : pas de relance en boucle, fiche non marquée ; erreur passagère : relance", async (t) => {
  const receipts = new Set();
  const updates = [];
  const db = {
    doc(path) { return {
      get: async () => ({ exists: receipts.has(path), data: () => ({ actif: true, token: "test", pixels: "123456,234567" }) }),
      set: async () => receipts.add(path),
      update: async (v) => updates.push(v),
    }; },
    collection: () => ({ add: async () => {} }),
  };
  let mode = "refus";
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("/234567/")) {
      if (mode === "refus") return { ok: false, status: 400, text: async () => '{"error":{"code":100,"message":"Invalid parameter"}}' };
      return { ok: false, status: 503, text: async () => '{"error":{"code":2,"is_transient":true}}' };
    }
    return { ok: true, status: 200, text: async () => '{"events_received":1}' };
  });
  const trigger = (_, handler) => handler;
  const { metaCapiEtapeLead } = factory({ db, logger: { warn() {}, error() {} }, FieldValue: { serverTimestamp: Date.now }, onDocumentCreated: trigger, onDocumentUpdated: trigger });
  const evt = (id, time = new Date().toISOString()) => ({ time, params: { leadId: id }, data: { before: { data: () => ({ status: "nrp" }) }, after: { data: () => ({ status: "interesse", source: "landing-pac-meta" }) } } });
  await metaCapiEtapeLead(evt("a")); // ne lève pas
  assert.equal(updates.length, 0);
  assert.ok(receipts.has("crm_meta_capi_envoyes/a_qualifie/destinations/123456"));
  mode = "passager";
  await assert.rejects(metaCapiEtapeLead(evt("b")), /en échec/);
  // Au-delà de 24 h, on arrête de relancer.
  await metaCapiEtapeLead(evt("c", new Date(Date.now() - 25 * 3600000).toISOString()));
});

test("montants : formats français, zéro, négatif", async (t) => {
  const values = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const e = JSON.parse(options.body).data[0];
    if (e.event_name === "Purchase") values.push(e.custom_data.value);
    return { ok: true, status: 200, text: async () => '{"events_received":1}' };
  });
  const db = { doc: () => ({ get: async () => ({ exists: false, data: () => ({ actif: true, token: "t", pixels: "123456" }) }), set: async () => {}, update: async () => {} }), collection: () => ({ add: async () => {} }) };
  const trigger = (_, h) => h;
  const { metaCapiEtapeLead } = factory({ db, logger: {}, FieldValue: { serverTimestamp: Date.now }, onDocumentCreated: trigger, onDocumentUpdated: trigger });
  for (const margeNette of ["1.234,50", "2 500", "2500.75", "-300", "abc"]) {
    await metaCapiEtapeLead({ time: new Date().toISOString(), params: { leadId: "m" }, data: { before: { data: () => ({ status: "nrp" }) }, after: { data: () => ({ status: "signé", fields: { vientDeMeta: "oui", margeNette } }) } } });
  }
  assert.deepEqual(values, [1234.5, 2500, 2500.75, 0, 2500]);
});

test("demande du site sans accord pour les cookies de pub : rien ne part chez Meta", async (t) => {
  const envois = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    envois.push(JSON.parse(options.body).data[0].event_id);
    return { ok: true, text: async () => '{"events_received":1}' };
  });
  const db = {
    doc: () => ({ get: async () => ({ exists: false, data: () => ({ actif: true, token: "test", pixels: "123456" }) }), set: async () => {}, update: async () => {} }),
    collection: () => ({ add: async () => {} }),
  };
  const trigger = (_, handler) => handler;
  const { metaCapiEtapeLead } = factory({ db, logger: { warn() {} }, FieldValue: { serverTimestamp: Date.now }, onDocumentCreated: trigger, onDocumentUpdated: trigger });
  for (const accordPub of ["non", "oui", undefined]) {
    await metaCapiEtapeLead({
      time: new Date().toISOString(), params: { leadId: `a_${accordPub}` },
      data: { before: { data: () => ({ status: "nouveau_lead" }) }, after: { data: () => ({ status: "interesse", source: "landing-pac-meta", accordPub }) } },
    });
  }
  assert.deepEqual(envois, ["a_oui_qualifie", "a_undefined_qualifie"]); // anciennes fiches (sans choix noté) : comme avant
});
