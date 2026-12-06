const test = require("node:test");
const assert = require("node:assert/strict");
const { choisirSmsNrp } = require("./smsNrp");
const H = 3600000;
const now = Date.parse("2026-12-07T10:00:00Z");
const port = (p) => /^0[67]/.test(String(p));
const base = { status: "nrp2", source: "landing-pac-meta-dep-91", phone: "0612345678", statusChangedAt: new Date(now - 3 * H).toISOString(), notes: [] };
test("SMS après 2 NRP : seulement les demandes récentes en NRP 2, une fois, avec portable", () => {
  const L = [
    { ...base, id: "ok" },
    { ...base, id: "fb", source: "formulaire-facebook" },
    { ...base, id: "nrp1", status: "nrp" },
    { ...base, id: "vieux", statusChangedAt: new Date(now - 60 * H).toISOString() },
    { ...base, id: "fixe", phone: "0140000000" },
    { ...base, id: "import", source: "Importé depuis Monday" },
    { ...base, id: "reac", source: "Site (incomplet) reactivation" },
    { ...base, id: "corbeille", deletedAt: "2026-12-01" },
    { ...base, id: "rappelPrevu", rappelLe: "2026-12-08" },
    { ...base, id: "stop", notes: [{ kind: "note", text: "ne plus appeler" }] },
    { ...base, id: "deja", notes: [{ kind: "message", text: "💬 SMS « choisissez un créneau » envoyé au client (2e NRP)" }] },
  ];
  assert.deepEqual(choisirSmsNrp(L, now, port).sort(), ["fb", "ok"]);
});
