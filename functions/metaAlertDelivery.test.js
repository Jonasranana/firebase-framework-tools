const test = require("node:test");
const assert = require("node:assert/strict");
const deliver = require("./metaAlertDelivery");
test("échec Gmail, reprise après expiration, puis livraison répétée", async t => {
  let now = 1000;
  t.mock.method(Date, "now", () => now);
  const state = { status: "pending" };
  const ref = { update: async patch => Object.assign(state, patch) };
  const db = { runTransaction: fn => fn({ get: async () => ({ data: () => state }), update: (_, patch) => Object.assign(state, patch) }) };
  let attempts = 0;
  const send = async () => {
    if (++attempts === 1) throw new Error("Gmail indisponible");
    return "sent";
  };
  await assert.rejects(deliver(db, ref, send), /Gmail/);
  await assert.rejects(deliver(db, ref, send), /en cours/);
  now += 121000;
  await deliver(db, ref, send);
  await deliver(db, ref, send);
  assert.equal(attempts, 2);
  assert.equal(state.status, "sent");
});

test("Gmail accepte puis le serveur s'arrête : la reprise retrouve le mail, pas de doublon", async (t) => {
  let now = 1000;
  t.mock.method(Date, "now", () => now);
  const state = { status: "pending" };
  const ref = { update: async (p) => Object.assign(state, p) };
  const db = { runTransaction: (fn) => fn({ get: async () => ({ data: () => state }), update: (_, p) => Object.assign(state, p) }) };
  const boite = [];
  let coupure = true;
  const send = async () => { boite.push("alerte"); if (coupure) { coupure = false; throw new Error("coupure"); } return "sent"; };
  const dejaEnvoye = async () => boite.length > 0;
  await assert.rejects(deliver(db, ref, send, dejaEnvoye), /coupure/);
  now += 121000;
  await deliver(db, ref, send, dejaEnvoye);
  assert.equal(boite.length, 1);
  assert.equal(state.status, "sent");
  assert.equal(state.retrouveDansGmail, true);
});

test("panne Gmail de plus de 24 h : arrêt des relances (statut echec)", async (t) => {
  t.mock.method(Date, "now", () => 25 * 3600000 + 5000);
  const state = { status: "pending" };
  const ref = { update: async (p) => Object.assign(state, p) };
  const db = { runTransaction: (fn) => fn({ get: async () => ({ data: () => state }), update: (_, p) => Object.assign(state, p) }) };
  await deliver(db, ref, async () => { throw new Error("Gmail indisponible"); }, async () => false, 1000);
  assert.equal(state.status, "echec");
});
