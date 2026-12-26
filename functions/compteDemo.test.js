const test = require("node:test");
const assert = require("node:assert/strict");
const { COMPTE_DEMO, estCompteDemo } = require("./compteDemo");
class HttpsError extends Error {
  constructor(code, m) {
    super(m);
    this.code = code;
  }
}
const interdit = () => {
  throw new Error("la base ne doit pas être touchée");
};
const demo = (verifie) => ({ auth: { uid: "d", token: { email: COMPTE_DEMO.toUpperCase(), email_verified: verifie, crm: true } }, data: {} });

test("compte de démonstration reconnu, même en majuscules, et lui seul", () => {
  assert.equal(estCompteDemo(demo(true)), true);
  assert.equal(estCompteDemo({ auth: { token: { email: "membre@exemple.fr" } } }), false);
  assert.equal(estCompteDemo({}), false);
});

test("équipe et espace client : le compte de démonstration est refusé avant toute lecture", async () => {
  const commun = { onCall: (o, h) => h, onSchedule: () => {}, HttpsError, logger: console, FieldValue: {}, getAuth: interdit };
  const equipe = require("./crmTeam")({ ...commun, db: { doc: (p) => (p === "crm_bulles_etat/main" ? {} : interdit()), collection: interdit }, CRM_ALLOWED_EMAILS: ["chef@exemple.fr"], isCrmMember: () => true });
  await assert.rejects(equipe.claimTeamAccess(demo(true)), { code: "permission-denied" });
  const chef = { auth: { token: { email: "chef@exemple.fr", email_verified: true } }, data: { action: "add", email: ` ${COMPTE_DEMO.toUpperCase()} ` } };
  await assert.rejects(equipe.manageTeam(chef), /démonstration/);
  const db = { doc: (p) => (p === "crm_settings/client_space" ? { get: async () => ({ exists: true, get: () => true }) } : interdit()), collection: interdit };
  const { espaceClient } = require("./espaceClient")({ ...commun, db, getStorage: interdit });
  for (const verifie of [true, false]) await assert.rejects(espaceClient(demo(verifie)), { code: "permission-denied" });
});
