// גאומטריה וסטטיסטיקה. נקודה = [lon, lat, ele|null, time(ms)|null, ext?]
const R = 6371008.8, D = Math.PI / 180;
export function hav(a, b) {
  const s1 = Math.sin((b[1] - a[1]) * D / 2), s2 = Math.sin((b[0] - a[0]) * D / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s1 * s1 + Math.cos(a[1] * D) * Math.cos(b[1] * D) * s2 * s2)));
}
export const inIL = p => p[0] > 34.2 && p[0] < 35.92 && p[1] > 29.45 && p[1] < 33.35;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function cumLen(pts) {
  const c = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) c[i] = c[i - 1] + hav(pts[i - 1], pts[i]);
  return c;
}
export function lineLen(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += hav(pts[i - 1], pts[i]); return d; }
export function lowerIdx(cum, d) {           // האינדקס האחרון שבו cum[i] <= d
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= d) lo = m; else hi = m - 1; }
  return lo;
}
const mix = (a, b, f) => a == null || b == null ? null : a + (b - a) * f;
export const lerpPt = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, mix(a[2], b[2], f), mix(a[3], b[3], f)];
export function pointAt(pts, cum, d) {
  if (pts.length < 2) return pts[0];
  const i = Math.min(lowerIdx(cum, clamp(d, 0, cum[cum.length - 1])), pts.length - 2), L = cum[i + 1] - cum[i];
  return L > 0 ? lerpPt(pts[i], pts[i + 1], clamp((d - cum[i]) / L, 0, 1)) : pts[i];
}
// היטל על קטע במישור מקומי: מרחק במטרים ושבר לאורך הקטע
export function projSeg(p, a, b) {
  const kx = R * D * Math.cos(p[1] * D), ky = R * D;
  const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, q = dx * dx + dy * dy;
  const t = q ? clamp(-(ax * dx + ay * dy) / q, 0, 1) : 0;
  return { dist: Math.hypot(ax + t * dx, ay + t * dy), t };
}
export function nearestOn(p, pts, cum, from = 0, to = Infinity) {
  let best = { dist: Infinity, d: 0, i: 0, t: 0 };
  if (pts.length === 1) return { dist: hav(p, pts[0]), d: 0, i: 0, t: 0 };
  for (let i = 0; i < pts.length - 1; i++) {
    if (cum[i + 1] < from || cum[i] > to || (cum[i + 1] === cum[i] && best.dist < Infinity)) continue;   // קטע באורך אפס = כפילות או פער
    const r = projSeg(p, pts[i], pts[i + 1]);
    if (r.dist < best.dist) best = { dist: r.dist, i, t: r.t, d: cum[i] + r.t * (cum[i + 1] - cum[i]) };
  }
  best.d = clamp(best.d, from, Math.min(to, cum[cum.length - 1]));
  return best;
}
// כל המעברים של המסלול ליד נקודה (מסלול הלוך־חזור עובר באותו מקום פעמיים)
export function passes(p, pts, cum, tol) {
  const out = []; let cur = null;
  for (let i = 0; i < pts.length - 1; i++) {
    if (cum[i + 1] === cum[i]) continue;
    const r = projSeg(p, pts[i], pts[i + 1]), d = cum[i] + r.t * (cum[i + 1] - cum[i]);
    if (r.dist <= tol) {
      if (cur && d - cur.last < Math.max(80, tol * 3)) { cur.last = d; if (r.dist < cur.dist) { cur.dist = r.dist; cur.d = d; } }
      else out.push(cur = { d, dist: r.dist, last: d });
    }
  }
  return out;
}
export function simplify(pts, tol) {          // Douglas–Peucker, איטרטיבי
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let m = -1, md = tol;
    for (let i = a + 1; i < b; i++) { const d = projSeg(pts[i], pts[a], pts[b]).dist; if (d > md) { md = d; m = i; } }
    if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
export function densify(pts, step) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const n = Math.ceil(hav(pts[i - 1], pts[i]) / step);
    for (let k = 1; k < n; k++) out.push(lerpPt(pts[i - 1], pts[i], k / n));
    out.push(pts[i]);
  }
  return out;
}
export function bbox(pts, pad = 0) {
  let w = 180, s = 90, e = -180, n = -90;
  for (const p of pts) { if (p[0] < w) w = p[0]; if (p[0] > e) e = p[0]; if (p[1] < s) s = p[1]; if (p[1] > n) n = p[1]; }
  const la = pad / (R * D), lo = la / Math.cos((s + n) / 2 * D);
  return [w - lo, s - la, e + lo, n + la];
}
// עלייה וירידה מצטברות: החלקה על חלון של ‎±30 מ׳ וסף של 4 מ׳, כדי שרעש GPS לא ייספר כטיפוס
export function climb(pts, eles, cum, a = 0, b = pts.length - 1) {
  let up = 0, down = 0, min = Infinity, max = -Infinity, base = null, lo = a, hi = a, sum = 0, n = 0;
  for (let i = a; i <= b; i++) {
    while (hi <= b && cum[hi] <= cum[i] + 30) { if (eles[hi] != null) { sum += eles[hi]; n++; } hi++; }
    while (cum[lo] < cum[i] - 30) { if (eles[lo] != null) { sum -= eles[lo]; n--; } lo++; }
    if (eles[i] != null) { min = Math.min(min, eles[i]); max = Math.max(max, eles[i]); }
    if (!n) continue;
    const e = sum / n;
    if (base == null) base = e;
    else if (e - base >= 4) { up += e - base; base = e; } else if (base - e >= 4) { down += base - e; base = e; }
  }
  return { up, down, min: min === Infinity ? null : min, max: max === -Infinity ? null : max };
}
// שיפוע (באחוזים) סביב מרחק d, על חלון של 60 מ׳
export function gradeAt(cum, eles, i, win = 60) {
  let a = i, b = i; while (a > 0 && cum[i] - cum[a] < win / 2) a--; while (b < cum.length - 1 && cum[b] - cum[i] < win / 2) b++;
  const L = cum[b] - cum[a]; return L > 5 && eles[a] != null && eles[b] != null ? (eles[b] - eles[a]) / L * 100 : 0;
}
// זמן הליכה. הנוסחה הותאמה ל־24 מסלולים שנמדדו ב־Mapy (שבילים בישראל, צ׳כיה וסלובקיה, 2.4 עד 14.4 ק״מ): סטייה ממוצעת 2%, מרבית 6%.
// ‏3.95 קמ״ש במישור, ועוד שעה לכל 513 מ׳ עלייה ולכל 1,670 מ׳ ירידה
export const walkHours = (dist, up, down, pace = 1) => (dist / 3950 + up / 513 + down / 1670) / pace;
// זמן תנועה אמיתי מתוך חותמות הזמן של ההקלטה (בלי עצירות)
export function movingHours(pts) {
  let t = 0, n = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; if (a[3] == null || b[3] == null) continue;
    const dt = (b[3] - a[3]) / 1000, v = hav(a, b) / dt; n++;
    if (dt > 0 && dt < 600 && v > .25 && v < 4) t += dt;
  }
  const v = lineLen(pts) / t; return n > pts.length * .8 && t > 60 && v > .4 && v < 2.2 ? t / 3600 : null;   // קובץ שהשעות בו הומצאו (קצב לא אנושי) לא נחשב הקלטה
}
export function inPoly(p, poly) {
  let c = false;
  for (const ring of poly) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    if ((ring[i][1] > p[1]) !== (ring[j][1] > p[1]) && p[0] < (ring[j][0] - ring[i][0]) * (p[1] - ring[i][1]) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c;
  return c;
}
// זריחה ושקיעה (NOAA מקוצר), מוחזר Date
export function sunTimes(date, lon, lat) {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) / 864e5) + 2440588 - 2451545;
  const J = day - lon / 360, M = (357.5291 + .98560028 * J) % 360, C = 1.9148 * Math.sin(M * D) + .02 * Math.sin(2 * M * D) + .0003 * Math.sin(3 * M * D);
  const L = (M + C + 282.9372) % 360, tr = 2451545 + J + .0053 * Math.sin(M * D) - .0069 * Math.sin(2 * L * D);
  const dec = Math.asin(Math.sin(L * D) * Math.sin(23.4397 * D)), w = Math.acos((Math.sin(-.833 * D) - Math.sin(lat * D) * Math.sin(dec)) / (Math.cos(lat * D) * Math.cos(dec))) / D;
  const dt = j => new Date((j - 2440587.5) * 864e5);
  return { rise: dt(tr - w / 360), set: dt(tr + w / 360) };
}
export const bearing = (a, b) => { const y = Math.sin((b[0] - a[0]) * D) * Math.cos(b[1] * D), x = Math.cos(a[1] * D) * Math.sin(b[1] * D) - Math.sin(a[1] * D) * Math.cos(b[1] * D) * Math.cos((b[0] - a[0]) * D); return (Math.atan2(y, x) / D + 360) % 360; };
