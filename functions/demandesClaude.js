const crypto = require("crypto");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");

// ─────────────────────────────────────────────────────────────────────────
// « Demander à Claude » dans la fiche d'un client (Jonas, 30/12/2026). Aucune API payante : la question est enregistrée,
// et Claude y répond depuis la session de Jonas (Claude Code).
//  - demanderClaude (équipe) : écrit la question dans l'historique de la fiche (note « claude ») et dans
//    crm_claude_demandes/<id>, puis prévient Jonas et la personne qui a demandé ;
//  - claudeARepondu : une réponse déposée dans crm_claude_reponses/<id> (scripts/claude-questions.mjs) est ajoutée à la
//    question dans la fiche, et les mêmes personnes sont prévenues. Sans question enregistrée (Jonas a demandé directement
//    dans la session), la question et la réponse sont ajoutées ensemble à la fiche.
// Ces deux collections sont fermées aux navigateurs (règle générale « if false »).
// ─────────────────────────────────────────────────────────────────────────
const JONAS = "jonassitbon8@gmail.com";
const MAX = 3000;
// Le nom de l'assistant : ici et dans client/src/lib/assistant.ts.
const NOM = "Claudio";

/** La réponse rangée dans la bonne question ; null si la question n'est plus dans la fiche. */
function avecReponse(notes, id, reponse, le) {
  let trouvee = false;
  const suite = (Array.isArray(notes) ? notes : []).map((n) => {
    if (n?.id !== id || n.kind !== "claude") return n;
    trouvee = true;
    return { ...n, reponse, reponduLe: le };
  });
  return trouvee ? suite : null;
}
const aPrevenir = (par) => Array.from(new Set([JONAS, String(par || "").toLowerCase()].filter((e) => e.includes("@"))));

function buildDemandesClaude({ db, logger, onCall, HttpsError, isCrmMember, sendPush }) {
  const demanderClaude = onCall({ region: "europe-west9" }, async (request) => {
    if (!isCrmMember(request)) throw new HttpsError("permission-denied", "Accès refusé.");
    const par = String(request.auth.token.email).toLowerCase();
    const leadId = String(request.data?.leadId ?? "");
    const question = String(request.data?.question ?? "").trim().slice(0, MAX);
    if (!/^[\w-]{1,200}$/.test(leadId) || question.length < 3) throw new HttpsError("invalid-argument", "Écrivez votre question.");
    const fiche = db.doc(`crm_leads/${leadId}`);
    const note = { id: `cl_${crypto.randomUUID()}`, text: question, by: par, at: new Date().toISOString(), kind: "claude" };
    const nom = await db.runTransaction(async (t) => {
      const s = await t.get(fiche);
      if (!s.exists || s.get("deletedAt")) throw new HttpsError("not-found", "Fiche introuvable.");
      const notes = Array.isArray(s.get("notes")) ? s.get("notes") : [];
      // Double toucher : la même question n'est enregistrée qu'une fois.
      if (notes.some((n) => n?.kind === "claude" && n.text === question && !n.reponse)) return null;
      t.update(fiche, { notes: [...notes, note] });
      t.set(db.doc(`crm_claude_demandes/${note.id}`), { leadId, question, par, le: note.at, etat: "attente" });
      return String(s.get("name") || "Client");
    });
    if (nom === null) return { ok: true, deja: true };
    await sendPush({ kind: "claude", emails: aPrevenir(par), title: `✨ Question pour ${NOM} : ${nom}`, body: question, url: `/admin?lead=${encodeURIComponent(leadId)}`, tag: `claude-${note.id}`, by: par, leadId });
    return { ok: true, id: note.id };
  });

  const claudeARepondu = onDocumentCreated({ document: "crm_claude_reponses/{id}", region: "europe-west9" }, async (event) => {
    const id = event.params.id;
    const reponse = String(event.data?.get("reponse") ?? "").trim().slice(0, 4000);
    const ref = db.doc(`crm_claude_demandes/${id}`);
    const d = await ref.get();
    if (!reponse || (d.exists && d.get("etat") === "repondu")) return;
    const direct = !d.exists;
    const leadId = String((direct ? event.data.get("leadId") : d.get("leadId")) ?? "");
    const question = String(event.data.get("question") ?? "").trim().slice(0, MAX);
    if (!/^[\w-]{1,200}$/.test(leadId) || (direct && !question)) return;
    const par = direct ? JONAS : d.get("par");
    const fiche = db.doc(`crm_leads/${leadId}`);
    const le = new Date().toISOString();
    const nom = await db.runTransaction(async (t) => {
      const s = await t.get(fiche);
      const avant = Array.isArray(s.get("notes")) ? s.get("notes") : [];
      const notes = !s.exists ? null : direct ? [...avant, { id, text: question, by: JONAS, at: le, kind: "claude", reponse, reponduLe: le }] : avecReponse(avant, id, reponse, le);
      if (notes) t.update(fiche, { notes });
      t.set(ref, { leadId, question: direct ? question : d.get("question"), par, le: direct ? le : d.get("le"), etat: notes ? "repondu" : "sans-fiche", reponduLe: le });
      return notes ? String(s.get("name") || "Client") : null;
    });
    if (nom === null) return void logger.warn("Réponse de Claude : question introuvable dans la fiche");
    await sendPush({ kind: "claude", emails: aPrevenir(par), title: `✨ ${NOM} a répondu : ${nom}`, body: reponse, url: `/admin?lead=${encodeURIComponent(leadId)}`, tag: `claude-${id}`, leadId });
  });
  return { demanderClaude, claudeARepondu };
}
module.exports = buildDemandesClaude;
Object.assign(module.exports, { avecReponse, aPrevenir });
