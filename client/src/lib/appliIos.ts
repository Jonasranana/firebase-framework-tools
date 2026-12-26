// Application Apple « CRM IP5 » (dossier ios-crm) : les pages du CRM y demandent à l'iPhone la
// connexion Google et les notifications, impossibles autrement dans une appli. Sans effet ailleurs.
type Pont = { postMessage: (action: string) => Promise<string> };
const pont = (): Pont | undefined => (typeof window === "undefined" ? undefined : (window as any).webkit?.messageHandlers?.ip5);

export const dansAppliIos = () => !!pont();
type Action = "google" | "notifs-etat" | "notifs-activer" | "verrou-etat" | "verrou-activer" | "verrou-couper" | `pastille:${number}`;
export async function demanderIphone(action: Action): Promise<string> {
  const p = pont();
  if (!p) throw new Error("hors-appli");
  return p.postMessage(action);
}
// Nombre de notifications non lues sur l'icône de l'appli (sans effet sur une ancienne version de l'appli).
export const pastille = (n: number) => {
  if (dansAppliIos()) demanderIphone(`pastille:${n}`).catch(() => {});
};
