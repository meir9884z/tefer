import test from "node:test"; import assert from "node:assert/strict"; import { stitch, faithful, localMatch, trailShare } from "../js/match.js"; import { cumLen, densify, hav, lineLen } from "../js/geo.js";
const Y = 31.5, line = (x0, x1, y = Y, k = 40) => Array.from({ length: k + 1 }, (_, i) => [x0 + (x1 - x0) * i / k, y]), all = D => D.map((_, i) => i);
test("הקלטה לאורך שביל נצמדת כולה", () => { const D = densify(line(35, 35.02, Y + .0002), 40), r = stitch(D, all(D), localMatch(D, [line(35, 35.02)])); assert.ok(r.pct > .98); assert.equal(r.parts.filter(p => p.snap).length, 1); assert.ok(r.max < 30); });
test("קטע בלי שביל נשאר בדיוק כמו בהקלטה, והקו רציף", () => {
  const D = densify(line(35, 35.04, Y + .0002, 80), 40), r = stitch(D, all(D), localMatch(D, [line(35, 35.012), line(35.028, 35.04)])), kept = r.parts.filter(p => !p.snap).flatMap(p => p.pts); assert.deepEqual(r.parts.map(p => p.snap), [true, false, true]); assert.ok(r.pct > .5 && r.pct < .7); assert.ok(kept.every(p => D.includes(p)));
  const o = r.parts.flatMap(p => p.pts); for (let i = 1; i < o.length; i++) assert.ok(hav(o[i - 1], o[i]) < 130); assert.ok(Math.abs(lineLen(o) / lineLen(D) - 1) < .05);
});
test("חציה קצרה של שביל לא מושכת את הקו", () => { const D = densify(line(35, 35.02), 40), r = stitch(D, all(D), localMatch(D, [[[35.01, Y - .01], [35.01, Y + .01]]])); assert.equal(r.pct, 0); });
test("הלוך וחזור על אותו שביל נשמר", () => { const a = line(35, 35.01, Y + .0001), D = densify([...a, ...a.slice(0, -1).reverse()], 40), r = stitch(D, all(D), localMatch(D, [line(35, 35.01)])); assert.ok(r.pct > .95); assert.ok(Math.abs(lineLen(r.parts.flatMap(p => p.pts)) / lineLen(D) - 1) < .08); });
test("אין שביל בכלל", () => { const D = densify(line(35, 35.02), 40), r = stitch(D, all(D), localMatch(D, [line(36, 36.1)])); assert.equal(r.pct, 0); });
test("אחוז על שביל", () => { const D = line(35, 35.02); assert.ok(Math.abs(trailShare(D, cumLen(D), [line(35, 35.01)]) - .5) < .06); });
test("הקלטה שמתפתלת ליד שביל ישר נשארת כמו שהיא, ורק מה שעל השביל נצמד", () => {
  const k = 1 / 95800, m = 1 / 111320, P = (x, y) => [35 + x * k, Y + y * m], on = [], zig = [];
  for (let x = 0; x <= 1000; x += 40) on.push(P(x, 8)); for (let x = 1040, i = 0; x <= 2000; x += 40, i++) zig.push(P(x, i % 4 < 2 ? 90 : -10));
  const D = densify([...on, ...zig], 40), trail = [P(0, 0), P(2000, 0)], r = faithful(D, stitch(D, D.map((p, i) => i), D.map(p => ({ p: [p[0], Y], L: { l: trail, c: [0, 2000], fwd: true }, pos: (p[0] - 35) / k }))));
  assert.ok(r.pct > .25 && r.pct < .45, String(r.pct)); assert.ok(r.parts[0].snap && r.parts[0].pts.every(p => p[1] === Y)); const rest = r.parts.filter(p => !p.snap).flatMap(p => p.pts); assert.ok(zig.slice(3).every(z => rest.some(q => q[0] === z[0] && q[1] === z[1])));
});
