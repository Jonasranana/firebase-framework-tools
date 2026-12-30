// Service worker du CRM IP5 (appli installée) : affiche les notifications envoyées
// par le serveur (functions/crmPush.js) et ouvre la bonne page au clic.
// Ne met rien en cache : le site reste toujours à jour.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Une image par type, à droite de la notification sur Android (mêmes dessins que la page Notifs de l'appli).
const IMAGES = ["leads", "mails", "rappels", "messages", "whatsapp", "tags", "planning", "claude", "info"];

self.addEventListener("push", (event) => {
  let p = {};
  try {
    p = event.data ? event.data.json() : {};
  } catch (e) {
    p = { data: { title: "CRM IP5", body: event.data ? event.data.text() : "" } };
  }
  const d = p.data || p.notification || {};
  const type = d.kind === "demande" ? "claude" : d.kind; // question pour Claudio : son image aussi
  const image = IMAGES.includes(type) ? `/notifs/${type}.png` : "";
  // L'image dit déjà de quoi il s'agit : l'émoji du début du titre est retiré.
  const title = (image ? String(d.title || "").replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "") : d.title) || "CRM IP5";
  // Prévient les pages ouvertes du CRM (la liste « 🔔 Notifs » se met à jour tout de suite).
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => list.forEach((c) => c.postMessage({ type: "crm-push" })));
  event.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || "",
      icon: image || "/crm-app-192.png",
      badge: "/crm-badge-96.png",
      tag: d.tag || undefined,
      renotify: !!d.tag && !d.silencieux, // une notification seulement mise à jour ne resonne pas
      silent: !!d.silencieux,
      // Nouveau lead : « Je m'en occupe » sur la notification (Android et ordinateur ; l'iPhone ne montre pas de bouton).
      ...(d.kind === "leads" && /[?&]lead=/.test(d.url || "") ? { actions: [{ action: "prendre", title: "Je m'en occupe" }] } : {}),
      data: { url: d.url || "/admin" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const lien = new URL((event.notification.data && event.notification.data.url) || "/admin", self.location.origin);
  if (event.action === "prendre") lien.searchParams.set("prendre", "1");
  const url = lien.href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).pathname.startsWith("/admin") && "focus" in c) {
          c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
