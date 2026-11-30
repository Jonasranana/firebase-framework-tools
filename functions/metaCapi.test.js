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
  const event = { time: "2026-11-30T08:00:00Z", params: { leadId: "fb_123456" }, data: { data: () => ({}) } };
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
  assert.deepEqual(purchases, [0, 0, 1234.5, 1000, 1000]);
});
