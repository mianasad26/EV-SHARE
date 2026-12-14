self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    console.error("Invalid EV Share push notification payload.", error);
  }

  const title = payload.title || "EV Share";
  const options = {
    body: payload.body || "You have a new booking update.",
    icon: payload.icon || "/icons/ev-share-192.svg",
    badge: "/icons/ev-share-192.svg",
    tag: payload.tag || "ev-share-booking",
    data: { url: payload.url || "/dashboard" }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/dashboard", self.location.origin);
  if (target.origin !== self.location.origin) return;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => new URL(client.url).origin === target.origin);
      if (existing) return existing.focus();
      return self.clients.openWindow(target.href);
    })
  );
});
