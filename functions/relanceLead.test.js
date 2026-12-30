const test = require("node:test");
const assert = require("node:assert");
const build = require("./relanceLead");
const now = Date.parse("2026-12-30T10:00:00Z");
const il = (min) => new Date(now - min * 60000).toISOString();
const l = (id, x) => ({ id, status: "nouveau_lead", group: "nouveaux", phone: "x", source: "simulateur-landing", createdAt: il(12), notes: [], fields: {}, ...x });

test("un lead sans personne depuis 10 minutes est signalé, pas les autres", () => {
  const r = build
    .choisir(
      [
        l("oui"),
        l("nuit", { createdAt: il(700) }),
        l("tot", { createdAt: il(5) }),
        l("vieux", { createdAt: il(3000) }),
        l("pris", { fields: { prisPar: "equipe@" } }),
        l("rappel", { rappelLe: "2026-12-30" }),
        l("commente", { notes: [{ by: "equipe@", at: il(3), text: "ok" }] }),
        l("auto", { notes: [{ by: "automation", at: il(3), text: "x" }] }),
        l("appele", { status: "nrp" }),
        l("test", { group: "test" }),
        l("robot", { board: "appels_robot" }),
        l("main", { source: "saisie" }),
        l("jete", { deletedAt: "x" }),
      ],
      now,
    )
    .map((x) => x.id);
  assert.deepEqual(r, ["oui", "nuit", "auto"]);
});

test("une seule fois par lead, pas pour ceux qui n'appellent pas les leads frais", async () => {
  const faits = new Set();
  const envois = [];
  const db = {
    collection: () => ({ where: () => ({ get: async () => ({ docs: [{ id: "a", data: () => l("a") }] }) }) }),
    doc: (p) => ({
      create: async () => {
        if (faits.has(p)) throw new Error("existe");
        faits.add(p);
      },
    }),
  };
  const f = build({ db, logger: { info() {} }, onSchedule: (_, g) => g, sendPush: async (x) => envois.push(x), pasPour: ["m@"] });
  assert.equal(await f._lancer(now), 1);
  assert.equal(await f._lancer(now + 300000), 0);
  assert.equal(envois.length, 1);
  assert.deepEqual(envois[0].exclude, ["m@"]);
});
