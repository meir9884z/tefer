// שירותי ניתוב, הצמדה וגבהים
import { hav, lineLen, bbox, simplify, lerpPt, densify, cumLen, nearestOn } from "./geo.js"; import { stitch, localMatch } from "./match.js";
import { px, py } from "./terrain-core.js";
const VH = "https://valhalla1.openstreetmap.de/", BR = "https://brouter.de/brouter";
const net = async (url, opt = {}, ms = 15000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error("http " + r.status); return await r.json(); } finally { clearTimeout(t); } };
const post = (path, body, ms) => net(VH + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, ms);
export function dec6(s) {
  const o = []; let i = 0, la = 0, lo = 0;
  while (i < s.length) { for (const k of [0, 1]) { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } o.push([lo / 1e6, la / 1e6]); }
  return o;
}
const PED = { costing: "pedestrian", costing_options: { pedestrian: { max_hiking_difficulty: 6, use_ferry: 0, max_distance: 100000 } }, directions_type: "none" };
const legs = t => t.legs.reduce((a, l) => { const c = dec6(l.shape); return a.concat(a.length ? c.slice(1) : c); }, []);
// הקצוות של המסלול לא תמיד על שביל. הגישה אליו נוספת כקו ישר ומדווחת, ולא מוסתרת
function dock(line, a, b) {
  const s = hav(a, line[0]), e = hav(b, line[line.length - 1]), l = line.slice(); if (s > 3) l.unshift(a.slice(0, 2)); if (e > 3) l.push(b.slice(0, 2));
  return { line: l, stub: (s > 25 ? s : 0) + (e > 25 ? e : 0) };
}
export class RouteError extends Error {}
export async function trailRoutes(stops, alternates = 2) {
  if (navigator.onLine === false) throw new RouteError("אין חיבור לרשת, ולכן אי אפשר לחפש שבילים");
  const a = stops[0], b = stops[stops.length - 1]; let lines = [];
  try {
    const j = await post("route", { ...PED, locations: stops.map(p => ({ lat: p[1], lon: p[0] })), ...(stops.length === 2 && alternates ? { alternates } : {}) });
    lines = [legs(j.trip), ...(j.alternates || []).map(x => legs(x.trip))];
  } catch {
    try { const j = await net(`${BR}?lonlats=${stops.map(p => p[0].toFixed(6) + "," + p[1].toFixed(6)).join("|")}&profile=hiking-mountain&alternativeidx=0&format=geojson`, {}, 20000); lines = [j.features[0].geometry.coordinates.map(c => [c[0], c[1]])]; }
    catch { throw new RouteError("לא נמצא חיבור בשבילים ממופים, או ששירות הניתוב לא זמין כרגע"); }
  }
  const direct = lineLen(stops), out = [];
  for (const l of lines) { if (l.length < 2) continue; const d = dock(l, a, b), len = lineLen(d.line); if (d.stub > direct * .7 && direct > 60) continue; if (out.some(o => Math.abs(o.len - len) < len * .015)) continue; out.push({ ...d, len, far: len > direct * 4 + 300 && len - direct > 3000 }); }
  if (!out.length) throw new RouteError("אין שביל ממופה שמחבר בין הנקודות");
  return out;
}
// לכל נקודה בהקלטה: איפה היא על שביל. השירות מחזיר את ההתאמה גם כשהיא מורכבת מכמה חלקים נפרדים
async function trace(s, radius, acc) {
  const out = s.map(() => null), cuts = [0]; let d = 0; for (let i = 1; i < s.length; i++) { d += hav(s[i - 1], s[i]); if (d > 60000) { cuts.push(i); d = 0; } } cuts.push(s.length - 1);
  await Promise.all(cuts.slice(1).map(async (e, k) => {
    const a = cuts[k], q = s.slice(a, e + 1); if (q.length < 2) return; const j = await post("trace_attributes", { costing: "pedestrian", costing_options: PED.costing_options, shape: q.map(p => ({ lat: p[1], lon: p[0] })), shape_match: "map_snap", trace_options: { search_radius: radius, gps_accuracy: acc, breakage_distance: 3000 }, filters: { attributes: ["edge.begin_shape_index", "edge.end_shape_index", "matched.point", "matched.type", "matched.edge_index", "matched.begin_route_discontinuity", "matched.end_route_discontinuity", "shape"], action: "include" } }, 25000);
    const l = dec6(j.shape || ""); if (l.length < 2) return; const L = { l, c: cumLen(l), fwd: true }, mp = j.matched_points || [];
    mp.forEach((m, i) => { const g = j.edges?.[m.edge_index]; if (m.type === "unmatched" || !g || out[a + i]) return; const p = [m.lon, m.lat], r = nearestOn(p, l, L.c, L.c[g.begin_shape_index], L.c[g.end_shape_index]); if (r.dist > 60 || hav(p, q[i]) > radius + 25) return; out[a + i] = { p, L, pos: r.d, brk: !!(mp[i - 1]?.begin_route_discontinuity || m.end_route_discontinuity) }; });
  }));
  return out;
}
const onPct = c => c.filter(Boolean).length / c.length;
export async function matchTrail(pts, marked = []) {
  const D = densify(pts, 40), ix = new Map(D.map((p, i) => [p, i])), s = simplify(D, 3), idx = s.map(p => ix.get(p)); let c = null, net = true;
  if (navigator.onLine !== false) try { c = await trace(s, 80, 30); if (onPct(c) < .5) { const w = await trace(s, 100, 50).catch(() => null); if (w && onPct(w) > onPct(c)) c = w; } } catch { c = null; }
  if (!c) { net = false; c = s.map(() => null); } const loc = marked.length ? localMatch(s, marked) : []; c = c.map((q, i) => q || loc[i] || null);
  return { ...stitch(D, idx, c), net };
}

// ---------- גבהים ----------
const dem = new Map();
function demTile(z, x, y) {
  const k = `${z}/${x}/${y}`;
  if (!dem.has(k)) {
    dem.set(k, (async () => {
      const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`); if (!r.ok) throw 0;
      const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none" }).catch(() => null); if (!bmp) throw 0;
      const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      return o;
    })().catch(() => { dem.delete(k); return null; }));
    if (dem.size > 200) dem.delete(dem.keys().next().value);
  }
  return dem.get(k);
}
export async function elevations(pts, z = 13) {
  const need = new Map(), Q = pts.map(p => { const X = px(p[0], z) - .5, Y = py(p[1], z) - .5; for (const a of [0, 1]) for (const b of [0, 1]) { const x = (X + a) >> 8, y = (Y + b) >> 8; need.set(x + "/" + y, [x, y]); } return [X, Y]; });
  const T = new Map(await Promise.all([...need].map(async ([k, [x, y]]) => [k, await demTile(z, x, y)])));
  const at = (x, y) => { const t = T.get((x >> 8) + "/" + (y >> 8)); return t ? t[(y & 255) * 256 + (x & 255)] : null; };
  return Q.map(([X, Y]) => { const i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j, e = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)]; return e.some(v => v == null) ? null : (e[0] * (1 - a) + e[1] * a) * (1 - b) + (e[2] * (1 - a) + e[3] * a) * b; });
}
// גבהים לקטע חדש. מודל הגובה וה־GPS חלוקים לעתים ב־10–20 מ׳, ולכן ההפרש בקצוות נמרח לאורך הקטע ולא נוצרת מדרגה מזויפת
export async function withElevation(line, a, b) {
  const pts = densify(line, 25), el = await elevations([...pts, ...(a ? [a] : []), ...(b ? [b] : [])]), n = pts.length;
  const ea = a ? el[n] : null, eb = b ? el[n + (a ? 1 : 0)] : null, off = (p, e) => p && p[2] != null && e != null && Math.abs(p[2] - e) < 80 ? p[2] - e : null;
  let oa = off(a, ea), ob = off(b, eb); oa ??= ob ?? 0; ob ??= oa;
  let d = 0; const L = lineLen(pts) || 1;
  return pts.map((p, i) => { if (i) d += hav(pts[i - 1], p); return [+p[0].toFixed(7), +p[1].toFixed(7), el[i] == null ? null : Math.round((el[i] + oa + (ob - oa) * d / L) * 10) / 10, null]; });
}

// ---------- ניתוח שטח ----------
let worker = null, seq = 0; const wait = new Map();
function call(msg, onStep, transfer) {
  if (!worker) { worker = new Worker(new URL("./terrain-worker.js", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: d }) => { const w = wait.get(d.id); if (!w) return; if (d.step) return w.onStep?.(d.step); wait.delete(d.id); d.error ? w.no(new Error(d.error)) : w.ok(d); };
    worker.onerror = e => { for (const w of wait.values()) w.no(new Error(e.message || "worker")); wait.clear(); worker.terminate(); worker = null; }; }
  const id = ++seq; return new Promise((ok, no) => { wait.set(id, { ok, no, onStep }); worker.postMessage({ ...msg, id }, transfer); });
}
export const MAX_TERRAIN = 12000;
async function mosaic(pts, pad) {
  const [w, s, e, n] = bbox(pts, pad); let z = 13;
  while (z > 11 && (px(e, z) - px(w, z)) * (py(s, z) - py(n, z)) > 1.4e6) z--;
  const x0 = Math.floor(px(w, z)), y0 = Math.floor(py(n, z)), W = Math.ceil(px(e, z)) - x0, H = Math.ceil(py(s, z)) - y0, elev = new Float32Array(W * H), jobs = [];
  for (let tx = x0 >> 8; tx <= (x0 + W - 1) >> 8; tx++) for (let ty = y0 >> 8; ty <= (y0 + H - 1) >> 8; ty++) jobs.push(demTile(z, tx, ty).then(t => {
    if (!t) throw new RouteError("נתוני הגובה לא נטענו. בדקו את החיבור ונסו שוב");
    for (let y = Math.max(y0, ty * 256); y < Math.min(y0 + H, ty * 256 + 256); y++) { const a = Math.max(x0, tx * 256), b = Math.min(x0 + W, tx * 256 + 256), k = (y - ty * 256) * 256; elev.set(t.subarray(k + a - tx * 256, k + b - tx * 256), (y - y0) * W + a - x0); }
  }));
  await Promise.all(jobs); return { z, x0, y0, W, H, elev };
}
export async function terrainRoutes({ start, goal, vias = [], lines = [], onStep }) {
  const D = goal ? lineLen([start, ...vias, goal]) : 0; if (D > MAX_TERRAIN) throw new RouteError(`ניתוח שטח אפשרי עד ${MAX_TERRAIN / 1000} ק״מ בקו ישר`);
  const m = await mosaic(goal ? [start, ...vias, goal] : [start], goal ? Math.max(700, Math.min(2500, D * .45)) : 2500);
  return call({ ...m, mode: "route", start, goal, vias, lines }, onStep, [m.elev.buffer]);
}
export async function analyzeLines(lines) {
  const all = lines.flat(), m = await mosaic(all, 300); if (m.z < 12) throw new RouteError("הקטע ארוך מדי לניתוח מפורט");
  return call({ ...m, mode: "analyze", lines }, null, [m.elev.buffer]);
}
