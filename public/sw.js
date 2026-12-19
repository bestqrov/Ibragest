// IbraGest — service worker : rend l'application installable et garde la caisse disponible sans internet.
//  - fichiers du site (/_next/static) : gardés une fois chargés (noms uniques à chaque version) ;
//  - page /caisse : copie de la dernière ouverture avec internet, servie quand le réseau ne répond pas ;
//  - autres pages sans réseau : page « Hors ligne » avec un bouton vers la caisse.
// Les données (articles, clients, ventes en attente) sont dans IndexedDB, gérées par la page caisse.
const STATIC = "ibg-static";
const PAGES = "ibg-pages";
// Caisse : copie servie vite quand internet est coupé (le réseau local peut garder la requête bloquée).
// Autres pages : attente plus longue, la page « Hors ligne » n'apporte rien de plus ; au démarrage du PC
// ou d'un serveur endormi, la première page peut mettre plus de 6 s sans que la connexion manque.
const TIMEOUT = 6000;
const TIMEOUT_PAGE = 30000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add(new Request("/offline.html", { cache: "reload" }))).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // Les anciennes versions s'accumulent : au-delà d'un seuil on repart de zéro (la caisse se remet en cache à sa prochaine ouverture).
    const s = await caches.open(STATIC);
    if ((await s.keys()).length > 1500) await caches.delete(STATIC);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (u.pathname.startsWith("/_next/static/")) return e.respondWith(cacheFirst(r));
  if (r.mode === "navigate") return e.respondWith(page(e, u));
  if (/\.(png|jpe?g|ico|svg|webp|woff2?)$/.test(u.pathname) || u.pathname === "/manifest.webmanifest") return e.respondWith(fresh(e, r));
});

async function cacheFirst(r) {
  const c = await caches.open(STATIC);
  const hit = await c.match(r);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok) c.put(r, res.clone()).catch(() => {});
  return res;
}

/** Réseau d'abord ; copie gardée pour le jour sans internet. */
async function fresh(e, r) {
  const c = await caches.open(STATIC);
  try {
    const res = await fetch(r);
    if (res.ok) e.waitUntil(c.put(r, res.clone()).catch(() => {}));
    return res;
  } catch (err) {
    const hit = await c.match(r);
    if (hit) return hit;
    throw err;
  }
}

const isCaisse = (u) => u.pathname === "/caisse" || u.pathname.startsWith("/caisse/");

async function page(e, u) {
  const c = await caches.open(PAGES);
  const net = fetch(e.request).then((res) => {
    // Seule la caisse elle-même (pas une redirection vers la connexion) est gardée.
    // Copie en arrière-plan : la page s'affiche sans attendre la fin de l'enregistrement.
    if (u.pathname === "/caisse" && res.ok && !res.redirected && (res.headers.get("content-type") || "").includes("text/html")) {
      e.waitUntil(c.put("/caisse", res.clone()).catch(() => {}));
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  // Internet coupé mais réseau local présent : la requête peut rester bloquée longtemps, d'où le délai.
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), isCaisse(u) ? TIMEOUT : TIMEOUT_PAGE));
  try {
    return await Promise.race([net, timeout]);
  } catch {
    if (isCaisse(u)) {
      const hit = await c.match("/caisse", { ignoreVary: true, ignoreSearch: true });
      if (hit) return hit;
    }
    return (await c.match("/offline.html", { ignoreVary: true })) ||
      new Response("Pas de connexion internet.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
