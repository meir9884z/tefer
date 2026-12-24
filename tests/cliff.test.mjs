// מצוק בין נקודת היציאה לשביל: הדרך עוקפת אותו, גם כשהוא עובר באמצע משבצת, ואם אין מעקף אין הצעה
import test from "node:test"; import assert from "node:assert/strict";
import { makeGrid, drawLine, addCliff, solve, hitCliff, T } from "../js/terrain-core.js";
const mk = (from, to) => {
  const W = 60, H = 60, g = makeGrid({ z: 12, x0: 626000, y0: 425000, W, H, elev: new Float32Array(W * H).fill(100), lat: 31 });
  const l = [g.ll(0, 40.3), g.ll(59, 40.3)]; drawLine(g, l, g.trail, T.TRAIL); g.lines.push({ c: l, bb: [-180, -90, 180, 90] }); addCliff(g, [g.ll(from, 38.4), g.ll(to, 38.4)]); return g;
};
const clean = (g, l) => l.every((p, i) => !i || !hitCliff(g, g.xy(l[i - 1]), g.xy(p)));
for (const y of [38.1, 37.6, 36, 30]) test(`עוקפים מצוק, התחלה בשורה ${y}`, () => { const g = mk(20, 40), r = solve(g, g.ll(30, y), null, "gentle"); assert.ok(r?.length > 1); assert.ok(clean(g, r)); assert.ok(Math.abs(g.xy(r.at(-1))[1] - 40.3) < .1, "מסיימים על השביל"); });
test("יעד מעבר למצוק", () => { const g = mk(20, 40), r = solve(g, g.ll(30, 37), g.ll(30, 39.2), "direct"); assert.ok(r && clean(g, r)); });
test("אין מעקף: אין הצעה", () => { const g = mk(-5, 65); assert.equal(solve(g, g.ll(30, 38.1), null, "gentle"), null); assert.equal(solve(g, g.ll(30, 30), null, "gentle"), null); });
