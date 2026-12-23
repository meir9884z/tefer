// השלמת גבהים חסרים לפי מודל הגובה של השטח. נקודות וזמנים מהקובץ לא משתנים, ורק בין נקודות רחוקות נוספות נקודות ביניים
import { hav, lerpPt } from "./geo.js";
export const flatEle = pts => { const r = pts.filter(p => p[2] != null); return pts.length > 5 && r.length > pts.length / 2 && r.every(p => p[2] === r[0][2]); };   // גובה אחד לכל המסלול (לרוב 0) הוא שדה ריק ולא מדידה
export const needsEle = pts => pts.some(p => p[2] == null) || flatEle(pts);
export async function completeEle(pts, look) {
  const none = flatEle(pts), out = []; pts.forEach((p, i) => {
    const q = p.slice(); if (none) q[2] = null; const a = out[out.length - 1];
    if (a && (a[2] == null || q[2] == null)) { const L = hav(a, q), k = Math.min(400, Math.floor(L / 40)); if (L > 60) for (let j = 1; j < k; j++) { const m = lerpPt(a, q, j / k).slice(0, 4); m[2] = null; out.push(m); } } out.push(q);
  });
  const d = await look(out); if (!d.some(v => v != null)) throw new Error("אין נתוני גובה"); const off = i => i >= 0 && i < out.length && d[i] != null && Math.abs(out[i][2] - d[i]) < 80 ? out[i][2] - d[i] : null;
  for (let i = 0; i < out.length; i++) if (out[i][2] == null) { let j = i; while (j < out.length && out[j][2] == null) j++; let a = off(i - 1), b = off(j); a ??= b ?? 0; b ??= a; for (let k = i; k < j; k++) if (d[k] != null) out[k][2] = Math.round((d[k] + a + (b - a) * (k - i + 1) / (j - i + 1)) * 10) / 10; i = j; }
  return out;
}
