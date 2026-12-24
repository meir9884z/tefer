// פתיחה בלי קליטה, וקבלת קבצים מתפריט השיתוף של אנדרואיד
const V = "tefer-v33", TILES = "tefer-tiles", BASE = "tefer-base", MAX = 4000, LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const CORE = ["./", "index.html", "app.css", "manifest.webmanifest", "vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "vendor/maplibre-contour.js", "vendor/rtl-text.js", "img/icon-192.png", ...["pick", "join", "draw", "short", "share", "nav"].map(n => `img/intro/${n}.jpg`), ...["app", "core", "modes", "model", "geo", "formats", "smart", "route", "store", "timeline", "icons", "intro", "tour", "mapbase", "mvt", "terrain-core", "terrain-worker", "teach", "sheet", "match", "coords", "follow", "nav", "ele", "wake", "recorder", "rec", "drive", "driveui", "offline", "places"].map(n => `js/${n}.js`)];
addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "no-cache" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^tefer-v\d/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
const HOSTS = ["tiles.openfreemap.org", "s3.amazonaws.com", "israelhiking.osm.org.il", "tile.opentopomap.org", "server.arcgisonline.com", "fonts.gstatic.com", "fonts.googleapis.com"], O = { ignoreVary: true }; let puts = 0;
const tkey = u => u.replace(/(openfreemap\.org\/planet)\/[^/]+\/(\d+\/\d+\/\d+\.pbf)/, "$1/x/$2");
async function tile(r) { const k = tkey(r.url), h = await caches.match(k, O); if (h) return h; const q = await fetch(r); if (q.ok) { const c = await caches.open(TILES); c.put(k, q.clone()).catch(() => {}); if (++puts % 100 === 0) c.keys().then(k => k.slice(0, Math.max(0, k.length - MAX)).forEach(x => c.delete(x))); } return q; }
// רשת קודם, אבל עם קליטה חלשה לא מחכים: אחרי 3 שניות משתמשים במה ששמור
async function fresh(r, name) {
  const c = await caches.open(name), net = fetch(r, { cache: "no-cache" }).then(q => { if (q.ok) c.put(r, q.clone()).catch(() => {}); return q; }), old = () => caches.match(r, { ignoreSearch: r.mode === "navigate", ignoreVary: true });
  try { const q = await Promise.race([net, new Promise(ok => setTimeout(ok, 3000))]); if (q?.ok) return q; return await old() || q || await net; } catch (e) { const h = await old(); if (h) return h; throw e; }
}
async function core(r) { const c = await caches.open(V), u = new URL(r.url), k = r.mode === "navigate" ? "./" : u.origin + u.pathname; return !LOCAL && await c.match(k, O) || fresh(r, V).catch(async e => { const h = await c.match(k, O); if (h) return h; throw e; }); }
async function data(r) { const c = await caches.open(BASE), h = await c.match(r, O); if (!h) return fresh(r, BASE); fetch(r, { cache: "no-cache" }).then(q => { if (q.ok) return c.put(r, q); }).catch(() => {}); return h; }
addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === "POST" && u.origin === location.origin && u.pathname.endsWith("/share")) return e.respondWith((async () => { try { const f = (await r.formData()).getAll("files"), c = await caches.open("tefer-inbox"); let i = 0; for (const x of f) if (x.size != null) await c.put(`./inbox-${Date.now()}-${i++}`, new Response(x, { headers: { "x-name": encodeURIComponent(x.name || "file") } })); } catch {} return Response.redirect("./?inbox=1", 303); })());
  if (r.method !== "GET" || r.cache === "no-store" || r.cache === "force-cache") return;      // הורדת מפות נשמרת על ידי הדף עצמו
  if (u.origin === location.origin) return e.respondWith(/\/data\//.test(u.pathname) ? data(r) : core(r));
  if (HOSTS.some(h => u.hostname.endsWith(h))) e.respondWith(u.pathname.endsWith("/planet") || /styles\//.test(u.pathname) ? fresh(r, BASE) : tile(r));
});
