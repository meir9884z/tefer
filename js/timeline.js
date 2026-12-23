// ציר העריכה: גרף הגבהים עם ידיות חיתוך כמו בעורך הווידאו של האייפון.
// תמיד משמאל לימין: ההתחלה בשמאל. הרמת האצבע מעל הציר תוך כדי גרירה מאטה את התנועה לדיוק עדין.
import { clamp, lowerIdx } from "./geo.js";
const PAD = 22, NOTCH = 16, SAF = "#ffb800", INK = "#111827";
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };
export class Timeline {
  constructor(cv, cb) {
    this.cv = cv; this.cb = cb; this.g = cv.getContext("2d"); this.f = null; this.el = []; this.a = 0; this.b = 0; this.head = 0; this.v0 = 0; this.v1 = 1; this.scale = 1; this.marks = []; this.ptr = new Map(); this.drag = null;
    new ResizeObserver(() => this.size()).observe(cv);
    cv.addEventListener("pointerdown", e => this.down(e)); cv.addEventListener("pointermove", e => this.move(e));
    for (const n of ["pointerup", "pointercancel"]) cv.addEventListener(n, e => this.up(e));
    cv.addEventListener("pointerleave", e => { if (!this.ptr.size && e.pointerType === "mouse") this.cb.hover?.(null); });
    cv.addEventListener("wheel", e => { if (!this.f) return; e.preventDefault(); const c = this.dAt(e.offsetX), z = Math.exp((e.ctrlKey ? 6 : 1.5) * e.deltaY / 500); this.zoom(c, z); if (e.deltaX) this.pan(e.deltaX / this.w * (this.v1 - this.v0)); this.draw(); }, { passive: false });
    cv.addEventListener("dblclick", () => { this.v0 = 0; this.v1 = this.f?.len || 1; this.draw(); });
    cv.addEventListener("keydown", e => this.key(e));
  }
  size() { const r = this.cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); if (!r.width) return; this.w = r.width; this.h = r.height; this.cv.width = r.width * d; this.cv.height = r.height * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.draw(); }
  set(f, el, color, { a = 0, b = f?.len || 0, head = 0, marks = [], clips = [], animate = false } = {}) {
    const old = this.f?.len; this.f = f; this.el = el; this.color = color; this.a = a; this.b = b; this.head = head; this.marks = marks; this.clips = clips;
    if (!f) return this.draw();
    if (old !== f.len) { this.v0 = 0; this.v1 = f.len; }
    if (animate && old && old !== f.len && !matchMedia("(prefers-reduced-motion: reduce)").matches) { const from = clamp(old / f.len, .4, 1.8), t0 = performance.now(), run = t => { const k = Math.min(1, (t - t0) / 340), e = 1 - (1 - k) ** 4; this.scale = from + (1 - from) * e; this.draw(); if (k < 1) this.raf = requestAnimationFrame(run); }; cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(run); }
    else { this.scale = 1; this.draw(); }
  }
  get full() { return !this.f || (this.a <= 1 && this.b >= this.f.len - 1); }
  notches(d) { let n = 0; for (const g of this.f.gaps) if (g.d >= this.v0 && g.d < this.v1 && g.d < d) n++; return n; }
  get span() { return this.w - PAD * 2 - this.f.gaps.filter(g => g.d >= this.v0 && g.d < this.v1).length * NOTCH; }
  x(d, after = false) { return PAD + ((d - this.v0) / (this.v1 - this.v0 || 1) * this.span) * this.scale + this.notches(after ? d + .01 : d) * NOTCH; }
  dAt(x) {
    const G = this.f.gaps.filter(g => g.d >= this.v0 && g.d < this.v1); let q = x - PAD;
    for (const g of G) { const gx = (g.d - this.v0) / (this.v1 - this.v0) * this.span; if (q > gx + NOTCH) q -= NOTCH; else if (q > gx) { q = gx; break; } else break; }
    return clamp(this.v0 + q / this.span * (this.v1 - this.v0), 0, this.f.len);
  }
  zoom(c, z) { const L = this.f.len, s = clamp((this.v1 - this.v0) * z, Math.min(200, L), L), k = (c - this.v0) / (this.v1 - this.v0); this.v0 = clamp(c - k * s, 0, L - s); this.v1 = this.v0 + s; }
  pan(d) { const s = this.v1 - this.v0; this.v0 = clamp(this.v0 + d, 0, this.f.len - s); this.v1 = this.v0 + s; }
  down(e) {
    if (!this.f) return; this.cv.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, e.offsetX);
    if (this.ptr.size === 2) { const [p, q] = [...this.ptr.values()]; this.pinch = { w: Math.abs(p - q), c: this.dAt((p + q) / 2), v0: this.v0, v1: this.v1 }; this.drag = null; return; }
    const x = e.offsetX, xa = this.x(this.a, true), xb = this.x(this.b);
    for (const g of this.f.gaps) { const gx = this.x(g.d) + NOTCH / 2; if (Math.abs(x - gx) < 15 && e.offsetY > 14) { this.drag = { k: "gap", g }; return; } }
    const da = x - xa, db = x - xb, okA = da > -34 && da < 16, okB = db < 34 && db > -16;
    let k = okA && okB ? (Math.abs(da + 8) < Math.abs(db - 8) ? "a" : "b") : okA ? "a" : okB ? "b" : "head";
    this.drag = { k, d: k === "a" ? this.a : k === "b" ? this.b : this.dAt(x), x };
    if (k === "head") { this.head = this.drag.d; this.cb.head(this.head, true); }
    buzz(6); this.cb.start?.(k); this.draw();
  }
  move(e) {
    if (!this.ptr.has(e.pointerId)) { if (e.pointerType === "mouse" && this.f) this.cb.hover?.(this.dAt(e.offsetX)); return; } this.ptr.set(e.pointerId, e.offsetX);
    if (this.ptr.size === 2 && this.pinch) { const [p, q] = [...this.ptr.values()], P = this.pinch, s = Math.max(20, Math.abs(p - q)); this.v0 = P.v0; this.v1 = P.v1; this.zoom(P.c, P.w / s); this.draw(); return; }
    const D = this.drag; if (!D || D.k === "gap") return;
    const lift = -e.offsetY, slow = lift > 110 ? 10 : lift > 40 ? 4 : 1;
    D.d = clamp(D.d + (e.offsetX - D.x) / this.span * (this.v1 - this.v0) / slow, 0, this.f.len); D.x = e.offsetX;
    if (slow !== D.slow) { D.slow = slow; this.cb.fine?.(slow); if (slow > 1) buzz(5); }
    const min = Math.min(20, this.f.len / 4);
    if (D.k === "a") this.a = this.snap(clamp(D.d, 0, this.b - min)); else if (D.k === "b") this.b = this.snap(clamp(D.d, this.a + min, this.f.len)); else this.head = this.snap(D.d);
    if (D.k === "head") this.cb.head(this.head, true); else { this.head = D.k === "a" ? this.a : this.b; this.cb.sel(this.a, this.b, D.k, true); }
    this.draw();
  }
  snap(d) {                                    // הצמדה עדינה לתפרים ולנקודות חובה
    const px = (this.v1 - this.v0) / this.span * 5; let hit = null;
    for (const c of [0, this.f.len, ...this.clips, ...this.marks.map(m => m.d)]) if (Math.abs(c - d) < px) hit = c;
    if (hit !== this.last) { if (hit != null) buzz(8); this.last = hit; } return hit ?? d;
  }
  up(e) {
    if (!this.ptr.delete(e.pointerId)) return; if (this.ptr.size < 2) this.pinch = null;
    const D = this.drag; this.drag = null; this.cb.fine?.(1); if (!D) return;
    if (D.k === "gap") return this.cb.gap(D.g);
    if (D.k === "head") this.cb.head(this.head, false); else this.cb.sel(this.a, this.b, D.k, false); this.draw();
  }
  key(e) {
    if (!this.f || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return; e.preventDefault();
    const s = (e.shiftKey ? .05 : .005) * this.f.len; this.head = e.key === "Home" ? 0 : e.key === "End" ? this.f.len : clamp(this.head + (e.key === "ArrowRight" ? s : -s), 0, this.f.len); this.cb.head(this.head, false); this.draw();
  }
  draw() {
    const g = this.g, w = this.w, h = this.h; if (!w) return; g.clearRect(0, 0, w, h); if (!this.f || !this.f.len) return;
    const { pts, cum } = this.f, top = 16, bot = h - 4, i0 = lowerIdx(cum, this.v0), i1 = Math.min(cum.length - 1, lowerIdx(cum, this.v1) + 1);
    let lo = Infinity, hi = -Infinity; for (let i = i0; i <= i1; i++) { const e = this.el[i]; if (e != null) { if (e < lo) lo = e; if (e > hi) hi = e; } }
    const has = hi > -Infinity, sp = Math.max(40, hi - lo), Y = e => e == null || !has ? bot - 12 : bot - 8 - (e - lo) / sp * (bot - top - 14);
    const hop = (this.hop || 0) * Math.min(46, this.span * .16), xa = this.x(this.a, true) + hop, xb = this.x(this.b), full = this.full && !this.hop;
    // רקע הציר
    g.fillStyle = "rgba(17,24,39,.045)"; g.beginPath(); g.roundRect(PAD - 16, top - 4, w - PAD * 2 + 32, bot - top + 6, 10); g.fill();
    const runs = []; let cur = null, gi = new Set(this.f.gaps.map(q => q.i)), lastX = -9;
    for (let i = i0; i <= i1; i++) {
      if (!cur) { runs.push(cur = []); lastX = -9; }
      const x = this.x(cum[i], cur.length === 0 && i > i0 && gi.has(i - 1)); if (x - lastX >= .6 || i === i1 || gi.has(i)) { cur.push([x, Y(this.el[i])]); lastX = x; }
      if (gi.has(i)) cur = null;
    }
    const area = (alpha, clip) => {
      g.save(); if (clip) { g.beginPath(); g.rect(...clip); g.clip(); }
      for (const r of runs) { if (r.length < 2) continue; g.beginPath(); g.moveTo(r[0][0], bot); r.forEach(p => g.lineTo(...p)); g.lineTo(r[r.length - 1][0], bot); g.closePath(); g.globalAlpha = alpha * .22; g.fillStyle = this.color; g.fill(); g.beginPath(); r.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.globalAlpha = alpha; g.lineWidth = 2; g.lineJoin = "round"; g.strokeStyle = this.color; g.stroke(); }
      g.restore();
    };
    if (full) area(1); else { area(.3); area(1, [xa, 0, xb - xa, h]); }
    // תפרים בין קליפים
    g.strokeStyle = "rgba(17,24,39,.42)"; g.lineWidth = 1.5; g.setLineDash([3, 3]);
    for (const c of this.clips) { if (c <= this.v0 || c >= this.v1 || this.f.gaps.some(q => Math.abs(q.d - c) < .5)) continue; const x = this.x(c); g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot); g.stroke(); }
    g.setLineDash([]);
    // פערים: כפתור חיבור
    for (const q of this.f.gaps) { if (q.d < this.v0 || q.d >= this.v1) continue; const x = this.x(q.d) + NOTCH / 2, y = (top + bot) / 2; g.fillStyle = "#fff"; g.fillRect(x - NOTCH / 2 + 2, top - 4, NOTCH - 4, bot - top + 6); g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = "#b3195a"; g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); g.beginPath(); g.moveTo(x - 4.5, y); g.lineTo(x + 4.5, y); g.moveTo(x, y - 4.5); g.lineTo(x, y + 4.5); g.lineWidth = 2.2; g.lineCap = "round"; g.stroke(); g.lineCap = "butt"; }
    // נקודות חובה
    for (const m of this.marks) { if (m.d < this.v0 || m.d > this.v1) continue; const x = this.x(m.d); g.beginPath(); g.arc(x, 7, 4.5, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x, 7, 1.6, 0, 7); g.fillStyle = "#fff"; g.fill(); }
    // מסגרת וידיות
    const c = full ? "#c4c9d1" : SAF; g.fillStyle = c; g.fillRect(xa, top - 5, xb - xa, 3); g.fillRect(xa, bot, xb - xa, 3);
    const hd = (x, left) => { g.fillStyle = c; g.beginPath(); g.roundRect(left ? x - 15 : x, top - 5, 15, bot - top + 8, left ? [8, 0, 0, 8] : [0, 8, 8, 0]); g.fill(); const m = left ? x - 7.5 : x + 7.5, y = (top + bot) / 2, s = left ? 1 : -1; g.beginPath(); g.moveTo(m + 2 * s, y - 6); g.lineTo(m - 2 * s, y); g.lineTo(m + 2 * s, y + 6); g.strokeStyle = full ? "#fff" : INK; g.lineWidth = 2; g.lineCap = g.lineJoin = "round"; g.stroke(); g.lineCap = "butt"; };
    if (this.a >= this.v0 - 1) hd(xa, true); if (this.b <= this.v1 + 1) hd(xb, false);
    // סמן המיקום
    if (this.head >= this.v0 && this.head <= this.v1) { const x = this.x(this.head), i = lowerIdx(cum, this.head); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(x - 2.5, top - 9, 5, bot - top + 15, 2.5); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 3; g.fill(); g.shadowBlur = 0; g.fillStyle = INK; g.fillRect(x - 1, top - 7, 2, bot - top + 11); if (this.el[i] != null) { g.beginPath(); g.arc(x, Y(this.el[i]), 4, 0, 7); g.fillStyle = INK; g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke(); } }
    // בזום: פס קטן שמראה איפה אנחנו
    if (this.v1 - this.v0 < this.f.len - 1) { const W = w - PAD * 2; g.fillStyle = "rgba(17,24,39,.12)"; g.fillRect(PAD, h - 1.5, W, 1.5); g.fillStyle = INK; g.fillRect(PAD + this.v0 / this.f.len * W, h - 1.5, (this.v1 - this.v0) / this.f.len * W, 1.5); }
  }
}
// גרף קטן ללא אינטראקציה, לכרטיסי הצעות וקליפים
export function spark(el, color, w = 120, h = 30) {
  const E = el.filter(e => e != null); if (E.length < 2) return `<svg viewBox="0 0 ${w} ${h}" class="spark"></svg>`;
  const lo = Math.min(...E), sp = Math.max(40, Math.max(...E) - lo), p = el.map((e, i) => [i / (el.length - 1) * w, h - 3 - ((e ?? lo) - lo) / sp * (h - 6)].map(v => v.toFixed(1)).join()).join(" ");
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="spark"><polygon points="0,${h} ${p} ${w},${h}" fill="${color}" opacity=".18"/><polyline points="${p}" fill="none" stroke="${color}" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>`;
}
