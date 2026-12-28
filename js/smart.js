// כלים חכמים: ניקוי GPS, חפיפות ומפגשים, קיצור לפי מרחק
import { hav, lowerIdx, nearestOn, passes, pointAt, projSeg, lineLen } from "./geo.js"; import { flat, range, setClips, uid, removeRange, cutJoin, reverseTrack, revClips, joinOptions } from "./model.js";
const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1] || 0; };

export function gpsIssues(pts) {
  const steps = []; for (let i = 1; i < pts.length; i++) steps.push(hav(pts[i - 1], pts[i]));
  const lim = Math.max(25, med(steps.filter(s => s > 0)) * 4), drop = new Set(), spikes = [], rests = [], eles = [];
  // קפיצות: עד 3 נקודות שזינקו הצידה וחזרו כמעט לאותו מקום
  for (let i = 0; i < pts.length - 2; i++) {
    for (let k = 1; k <= 3 && i + k + 1 < pts.length; k++) {
      const a = pts[i], c = pts[i + k + 1]; let far = Infinity;
      for (let m = 1; m <= k; m++) far = Math.min(far, hav(a, pts[i + m]), hav(c, pts[i + m]));
      if (far < lim || hav(a, c) > far * .6) continue;
      if (a[3] != null && pts[i + 1][3] != null) { const v = hav(a, pts[i + 1]) / Math.max(1, (pts[i + 1][3] - a[3]) / 1000); if (v < 3) continue; }
      const idx = []; for (let m = 1; m <= k; m++) { idx.push(i + m); drop.add(i + m); }
      spikes.push({ idx, p: pts[i + 1], off: far }); i += k; break;
    }
  }
  // מנוחות: נקודות שמסתובבות סביב עצמן ומוסיפות מרחק שלא הלכנו
  for (let i = 0; i < pts.length - 12;) {
    let j = i, L = 0; while (j + 1 < pts.length && hav(pts[i], pts[j + 1]) < 20) { L += hav(pts[j], pts[j + 1]); j++; }
    if (j - i >= 12 && L > 70) { rests.push({ i, j, p: pts[i], extra: L - hav(pts[i], pts[j]) }); for (let m = i + 1; m < j; m++) drop.add(m); i = j; } else i++;
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1][2], pts[i][2], pts[i + 1][2]];
    if (a != null && b != null && c != null && Math.abs(b - a) > 25 && Math.abs(b - c) > 25 && (b - a) * (b - c) > 0) eles.push(i);
  }
  return { spikes, rests, eles, drop };
}
export function cleanGps(pts, use = { spikes: true, rests: true, eles: true }) {
  const g = gpsIssues(pts), drop = new Set();
  if (use.spikes) g.spikes.forEach(s => s.idx.forEach(i => drop.add(i)));
  if (use.rests) g.rests.forEach(r => { for (let m = r.i + 1; m < r.j; m++) drop.add(m); });
  const fix = use.eles ? new Set(g.eles) : new Set();
  return pts.map((p, i) => fix.has(i) ? [p[0], p[1], (pts[i - 1][2] + pts[i + 1][2]) / 2, p[3], ...p.slice(4)] : p).filter((_, i) => !drop.has(i));
}

function sample(f, step) {                     // דגימה אחידה: [lon, lat, d]
  const out = []; let next = 0;
  for (let i = 0; i < f.pts.length - 1; i++) {
    const L = f.cum[i + 1] - f.cum[i]; if (!L) continue;
    while (next <= f.cum[i + 1]) { const t = (next - f.cum[i]) / L, a = f.pts[i], b = f.pts[i + 1]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, next]); next += step; }
  }
  return out;
}
function hash(S, cell) {
  const g = new Map(), ky = 1 / (cell / 111320), kx = ky * Math.cos((S[0]?.[1] || 31) * Math.PI / 180), key = (x, y) => x * 1e6 + y;
  S.forEach((p, i) => { const k = key(Math.floor(p[0] * kx), Math.floor(p[1] * ky)); (g.get(k) || g.set(k, []).get(k)).push(i); });
  return p => { const x = Math.floor(p[0] * kx), y = Math.floor(p[1] * ky), o = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = g.get(key(x + a, y + b)); if (v) o.push(...v); } return o; };
}
const stepFor = f => Math.max(15, f.len / 4000);
// איזה חלק מ־A עובר על B: אחוז, וטווחים
export function overlap(A, B, tol = 25) {
  const st = stepFor(A), S = sample(A, st), Q = sample(B, 15), near = hash(Q, tol * 1.6), r = []; let cur = null, hit = 0;
  for (const p of S) {
    if (near(p).some(i => hav(p, Q[i]) <= tol)) { hit++; if (cur && p[2] - cur[1] < 60) cur[1] = p[2]; else r.push(cur = [p[2], p[2]]); }
  }
  return { share: S.length ? hit / S.length : 0, ranges: r.filter(x => x[1] - x[0] > 60) };
}
export function selfOverlap(f, tol = 20) {
  const st = stepFor(f), S = sample(f, st), near = hash(S, tol * 1.6); let hit = 0;
  for (const p of S) if (near(p).some(i => S[i][2] < p[2] - 150 && hav(p, S[i]) <= tol)) hit++;
  return S.length ? hit / S.length : 0;
}
// הקטע הכי ארוך שאפשר להוריד בלי לאבד אף מקום: כל מה שבו מופיע במסלול שוב, והקו נשאר רציף (התחלה, סוף, או יציאה וחזרה לאותה נקודה)
export function repeated(f) {
  const st = Math.max(10, f.len / 3000), S = sample(f, st), n = S.length, tol = 12 + st / 2, near = hash(S, tol * 1.3), K = Math.ceil(50 / st), gap = Math.ceil(35 / st) + 1, lo = new Int32Array(n).fill(n), hi = new Int32Array(n).fill(-1), hits = []; let thrice = 0;
  const ok = (i, j) => hav(S[i], S[j]) <= tol, along = (i, j, s) => { let c = 0; for (const k of [-K, K]) { const a = S[i + k], b = S[j + k * s]; if (a && b) { if (hav(a, b) <= tol * 1.6) return true; c++; } } return !c; };      // לא מספיק להיות קרוב: צריך ללכת יחד, אחרת פיתול של שביל נחשב חזרה
  for (let i = 0; i < n; i++) { const m = near(S[i]).filter(j => Math.abs(i - j) > gap && ok(i, j) && (along(i, j, 1) || along(i, j, -1))).sort((a, b) => a - b); hits.push(m); let runs = 0; m.forEach((j, k) => { if (!k || j - m[k - 1] > gap) runs++; }); if (runs > 1) thrice += st; if (m.length) { lo[i] = m[0]; hi[i] = m[m.length - 1]; } }
  let best = null; const put = (a, b, pref) => { const d = S[b][2] - S[a][2], s = d + pref; if (d >= 150 && (!best || s > best.s)) best = { a: a ? S[a][2] : 0, b: b === n - 1 ? f.len : S[b][2], s }; };
  for (let a = 0; a < n; a++) { if (hi[a] < 0) continue; let far = n, b = a; for (; b < n; b++) { if (hi[b] < 0) break; const x = lo[b] < a ? n : hi[b]; far = Math.min(far, x); if (far <= b) break; } b--; if (b <= a) continue; if (b === n - 1) put(a, b, 60); if (!a) put(a, b, 0); for (const j of hits[a]) if (j > a && j <= b && ok(a, j)) put(a, j, 0); }
  return { cut: best && !(best.a <= 0 && best.b >= f.len) ? [best.a, best.b] : null, thrice };
}
const RP = new WeakMap();
// המסלול בלי חזרות מיותרות. thrice = כמה מטרים הולכים שלוש פעמים ויותר, סימן כמעט בטוח לתקלה
export function dedupe(t) {
  let r = RP.get(t.clips); if (r) return r; let x = t, thrice = 0; const L = flat(t).len;
  for (let i = 0; i < 12; i++) { const f = flat(x); if (f.len < 300) break; const q = repeated(f); if (!i) thrice = q.thrice; if (!q.cut) break; const y = removeRange(x, ...q.cut); if (!y.clips.length || flat(y).gaps.length > f.gaps.length) break; x = y; }
  r = { clips: x.clips, saved: L - flat(x).len, thrice }; RP.set(t.clips, r); return r;
}
// תקלה, ולא חזרה מכוונת: חלק ניכר מהמסלול עובר באותו מקום שלוש פעמים ויותר
export const messy = t => { const q = dedupe(t); return q.saved > 300 && q.thrice > Math.max(300, flat(t).len * .1); };
// מקומות שבהם אפשר לעבור ממסלול למסלול: תחילת וסוף כל רצף קרבה
export function meets(A, B, tol = 30) {
  const S = sample(A, Math.max(10, A.len / 5000)), Q = sample(B, 10), near = hash(Q, tol * 1.5), out = []; let run = null;
  const flush = () => { if (!run) return; if (run.end[2] - run.start[2] > 300) out.push(mk(run.start), mk(run.end)); else out.push(run.best); run = null; };
  // bs: כל המעברים של B באותו מקום, כי מסלול הלוך ושוב עובר שם פעמיים
  const mk = p => { const q = nearestOn(p, B.pts, B.cum), k = knot(A, B, p[2], q.d), c = pointAt(A.pts, A.cum, k.a); return { p: [c[0], c[1]], a: k.a, b: k.b, dist: k.dist, bs: [k.b, ...passes(c, B.pts, B.cum, k.dist + 12).map(x => x.d).filter(d => Math.abs(d - k.b) > 80)] }; };
  for (const p of S) {
    let m = Infinity; for (const i of near(p)) m = Math.min(m, hav(p, Q[i]));
    if (m <= tol) { if (!run) run = { start: p, end: p, m: Infinity }; run.end = p; if (m < run.m) { run.m = m; run.bp = p; } }
    else if (run && p[2] - run.end[2] > 60) { run.best = mk(run.bp); flush(); }
  }
  if (run) { run.best = mk(run.bp); flush(); }
  return out.sort((x, y) => x.a - y.a).filter((m, i, l) => !i || m.a - l[i - 1].a > 80).slice(0, 12);
}
// המקום המדויק שבו שני המסלולים חוצים או נוגעים, סביב a ו־b
export function knot(A, B, a, b, w = 60) {
  const span = (f, d) => { const o = []; for (let i = 0; i < f.pts.length - 1; i++) if (f.cum[i + 1] > f.cum[i] && f.cum[i + 1] >= d - w && f.cum[i] <= d + w) o.push(i); return o; };
  const I = span(A, a), J = span(B, b), kx = Math.cos((A.pts[0]?.[1] || 31) * Math.PI / 180); let best = { dist: hav(pointAt(A.pts, A.cum, a), pointAt(B.pts, B.cum, b)), a, b, s: Infinity };
  const at = (f, i, t) => f.cum[i] + t * (f.cum[i + 1] - f.cum[i]), put = (dist, x, y) => { if (Math.abs(x - a) > w || Math.abs(y - b) > w) return; const s = dist + (Math.abs(x - a) + Math.abs(y - b)) * .02; if (s < best.s) best = { dist, a: x, b: y, s }; };
  for (const i of I) for (const j of J) {
    const p = A.pts[i], q = A.pts[i + 1], r = B.pts[j], u = B.pts[j + 1], ax = (q[0] - p[0]) * kx, ay = q[1] - p[1], bx = (u[0] - r[0]) * kx, by = u[1] - r[1], cx = (r[0] - p[0]) * kx, cy = r[1] - p[1], D = ax * by - ay * bx;
    if (D) { const t = (cx * by - cy * bx) / D, v = (cx * ay - cy * ax) / D; if (t >= 0 && t <= 1 && v >= 0 && v <= 1) { put(0, at(A, i, t), at(B, j, v)); continue; } }
    for (const [e, z] of [[p, 0], [q, 1]]) { const g = projSeg(e, r, u); put(g.dist, at(A, i, z), at(B, j, g.t)); }
    for (const [e, z] of [[r, 0], [u, 1]]) { const g = projSeg(e, p, q); put(g.dist, at(A, i, g.t), at(B, j, z)); }
  }
  return best;
}
// כמה טוב חיבור מסוים: כמה הולכים פעמיים על אותה דרך, כמה הולך לאיבוד, וכמה חסר ביניהם. a ו־b נמדדים מההתחלה המקורית
export function joiner(A, B, tol = 30) {
  const st = Math.max(15, (A.len + B.len) / 3000), SA = sample(A, st), SB = sample(B, st), t = tol + st / 2, hb = hash(SB, t), ha = hash(SA, t);
  const mA = SA.map(p => hb(p).filter(i => hav(p, SB[i]) <= t).map(i => SB[i][2])), mB = SB.map(p => ha(p).filter(i => hav(p, SA[i]) <= t).map(i => SA[i][2]));
  const cost = (rev, before, a, b) => {
    const [a0, a1] = before ? [a, A.len] : [0, a], [b0, b1] = before === rev ? [b, B.len] : [0, b], inA = d => d >= a0 && d <= a1, inB = d => d >= b0 && d <= b1; let repeat = 0, lost = 0;
    SA.forEach((p, i) => { const hit = mA[i].some(inB); if (inA(p[2])) { if (hit) repeat += st; } else if (!hit) lost += st; }); SB.forEach((p, i) => { if (!inB(p[2]) && !mB[i].some(inA)) lost += st; });
    const gap = hav(pointAt(A.pts, A.cum, a), pointAt(B.pts, B.cum, b)); return { repeat, lost, gap, len: a1 - a0 + b1 - b0, keep: [a1 - a0, b1 - b0], c: repeat + lost * 1.3 + gap * 1.5 + (rev ? 25 : 0) + (before ? 10 : 0) };
  };
  const ends = (rev, before) => [before ? 0 : A.len, rev === before ? 0 : B.len], ok = q => q.keep[0] >= Math.max(60, A.len * .05) && q.keep[1] >= Math.max(60, B.len * .05);
  // ways: הסדר והכיוון שבודקים. בלי הגבלה בודקים את כל הארבעה
  const best = (pairs, ways = [[false, false], [true, false], [false, true], [true, true]]) => { let top = null; for (const [rev, before] of ways) for (const [a, b] of pairs(rev, before)) { const q = cost(rev, before, a, b); if (ok(q) && (!top || q.c < top.c)) top = { ...q, rev, before, a, b }; } return top; };
  return { cost, best, ends };
}
// כמה מסלולים למסלול אחד. fixed = הסדר נקבע ביד, ורק הכיוון ומקום המעבר מחושבים. first = המסלול ששומרים על הכיוון שלו
// מחזיר את החלקים לפי סדר ההליכה: { id, rev, clips }
const TR = new WeakMap(), turned = t => { let r = TR.get(t.clips); if (!r) TR.set(t.clips, r = reverseTrack(t)); return r; };
function attach(acc, t, ways) {
  const fa = flat(acc), fb = flat(t), J = joiner(fa, fb), ms = meets(fa, fb), of = i => flat({ clips: acc.clips.filter(c => c._of === acc.clips.at(i)._of) }).len, lo = fa.len - of(-1) * .9, hi = of(0) * .9;
  // לא חותכים כל כך הרבה עד שמסלול שכבר חובר נעלם
  let q = J.best((r, k) => [J.ends(r, k), ...ms.filter(m => k ? m.a <= hi : m.a >= lo).flatMap(m => m.bs.map(d => [m.a, d])).filter(p => J.cost(r, k, ...p).lost <= 250)], ways);   // מהסוף להתחלה. חותכים רק חזרה על אותה דרך, או קצה קטן שמעבר למפגש
  if (!q) { const o = joinOptions(acc, t).find(o => !ways || ways.some(w => w[0] === o.rev && w[1] === o.before)), [a, b] = J.ends(o.rev, o.before); q = { rev: o.rev, before: o.before, a, b, c: o.gap * 1.5 }; }
  const B = q.rev ? turned(t) : t, b = q.rev ? fb.len - q.b : q.b, r = q.before ? cutJoin(B, b, acc, q.a) : cutJoin(acc, q.a, B, b);
  return { acc: { clips: [...r.a, ...r.b] }, c: q.c, rev: q.rev };
}
export function chain(list, { fixed = false, first } = {}) {
  const T = list.map(t => ({ clips: t.clips.map(c => ({ ...c, _of: t.id })) })), all = [];
  const run = (acc, rest, revs, c) => {
    while (rest.length) {
      let top = null; for (const i of fixed ? rest.slice(0, 1) : rest) { const r = attach(acc, T[i], fixed ? [[false, false], [true, false]] : undefined); if (!top || r.c < top.c) top = { ...r, i }; }
      acc = top.acc; c += top.c; revs[list[top.i].id] = top.rev; rest = rest.filter(i => i !== top.i);
    }
    all.push({ acc, revs, c });
  };
  const idx = list.map((_, i) => i); if (fixed) { run(T[0], idx.slice(1), { [list[0].id]: false }, 0); run(turned(T[0]), idx.slice(1), { [list[0].id]: true }, 5); } else for (const i of list.length > 5 ? [0] : idx) run(T[i], idx.filter(j => j !== i), { [list[i].id]: false }, 0);
  const o = all.sort((a, b) => a.c - b.c)[0]; let clips = o.acc.clips, flip = !fixed && o.revs[first] ? true : false; if (flip) clips = revClips(clips);
  const out = []; for (const { _of, ...c } of clips) { const p = out[out.length - 1]; if (p?.id === _of) p.clips.push(c); else out.push({ id: _of, rev: o.revs[_of] !== flip, clips: [c] }); }
  return out;
}
// לולאות ושלוחות: זוגות מרחקים שבהם המסלול חוזר כמעט לאותה נקודה
export function selfMeets(f, tol = 25, min = 250) {
  const S = sample(f, stepFor(f)), near = hash(S, tol * 1.6), out = [];
  for (const p of S) for (const i of near(p)) { const q = S[i], L = q[2] - p[2]; if (L > min) { const g = hav(p, q); if (g <= tol) out.push({ a: p[2], b: q[2], len: L, gap: g }); } }
  return out;
}
// דרכים לקצר למרחק יעד. locks = מרחקים של נקודות חובה. כל אפשרות = טווחים למחיקה
export function shorten(f, target, locks = []) {
  const L = f.len, save = L - target, out = [], free = (a, b) => !locks.some(d => d > a + 1 && d < b - 1);
  if (save <= 30) return out;
  const add = (id, title, cuts, note) => { const len = L - cuts.reduce((s, c) => s + c[1] - c[0], 0); if (cuts.every(c => free(...c)) && len > 50) out.push({ id, title, cuts, len, note }); };
  add("end", "סיום מוקדם", [[target, L]], "חותכים מהסוף");
  add("start", "התחלה מאוחרת", [[0, save]], "חותכים מההתחלה");
  add("both", "שמירה על האמצע", [[0, save / 2], [L - save / 2, L]], "חותכים משני הצדדים");
  const M = selfMeets(f).filter(m => m.len < L * .97 && free(m.a, m.b));
  if (M.length) {
    const best = M.reduce((x, m) => Math.abs(m.len - save) < Math.abs(x.len - save) ? m : x);
    if (Math.abs(best.len - save) < Math.max(400, L * .12)) add("loop", "ויתור על לולאה או שלוחה", [[best.a, best.b]], "המסלול נשאר רציף");
    const outer = []; for (const m of M.slice().sort((x, y) => y.len - x.len)) if (m.len <= save * 1.1 && outer.length < 10 && outer.every(o => m.b <= o.a || m.a >= o.b)) outer.push(m);
    let top = null;
    for (let mask = 1; mask < 1 << outer.length; mask++) { let s = 0, n = 0; for (let i = 0; i < outer.length; i++) if (mask >> i & 1) { s += outer[i].len; n++; } if (n > 1 && (!top || Math.abs(s - save) < Math.abs(top.s - save))) top = { s, mask }; }
    if (top && Math.abs(top.s - save) < Math.max(400, L * .12)) add("loops", "ויתור על כמה שלוחות", outer.filter((_, i) => top.mask >> i & 1).sort((a, b) => a.a - b.a).map(m => [m.a, m.b]), "המסלול נשאר רציף");
  }
  return out;
}
// זוגות נקודות שקיצור דרך ביניהן יביא למרחק היעד. המרחק בשביל עצמו נבדק אחר כך מול שירות הניתוב
export function shortcutPairs(f, target, locks = [], max = 5) {
  const L = f.len, S = sample(f, L / 70), c = [];
  for (let i = 0; i < S.length; i++) for (let j = i + 4; j < S.length; j++) {
    const a = S[i][2], b = S[j][2]; if (locks.some(d => d > a && d < b) || b - a > L * .85) continue;
    const g = hav(S[i], S[j]), est = L - (b - a) + g * 1.35, err = Math.abs(est - target);
    if (g > 60 && g < (b - a) * .55 && err < L * .1) c.push({ a, b, pa: S[i], pb: S[j], gap: g, s: g * .6 + err });
  }
  c.sort((x, y) => x.s - y.s); const out = [];
  for (const x of c) { if (out.every(o => Math.abs(o.a - x.a) + Math.abs(o.b - x.b) > L * .08)) out.push(x); if (out.length >= max) break; }
  return out;
}
export const deviation = (pts, ref, cum) => { let m = 0, s = 0; for (const p of pts) { const d = nearestOn(p, ref, cum).dist; m = Math.max(m, d); s += d; } return { max: m, avg: s / pts.length }; };
export { lineLen };

// ---------- סטייה הלוך־חזור ----------
const nw = (p, f, a, b) => { const j = Math.min(f.pts.length - 1, lowerIdx(f.cum, b) + 1); let best = { dist: Infinity, d: a }; for (let i = Math.max(0, lowerIdx(f.cum, a) - 1); i < j; i++) { const L = f.cum[i + 1] - f.cum[i]; if (!L) continue; const r = projSeg(p, f.pts[i], f.pts[i + 1]); if (r.dist < best.dist) best = { dist: r.dist, d: Math.max(a, Math.min(b, f.cum[i] + r.t * L)) }; } return best; };   // הנקודה הקרובה, רק בחלון קטן
// שני סמנים שמתרחקים זה מזה לאורך המסלול כל עוד הם על אותה דרך. עוצרים במקום שבו הדרכים נפרדות
function widen(f, x, y, limit = Infinity, tol = 25) {
  const at = d => pointAt(f.pts, f.cum, d), log = [{ x, y, g: hav(at(x), at(y)) }], x0 = x; let miss = 0, end = "part";
  if (log[0].g > tol) return null;
  for (let u = x, v = y; ;) {
    u -= 5; if (u <= 0 || v >= f.len - 1) { end = "edge"; break; } if (x0 - u > limit) { end = "limit"; break; }
    const q = nw(at(u), f, v, Math.min(f.len, v + 30)); if (q.dist > tol) { if (++miss > 3) break; continue; } miss = 0; v = Math.max(v, q.d); log.push({ x: u, y: v, g: q.dist });
  }
  const l = log.at(-1); let best = l, c = Infinity; if (end === "part") for (const p of log) if (l.x + 40 >= p.x) { const k = p.g + (p.x - l.x) * .25; if (k < c) { c = k; best = p; } }
  return { a: best.x, b: best.y, end, went: x0 - best.x };
}
function narrow(f, x, y, tol = 25) {           // כמה מהדרך שבין שני הסמנים היא באמת אותה דרך, הלוך וחזור
  let u = x, v = y, miss = 0, ok = x; while (u + 5 < v && miss <= 3) { u += 5; const q = nw(pointAt(f.pts, f.cum, u), f, Math.max(u, v - 30), v); if (q.dist > tol) { miss++; continue; } miss = 0; v = Math.min(v, q.d); ok = u; } return ok - x;
}
// הסטייה שהנקודה d נמצאת עליה, או לידה עד slack: יצאו מהמסלול, חזרו באותה דרך והמשיכו. הליכה שכולה הלוך־חזור היא לא סטייה
export function spurAt(f, d, slack = 0) {
  const at = x => pointAt(f.pts, f.cum, x), near = passes(at(d), f.pts, f.cum, Math.max(25, slack)).map(p => p.d), seeds = []; let best = null;
  for (let i = 0; i + 1 < near.length; i++) for (let k = 0; k <= slack + 10; k += 10) { const x = near[i] + k; if (x >= near[i + 1]) break; const q = nw(at(x), f, Math.max(x + 20, near[i + 1] - k - 40), near[i + 1]); if (q.dist <= 20) { seeds.push([x, q.d]); break; } }
  for (let k = -80 - slack; k <= 80 + slack; k += 10) if (d + k > 0 && d + k < f.len) seeds.push([d + k, d + k]);
  for (const [x, y] of seeds) {
    const w = widen(f, x, y); if (!w || w.end !== "part" || w.a < 30 || w.b > f.len - 30 || w.b - w.a < 60 || d < w.a - slack - 5 || d > w.b + slack + 5) continue;
    if ((w.went + narrow(f, x, y)) * 2 < (w.b - w.a) * .6) continue; if (!best || w.b - w.a > best.b - best.a) best = { a: w.a, b: w.b };
  }
  return best;
}
// מחיקה מהאמצע ששומרת על מסלול אחד: הזנב הקטן שנשאר עד המפגש יורד, ושני הצדדים נתפרים לקטע אחד. רק חור גדול נשאר פתוח
export const SEAM = 60;
export function cutOut(t, a, b) {
  const f = flat(t); if (a < 1 || b > f.len - 1) return { t: removeRange(t, a, b), a, b, gap: 0 };
  const w = widen(f, a, b, 140); if (w && w.end === "part" && w.went <= 80 && w.a > 1 && w.b < f.len - 1) { a = w.a; b = w.b; }
  const r = range(t.clips, a, b), L = r.clips.slice(0, r.i).filter(c => c.pts.length > 1), R = r.clips.slice(r.j).filter(c => c.pts.length > 1); if (!L.length || !R.length) return { t: setClips(t, [...L, ...R]), a, b, gap: 0 };
  const p = L.pop(), q = R.shift(), e = p.pts.at(-1), s = q.pts[0], gap = hav(e, s); if (gap > SEAM) return { t: setClips(t, [...L, p, q, ...R]), a, b, gap, k: L.length + 1 };
  if (p.kind === q.kind && !p.orig === !q.orig) return { t: setClips(t, [...L, { ...p, id: uid(), pts: [...p.pts, ...(gap < .5 ? q.pts.slice(1) : q.pts)], ...(p.orig ? { orig: [...p.orig, ...q.orig] } : {}) }, ...R]), a, b, gap: 0 };
  return { t: setClips(t, [...L, gap < .5 ? p : { ...p, id: uid(), pts: [...p.pts, s] }, q, ...R]), a, b, gap: 0 };
}
// אחרי מחק נשארים זנבות משני צדי הסטייה. מרחיבים את המחיקה עד שתי הנקודות הכי קרובות, ומביניהן הרחוקות ביותר לאורך המסלול
export function closeEnds(f, a, b) {
  if (a < 1 || b > f.len - 1) return { a, b };
  const at = d => pointAt(f.pts, f.cum, d), more = Math.max(150, (b - a) * 1.5), W = Math.min(1500, more), A = [], B = []; for (let x = a; x > 1 && a - x <= W; x -= 10) A.push([x, at(x)]); for (let y = b; y < f.len - 1 && y - b <= W; y += 10) B.push([y, at(y)]);
  if (!A.length || !B.length) return { a, b }; const now = hav(A[0][1], B[0][1]), all = []; let min = now;
  for (const [x, p] of A) for (const [y, q] of B) { const g = hav(p, q); all.push({ x, y, g }); if (g < min) min = g; }
  const tol = Math.max(min, 8) + 10, best = all.reduce((m, c) => c.g <= tol && c.y - c.x > m.y - m.x ? c : m, { x: a, y: b });
  if (a - best.x + (best.y - b) > more) return { a, b };   // נשאר צמוד הרבה מעבר למה שסומן: זו לא סטייה
  if (now <= 25 && (a - best.x > W - 15 || best.y - b > W - 15)) return { a, b };   // הלוך־חזור ארוך ולא סטייה: מוחקים רק את מה שסומן
  if (now > 25 && min > 40) return { a, b };   // נמתחים רק עד מקום שבו הדרך באמת נפגשת עם עצמה
  return { a: best.x, b: best.y };
}
// חור קטן ביחס למה שנמחק הוא סטייה שצריך לסגור. חור גדול מפריד בין שני מסלולים
export const detour = (gap, cut) => gap <= 300 && gap <= cut * .4;
// חלקים שאין ביניהם המשכיות. פירור קצר מ־100 מ׳ לא נהפך למסלול
export const CRUMB = 100;
export function pieces(clips) {
  const out = []; for (const c of clips) { const last = out.at(-1); if (last && hav(last.at(-1).pts.at(-1), c.pts[0]) <= SEAM) last.push(c); else out.push([c]); }
  const big = out.filter(p => flat({ clips: p }).len >= CRUMB); return big.length ? big : out;
}
