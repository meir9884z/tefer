// שירותי ניתוב, הצמדה וגבהים
import { hav, lineLen, bbox, simplify, lerpPt, densify, cumLen, nearestOn, pointAt } from "./geo.js"; import { stitch, faithful, localMatch } from "./match.js";
import { px, py } from "./terrain-core.js";
const VH = "https://valhalla1.openstreetmap.de/", BR = "https://brouter.de/brouter";
const net = async (url, opt = {}, ms = 15000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { ...opt, signal: c.signal }); if (!r.ok) throw new Error("http " + r.status); return await r.json(); } finally { clearTimeout(t); } };
const post = (path, body, ms) => net(VH + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, ms);
export function dec6(s) {
  const o = []; let i = 0, la = 0, lo = 0;
  while (i < s.length) { for (const k of [0, 1]) { let r = 0, sh = 0, b; do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32); const d = r & 1 ? ~(r >> 1) : r >> 1; if (k) lo += d; else la += d; } o.push([lo / 1e6, la / 1e6]); }
  return o;
}
const PED = { costing: "pedestrian", costing_options: { pedestrian: { max_hiking_difficulty: 6, use_ferry: 0, max_distance: 300000 } }, directions_type: "none" };
const legs = t => t.legs.reduce((a, l) => { const c = dec6(l.shape); return a.concat(a.length ? c.slice(1) : c); }, []);
// הקצוות של המסלול לא תמיד על שביל. הגישה אליו נוספת כקו ישר ומדווחת, ולא מוסתרת
function dock(line, a, b) {
  const s = hav(a, line[0]), e = hav(b, line[line.length - 1]), l = line.slice(); if (s > 3) l.unshift(a.slice(0, 2)); if (e > 3) l.push(b.slice(0, 2));
  return { line: l, stub: (s > 25 ? s : 0) + (e > 25 ? e : 0) };
}
export class RouteError extends Error {}
// עובד ברקע: כל קריאה מקבלת מספר, והתשובה חוזרת אליה
function bg(url) {
  let worker = null, seq = 0; const wait = new Map();
  return (msg, onStep, transfer) => {
    if (!worker) { worker = new Worker(url, { type: "module" });
      worker.onmessage = ({ data: d }) => { const w = wait.get(d.id); if (!w) return; if (d.step) return w.onStep?.(d.step); wait.delete(d.id); d.error ? w.no(new Error(d.error)) : w.ok(d); };
      worker.onerror = e => { for (const w of wait.values()) w.no(new Error(e.message || "worker")); wait.clear(); worker.terminate(); worker = null; }; }
    const id = ++seq; return new Promise((ok, no) => { wait.set(id, { ok, no, onStep }); worker.postMessage({ ...msg, id }, transfer); });
  };
}
const call = bg(new URL("./terrain-worker.js", import.meta.url)), phone = bg(new URL("./trail-worker.js", import.meta.url));
// קודם הרשת. בלי קליטה, או כשהיא לא עונה תוך 3 שניות, מחשבים בטלפון מהמפות השמורות. מי שמסיים ראשון קובע
let slow = 0; const OFF = "בלי קליטה מחפשים דרך במפות ששמורות בטלפון, וכאן לא נמצאה דרך כזאת";
async function hedge(online, local) {
  if (navigator.onLine === false) return local(); const t0 = Date.now(); let over = false;
  const net = online().then(v => { over = true; if (Date.now() - t0 < 2500) slow = 0; return v; }), go = Promise.race([new Promise(ok => setTimeout(ok, Date.now() - slow < 60000 ? 0 : 3000)), net.then(() => {}, () => {})]);
  const loc = go.then(() => { if (over) throw 0; return local(); }).then(v => { if (!over) slow = Date.now(); return v; });
  try { return await Promise.any([net, loc]); } catch (e) { throw e.errors?.[0] || e; }
}
const phoneLines = async m => { const r = await phone(m).catch(() => null); if (!r?.out) throw new RouteError(OFF); return r.out; };
export const trailRoutes = async (stops, alternates = 2, raw = false) => shape(stops, await hedge(() => netRoutes(stops, alternates), () => phoneLines({ mode: "routes", stops, alt: alternates })), raw);
async function netRoutes(stops, alternates) {
  let lines = []; try {
    const j = await post("route", { ...PED, locations: stops.map(p => ({ lat: p[1], lon: p[0] })), ...(stops.length === 2 && alternates ? { alternates } : {}) });
    lines = [legs(j.trip), ...(j.alternates || []).map(x => legs(x.trip))];
  } catch {
    try { const j = await net(`${BR}?lonlats=${stops.map(p => p[0].toFixed(6) + "," + p[1].toFixed(6)).join("|")}&profile=hiking-mountain&alternativeidx=0&format=geojson`, {}, 20000); lines = [j.features[0].geometry.coordinates.map(c => [c[0], c[1]])]; }
    catch { throw new RouteError("לא נמצא חיבור בשבילים ממופים, או ששירות הניתוב לא זמין כרגע"); }
  } return lines;
}
function shape(stops, lines, raw) {
  const a = stops[0], b = stops[stops.length - 1];
  const direct = lineLen(stops), out = [];
  for (const l of lines) { if (l.length < 2) continue; if (raw) { out.push({ raw: l }); continue; } const d = dock(l, a, b), len = lineLen(d.line); if (d.stub > direct * .7 && direct > 60) continue; if (out.some(o => Math.abs(o.len - len) < len * .015)) continue; out.push({ ...d, len, far: len > direct * 4 + 300 && len - direct > 3000 }); }
  if (!out.length) throw new RouteError("אין שביל ממופה שמחבר בין הנקודות");
  return out;
}
// כמה קטעים בבקשה אחת, כל אחד בנפרד. כך הנקודה שביניהם נופלת על אותו מקום בשביל משני הצדדים
export const trailLegs = (stops, through = false) => hedge(() => netLegs(stops, through), () => phoneLines({ mode: "legs", stops, through }));
async function netLegs(stops, through) {
  try { const j = await post("route", { ...PED, locations: stops.map((p, i) => ({ lat: p[1], lon: p[0], type: through && i && i < stops.length - 1 ? "break_through" : "break" })) }), L = j.trip.legs.map(l => dec6(l.shape)); if (L.length === stops.length - 1 && L.every(l => l.length)) return L; } catch {}
  return Promise.all(stops.slice(1).map((p, i) => netRoutes([stops[i], p], 0).then(r => r[0])));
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
// כמה קו מתרחק מהקו שציירו: ממוצע ומקסימום, לשני הכיוונים
function apart(line, src) {
  const c1 = cumLen(src), c2 = cumLen(line), smp = (l, c) => { const L = c[c.length - 1], k = Math.min(60, Math.max(4, Math.ceil(L / 60))); return Array.from({ length: k + 1 }, (_, i) => pointAt(l, c, L * i / k)); };
  const a = smp(line, c2).map(p => nearestOn(p, src, c1).dist), b = smp(src, c1).map(p => nearestOn(p, line, c2).dist); return { avg: (a.reduce((x, y) => x + y, 0) / a.length + b.reduce((x, y) => x + y, 0) / b.length) / 2, max: Math.max(...a, ...b) };
}
// נקודת ביניים שנפלה על שביל צדדי יוצרת הלוך וחזור מיותר. מוחקים אותו, אלא אם גם בקו המקורי נכנסים לשם
export function unspur(line, src) {
  const c = src && cumLen(src), eq = (a, b) => hav(a, b) < 1.5; let l = line;
  for (let guard = 0; guard < 40; guard++) {
    let hit = null; for (let i = 1; i < l.length - 1 && !hit; i++) { let k = 1; while (i - k >= 0 && i + k < l.length && eq(l[i - k], l[i + k])) k++; if (--k && !(src && nearestOn(l[i], src, c).dist < 40)) hit = [i - k, i + k]; } if (!hit) return l; l = [...l.slice(0, hit[0]), ...l.slice(hit[1])];
  } return l;
}
// דרך בשבילים שמחליפה חתיכת קו: קודם ישר בין הקצוות, ואם היא מתרחקת עוברים גם ליד נקודות מהקו עצמו
async function along(src, far) {
  const c = cumLen(src), L = c[c.length - 1], D = hav(src[0], src[src.length - 1]), tries = []; if (D > 40) tries.push([src[0], src[src.length - 1]]);
  for (const k of far ? [3, 7] : L > 500 ? [Math.min(9, Math.max(1, Math.round(L / 1200))), Math.min(18, Math.max(2, Math.round(L / 450)))] : []) tries.push(Array.from({ length: k + 2 }, (_, i) => pointAt(src, c, L * i / (k + 1))).filter((p, i, a) => !i || hav(p, a[i - 1]) > 60));
  let best = null; for (const st of tries) { if (st.length < 2) continue; let R; try { R = await trailRoutes(st, st.length === 2 ? 2 : 0, true); } catch { continue; }
    for (const r of R) { const line = unspur(r.raw, src); if (line.length < 2) continue; const q = apart(line, src), len = lineLen(line), score = q.avg + q.max * .25 + Math.max(0, len / L - 1.25) * L * .12, ok = far || q.max <= Math.max(220, L * .38) && q.avg <= Math.max(110, L * .16) && len < L * 1.9 + 250; if (ok && (!best || score < best.score)) best = { line, score, ...q, len }; }
    if (best && best.avg < Math.max(45, L * .05)) break; }
  return best;
}
// הגישה מהקו אל השביל: קצרה בקו ישר, ארוכה לפי השטח
async function reach(a, b) { const D = hav(a, b); if (D < 5) return null; if (D > 70 && D < 30000) try { const r = await terrainRoutes({ start: a, goal: b }); if (r.routes[0]) return { snap: true, est: D, pts: r.routes[0].line }; } catch {} return { snap: true, est: D > 70 ? D : 0, pts: [a.slice(0, 2), b.slice(0, 2)] }; }
export async function matchTrail(pts, marked = [], far = false, keep = false) {
  const D = densify(pts, 40), ix = new Map(D.map((p, i) => [p, i])), s = simplify(D, 3), idx = s.map(p => ix.get(p)); let c = null, net = true;
  try { c = await hedge(async () => { const c = await trace(s, 80, 30); if (onPct(c) < .5) { const w = await trace(s, 100, 50).catch(() => null); if (w && onPct(w) > onPct(c)) return w; } return c; }, async () => { const r = await phone({ mode: "match", pts: s.map(p => [p[0], p[1]]), R: 80 }); if (!r.cand.some(Boolean)) throw 0; return r.cand; }); } catch { c = null; }
  if (!c) { net = await trailRoutes([pts[0], pts[pts.length - 1]], 0).then(() => true, () => false); c = s.map(() => null); } const loc = marked.length ? localMatch(s, marked, net ? 70 : 150) : []; c = c.map((q, i) => q || loc[i] || null);
  const r = { ...stitch(D, idx, c), net, est: 0 }; if (!r.parts.length) r.parts = [{ snap: false, pts: D }]; if (keep && !far) return faithful(D, r); if (!net) return r;
  // מה שנשאר בחוץ: מחפשים לו דרך בשבילים בין שני הקטעים שכן הוצמדו
  const P = r.parts, ends = P.map((p, i) => { if (p.snap) return null; const a = P[i - 1], b = P[i + 1], l = [...(a ? [a.pts[a.pts.length - 1]] : []), ...p.pts, ...(b ? [b.pts[0]] : [])]; return l.length > 1 && lineLen(l) > 60 ? { l, a, b } : null; }), only = P.every(p => !p.snap);
  const fix = await pool(ends.map(e => async () => { if (!e) return null; const q = await along(e.l, far || only).catch(() => null); if (!q) return null; const A = await reach(e.l[0], q.line[0]), B = await reach(q.line[q.line.length - 1], e.l[e.l.length - 1]); if ((A?.est || 0) + (B?.est || 0) > Math.max(q.len * 1.5, 1500) && !only && !far) return null; return { ...q, list: [A, { snap: true, pts: q.line }, B].filter(Boolean) }; }));
  let on = r.on, sum = r.avg * r.on; r.parts = P.flatMap((p, i) => { const f = fix[i]; if (!f) return [p]; const L = Math.min(lineLen(ends[i].l), r.total - on); on += L; sum += f.avg * L; r.max = Math.max(r.max, f.max); r.est += f.list.reduce((s, x) => s + (x.est ? lineLen(x.pts) : 0), 0); f.list[0].from = ends[i].l[0]; f.list[f.list.length - 1].to = ends[i].l[ends[i].l.length - 1]; return f.list; });
  r.on = on; r.pct = Math.min(1, on / (r.total || 1)); r.avg = on ? sum / on : 0; r.far = only && r.pct > 0;
  // תפירה מכמה חתיכות יוצרת לפעמים עיקוף קטן. אם יש דרך רצופה אחת שקרובה לקו באותה מידה וקצרה ממנה, היא עדיפה
  const joined = r.parts.flatMap(p => p.pts); if (!only && fix.some(Boolean) && lineLen(pts) < 60000 && r.pct > .9) { const q = await along(D, false).catch(() => null), z = apart(joined, D); if (q && q.len < lineLen(joined) - 20 && q.avg < z.avg * 1.35 + 15 && hav(pts[0], q.line[0]) < 70 && hav(pts[pts.length - 1], q.line[q.line.length - 1]) < 70) { r.parts = [{ snap: true, pts: q.line, from: pts[0], to: pts[pts.length - 1] }]; r.pct = 1; r.on = r.total; r.avg = q.avg; r.max = q.max; r.est = 0; } }
  return r;
}

// ---------- גבהים ----------
const dem = new Map();
function demTile(z, x, y) {
  const k = `${z}/${x}/${y}`;
  if (!dem.has(k)) {
    dem.set(k, (async () => {
      const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`, { signal: AbortSignal.timeout?.(12000) }); if (!r.ok) throw 0;
      const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: "none" }).catch(() => null); if (!bmp) throw 0;
      const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
      const d = g.getImageData(0, 0, 256, 256).data, o = new Float32Array(65536); for (let i = 0; i < 65536; i++) o[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      return o;
    })().catch(() => { dem.delete(k); return null; }));
    if (dem.size > 320) dem.delete(dem.keys().next().value);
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
export const MAX_TERRAIN = 120000; const DETAIL = 12000;
async function mosaic(pts, pad, z = 13, lim = 1.4e6, zMin = 11) {
  const [w, s, e, n] = bbox(pts, pad);
  while (z > zMin && (px(e, z) - px(w, z)) * (py(s, z) - py(n, z)) > lim) z--;
  const x0 = Math.floor(px(w, z)), y0 = Math.floor(py(n, z)), W = Math.ceil(px(e, z)) - x0, H = Math.ceil(py(s, z)) - y0, elev = new Float32Array(W * H), jobs = [];
  for (let tx = x0 >> 8; tx <= (x0 + W - 1) >> 8; tx++) for (let ty = y0 >> 8; ty <= (y0 + H - 1) >> 8; ty++) jobs.push(demTile(z, tx, ty).then(t => {
    if (!t) throw new RouteError("נתוני הגובה לא נטענו. בדקו את החיבור ונסו שוב");
    for (let y = Math.max(y0, ty * 256); y < Math.min(y0 + H, ty * 256 + 256); y++) { const a = Math.max(x0, tx * 256), b = Math.min(x0 + W, tx * 256 + 256), k = (y - ty * 256) * 256; elev.set(t.subarray(k + a - tx * 256, k + b - tx * 256), (y - y0) * W + a - x0); }
  }));
  await Promise.all(jobs); return { z, x0, y0, W, H, elev };
}
async function pool(jobs, k = 3) { const out = []; let i = 0; await Promise.all(Array.from({ length: k }, async () => { while (i < jobs.length) { const j = i++; out[j] = await jobs[j](); } })); return out; }
const half = (l, d, second) => { const c = cumLen(l), m = lerpAt(l, c, d), i = c.findIndex(x => x > d); return second ? [m, ...l.slice(i)] : [...l.slice(0, i), m]; };
const lerpAt = (l, c, d) => { const i = Math.max(1, c.findIndex(x => x >= d)), t = (d - c[i - 1]) / (c[i] - c[i - 1] || 1); return lerpPt(l[i - 1], l[i], t).slice(0, 2); };
// מסלול שטח ארוך: קודם כיוון כללי ברשת גסה, אחר כך כל 7 ק״מ ברזולוציה מלאה, ולבסוף מחשבים מחדש סביב כל תפר כדי שלא תישאר פנייה מלאכותית
async function longTerrain({ stops, onStep, alive }) {
  const routes = [], Q = { cliffs: true, zones: true, tiles: 0, miss: 0, cell: 0 }, check = () => { if (alive && !alive()) throw new RouteError("הופסק"); }, prog = { done: 0, total: 0 }, seen = q => { Q.cliffs &&= q.cliffs; Q.zones &&= q.zones; Q.miss += q.miss; Q.tiles += q.tiles; Q.cell = Math.max(Q.cell, q.cell); };
  const leg = async (a, b, guide, prof) => { for (const pad of [900, 2600]) { check(); const m = await mosaic([a, b, ...guide], pad), r = await call({ ...m, mode: "leg", start: a, goal: b, prof }, null, [m.elev.buffer]); if (r.line) { seen(r.quality); return r.line; } } return null; };
  const work = async prof => {
    const all = [];
    for (let i = 1; i < stops.length; i++) { check(); const a = stops[i - 1], b = stops[i], D = hav(a, b), m = await mosaic([a, b], Math.min(12000, Math.max(2500, D * .16)), 12, 1.3e6, 9), r = await call({ ...m, mode: "coarse", start: a, goal: b, prof }, null, [m.elev.buffer]); if (!r.legs) return null; all.push(r.legs); }
    prog.total += all.reduce((s, l) => s + l.length * 2 - 1, 0); const tick = x => { prog.done++; onStep?.({ ...prog }); return x; }; let line = [];
    for (const L of all) {
      const A = await pool(L.map(l => () => leg(l.a, l.b, l.guide, prof).then(tick))); if (A.some(x => !x)) return null; const mid = A.map(l => lineLen(l) / 2);
      const B = await pool(A.slice(1).map((l, i) => async () => { const p = half(A[i], mid[i], true), q = half(l, mid[i + 1]), r = await leg(p[0], q[q.length - 1], [...p, ...q], prof); return tick(r || [...p, ...q.slice(1)]); }));
      const parts = A.length > 1 ? [half(A[0], mid[0]), ...B, half(A[A.length - 1], mid[mid.length - 1], true)] : A; for (const p of parts) line = line.concat(line.length ? p.slice(1) : p);
    }
    return line;
  };
  for (const prof of ["gentle", "direct"]) { const line = await work(prof); if (line) routes.push({ prof, line }); }
  const { reports } = await analyzeLines(routes.map(r => r.line), alive); routes.forEach((r, i) => r.report = reports[i]);
  if (routes.length === 2 && Math.abs(routes[0].report.dist - routes[1].report.dist) < 60 && Math.abs(routes[0].report.up - routes[1].report.up) < 15) routes.pop();
  return { routes, quality: Q, reports: [] };
}
export async function terrainRoutes({ start, goal, vias = [], lines = [], onStep, alive }) {
  const stops = goal ? [start, ...vias, goal] : [start], D = lineLen(stops); if (D > MAX_TERRAIN) throw new RouteError(`ניתוח שטח אפשרי עד ${MAX_TERRAIN / 1000} ק״מ בקו ישר`);
  if (D > DETAIL) { const [r, l] = [await longTerrain({ stops, onStep, alive }), lines.length ? await analyzeLines(lines, alive).catch(() => null) : null]; return { ...r, reports: l?.reports || [] }; }
  const m = await mosaic(stops, goal ? Math.max(700, Math.min(2500, D * .45)) : 2500);
  return call({ ...m, mode: "route", start, goal, vias, lines }, onStep, [m.elev.buffer]);
}
export async function analyzeLines(lines, alive) {          // קו ארוך נבדק בחתיכות של 9 ק״מ, והתוצאות מסוכמות
  if (lines.reduce((s, l) => s + lineLen(l), 0) <= DETAIL) { const m = await mosaic(lines.flat(), 300); return call({ ...m, mode: "analyze", lines }, null, [m.elev.buffer]); }
  const jobs = []; let quality = null;
  lines.forEach((line, k) => { const pts = densify(line, 200); let c = [pts[0]], d = 0; const cut = () => { const l = c; if (l.length > 1) jobs.push({ k, l }); }; for (let i = 1; i < pts.length; i++) { c.push(pts[i]); d += hav(pts[i - 1], pts[i]); if (d > 9000) { cut(); c = [pts[i]]; d = 0; } } cut(); });
  const R = await pool(jobs.map(j => async () => { if (alive && !alive()) throw new RouteError("הופסק"); const m = await mosaic(j.l, 300), r = await call({ ...m, mode: "analyze", lines: [j.l] }, null, [m.elev.buffer]); quality = r.quality; return r.reports[0]; }));
  const reports = lines.map((_, k) => { const o = {}; R.forEach((r, i) => { if (jobs[i].k === k) for (const x in r) o[x] = x === "max" ? Math.max(o[x] || 0, r[x]) : (o[x] || 0) + r[x]; }); return o; }); return { reports, quality };
}
