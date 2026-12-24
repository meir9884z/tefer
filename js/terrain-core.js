// ניתוח שטח: רשת גבהים, מכשולים ושבילים, וחיפוש A* על עלות הליכה תלוית כיוון (Tobler).
// הרשת היא הפיקסלים של מודל הגובה (Web Mercator), כך שאין דגימה מחדש.
import { hav, projSeg, simplify, cumLen, climb, densify } from "./geo.js";
export const T = { TRAIL: 1, ROAD: 2 };
export const px = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z;
export const py = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
export function makeGrid({ z, x0, y0, W, H, elev }) {
  const n = W * H, lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * (y0 + H / 2) / (256 * 2 ** z)))) * 180 / Math.PI);
  const g = { z, x0, y0, W, H, elev, cell: 40075016.686 / (256 * 2 ** z) * Math.cos(lat * Math.PI / 180), trail: new Uint8Array(n), block: new Uint8Array(n), cliff: new Uint8Array(n), zone: new Uint8Array(n), stream: new Uint8Array(n), slope: new Float32Array(n), lines: [],
    ll: (x, y) => [(x0 + x + .5) / (256 * 2 ** z) * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y0 + y + .5) / (256 * 2 ** z)))) * 180 / Math.PI],
    xy: p => [px(p[0], z) - x0 - .5, py(p[1], z) - y0 - .5] };
  // שיפוע השטח עצמו (Horn), בלי קשר לכיוון ההליכה
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = (a, b) => elev[Math.min(H - 1, Math.max(0, y + b)) * W + Math.min(W - 1, Math.max(0, x + a))];
    const dx = (e(1, -1) + 2 * e(1, 0) + e(1, 1) - e(-1, -1) - 2 * e(-1, 0) - e(-1, 1)) / (8 * g.cell), dy = (e(-1, 1) + 2 * e(0, 1) + e(1, 1) - e(-1, -1) - 2 * e(0, -1) - e(1, -1)) / (8 * g.cell);
    g.slope[y * W + x] = Math.atan(Math.hypot(dx, dy)) * 180 / Math.PI;
  }
  return g;
}
// סימון קו על הרשת, ארבע־קישורי: אי אפשר "לדלג" באלכסון דרך מצוק
export function drawLine(g, line, layer, v) {
  for (let i = 1; i < line.length; i++) {
    let [x, y] = g.xy(line[i - 1]).map(Math.round); const [a, b] = g.xy(line[i]).map(Math.round);
    if (Math.max(x, a) < 0 || Math.min(x, a) >= g.W || Math.max(y, b) < 0 || Math.min(y, b) >= g.H) continue;
    const dx = Math.abs(a - x), dy = Math.abs(b - y), sx = a > x ? 1 : -1, sy = b > y ? 1 : -1; let ix = 0, iy = 0;
    const set = () => { if (x >= 0 && y >= 0 && x < g.W && y < g.H) layer[y * g.W + x] = v; };
    set(); while (ix < dx || iy < dy) { if ((.5 + ix) * dy < (.5 + iy) * dx) { x += sx; ix++; } else { y += sy; iy++; } set(); }
  }
}
export function fillPoly(g, rings, layer, v) {
  const R = rings.map(r => r.map(p => g.xy(p))); let lo = Infinity, hi = -Infinity;
  for (const r of R) for (const p of r) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  for (let y = Math.max(0, Math.ceil(lo)); y <= Math.min(g.H - 1, hi); y++) {
    const xs = [];
    for (const r of R) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y)) xs.push(r[i][0] + (y - r[i][1]) / (r[j][1] - r[i][1]) * (r[j][0] - r[i][0]));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(g.W - 1, xs[k + 1]); x++) layer[y * g.W + x] |= v;
  }
}
// קווי המצוק עצמם, לא רק המשבצות: משבצת היא כ־30 מ׳, ומצוק יכול לעבור באמצע שלה
export function addCliff(g, line) {
  drawLine(g, line, g.cliff, 1); g.segs ||= []; g.ci ||= new Map();
  for (let i = 1; i < line.length; i++) {
    const a = g.xy(line[i - 1]), b = g.xy(line[i]), x0 = Math.floor(Math.min(a[0], b[0])), x1 = Math.floor(Math.max(a[0], b[0])), y0 = Math.floor(Math.min(a[1], b[1])), y1 = Math.floor(Math.max(a[1], b[1])); if (x1 < 0 || y1 < 0 || x0 >= g.W || y0 >= g.H) continue;
    const k = g.segs.push([a, b]) - 1; for (let y = Math.max(0, y0); y <= Math.min(g.H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(g.W - 1, x1); x++) { const q = y * g.W + x; if (!g.ci.has(q)) g.ci.set(q, []); g.ci.get(q).push(k); }
  }
}
const side = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
const cut = (a, b, c, d) => side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0 && (side(a, b, c) !== 0 || side(a, b, d) !== 0);
// נקודת החצייה הראשונה של קטע (ביחידות רשת) עם קו מצוק, או null
export function hitCliff(g, a, b, pad = 0) {
  if (!g.segs?.length) return null;
  const x0 = Math.floor(Math.min(a[0], b[0]) - pad), x1 = Math.floor(Math.max(a[0], b[0]) + pad), y0 = Math.floor(Math.min(a[1], b[1]) - pad), y1 = Math.floor(Math.max(a[1], b[1]) + pad);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const L = x >= 0 && x < g.W ? g.ci.get(y * g.W + x) : null; if (L) for (const k of L) { const [c, d] = g.segs[k]; if (cut(a, b, c, d)) { const p = side(c, d, a), q = side(c, d, b), t = p === q ? 0 : p / (p - q); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } } }
  return null;
}
// חצייה מותרת רק במקום שבו שביל ממופה עצמו חוצה את המצוק (מעלה, סולם, מדרגות)
function trailPass(g, p) {
  const R = 30 / g.cell, q = g.ll(p[0], p[1]);
  for (const l of g.lines) { if (q[0] < l.bb[0] || q[0] > l.bb[2] || q[1] < l.bb[1] || q[1] > l.bb[3]) continue; l.g ||= l.c.map(g.xy); for (let i = 1; i < l.g.length; i++) { const a = l.g[i - 1], b = l.g[i]; if (Math.max(a[0], b[0]) < p[0] - R || Math.min(a[0], b[0]) > p[0] + R || Math.max(a[1], b[1]) < p[1] - R || Math.min(a[1], b[1]) > p[1] + R) continue; const h = hitCliff(g, a, b); if (h && Math.hypot(h[0] - p[0], h[1] - p[1]) < R) return true; } }
  return false;
}
const crosses = (g, a, b) => { const h = hitCliff(g, a, b); return !!h && !trailPass(g, h); };
// הנקודה הקרובה על שביל ממופה, עד d מטרים
function onTrail(g, p, d) { let b = null, bd = d; for (const l of g.lines) { if (p[0] < l.bb[0] || p[0] > l.bb[2] || p[1] < l.bb[1] || p[1] > l.bb[3]) continue; for (let k = 1; k < l.c.length; k++) { const r = projSeg(p, l.c[k - 1], l.c[k]); if (r.dist < bd) { bd = r.dist; b = [l.c[k - 1][0] + (l.c[k][0] - l.c[k - 1][0]) * r.t, l.c[k - 1][1] + (l.c[k][1] - l.c[k - 1][1]) * r.t]; } } } return b && { p: b, dist: bd }; }
// חיפוש, ואז בדיקת הקו הסופי מול המצוקים. מעבר שחוצה מצוק נפסל ומחפשים שוב. אין קו נקי: אין הצעה
export function solve(g, start, goal, prof) {
  const ban = new Set(), noEnd = new Set();
  for (let k = 0; k < 40; k++) {
    const r = search(g, start, goal, prof, { ban, noEnd }); if (!r) return null; const c = r.cells;
    if (!goal && c.length === 1) { const n = onTrail(g, start, g.cell * 1.6); if (!n || n.dist < 12) return [start.slice(0, 2)]; if (!crosses(g, g.xy(start), g.xy(n.p))) return [start.slice(0, 2), n.p]; noEnd.add(c[0]); continue; }
    const pts = toLine(g, c, start, goal, true), G = pts.map(g.xy); let bad = 0;
    for (let i = 1; i < G.length; i++) if (crosses(g, G[i - 1], G[i])) { bad++; ban.add(c[i - 1] * g.W * g.H + c[Math.min(i, c.length - 1)]); }
    if (bad) continue;
    const s = simplify(pts, 3); for (let i = 1; i < s.length; i++) if (crosses(g, g.xy(s[i - 1]), g.xy(s[i]))) return pts; return s;
  }
  return null;
}
// שני אופי הליכה: "gentle" מוכן ללכת רחוק יותר כדי להימנע ממדרון, "direct" סובל שיפוע
export const PROFILES = {
  gentle: { soft: 12, k: .30, max: 32, side: 20, sideK: 7 },
  direct: { soft: 22, k: .05, max: 40, side: 30, sideK: 9 },
};
const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
export function search(g, start, goal, prof, { avoid = null, ban = null, noEnd = null } = {}) {
  const { W, H, cell, elev, slope, trail, block, cliff, zone, stream } = g, N = W * H, P = PROFILES[prof];
  const cl = (v, m) => Math.min(m - 1, Math.max(0, Math.round(v))), id = p => { const [x, y] = g.xy(p); return cl(y, H) * W + cl(x, W); };
  const s = id(start), t = goal ? id(goal) : -1, tx = t % W, ty = (t / W) | 0;
  const G = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), esc = new Uint8Array(N), S0 = g.xy(start), at = i => i === s ? S0 : [i % W, (i / W) | 0]; esc[s] = 1;   // esc: יציאה ממשבצת שיש בה מצוק, בלי לחצות אותו
  const heapK = [], heapV = [];
  const push = (k, v) => { let i = heapK.length; heapK.push(k); heapV.push(v); while (i) { const p = (i - 1) >> 1; if (heapK[p] <= k) break; heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p; } heapK[i] = k; heapV[i] = v; };
  const pop = () => { const r = heapV[0], k = heapK.pop(), v = heapV.pop(), n = heapK.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heapK[c + 1] < heapK[c]) c++; if (heapK[c] >= k) break; heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c; } heapK[i] = k; heapV[i] = v; } return r; };
  const VMAX = 6 / 3.6, h = i => t < 0 ? 0 : Math.hypot(i % W - tx, ((i / W) | 0) - ty) * cell / VMAX;
  const mv = MOVES.map(([dx, dy]) => ({ dx, dy, L: Math.hypot(dx, dy) * cell, mid: Math.abs(dx) === 2 ? [[dx / 2, 0], [dx / 2, dy]] : Math.abs(dy) === 2 ? [[0, dy / 2], [dx, dy / 2]] : dx && dy ? [[dx, 0], [0, dy]] : [] }));
  G[s] = 0; push(h(s), s); let end = -1, seen = 0;
  while (heapK.length) {
    const c = pop(); if (done[c]) continue; done[c] = 1; seen++;
    if (c === t || (t < 0 && trail[c] === T.TRAIL && !(avoid && avoid[c]) && !noEnd?.has(c))) { end = c; break; }
    const cx = c % W, cy = (c / W) | 0, ct = trail[c];
    for (const m of mv) {
      const x = cx + m.dx, y = cy + m.dy; if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const n = y * W + x; if (done[n] || ban?.size && ban.has(c * N + n)) continue;
      const on = ct === T.TRAIL && trail[n] === T.TRAIL;
      let f = 1;
      if (!on) {
        // מצוק ממופה או מכשול: לא חוצים, גם לא באלכסון. מותר רק לצאת מנקודת ההתחלה או להגיע ליעד
        const free = esc[c] && g.segs, wall = q => cliff[q] && !free || block[q];
        let bad = wall(n) && n !== t && trail[n] !== T.TRAIL;
        for (const [a, b] of m.mid) { const q = (cy + b) * W + cx + a; if (wall(q) && trail[q] !== T.TRAIL) bad = true; }
        if (bad && c !== s) continue; if (g.segs && hitCliff(g, at(c), at(n))) continue;
        const sl = slope[n]; if (sl > P.max && n !== t && trail[n] !== T.TRAIL) continue;
        f = 1 / .6;
        if (sl > P.side) f *= 1 + ((sl - P.side) / P.sideK) ** 2;
        if (trail[n] === T.ROAD) f *= 2.5;
        if (stream[n]) f *= 1.15;
        if (g.pen?.[n]) f *= 3;                  // רשת גסה: יש כאן מצוק, אבל אולי גם מעבר. הבדיקה המפורטת תחליט
        if (zone[n] & 1) f *= 4;                 // שטח אש
        if (zone[n] & 2) f *= 1.5;               // שמורה: אסור לרדת מהשביל, לכן עדיף להיצמד לשבילים
      }
      const gr = (elev[n] - elev[c]) / m.L, deg = Math.abs(Math.atan(gr)) * 57.29578;
      if (!on && deg > P.max) continue;
      if (deg > P.soft) f *= 1 + P.k * ((deg - P.soft) / 4) ** 2;
      const v = VMAX * Math.exp(-3.5 * Math.abs(gr + .05)), k = G[c] + m.L / v * f;
      if (k < G[n]) { G[n] = k; from[n] = c; esc[n] = esc[c] && cliff[n] ? 1 : 0; push(k + h(n), n); }
    }
  }
  if (end < 0) return null;
  const path = []; for (let c = end; c >= 0; c = from[c]) path.push(c);
  path.reverse();
  return { cells: path, cost: G[end], seen };
}
export function toLine(g, cells, start, goal, raw) {
  const { W, trail } = g, on = cells.map((c, i) => trail[c] === T.TRAIL && (trail[cells[i - 1]] === T.TRAIL || trail[cells[i + 1]] === T.TRAIL));
  let pts = cells.map(c => g.ll(c % W, (c / W) | 0));
  // על שביל: הטלה על הקו האמיתי. מחוץ לשביל: החלקה עדינה של המדרגות של הרשת
  const near = pts.map((p, i) => {
    if (!on[i]) return null; let b = null, bd = g.cell * 1.6;
    for (const l of g.lines) { if (p[0] < l.bb[0] || p[0] > l.bb[2] || p[1] < l.bb[1] || p[1] > l.bb[3]) continue; for (let k = 1; k < l.c.length; k++) { const r = projSeg(p, l.c[k - 1], l.c[k]); if (r.dist < bd) { bd = r.dist; b = [l.c[k - 1][0] + (l.c[k][0] - l.c[k - 1][0]) * r.t, l.c[k - 1][1] + (l.c[k][1] - l.c[k - 1][1]) * r.t]; } } }
    return b;
  });
  pts = pts.map((p, i) => near[i] || (i && i < pts.length - 1 && !on[i] ? [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4] : p));
  if (!goal && raw && pts.length > 1) pts[pts.length - 1] = onTrail(g, pts[pts.length - 1], g.cell * 1.6)?.p || pts[pts.length - 1];   // מסיימים על השביל עצמו
  if (start) pts[0] = start.slice(0, 2); if (goal) pts.length > 1 ? pts[pts.length - 1] = goal.slice(0, 2) : pts.push(goal.slice(0, 2));
  return raw ? pts : simplify(pts, 3);
}
export function elevAt(g, p) {
  let [x, y] = g.xy(p); x = Math.min(g.W - 1.001, Math.max(0, x)); y = Math.min(g.H - 1.001, Math.max(0, y));
  const i = x | 0, j = y | 0, a = x - i, b = y - j, e = g.elev, k = j * g.W + i;
  return (e[k] * (1 - a) + e[k + 1] * a) * (1 - b) + (e[k + g.W] * (1 - a) + e[k + g.W + 1] * a) * b;
}
// בדיקת קו כלשהו מול השטח: כך משווים בין קו ישר, שביל והצעת שטח באותן אמות מידה
export function analyze(g, line) {
  const pts = densify(line, 12), cum = cumLen(pts), el = pts.map(p => elevAt(g, p)), c = climb(pts, el, cum), L = cum[cum.length - 1];
  const r = { dist: L, up: c.up, down: c.down, max: 0, on: 0, mil: 0, nr: 0, stream: 0, steep: 0, cliffs: 0, blocked: 0, road: 0 };
  let was = false, j = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = g.xy(pts[i]).map(Math.round), k = y * g.W + x, d = i ? cum[i] - cum[i - 1] : 0, inside = x >= 0 && y >= 0 && x < g.W && y < g.H; if (!inside) { was = false; continue; }
    // "על שביל" = עד רוחב תא אחד משביל ממופה
    let on = false, road = false; for (let a = -1; a <= 1 && !on; a++) for (let b = -1; b <= 1; b++) { const q = (y + b) * g.W + x + a; if (g.trail[q] === T.TRAIL) { on = true; break; } if (g.trail[q] === T.ROAD) road = true; } if (road && !on) r.road += d;
    if (on) r.on += d; else { if (g.zone[k] & 1) r.mil += d; if (g.zone[k] & 2) r.nr += d; if (g.stream[k]) r.stream += d; if (g.block[k]) r.blocked += d; }
    const cl = g.segs ? !!i && crosses(g, g.xy(pts[i - 1]), g.xy(pts[i])) : !!g.cliff[k] && !on; if (cl && !was) r.cliffs++; was = cl;
    while (cum[i] - cum[j] > 45) j++;
    if (cum[i] - cum[j] > 25) { const s = Math.abs(Math.atan((el[i] - el[j]) / (cum[i] - cum[j]))) * 57.29578; if (s > r.max) r.max = s; if (s > 25 && !on) r.steep += d; }
  }
  r.off = L - r.on; return r;
}
