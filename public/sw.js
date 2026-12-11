// Service worker minimal : rend IbraGest installable. Le serveur tourne sur le PC
// (localhost), il n'y a donc rien à mettre en cache : toutes les requêtes passent.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
