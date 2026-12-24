// רץ ברקע: קורא את המפות השמורות בטלפון ומחפש בהן דרך. לא פונה לרשת אף פעם
import { decodeTile } from "./mvt.js"; import { buildNet, walkCost, routes, routeLegs, match } from "./graph.js"; import { bbox, hav, projSeg, pointAt, cumLen } from "./geo.js";
const Z = 14, N = 2 ** Z, tiles = new Map(), O = { ignoreVary: true }, X = lo => (lo + 180) / 360 * N, Y = la => { const s = Math.sin(la * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N; }, LL = (x, y) => [x / N * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / N))) * 180 / Math.PI];
let marked = null; const trails = () => marked ||= (async () => { const r = await caches.match(new URL("../data/trails.json", import.meta.url).href, O); if (!r) throw 0; return (await r.json()).features.flatMap(f => f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates).map(l => ({ l, b: bbox(l) })); })().catch(() => { marked = null; return []; });
async function tile(x, y) {
  const k = x + "/" + y; if (tiles.has(k)) return tiles.get(k); const r = await caches.match(`https://tiles.openfreemap.org/planet/x/${Z}/${k}.pbf`, O).catch(() => null); if (!r) return null; let o = null;
  try { o = []; for (const f of decodeTile(await r.arrayBuffer(), Z, x, y, ["transportation"]).transportation || []) { const w = f.type === 2 && walkCost(f.props); if (w) for (const l of f.lines) o.push({ l, w, br: !!f.props.brunnel && f.props.brunnel !== "ford" }); } } catch { return null; }
  tiles.set(k, o); if (tiles.size > 500) tiles.delete(tiles.keys().next().value); return o;
}
let last = { k: "", g: null };
async function net(line, pad) {                 // כל האריחים שקרובים לקו
  const [w, s, e, n] = bbox(line, pad), want = []; for (let x = Math.floor(X(w)); x <= Math.floor(X(e)); x++) for (let y = Math.floor(Y(n)); y <= Math.floor(Y(s)); y++) { const c = LL(x + .5, y + .5), half = hav(LL(x, y), LL(x + 1, y + 1)) / 2; let d = line.length < 2 ? hav(c, line[0]) : Infinity; for (let i = 1; i < line.length && d > pad; i++) d = Math.min(d, projSeg(c, line[i - 1], line[i]).dist); if (d <= pad + half) want.push([x, y]); }
  if (want.length > 900) return { g: null, big: true }; const T = await Promise.all(want.map(t => tile(...t))), have = T.filter(Boolean).length, k = want.map((t, i) => t.join("/") + (T[i] ? "+" : "-")).join(); if (last.k === k) return last;
  const lines = T.flatMap(t => (t || []).map(x => ({ l: x.l, w: x.w, br: x.br }))), miss = new Set(want.filter((t, i) => !T[i]).map(t => t.join("/")));
  // איפה שאין מפה שמורה עדיין יש את השבילים המסומנים, שנשמרים עם האתר לכל הארץ
  if (miss.size) { const [a, b, c, d] = bbox(line, pad); for (const m of await trails()) { if (m.b[0] > c || m.b[2] < a || m.b[1] > d || m.b[3] < b) continue; let cur = []; const end = () => { if (cur.length > 1) lines.push({ l: cur, w: 1, tol: 15 }); cur = []; }; for (let i = 1; i < m.l.length; i++) { const p = m.l[i - 1], q = m.l[i]; if ([p, q].some(z => miss.has(Math.floor(X(z[0])) + "/" + Math.floor(Y(z[1]))))) { if (!cur.length) cur.push(p.slice(0, 2)); cur.push(q.slice(0, 2)); } else end(); } end(); } }
  return last = { k, g: buildNet(lines), have, all: want.length };
}
onmessage = async ({ data: q }) => {
  try {
    if (q.mode === "match") { const L = cumLen(q.pts), n = Math.ceil(L[L.length - 1] / 1500), c = Array.from({ length: n + 1 }, (_, i) => pointAt(q.pts, L, i * L[L.length - 1] / Math.max(1, n)).slice(0, 2)), r = await net(c, 1200); return postMessage({ id: q.id, ok: true, map: !!r.g, cand: match(r.g, q.pts, q.R) }); }
    const D = q.stops.slice(1).reduce((s, p, i) => Math.max(s, hav(q.stops[i], p)), 0); let out = null, r; for (const pad of [Math.max(1500, Math.min(5000, D * .3)), Math.max(5000, Math.min(12000, D * .7))]) { r = await net(q.stops, pad); if (!r.g) { if (r.big) break; continue; } out = q.mode === "legs" ? routeLegs(r.g, q.stops, q.through) : routes(r.g, q.stops, q.alt); if (out) break; }
    postMessage({ id: q.id, ok: true, map: !!r.g, have: r.have, out });
  } catch (e) { postMessage({ id: q.id, error: String(e?.stack || e) }); }
};
