// שכחו לכבות את ההקלטה ועלו לרכב: מזהים את הנסיעה לפי המהירות. בלי ממשק
import { hav } from "./geo.js";
const FAST = 7, HILL = 12;                       // מ׳ לשנייה: 25 קמ״ש ברציפות זה כבר לא הליכה או ריצה. למי שהתחיל מהר (ריצה, אופניים) דורשים 43
// f = מסלול שטוח (pts, cum, len). מחזיר את הטווחים המיותרים, או null כשאין נסיעה או שאי אפשר לדעת
export function drives(f) {
  const P = f.pts, N = P.length; if (N < 20) return null; const t = P.map(p => p[3] == null ? null : p[3] / 1000);
  for (let i = 0; i < N; i++) if (t[i] == null || i && t[i] < t[i - 1]) return null;
  if (t[N - 1] - t[0] < 300) return null;
  const M = N - 1, dt = [], d = [], v = []; for (let i = 0; i < M; i++) { dt.push(t[i + 1] - t[i]); d.push(hav(P[i], P[i + 1])); }
  // מהירות מוחלקת: התקדמות נטו בחלון של 40 שניות, כדי שקפיצת מיקום בודדת לא תיראה כמו נסיעה
  for (let i = 0, lo = 0, hi = 0; i < M; i++) { const m = (t[i] + t[i + 1]) / 2; while (t[lo] < m - 20 && lo < i) lo++; if (hi < i + 1) hi = i + 1; while (hi < N - 1 && t[hi + 1] <= m + 20) hi++; v.push(hav(P[lo], P[hi]) / Math.max(1, t[hi] - t[lo])); }
  let runs = []; for (let i = 0; i < M; i++) { if (v[i] < FAST) continue; const r = runs.at(-1); if (r && t[i] - t[r.j] < 480) { r.j = i + 1; r.fast += dt[i]; } else runs.push({ i, j: i + 1, fast: dt[i] }); }
  const sum = (a, i, j) => { let s = 0; for (; i < j; i++) s += a[i]; return s; };
  runs = runs.filter(r => r.fast >= 60 && sum(d, r.i, r.j) >= 500); if (!runs.length) return null;
  // הקצב הרגיל של ההקלטה: חציון המהירות בזמן תנועה, מחוץ לנסיעות
  const inRun = i => runs.some(r => i >= r.i && i < r.j), mv = []; for (let i = 0; i < M; i++) if (!inRun(i) && v[i] > .4 && dt[i] < 120) mv.push([v[i], dt[i]]);
  mv.sort((a, b) => a[0] - b[0]); const T = mv.reduce((s, x) => s + x[1], 0); if (T < 180) return null; let h = 0, base = 0; for (const [x, w] of mv) { h += w; if (h >= T / 2) { base = x; break; } }
  if (base > 4.2) return null; if (base > 2.3 && !runs.some(r => { let s = 0; for (let i = r.i; i < r.j; i++) if (v[i] >= HILL) s += dt[i]; return s >= 45; })) return null;
  // גבולות מדויקים: מהרגע שהמהירות עצמה גבוהה מהליכה
  const lim = Math.max(2.8, base * 1.7), raw = i => d[i] / Math.max(.5, dt[i]);
  for (const r of runs) { while (r.i < r.j - 1 && raw(r.i) <= lim) r.i++; while (r.i > 0 && raw(r.i - 1) > lim) r.i--; while (r.j > r.i + 1 && raw(r.j - 1) <= lim) r.j--; while (r.j < M && raw(r.j) > lim) r.j++; }
  // מה שנשאר בין הנסיעות. קטע קצרצר (מהחניה הביתה) הוא חלק מהמיותר
  const keep = []; let at = 0; for (const r of [...runs, { i: M, j: M }]) { if (r.i > at) keep.push({ i: at, j: r.i, len: sum(d, at, r.i), dur: t[r.i] - t[at] }); at = r.j; }
  if (!keep.length) return null; const big = keep.reduce((a, b) => b.len > a.len ? b : a); if (big.len < 200) return null; const stay = keep.filter(k => k === big || k.len >= 800 && k.dur >= 600 || k.i > 0 && k.j < M && k.len >= 200);   // הליכה בין שתי נסיעות נשארת גם כשהיא קצרה
  const cuts = []; at = 0; for (const k of [...stay, { i: M, j: M }]) { const a = f.cum[at], b = at === M ? f.len : f.cum[k.i]; if (k.i > at && b - a > 50) cuts.push({ a, b, i: at, j: k.i, end: k.i === M, start: at === 0 }); at = k.j; }
  if (!cuts.length) return null; const cut = cuts.reduce((s, c) => s + c.b - c.a, 0);
  return { cuts, cut, walk: f.len - cut, top: Math.max(...runs.flatMap(r => v.slice(r.i, r.j).reduce((m, x) => Math.max(m, x), 0))) * 3.6, t: P[runs.at(-1).i][3] };
}
