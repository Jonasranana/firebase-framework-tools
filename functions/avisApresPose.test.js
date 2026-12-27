const test = require("node:test");
const assert = require("node:assert");
const { estInstalle } = require("./avisApresPose");

test("avis Google : seulement après la pose, jamais pour une pose prévue", () => {
  assert.ok(estInstalle("Installé", ""));
  for (const e of ["Installé", "Installée", " installé en décembre"]) assert.ok(estInstalle("", e), e);
  for (const e of ["Installation prévue", "installer bets", "Signé en décembre", "", undefined]) assert.ok(!estInstalle("Pose programmée", e), String(e));
});
