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
