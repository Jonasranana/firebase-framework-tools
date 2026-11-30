// Lease longer than the 60-second function timeout. Retry after a worker interruption.
module.exports = async function deliver(db, ref, send) {
  const claimed = await db.runTransaction(async tx => {
    const state = (await tx.get(ref)).data();
    if (!state || state.status === "sent" || state.status === "cancelled") return false;
    if (state.leaseUntil > Date.now()) throw new Error("Notification déjà en cours");
    tx.update(ref, { leaseUntil: Date.now() + 120000 });
    return true;
  });
  if (!claimed) return;
  const status = await send();
  await ref.update({ status, leaseUntil: 0 });
};
