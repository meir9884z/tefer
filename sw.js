// פתיחה מהטלפון עצמו, עם קליטה או בלי, וקבלת קבצים מתפריט השיתוף של אנדרואיד
const V = "tefer-v71", TILES = "tefer-tiles", BASE = "tefer-base", MAX = 4000, LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const CORE = ["./", "index.html", "app.css", "manifest.webmanifest", "vendor/maplibre-gl.js", "vendor/maplibre-gl.css", "vendor/maplibre-contour.js", "vendor/rtl-text.js", "img/icon-192.png", ...["pick", "join", "draw", "short", "share", "nav"].map(n => `img/intro/${n}.jpg`), ...["app", "core", "modes", "model", "geo", "formats", "smart", "route", "store", "timeline", "icons", "intro", "tour", "mapbase", "mvt", "terrain-core", "terrain-worker", "graph", "trail-worker", "ranger", "card", "maps", "teach", "sheet", "match", "coords", "follow", "nav", "ele", "wake", "recorder", "rec", "drive", "driveui", "day", "countries", "region", "compass", "resume", "wxcard", "sunsky", "pinch", "update", "offline", "places"].map(n => `js/${n}.js`)];
// גרסה חדשה יורדת ברקע, ורק בקליטה טובה. עד שהיא שלמה, וגם אחרי זה עד רענון, האתר ממשיך מהגרסה ששמורה בטלפון
async function setup() {
  const old = (await caches.keys()).filter(k => /^tefer-v\d/.test(k) && k !== V); if (old.length) { const t = Date.now(), r = await fetch("img/icon-192.png", { cache: "no-store", signal: AbortSignal.timeout?.(4000) }); await r.arrayBuffer(); if (!r.ok || Date.now() - t > 2000) throw new Error("slow"); }
  await (await caches.open(V)).addAll(CORE.map(u => new Request(u, { cache: "no-cache" }))); if (old.every(k => +k.slice(7) < 34)) await skipWaiting();
}
addEventListener("install", e => e.waitUntil(setup())); addEventListener("message", e => { if (e.data === "go") skipWaiting(); else if (e.data === "ver") e.ports[0]?.postMessage(V); });
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^tefer-v\d/.test(x) && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
const HOSTS = ["tiles.openfreemap.org", "s3.amazonaws.com", "israelhiking.osm.org.il", "tile.opentopomap.org", "server.arcgisonline.com", "fonts.gstatic.com", "fonts.googleapis.com"], O = { ignoreVary: true }; let puts = 0;
const tkey = u => u.replace(/(openfreemap\.org\/planet)\/[^/]+\/(\d+\/\d+\/\d+\.pbf)/, "$1/x/$2");
const planetVer = u => u.match(/openfreemap\.org\/planet\/([^/]+)\/\d/)?.[1];
async function store(k, q, v) { const c = await caches.open(TILES); await c.put(k, v ? new Response(await q.blob(), { headers: { "content-type": q.headers.get("content-type") || "application/x-protobuf", "x-v": v } }) : q); }
async function tile(e, r) {
  const k = tkey(r.url), h = await caches.match(k, O), v = planetVer(r.url);
  if (h) { if (v && h.headers.get("x-v") !== v) e.waitUntil(fetch(r.url).then(q => { if (q.ok) return store(k, q, v); }).catch(() => {})); return h; }
  const q = await fetch(r); if (q.ok) { e.waitUntil(store(k, q.clone(), v).catch(() => {})); if (++puts % 100 === 0) caches.open(TILES).then(c => c.keys().then(k => k.slice(0, Math.max(0, k.length - MAX)).forEach(x => c.delete(x)))); } return q;
}
// רשת קודם, אבל עם קליטה חלשה לא מחכים: אחרי 3 שניות משתמשים במה ששמור
async function fresh(r, name, ms = 3000) {
  const c = await caches.open(name), net = fetch(r, { cache: "no-cache" }).then(q => { if (q.ok) c.put(r, q.clone()).catch(() => {}); return q; }), old = () => caches.match(r, { ignoreSearch: r.mode === "navigate", ignoreVary: true });
  try { const q = await Promise.race([net, new Promise(ok => setTimeout(ok, ms))]); if (q?.ok) return q; return await old() || q || await net; } catch (e) { const h = await old(); if (h) return h; throw e; }
}
// גרסה שירדה בשלמותה ומחכה: מהרענון הבא האתר נטען ממנה, מהטלפון
async function shelf(nav) {
  const w = registration.waiting; if (!w) return caches.open(V); if (nav) w.postMessage("go");
  for (const k of (await caches.keys()).filter(k => /^tefer-v\d/.test(k)).sort((a, b) => b.slice(7) - a.slice(7))) { const c = await caches.open(k); if (await c.match("./", O)) return c; } return caches.open(V);
}
async function core(r) { const c = await shelf(r.mode === "navigate"), u = new URL(r.url), k = r.mode === "navigate" ? "./" : u.origin + u.pathname; return !LOCAL && await c.match(k, O) || fresh(r, V).catch(async e => { const h = await c.match(k, O); if (h) return h; throw e; }); }
// סגנון המפה ורשימת האריחים: מה ששמור מוגש מיד, והעדכון יורד ברקע לפעם הבאה
async function saved(e, r) { const c = await caches.open(BASE), h = await c.match(r, O); if (!h) return fresh(r, BASE, 1200); e.waitUntil(fetch(r, { cache: "no-cache" }).then(q => { if (q.ok) return c.put(r, q); }).catch(() => {})); return h; }
async function data(e, r) { const c = await caches.open(BASE), h = await c.match(r, O); if (!h) return fresh(r, BASE); e.waitUntil(fetch(r, { cache: "no-cache" }).then(q => { if (q.ok) return c.put(r, q); }).catch(() => {})); return h; }
addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === "POST" && u.origin === location.origin && u.pathname.endsWith("/share")) return e.respondWith((async () => { try { const f = (await r.formData()).getAll("files"), c = await caches.open("tefer-inbox"); let i = 0; for (const x of f) if (x.size != null) await c.put(`./inbox-${Date.now()}-${i++}`, new Response(x, { headers: { "x-name": encodeURIComponent(x.name || "file") } })); } catch {} return Response.redirect("./?inbox=1", 303); })());
  if (r.method !== "GET" || r.cache === "no-store" || r.cache === "force-cache") return;      // הורדת מפות נשמרת על ידי הדף עצמו
  if (u.origin === location.origin) return e.respondWith(/\/data\//.test(u.pathname) ? data(e, r) : core(r));
  if (HOSTS.some(h => u.hostname.endsWith(h))) e.respondWith(u.pathname.endsWith("/planet") || /styles\//.test(u.pathname) ? saved(e, r) : tile(e, r));
});
