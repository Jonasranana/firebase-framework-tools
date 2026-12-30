import type { Lead, LeadNote } from "@/lib/crm";
import { chargerFonctions } from "@/lib/demo";
import { getEspaceProApp } from "@/lib/espacePro";

// L'assistant des fiches (Jonas, 30/12) : on lui pose une question sur un client, en écrivant ou en parlant. Elle est
// enregistrée dans la fiche et une notification part ; Claude y répond depuis la session de Jonas, sans API payante, et la
// réponse revient au même endroit (functions/demandesClaude.js, scripts/claude-questions.mjs).
/** Son nom : ici et dans functions/demandesClaude.js. */
export const ASSISTANT = "Claudio";

/** Les questions posées sur ce client, la plus récente d'abord. */
export const questionsDe = (l: Lead): LeadNote[] => (l.notes ?? []).filter((n) => n.kind === "claude").sort((a, b) => (a.at < b.at ? 1 : -1));
export const enAttente = (l: Lead) => (l.notes ?? []).some((n) => n.kind === "claude" && !n.reponse);

export async function demander(leadId: string, question: string): Promise<void> {
  const app = await getEspaceProApp();
  const { getFunctions, httpsCallable } = await chargerFonctions();
  await httpsCallable(getFunctions(app, "europe-west9"), "demanderClaude", { timeout: 30000 })({ leadId, question });
}
