// הלוגיקה של הניווט, בלי מסך: איפה אני על המסלול, האם ירדתי ממנו, ואיפה הפנייה הבאה
import { hav, clamp, nearestOn, passes, pointAt, bearing, simplify, cumLen } from "./geo.js";
export const turnBy = (a, b) => ((b - a + 540) % 360) - 180;
export function turns(f, min = 48) {
  const br = new Set(f.gaps?.map(g => g.i) || []), out = []; let seg = [], base = 0;
  const flush = () => {
    if (seg.length > 1) { const s = simplify(seg, 7), c = cumLen(s), L = c[c.length - 1], real = cumLen(seg).at(-1) || 1; let best = null;
      for (let d = 30; d < L - 30; d += 8) { const m = pointAt(s, c, d), a = turnBy(bearing(pointAt(s, c, d - 30), m), bearing(m, pointAt(s, c, d + 30))); if (Math.abs(a) >= min) { const x = base + d * real / L; if (best && x - best.x < 45) { if (Math.abs(a) > Math.abs(best.a)) best.a = a, best.d = x; best.x = x; } else out.push(best = { d: x, a, x }); } } }
    seg = [];
  };
  f.pts.forEach((p, i) => { if (!seg.length) base = f.cum[i]; seg.push(p); if (br.has(i)) flush(); }); flush(); return out.map(({ d, a }) => ({ d, a }));
}
export class Follow {
  constructor(f, d = null) { this.f = f; this.d = d ?? 0; this.on = d != null; this.off = false; this.n = this.far = 0; this.peak = this.d; this.last = null; }
  update(p, acc = 10) {
    const { pts, cum, len } = this.f, tol = clamp(acc * 1.4, 30, 65), near = nearestOn(p, pts, cum), step = this.last ? hav(this.last, p) : 0; this.last = p;
    if (!this.on) {
      const c = passes(p, pts, cum, tol); if (!c.length) return { state: "approach", d: 0, near, tol };
      this.on = true; this.d = this.peak = c[0].d; return { state: "on", ev: "join", d: this.d, dist: c[0].dist, tol, near };
    }
    let q = nearestOn(p, pts, cum, Math.max(0, this.d - 60 - step), Math.min(len, this.d + 90 + step * 2)), ev = null;
    const fw = nearestOn(p, pts, cum, Math.max(0, this.d - 4), Math.min(len, this.d + 90 + step * 2)); if (fw.dist <= q.dist + 12) q = fw;   // בהלוך וחזור שני הכיוונים עוברים כאן. מעדיפים להתקדם
    if (q.dist > tol && near.dist <= tol) {               // קיצור דרך או חזרה למסלול במקום אחר: בוחרים את המעבר הקרוב להתקדמות, לא את הקרוב לאצבע
      const c = passes(p, pts, cum, tol).sort((a, b) => Math.abs(a.d - this.d) - Math.abs(b.d - this.d))[0]; if (c && (this.off || ++this.n >= 3)) { q = { dist: c.dist, d: c.d }; this.n = 0; this.peak = c.d; } } else this.n = 0;
    if (q.dist > tol) { if (++this.far >= 2 && !this.off) { this.off = true; ev = "off"; } }
    else { this.far = 0; if (this.off && q.dist < tol * .8) { this.off = false; ev = "back"; this.peak = q.d; } this.d = q.d; }
    if (!this.off && !ev) { if (this.d > this.peak) this.peak = this.d; else if (this.peak - this.d > 90) { ev = "reverse"; this.peak = this.d; } }
    if (!this.off && len - this.d < 22 && !this.fin) { this.fin = true; ev = "done"; }
    return { state: this.off ? "off" : "on", ev, d: this.d, dist: q.dist, tol, near: this.off ? near : q };
  }
}
