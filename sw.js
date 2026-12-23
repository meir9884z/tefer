// פתיחה בלי קליטה, וקבלת קבצים מתפריט השיתוף של אנדרואיד
const V = "tefer-v5", TILES = "tefer-tiles", MAX = 4000;
const CORE = ["./", "index.html", "app.css", "manifest.webmanifest", "vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "vendor/maplibre-contour.js", "vendor/rtl-text.js", "img/icon-192.png", ...["pick", "join", "draw", "short", "share", "nav"].map(n => `img/intro/${n}.jpg`), ...["app", "core", "modes", "model", "geo", "formats", "smart", "route", "store", "timeline", "icons", "intro", "mapbase", "mvt", "terrain-core", "terrain-worker", "teach", "sheet", "match", "coords", "follow", "nav"].map(n => `js/${n}.js`)];
addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^tefer-v/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
const HOSTS = ["tiles.openfreemap.org", "s3.amazonaws.com", "israelhiking.osm.org.il", "tile.opentopomap.org", "server.arcgisonline.com", "fonts.gstatic.com", "fonts.googleapis.com"]; let puts = 0;
async function tile(r) { const c = await caches.open(TILES), h = await c.match(r); if (h) return h; const q = await fetch(r); if (q.ok) { c.put(r, q.clone()); if (++puts % 100 === 0) c.keys().then(k => k.slice(0, Math.max(0, k.length - MAX)).forEach(x => c.delete(x))); } return q; }
async function fresh(r) { const c = await caches.open(V); try { const q = await fetch(r, { cache: "no-cache" }); if (q.ok) c.put(r, q.clone()); return q; } catch (e) { const h = await c.match(r, { ignoreSearch: true }); if (h) return h; throw e; } }
addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === "POST" && u.origin === location.origin && u.pathname.endsWith("/share")) return e.respondWith((async () => { try { const f = (await r.formData()).getAll("files"), c = await caches.open("tefer-inbox"); let i = 0; for (const x of f) if (x.size != null) await c.put(`./inbox-${Date.now()}-${i++}`, new Response(x, { headers: { "x-name": encodeURIComponent(x.name || "file") } })); } catch {} return Response.redirect("./?inbox=1", 303); })());
  if (r.method !== "GET") return;
  if (u.origin === location.origin) return e.respondWith(/\/data\//.test(u.pathname) ? caches.open(V).then(async c => await c.match(r) || fresh(r)) : fresh(r));
  if (HOSTS.some(h => u.hostname.endsWith(h))) e.respondWith(u.pathname.endsWith("/planet") || /styles\//.test(u.pathname) ? fresh(r) : tile(r));
});
