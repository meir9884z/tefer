import test from "node:test"; import assert from "node:assert/strict"; import { hav, lineLen } from "../js/geo.js"; import * as C from "../js/terrain-core.js";
const Z = 13, x0 = Math.floor(C.px(35.2, Z)), y0 = Math.floor(C.py(31.6, Z));
const grid = (W, H, f) => { const e = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) e[y * W + x] = f(x, y); return C.makeGrid({ z: Z, x0, y0, W, H, elev: e }); };
const go = (g, a, b, p) => { const A = g.ll(...a), B = b && g.ll(...b), r = C.search(g, A, B, p); return r && { ...r, line: C.toLine(g, r.cells, A, B) }; };
test("מישור: כמעט קו ישר", () => { const g = grid(120, 120, () => 100), r = go(g, [10, 10], [100, 70], "gentle"); assert.ok(lineLen(r.line) < hav(g.ll(10, 10), g.ll(100, 70)) * 1.04); });
test("מצוק ממופה: עוקפים ולא חוצים, גם באלכסון", () => {
  const g = grid(120, 120, () => 100); C.drawLine(g, [g.ll(20, 90), g.ll(90, 30)], g.cliff, 1);
  for (const p of ["gentle", "direct"]) { const r = go(g, [40, 40], [80, 80], p); assert.ok(r); assert.ok(r.cells.every(c => !g.cliff[c])); assert.equal(C.analyze(g, r.line).cliffs, 0); assert.ok(C.analyze(g, [g.ll(40, 40), g.ll(80, 80)]).cliffs > 0); }
});
test("גבעה תלולה: עדיף ארוך ומתון", () => {
  const g = grid(200, 200, (x, y) => 420 * Math.exp(-((x - 100) ** 2 + (y - 100) ** 2) / 700)), r = go(g, [30, 100], [170, 100], "gentle"), a = C.analyze(g, r.line), s = C.analyze(g, [g.ll(30, 100), g.ll(170, 100)]);
  assert.ok(a.dist > s.dist * 1.03, "ארוך יותר"); assert.ok(a.max < s.max * .7, `מתון יותר ${a.max} מול ${s.max}`); assert.ok(a.up < s.up * .6);
});
test("קיר בלי מעבר: אין נתיב, ולא ממציאים", () => { const g = grid(100, 60, x => x > 48 && x < 54 ? (x - 48) * 60 : x >= 54 ? 300 : 0); assert.equal(go(g, [10, 30], [90, 30], "gentle"), null); });
test("שביל קיים מועדף על הליכה בשטח, ומתחברים אליו", () => {
  const g = grid(160, 100, () => 100), tr = [g.ll(10, 20), g.ll(150, 20)]; C.drawLine(g, tr, g.trail, 1); g.lines.push({ c: tr, bb: [0, 0, 180, 90] });
  const r = go(g, [20, 35], [140, 35], "gentle"); assert.ok(C.analyze(g, r.line).on > 1200); const n = go(g, [60, 70], null, "gentle"); assert.ok(g.trail[n.cells.at(-1)]);
});
test("שטח אש: עוקפים אם אפשר", () => { const g = grid(120, 120, () => 0); C.fillPoly(g, [[g.ll(50, 40), g.ll(70, 40), g.ll(70, 80), g.ll(50, 80), g.ll(50, 40)]], g.zone, 1); assert.ok(C.analyze(g, go(g, [30, 60], [90, 60], "gentle").line).mil < 60); });
test("מהירות: רשת גדולה", () => { const g = grid(1100, 1100, (x, y) => 200 + 60 * Math.sin(x / 40) * Math.cos(y / 35)), t = Date.now(); assert.ok(go(g, [100, 100], [1000, 1000], "gentle")); const ms = Date.now() - t; console.log("ms", ms); assert.ok(ms < 8000); });
