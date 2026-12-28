// תפירת ההצמדה: כל נקודה בהקלטה קיבלה (או לא) מקום על שביל. מה שתואם עובר לשביל, ומה שאין לו שביל נשאר בדיוק כמו שהוקלט
import { hav, nearestOn, cumLen, bbox, pointAt, lowerIdx, inPoly } from "./geo.js";
const along = (L, a, b) => {                   // הגיאומטריה של שביל בין שני מקומות עליו, לשני הכיוונים
  const r = b < a, [x, y] = r ? [b, a] : [a, b], o = [pointAt(L.l, L.c, x)]; for (let i = lowerIdx(L.c, x) + 1; i < L.l.length && L.c[i] < y; i++) o.push(L.l[i]); o.push(pointAt(L.l, L.c, y)); if (r) o.reverse(); return o.map(p => [p[0], p[1]]);
};
// D = ההקלטה הצפופה, idx = אילו נקודות ממנה נבדקו, cand[i] = { p, L, pos, brk } או null. L = { l, c, fwd }
export function stitch(D, idx, cand, minRun = 70) {
  const cum = cumLen(D), at = i => cum[idx[i]], N = idx.length, total = cum[cum.length - 1] || 1, runs = []; let cur = null, off = [];
  for (let i = 0; i < N; i++) {
    const q = cand[i]; if (!q) { cur = null; continue; } let link = null;
    if (cur) { const w = cand[i - 1], step = at(i) - at(i - 1); if (!q.brk) { if (w.L === q.L) { const d = q.pos - w.pos; if (q.L.fwd && d < 0) { if (d > -60) { q.pos = w.pos; q.p = w.p; link = []; } } else if (Math.abs(d) <= step * 3 + 150) link = along(q.L, w.pos, q.pos).slice(1); } else if (hav(w.p, q.p) <= step * 2 + 80) link = [q.p]; } }
    if (!link) runs.push(cur = { a: i, b: i, pts: [q.p] }); else { cur.b = i; for (const p of link) cur.pts.push(p); }
  }
  const good = runs.filter(r => r.b > r.a && at(r.b) - at(r.a) >= Math.min(minRun, total * .5)), parts = []; let last = 0, on = 0, first = true;
  const keep = (a, b, s, e) => { const p = D.slice(a + (s ? 0 : 1), b + (e ? 1 : 0)); if (p.length) parts.push({ snap: false, pts: p }); };
  for (const r of good) { keep(last, idx[r.a], first, false); parts.push({ snap: true, pts: r.pts, from: D[idx[r.a]], to: D[idx[r.b]] }); on += at(r.b) - at(r.a); last = idx[r.b]; first = false; for (let i = r.a; i <= r.b; i++) off.push(hav(D[idx[i]], cand[i].p)); }
  if (good.length) keep(last, D.length - 1, false, true);
  return { parts, pct: Math.min(1, on / total), on, total, avg: off.length ? off.reduce((a, b) => a + b, 0) / off.length : 0, max: off.length ? off.reduce((a, b) => Math.max(a, b), 0) : 0 };
}
// הקלטה היא מה שקרה בפועל. שביל מחליף אותה רק במקום שבו הלכו עליו ממש: עד tol מטרים מהקו, לשני הכיוונים. כל השאר נשאר כמו שהוקלט
export function faithful(D, r, tol = 25, minRun = 70) {
  const ix = new Map(D.map((p, i) => [p, i])), N = D.length, cum = cumLen(D), take = new Array(N).fill(null), spans = [];
  for (const part of r.parts) {
    if (!part.snap || part.pts.length < 2) continue; const i0 = ix.get(part.from), i1 = ix.get(part.to); if (i0 == null || i1 == null || i1 <= i0) continue;
    const L = { l: part.pts, c: cumLen(part.pts) }; let pos = 0;
    for (let i = i0; i <= i1; i++) { const step = i > i0 ? cum[i] - cum[i - 1] : 0, q = nearestOn(D[i], L.l, L.c, Math.max(0, pos - 30), pos + step * 1.5 + 40); if (q.dist <= tol && (i === i0 || q.d - pos <= step * 1.5 + 30)) { take[i] = { L, pos: Math.max(pos, q.d), off: q.dist }; pos = Math.max(pos, q.d); } else pos = Math.min(L.c.at(-1), pos + step); }
  }
  // גם השביל עצמו לא מתרחק מההקלטה: עיקוף שהשביל עושה ואתם לא עשיתם לא נכנס
  const stays = (line, a, b) => { const src = D.slice(a, b + 1), c = cumLen(src), lc = cumLen(line), len = lc.at(-1); for (let d = 0; d <= len; d += 20) if (nearestOn(pointAt(line, lc, d), src, c).dist > tol) return false; return true; };
  for (let a = 0; a < N; a++) {
    if (!take[a]) continue; let b = a; while (b + 1 < N && take[b + 1]?.L === take[a].L) b++;
    if (cum[b] - cum[a] >= Math.min(minRun, cum[N - 1] * .5)) { const line = along(take[a].L, take[a].pos, take[b].pos); if (line.length > 1 && stays(line, a, b)) spans.push({ a, b, line }); } a = b;
  }
  const parts = []; let at = 0, on = 0, sum = 0, max = 0;
  const own = (a, b) => { const p = D.slice(a, b + 1); if (p.length > 1) parts.push({ snap: false, pts: p }); };
  for (const s of spans) { own(at, s.a); parts.push({ snap: true, pts: s.line, from: D[s.a], to: D[s.b] }); const len = cum[s.b] - cum[s.a]; on += len; let k = 0; for (let i = s.a; i <= s.b; i++) { k += take[i].off; max = Math.max(max, take[i].off); } sum += k / (s.b - s.a + 1) * len; at = s.b; }
  own(at, N - 1); if (!parts.length) parts.push({ snap: false, pts: D });
  return { ...r, parts, on, pct: Math.min(1, on / (r.total || 1)), avg: on ? sum / on : 0, max };
}
export const nearLines = (pts, lines, m) => { const b = bbox(pts, m); return lines.filter(l => { if (l.length < 2) return false; const q = bbox(l); return !(q[0] > b[2] || q[2] < b[0] || q[1] > b[3] || q[3] < b[1]); }).map(l => ({ l, c: cumLen(l) })); };
// התאמה במכשיר עצמו, לפי השבילים המסומנים: הרצף הזול ביותר, כדי שלא נקפוץ בין שבילים שכנים
export function localMatch(s, lines, R = 70) {
  const L = nearLines(s, lines, R); if (!L.length) return s.map(() => null); const cols = []; let prev = [{ c: 0, q: null }];
  s.forEach((p, i) => {
    const step = i ? hav(s[i - 1], p) : 0, st = L.map(l => { const r = nearestOn(p, l.l, l.c); return r.dist <= R ? { p: pointAt(l.l, l.c, r.d).slice(0, 2), L: l, pos: r.d, d: r.dist } : null; }).filter(Boolean).sort((a, b) => a.d - b.d).slice(0, 6);
    prev = [...st, null].map(q => { let best = { c: Infinity }; prev.forEach((w, k) => { const a = w.q; let t = !a && !q ? 0 : !a || !q ? 2.5 : a.L === q.L ? Math.min(6, Math.abs(Math.abs(q.pos - a.pos) - step) / 30) : 1.2 + Math.min(8, Math.max(0, hav(a.p, q.p) - step) / 15); t += w.c; if (t < best.c) best = { c: t, k }; }); return { q, k: best.k, c: best.c + (q ? q.d / 22 : 2.8) }; }); cols.push(prev);
  });
  const out = []; let k = prev.reduce((b, x, i) => x.c < prev[b].c ? i : b, 0); for (let i = cols.length - 1; i >= 0; i--) { out[i] = cols[i][k].q; k = cols[i][k].k; } return out;
}
export function trailShare(pts, cum, lines, R = 25) { const L = nearLines(pts, lines, R), len = cum[cum.length - 1]; if (!L.length || !len) return 0; const st = Math.max(40, len / 500); let on = 0, k = 0; for (let d = 0; d <= len; d += st, k++) { const p = pointAt(pts, cum, d); if (L.some(l => nearestOn(p, l.l, l.c).dist <= R)) on++; } return on / k; }
export const featLines = fc => fc.features.flatMap(f => f.geometry?.type === "LineString" ? [f.geometry.coordinates] : f.geometry?.type === "MultiLineString" ? f.geometry.coordinates : []);
// כמה מטרים בתוך שמורה או גן לאומי בישראל, רחוק משביל שמסומן בצבע
export function offMarked(L, marked, zones, R = 25) {
  const Z = zones.filter(f => f.properties.k === "nr" && !/[\u0600-\u06ff]/.test(f.properties.name || "")).map(f => { const p = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates; return { p, b: bbox(p.flatMap(q => q[0])) }; }); let m = 0;
  for (const l of L) { if (l.length < 2) continue; const c = cumLen(l), len = c[c.length - 1], n = Math.max(1, Math.round(len / Math.max(20, len / 800))), near = nearLines(l, marked, R); for (let i = 0; i < n; i++) { const p = pointAt(l, c, len * (i + .5) / n); if (Z.some(z => p[0] >= z.b[0] && p[0] <= z.b[2] && p[1] >= z.b[1] && p[1] <= z.b[3] && z.p.some(q => inPoly(p, q))) && !near.some(x => nearestOn(p, x.l, x.c).dist <= R)) m += len / n; } }
  return m;
}
