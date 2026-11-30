// Envoi de l'alerte Gmail d'un lead Facebook (crm_meta_alertes/{id}), une seule fois.
// - Verrou (lease) plus long que le délai de la fonction (60 s) : deux traitements simultanés ne
//   peuvent pas envoyer en même temps ; l'autre échoue et sera relancé.
// - Une tentative commencée est notée AVANT l'envoi (tentatives, envoiCommence). Si le serveur s'arrête
//   juste après l'acceptation par Gmail, la reprise vérifie d'abord dans Gmail (dejaEnvoye) et ne
//   renvoie pas le mail s'il y est déjà.
// - Reprises bornées : après MAX_MS (24 h) depuis la création, l'alerte passe en « echec » (la fiche existe).
const LEASE_MS = 120000;
const MAX_MS = 24 * 3600000;
module.exports = async function deliver(db, ref, send, dejaEnvoye = async () => false, creeLe = 0) {
  const etat = await db.runTransaction(async (tx) => {
    const state = (await tx.get(ref)).data();
    if (!state || ["sent", "cancelled", "echec"].includes(state.status)) return null;
    if (state.leaseUntil > Date.now()) throw new Error("Notification déjà en cours");
    const reprise = state.envoiCommence === true;
    tx.update(ref, { leaseUntil: Date.now() + LEASE_MS, envoiCommence: true, tentatives: (state.tentatives || 0) + 1 });
    return { reprise };
  });
  if (!etat) return;
  try {
    if (etat.reprise && (await dejaEnvoye())) {
      await ref.update({ status: "sent", leaseUntil: 0, retrouveDansGmail: true });
      return;
    }
    const status = await send();
    await ref.update({ status, leaseUntil: 0 });
  } catch (e) {
    if (creeLe && Date.now() - creeLe > MAX_MS) {
      await ref.update({ status: "echec", leaseUntil: 0, erreur: String(e?.message ?? e).slice(0, 300) });
      return;
    }
    throw e;
  }
};
