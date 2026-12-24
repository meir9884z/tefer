// מודל העריכה: מסלול = רצף קליפים, כמו ציר זמן בעורך וידאו. כל הפעולות מחזירות מצב חדש ולא משנות את הקיים.
import { hav, clamp, lowerIdx, lerpPt, nearestOn, passes, pointAt } from "./geo.js";
export const GAP = 30;                         // מעל 30 מ׳ בין קליפים זה פער אמיתי שצריך לחבר
export const COLORS = ["#c2185b", "#0b6bcb", "#e8590c", "#7c3aed", "#0f8a7e", "#a16207", "#be123c", "#1e40af"];
export const KINDS = { rec: "הקלטה מקורית", free: "שרטוט חופשי", line: "קו ישר", trail: "לפי שבילים", match: "הוצמד לשביל", terrain: "הצעת שטח לא מאומתת", clean: "הקלטה שנוקתה", other: "ממסלול אחר" };
export const uid = () => Math.random().toString(36).slice(2, 10);
export const mkClip = (kind, pts, extra = {}) => ({ id: uid(), kind, pts, ...extra });
export const mkTrack = (name, clips, color, extra = {}) => ({ id: uid(), name, color, clips, hidden: false, ...extra });
export const newProject = (name = "פרויקט חדש") => ({ id: uid(), name, created: Date.now(), tracks: [], waypoints: [], sources: {}, active: null });

const FLAT = new WeakMap();
// שרשור כל הקליפים לרשימת נקודות אחת עם מרחק מצטבר. פער לא נספר במרחק.
export function flat(track) {
  let f = FLAT.get(track.clips); if (f) return f;
  const n = track.clips.reduce((s, c) => s + c.pts.length, 0), pts = new Array(n), cum = new Float64Array(n), start = [], gaps = [];
  let k = 0;
  track.clips.forEach((c, ci) => {
    start.push(k);
    c.pts.forEach((p, i) => {
      pts[k] = p;
      if (k) {
        const L = hav(pts[k - 1], p), gap = i === 0 && L > GAP;
        if (gap) gaps.push({ i: k - 1, d: cum[k - 1], len: L, clip: ci, a: pts[k - 1], b: p });
        cum[k] = cum[k - 1] + (gap ? 0 : L);
      }
      k++;
    });
  });
  start.push(n);
  f = { pts, cum, start, gaps, len: n ? cum[n - 1] : 0, clipRange: ci => [cum[start[ci]], cum[start[ci + 1] - 1]], clipAt: i => { let c = 0; while (c < start.length - 2 && start[c + 1] <= i) c++; return c; } };
  FLAT.set(track.clips, f); return f;
}
export const setClips = (t, clips) => ({ ...t, clips: clips.filter(c => c.pts.length > 1) });
export function segments(track) {             // קטעים רצופים לייצוא: קליפים שנוגעים זה בזה מתאחדים, פער פותח trkseg חדש
  const out = []; let cur = null;
  for (const c of track.clips) {
    if (!cur || hav(cur[cur.length - 1], c.pts[0]) > GAP) out.push(cur = []);
    for (const p of c.pts) { const l = cur[cur.length - 1]; if (!l || l[0] !== p[0] || l[1] !== p[1] || l[3] !== p[3]) cur.push(p); }
  }
  return out.filter(s => s.length > 1);
}
function splitClip(c, i, t, snap = 12) {                 // חיתוך בין נקודה i ל־i+1 בשבר t. עד 12 מ׳ נצמדים לנקודה מוקלטת, כדי לא להמציא נקודות
  const n = c.pts.length; let L, R;
  const len = hav(c.pts[i], c.pts[Math.min(i + 1, n - 1)]);
  if (t * len < snap && t <= .5) t = 0; else if ((1 - t) * len < snap) { i++; t = 0; }
  if (t === 0) { if (i <= 0 || i >= n - 1) return null; L = c.pts.slice(0, i + 1); R = c.pts.slice(i); }
  else { const m = lerpPt(c.pts[i], c.pts[i + 1], t); L = [...c.pts.slice(0, i + 1), m]; R = [m, ...c.pts.slice(i + 1)]; }
  const a = { ...c, id: uid(), pts: L }, b = { ...c, id: uid(), pts: R };
  if (c.orig) {                               // גם המקור נחתך באותו מקום, כדי ששחזור של חצי קליפ יחזיר חצי הקלטה
    const f = flat({ clips: c.orig }), q = nearestOn(R[0], f.pts, f.cum), s = cutAt(c.orig, q.d, "a");
    a.orig = s.clips.slice(0, s.k); b.orig = s.clips.slice(s.k);
    if (!a.orig.length) delete a.orig; if (!b.orig.length) delete b.orig;
  }
  return [a, b];
}
// מבטיח שיש גבול קליפ במרחק d. k = מספר הקליפים שלפני הגבול. side "a" מעדיף את הצד שאחרי פער, "b" את שלפניו
export function cutAt(clips, d, side = "a", snap = 12) {
  const f = flat({ clips }); d = clamp(d, 0, f.len);
  if (d <= 0 && side === "a") return { clips, k: 0 };
  if (d >= f.len && side === "b") return { clips, k: clips.length };
  let i = lowerIdx(f.cum, d);
  if (side === "b") while (i > 0 && f.cum[i - 1] === d) i--;
  const c = f.clipAt(i), loc = i - f.start[c], L = i + 1 < f.pts.length ? f.cum[i + 1] - f.cum[i] : 0;
  if (loc === clips[c].pts.length - 1) return { clips, k: c + 1 };
  if (loc === 0 && L > 0 && d - f.cum[i] < 1e-6) return { clips, k: c };
  const s = splitClip(clips[c], loc, L > 0 ? (d - f.cum[i]) / L : 0, snap);
  if (!s) return { clips, k: d - f.cum[f.start[c]] < f.cum[f.start[c + 1] - 1] - d ? c : c + 1 };
  return { clips: [...clips.slice(0, c), ...s, ...clips.slice(c + 1)], k: c + 1 };
}
export function range(clips, a, b, snap) {
  if (a > b) [a, b] = [b, a];
  const L = flat({ clips }).len;
  const e = b >= L - .5 ? { clips, k: clips.length } : cutAt(clips, b, "b", snap);
  const s = a <= .5 ? { clips: e.clips, k: 0 } : cutAt(e.clips, a, "a", snap), add = s.clips.length - e.clips.length;
  return { clips: s.clips, i: s.k, j: Math.max(s.k, e.k + add) };
}
export const slice = (t, a, b, snap) => { const r = range(t.clips, a, b, snap); return r.clips.slice(r.i, r.j).map(c => ({ ...c, id: uid() })); };
export const removeRange = (t, a, b) => { const r = range(t.clips, a, b); return setClips(t, [...r.clips.slice(0, r.i), ...r.clips.slice(r.j)]); };
export const keepRange = (t, a, b) => { const r = range(t.clips, a, b); return setClips(t, r.clips.slice(r.i, r.j)); };
export const splitAt = (t, d) => setClips(t, cutAt(t.clips, d).clips);
export const insertAt = (t, d, clips) => { const s = cutAt(t.clips, d); return setClips(t, [...s.clips.slice(0, s.k), ...clips.map(c => ({ ...c, id: uid() })), ...s.clips.slice(s.k)]); };
export const revClip = c => ({ ...c, id: uid(), pts: c.pts.slice().reverse(), ...(c.orig ? { orig: revClips(c.orig) } : {}) });
export const revClips = cs => cs.slice().reverse().map(revClip);
export const reverseTrack = t => setClips(t, revClips(t.clips));
export const reverseRange = (t, a, b) => { const r = range(t.clips, a, b); return setClips(t, [...r.clips.slice(0, r.i), ...revClips(r.clips.slice(r.i, r.j)), ...r.clips.slice(r.j)]); };
const originals = cs => cs.flatMap(c => c.orig || (c.kind === "rec" ? [c] : []));
export function replaceRange(t, a, b, clip) {
  const r = range(t.clips, a, b), orig = originals(r.clips.slice(r.i, r.j));
  return setClips(t, [...r.clips.slice(0, r.i), orig.length ? { ...clip, orig } : clip, ...r.clips.slice(r.j)]);
}
export const canRestore = (t, a, b) => { const f = flat(t); return t.clips.some((c, i) => { const [x, y] = f.clipRange(i); return c.orig && y > a + 1 && x < b - 1; }); };
export const restoreRange = (t, a, b) => { const r = range(t.clips, a, b); return setClips(t, r.clips.flatMap((c, i) => i >= r.i && i < r.j && c.orig ? c.orig.map(o => ({ ...o, id: uid() })) : [c])); };
export const fillGap = (t, k, clip) => setClips(t, [...t.clips.slice(0, k), clip, ...t.clips.slice(k)]);     // k = הקליפ שאחרי הפער
export const moveClip = (t, from, to) => { const c = t.clips.slice(), [x] = c.splice(from, 1); c.splice(to, 0, x); return setClips(t, c); };
export const rotateStart = (t, d) => { const s = cutAt(t.clips, d); return setClips(t, [...s.clips.slice(s.k), ...s.clips.slice(0, s.k)]); };
// כמה חסר כדי שהסוף ייגע בהתחלה. מסלול "מעגלי" יכול עדיין להשאיר רווח קטן שצריך לסגור
export const openBy = t => { const f = flat(t); return f.pts.length > 1 ? hav(f.pts[0], f.pts[f.pts.length - 1]) : 0; };
export const isLoop = t => { const f = flat(t); return f.len > 300 && hav(f.pts[0], f.pts[f.pts.length - 1]) < Math.max(60, f.len * .01); };
// הסדר והכיוון שבהם שני מסלולים מתחברים בפער הקטן ביותר, בלי לשנות את כיוון הראשון אם אפשר
export function joinOptions(A, B) {
  const a = flat(A).pts, b = flat(B).pts, a0 = a[0], a1 = a[a.length - 1], b0 = b[0], b1 = b[b.length - 1];
  return [["ab", hav(a1, b0), "ואז", false], ["aB", hav(a1, b1), "ואז, בכיוון הפוך,", true], ["ba", hav(b1, a0), "אחרי", false], ["Ba", hav(b0, a0), "אחרי, בכיוון הפוך,", true]]
    .map(([id, gap, txt, rev]) => ({ id, gap, txt, rev, before: id[1] === "a" })).sort((x, y) => (x.gap + (x.rev ? 25 : 0)) - (y.gap + (y.rev ? 25 : 0)));
}
// חיבור מנקודה לנקודה: הולכים על X עד x, ועל Y מ־y והלאה. שניהם כבר בכיוון ההליכה.
// החיתוך כאן מדויק ולא קופץ לנקודה מוקלטת סמוכה, אחרת נשאר זנב מעבר למפגש
export function cutJoin(X, x, Y, y) {
  const fx = flat(X), fy = flat(Y), mx = Math.min(20, fx.len / 4), my = Math.min(20, fy.len / 4); x = clamp(x, mx, fx.len); y = clamp(y, 0, fy.len - my);
  const a = x > fx.len - .5 ? X.clips : slice(X, 0, x, 1), b = y < .5 ? Y.clips : slice(Y, y, fy.len, 1), p = a[a.length - 1].pts, from = p[p.length - 1], to = b[0].pts[0]; return { a, b, from, to, gap: hav(from, to), x, y };
}
// שתי הנקודות הכי קרובות בין שני מסלולים
export function closest(A, B) {
  const a = flat(A), b = flat(B); let best = { dist: Infinity }; const st = Math.max(1, Math.ceil(a.pts.length / 300)); for (let i = 0; i < a.pts.length; i += st) { const q = nearestOn(a.pts[i], b.pts, b.cum); if (q.dist < best.dist) best = { dist: q.dist, a: a.cum[i], b: q.d }; }
  for (let k = 0; k < 4; k++) { const q = nearestOn(pointAt(b.pts, b.cum, best.b), a.pts, a.cum), r = nearestOn(pointAt(a.pts, a.cum, q.d), b.pts, b.cum); best = { dist: r.dist, a: q.d, b: r.d }; } return best;
}
export const join = (A, B, id) => { const b = /B/.test(id) ? revClips(B.clips) : B.clips; return setClips(A, id[1] === "a" ? [...b, ...A.clips] : [...A.clips, ...b]); };
// נקודות חובה שייעלמו מהמסלול אם הטווח יימחק
export function locksIn(t, wps, a, b, tol = 60) {
  const f = flat(t);
  return wps.filter(w => w.lock).filter(w => { const q = passes(w.p, f.pts, f.cum, tol); return q.length && q.every(x => x.d > a && x.d < b); });
}
export const lockPos = (t, wps, tol = 60) => { const f = flat(t); return wps.filter(w => w.lock).map(w => ({ w, q: nearestOn(w.p, f.pts, f.cum) })).filter(x => x.q.dist <= tol).map(x => ({ w: x.w, d: x.q.d })); };

export class History {
  constructor(p, saved) { this.now = p; this.past = saved?.past || []; this.next = saved?.next || []; }
  push(p, label) { this.past.push({ p: this.now, label }); if (this.past.length > 80) this.past.shift(); this.next = []; this.now = p; }
  undo() { const e = this.past.pop(); if (!e) return null; this.next.push({ p: this.now, label: e.label }); this.now = e.p; return e.label; }
  redo() { const e = this.next.pop(); if (!e) return null; this.past.push({ p: this.now, label: e.label }); this.now = e.p; return e.label; }
}
