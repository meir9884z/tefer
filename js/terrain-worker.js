// רץ ברקע: בונה את רשת השטח ומחשב חיבורים, כדי שהמפה תישאר חלקה
import { makeGrid, drawLine, fillPoly, search, solve, addCliff, analyze, elevAt, T } from "./terrain-core.js";
import { decodeTile } from "./mvt.js";
import { bbox, hav } from "./geo.js";
let tileUrl = null; const tiles = new Map(), files = {};
const json = n => files[n] ||= fetch(new URL(`../data/${n}.json`, import.meta.url)).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { delete files[n]; return null; });
async function tile(z, x, y) {
  const k = `${z}/${x}/${y}`;
  if (!tiles.has(k)) tiles.set(k, (async () => {
    tileUrl ||= fetch("https://tiles.openfreemap.org/planet").then(r => r.json()).then(j => j.tiles[0]).catch(() => { setTimeout(() => tileUrl = null, 5000); return "https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf"; });
    const r = await fetch((await tileUrl).replace("{z}", z).replace("{x}", x).replace("{y}", y), { signal: AbortSignal.timeout?.(12000) }); if (r.status === 404 || r.status === 204) return {}; if (!r.ok) throw 0;
    return decodeTile(await r.arrayBuffer(), z, x, y, ["transportation", "waterway", "water", "building"]);
  })().catch(() => { tiles.delete(k); return null; }));
  if (tiles.size > 260) tiles.delete(tiles.keys().next().value);
  return tiles.get(k);
}
async function build(q) {
  const g = makeGrid(q), [w, n] = g.ll(0, 0), [e, s] = g.ll(g.W - 1, g.H - 1), hit = b => !(b[0] > e || b[2] < w || b[1] > n || b[3] < s), Z = 14, N = 2 ** Z;
  const tx = lon => Math.floor((lon + 180) / 360 * N), ty = lat => { const q = Math.sin(lat * Math.PI / 180); return Math.floor((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N); };
  const jobs = []; for (let x = tx(w); x <= tx(e); x++) for (let y = ty(n); y <= ty(s); y++) jobs.push(tile(Z, x, y));
  const il = (w + e) / 2 > 34.2 && (w + e) / 2 < 35.92 && (s + n) / 2 > 29.45 && (s + n) / 2 < 33.35;   // נתוני המצוקים והאזורים מכסים רק את ישראל
  const [vt, cliffs, zones] = await Promise.all([Promise.all(jobs), json("cliffs"), json("zones")]);
  const miss = vt.filter(t => !t).length, trails = [];
  for (const t of vt) if (t) {
    for (const f of t.water || []) if (f.props.intermittent !== 1) fillPoly(g, f.lines, g.block, 1);
    for (const f of t.building || []) fillPoly(g, f.lines, g.block, 1);
    for (const f of t.waterway || []) { const wet = f.props.class === "river" && f.props.intermittent !== 1 && !f.props.brunnel; for (const l of f.lines) { drawLine(g, l, g.stream, 1); if (wet) drawLine(g, l, g.block, 1); } }
    for (const f of t.transportation || []) {
      const c = f.props.class, b = f.props.brunnel; if (f.type !== 2 || f.props.access === "no") continue;
      if ((c === "motorway" || c === "rail" || c === "transit") && !b) f.lines.forEach(l => drawLine(g, l, g.block, 1));
      else if (["trunk", "primary", "secondary"].includes(c)) f.lines.forEach(l => drawLine(g, l, g.trail, T.ROAD));
      else if (["path", "track", "minor", "service", "tertiary"].includes(c)) trails.push(...f.lines);
    }
  }
  for (const l of trails) { drawLine(g, l, g.trail, T.TRAIL); const bb = bbox(l, g.cell * 2); g.lines.push({ c: l, bb }); }
  if (cliffs) for (const c of cliffs.c) if (hit(c.b ||= bbox(c.l))) addCliff(g, c.l);
  if (zones) for (const f of zones.features) { const v = f.properties.k === "mil" ? 1 : 2; for (const p of f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) if (hit(bbox(p[0]))) fillPoly(g, p, g.zone, v); }
  return { g, quality: { cliffs: !!cliffs && il && !cliffs.gaps.some(hit), zones: !!zones && il, tiles: vt.length, miss, cell: g.cell } };
}
// שלב ראשון של מסלול ארוך: רשת גסה של כל האזור, שממנה יוצאים רק הכיוון הכללי ונקודות המעבר לחישוב המפורט
async function coarse(q) {
  const g = makeGrid(q), [w, n] = g.ll(0, 0), [e, s] = g.ll(g.W - 1, g.H - 1), hit = b => !(b[0] > e || b[2] < w || b[1] > n || b[3] < s), Z = 10, N = 2 ** Z, tx = lon => Math.floor((lon + 180) / 360 * N), ty = lat => { const q = Math.sin(lat * Math.PI / 180); return Math.floor((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * N); };
  const jobs = []; for (let x = tx(w); x <= tx(e); x++) for (let y = ty(n); y <= ty(s); y++) jobs.push(tile(Z, x, y)); const [vt, cliffs, zones, trails] = await Promise.all([Promise.all(jobs), json("cliffs"), json("zones"), json("trails")]); g.pen = new Uint8Array(g.W * g.H);
  for (const t of vt) for (const f of t?.water || []) if (f.props.intermittent !== 1) fillPoly(g, f.lines, g.block, 1);
  for (const f of trails?.features || []) for (const l of f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates) if (hit(f.bb ||= bbox(f.geometry.type === "LineString" ? l : f.geometry.coordinates.flat()))) drawLine(g, l, g.trail, T.TRAIL);
  if (cliffs) for (const c of cliffs.c) if (hit(c.b ||= bbox(c.l))) drawLine(g, c.l, g.pen, 1);
  if (zones) for (const f of zones.features) { const v = f.properties.k === "mil" ? 1 : 2; for (const p of f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) if (hit(bbox(p[0]))) fillPoly(g, p, g.zone, v); }
  const r = search(g, q.start, q.goal, q.prof); if (!r) return null; const c = r.cells, pts = c.map(i => g.ll(i % g.W, (i / g.W) | 0)), cum = [0]; for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + hav(pts[i - 1], pts[i]);
  const L = cum[cum.length - 1], k = Math.max(1, Math.round(L / 7000)), out = [{ p: q.start, i: 0 }], bad = i => g.slope[c[i]] + (g.pen[c[i]] || g.block[c[i]] ? 200 : 0) - (g.trail[c[i]] === T.TRAIL ? 25 : 0);
  for (let j = 1; j < k; j++) { const d = L * j / k; let b = -1; for (let i = 0; i < c.length; i++) if (Math.abs(cum[i] - d) < 1300 && (b < 0 || bad(i) < bad(b))) b = i; if (b > out[out.length - 1].i) out.push({ p: pts[b], i: b }); }
  out.push({ p: q.goal, i: c.length - 1 }); return out.slice(1).map((o, j) => ({ a: out[j].p, b: o.p, guide: pts.slice(out[j].i, o.i + 1) }));
}
onmessage = async ({ data: q }) => {
  try {
    if (q.mode === "coarse") return postMessage({ id: q.id, ok: true, legs: await coarse(q) });
    if (q.mode === "leg") { const { g, quality } = await build(q); return postMessage({ id: q.id, ok: true, quality, line: solve(g, q.start, q.goal, q.prof) }); }
    postMessage({ id: q.id, step: "grid" });
    const { g, quality } = await build(q), out = []; let here = false;
    if (q.mode === "analyze") return postMessage({ id: q.id, ok: true, quality, reports: q.lines.map(l => analyze(g, l)) });
    postMessage({ id: q.id, step: "search" });
    const stops = [q.start, ...(q.vias || []), q.goal];
    for (const prof of ["gentle", "direct"]) {
      let line = [], ok = true;
      for (let i = 1; i < stops.length; i++) { const l = solve(g, stops[i - 1], stops[i] || null, prof); if (!l) { ok = false; break; } line = line.concat(line.length ? l.slice(1) : l); }
      if (ok && !q.goal && line.length === 1) here = true; if (ok && line.length > 1) out.push({ prof, line, report: analyze(g, line) });
    }
    // שתי הצעות כמעט זהות: מציגים רק אחת
    if (out.length === 2 && Math.abs(out[0].report.dist - out[1].report.dist) < 25 && Math.abs(out[0].report.up - out[1].report.up) < 8) out.pop();
    postMessage({ id: q.id, ok: true, quality, here, routes: out, reports: (q.lines || []).map(l => analyze(g, l)) });
  } catch (e) { postMessage({ id: q.id, error: String(e?.message || e) }); }
};
