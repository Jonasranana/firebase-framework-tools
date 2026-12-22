const test = require("node:test");
const assert = require("node:assert");
const B = require("./bulleMail");
const b64 = (s) => Buffer.from(s).toString("base64url");
const J = "a".repeat(24);
const BOITE = "contact@exemple.fr";
const msg = ({ h = {}, plain, html, labelIds = [] }) => ({
  labelIds,
  payload: {
    headers: Object.entries({ From: "Carole <carole@exemple.fr>", To: `contact+bulle-${J}@exemple.fr`, "Authentication-Results": "mx.google.com; dkim=pass; dmarc=pass (p=NONE) header.from=exemple.fr", ...h }).filter(([, v]) => v).map(([name, value]) => ({ name, value })),
    parts: [plain && { mimeType: "text/plain", body: { data: b64(plain) } }, html && { mimeType: "text/html", body: { data: b64(html) } }].filter(Boolean),
  },
});

test("jeton : réponse reconnue, nos envois et réponses automatiques écartés", () => {
  assert.equal(B.jetonDe(msg({})), J);
  assert.equal(B.adresseReponse(BOITE, J), `contact+bulle-${J}@exemple.fr`);
  assert.equal(B.jetonDe(msg({ h: { "X-IP5-Bulle": "envoi" } })), null);
  assert.equal(B.jetonDe(msg({ h: { "Auto-Submitted": "auto-replied" } })), null);
  assert.equal(B.jetonDe(msg({ h: { To: BOITE } })), null);
});

test("expéditeur : seulement vérifié par Google", () => {
  assert.equal(B.expediteurVerifie(msg({}), BOITE), "carole@exemple.fr");
  assert.equal(B.expediteurVerifie(msg({ h: { "Authentication-Results": "mx.google.com; dmarc=fail" } }), BOITE), "");
  assert.equal(B.expediteurVerifie(msg({ h: { "Authentication-Results": "pirate.fr; dmarc=pass" } }), BOITE), "");
  assert.equal(B.expediteurVerifie(msg({ h: { "Authentication-Results": "" } }), BOITE), "");
  assert.equal(B.expediteurVerifie(msg({ h: { From: BOITE }, labelIds: ["SENT"] }), BOITE), BOITE);
});

test("texte : sans citation ni signature", () => {
  assert.equal(B.texteReponse(msg({ html: '<div dir="ltr">Je l&#39;appelle<div>demain</div></div><br><div class="gmail_quote">Le mar. a écrit : ancien</div>' })), "Je l'appelle\ndemain");
  assert.equal(B.texteReponse(msg({ plain: "OK pour moi\r\n\r\nLe mar. 22 déc. 2026 à 14:30, Jonas · CRM IP5 <contact@exemple.fr> a\r\nécrit :\r\n\r\n> ancien" })), "OK pour moi");
  assert.equal(B.texteReponse(msg({ plain: "Le client a dit oui.\n\nEnvoyé de mon iPhone\n\n> ancien" })), "Le client a dit oui.");
  assert.equal(B.texteReponse(msg({ plain: "Le client m'a écrit : il est d'accord" })), "Le client m'a écrit : il est d'accord");
  assert.equal(B.texteReponse(msg({ plain: "Je rappelle\n-- \nCarole Sitbon" })), "Je rappelle");
});

test("mail : lien direct vers la bulle, texte échappé, en-têtes sans saut de ligne", () => {
  const html = B.htmlBulle({ auteur: "Jonas Sitbon", client: "Mme <b>Test</b>", texte: "<script>x</script>", at: "2026-12-22T13:30:00Z", lien: B.lienBulle("https://s.fr", "abc"), site: "https://s.fr" });
  assert.ok(html.includes("https://s.fr/admin?lead=abc&amp;bulle=1"));
  assert.ok(!html.includes("<script>x") && !html.includes("<b>Test"));
  assert.match(html, /répondez simplement à ce mail/);
  assert.doesNotMatch(B.htmlBulle({ auteur: "Jonas", client: "X", texte: "ok", lien: "https://s.fr", repondable: false }), /répondez/);
  const brut = Buffer.from(B.mailBrut({ de: BOITE, deNom: "Jonas", a: "a@b.fr", repondreA: "r@b.fr", objet: "💬 Test\r\nBcc: pirate@x.fr", fil: "f@x", html }), "base64url").toString();
  assert.ok(!/^Bcc:/m.test(brut));
  assert.ok(/^Reply-To: r@b\.fr\r$/m.test(brut));
});

test("aller-retour : message → mails → réponse Gmail écrite une seule fois dans la bulle", async () => {
  const docs = { "crm_leads/f1": { name: "Client Test", phone: "06", notes: [] } };
  const envoyes = [], pousses = [];
  const union = (v) => ({ union: v });
  const snap = (p) => ({ id: p.split("/")[1], exists: p in docs, data: () => docs[p], get: (k) => docs[p]?.[k] });
  const maj = (p, v) => { for (const [k, x] of Object.entries(v)) docs[p][k] = x?.union ? [...(docs[p][k] ?? []), x.union] : x; };
  const db = {
    doc: (p) => ({ p, get: async () => snap(p), set: async (v) => void (docs[p] = v) }),
    collection: () => ({ get: async () => ({ docs: [] }) }),
    batch: () => {
      const f = [];
      return {
        create: (r, v) => f.push(() => { if (r.p in docs) throw Object.assign(new Error("existe"), { code: 6 }); docs[r.p] = v; }),
        update: (r, v) => f.push(() => maj(r.p, v)),
        commit: async () => f.forEach((x) => x()),
      };
    },
  };
  const boite = {};
  const messages = {
    send: async ({ requestBody }) => void envoyes.push(Buffer.from(requestBody.raw, "base64url").toString()),
    list: async () => ({ data: { messages: Object.keys(boite).map((id) => ({ id })) } }),
    get: async ({ id }) => ({ data: boite[id] }),
  };
  const secret = (v) => ({ value: () => v });
  const f = require("./crmTeam")({
    db, logger: { info() {}, warn() {}, error(m, e) { throw new Error(m + JSON.stringify(e)); } },
    google: { auth: { OAuth2: class { setCredentials() {} } }, gmail: () => ({ users: { messages } }) },
    FieldValue: { arrayUnion: union, serverTimestamp: () => "maintenant" },
    onCall: (o, h) => h ?? o, onSchedule: (o, h) => h, HttpsError: Error, isCrmMember: () => true, sendPush: async (x) => void pousses.push(x),
    CRM_ALLOWED_EMAILS: ["jonassitbon8@gmail.com", "carol.sitbon05@gmail.com"], SITE_URL: "https://s.fr",
    GMAIL_CLIENT_ID: secret("a"), GMAIL_CLIENT_SECRET: secret("b"), GMAIL_REFRESH_TOKEN: secret("c"), GMAIL_SENDER_EMAIL: secret(BOITE),
  });
  await f.postUpdate({ auth: { token: { email: "carol.sitbon05@gmail.com" } }, data: { kind: "lead", id: "f1", text: "@Jonas tu peux l'appeler ?" } });
  assert.equal(docs["crm_leads/f1"].notes.length, 1);
  assert.equal(envoyes.length, 2); // contact@ et Jonas
  const pourJonas = envoyes.find((m) => /^To: jonassitbon8@gmail\.com\r$/m.test(m));
  const reponse = pourJonas.match(/^Reply-To: (\S+)\r$/m)[1];

  const h = (de, dmarc) => ({ From: de, To: reponse, "Authentication-Results": `mx.google.com; dmarc=${dmarc}` });
  boite.r1 = msg({ h: h("jonassitbon8@gmail.com", "pass"), plain: "Oui, demain matin.\n\n> ancien" });
  boite.r2 = msg({ h: h("inconnu@gmail.com", "pass"), plain: "pirate" });
  boite.r3 = msg({ h: h("jonassitbon8@gmail.com", "fail"), plain: "usurpé" });
  await f.releverReponsesBulles();
  delete docs["crm_bulles_etat/main"]; // même si l'état est perdu, la réponse n'est pas réécrite
  await f.releverReponsesBulles();
  const notes = docs["crm_leads/f1"].notes;
  assert.deepEqual(notes.map((n) => n.text), ["@Jonas tu peux l'appeler ?", "Oui, demain matin."]);
  assert.equal(notes[1].by, "jonassitbon8@gmail.com");
  assert.equal(envoyes.length, 4); // la réponse prévient contact@ et Carole, pas Jonas
  assert.ok(envoyes.slice(2).some((m) => /^To: carol\.sitbon05@gmail\.com\r$/m.test(m)));
  assert.ok(pousses.every((x) => x.url === "/admin?lead=f1&bulle=1"));
});
