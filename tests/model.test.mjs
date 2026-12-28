import { readFileSync } from "node:fs";
import test from "node:test"; import assert from "node:assert/strict";
import { hav, lineLen, climb, cumLen, sunTimes, passes, walkHours } from "../js/geo.js";
import * as M from "../js/model.js"; import * as S from "../js/smart.js";
const K = 111320 * Math.cos(31.5 * Math.PI / 180), at = (x, y, e = null, t = null) => [35 + x / K, 31.5 + y / 111320, e, t];
const line = (n, step = 10, y = 0, x0 = 0) => Array.from({ length: n }, (_, i) => at(x0 + i * step, y, 100 + i, 1.7e12 + i * 8000));
const tr = (...cl) => M.mkTrack("t", cl.map(p => M.mkClip("rec", p)), "#000"), len = t => M.flat(t).len, near = (a, b, e = 3) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`);
const key = pts => pts.map(p => p.join());

test("חיתוך משתמש רק בנקודות שהוקלטו", () => {
  const P = line(101), t = tr(P), o = new Set(key(P));
  const k = M.keepRange(t, 203, 704); near(len(k), 500, 11); assert.ok(key(M.flat(k).pts).every(p => o.has(p)));
  assert.equal(M.flat(t).pts.length, 101, "המסלול המקורי לא השתנה");
});
test("מחיקת אמצע יוצרת פער, ומרחק הפער לא נספר", () => {
  const t = M.removeRange(tr(line(101)), 300, 600), f = M.flat(t); assert.equal(t.clips.length, 2); assert.equal(f.gaps.length, 1); near(f.gaps[0].len, 300, 11); near(f.len, 700, 11); assert.equal(M.segments(t).length, 2);
});
test("פיצול ואיחוד לא מאבדים מרחק ולא מכפילים נקודות בייצוא", () => {
  const P = line(101), t = M.splitAt(tr(P), 500); assert.equal(t.clips.length, 2); near(len(t), 1000, 2); const s = M.segments(t); assert.equal(s.length, 1); assert.deepEqual(key(s[0]), key(P));
});
test("נקודות דלילות: חיתוך באמצע קטע ארוך יוצר נקודת ביניים", () => { near(len(M.keepRange(tr([at(0, 0), at(1000, 0)]), 250, 750)), 500, 1); });
test("החלפה ושחזור מחזירים את ההקלטה המדויקת", () => {
  const P = line(101), t = tr(P), r = M.replaceRange(t, 200, 500, M.mkClip("trail", [P[20], at(350, 80), P[50]]));
  assert.ok(M.canRestore(r, 200, 500)); assert.ok(!M.canRestore(r, 0, 150)); const back = M.restoreRange(r, 0, 1e9); assert.deepEqual(key(M.segments(back)[0]), key(P));
});
test("שחזור של חצי מקטע שהוחלף מחזיר רק חצי", () => {
  const P = line(101), r = M.replaceRange(tr(P), 200, 600, M.mkClip("match", [P[20], at(400, 5), P[60]])), h = M.restoreRange(r, 200, 400), ks = h.clips.map(c => c.kind);
  assert.ok(ks.includes("match") && ks.includes("rec")); near(len(h), 1000, 8); assert.equal(M.flat(h).gaps.length, 0);
});
test("החלפה אחרי היפוך ואז שחזור שומרת על הכיוון", () => {
  const P = line(51), t = M.reverseTrack(M.replaceRange(tr(P), 100, 300, M.mkClip("line", [P[10], P[30]]))), b = M.restoreRange(t, 0, 1e9); assert.deepEqual(key(M.segments(b)[0]), key(P.slice().reverse()));
});
test("היפוך כפול מחזיר למצב המקורי", () => { const P = line(50); assert.deepEqual(key(M.flat(M.reverseTrack(M.reverseTrack(tr(P)))).pts), key(P)); });
test("העתקה, הדבקה והזזת קליפים", () => {
  const t = tr(line(101)), c = M.slice(t, 100, 300), p = M.insertAt(t, 500, c); assert.equal(p.clips.length, 3); near(len(p), 1200, 25);
  const m = M.moveClip(p, 0, 2); assert.equal(m.clips[2].pts[0], p.clips[0].pts[0]);
});
test("פער: גבולות משני הצדדים ומילוי", () => {
  const t = M.removeRange(tr(line(101)), 300, 600), g = M.flat(t).gaps[0]; const r = M.range(t.clips, 0, g.d); assert.equal(r.j - r.i, 1);
  const r2 = M.range(t.clips, g.d, 1e9); assert.equal(r2.j - r2.i, 1);
  const f = M.fillGap(t, g.clip, M.mkClip("line", [g.a, g.b])); assert.equal(M.flat(f).gaps.length, 0); near(len(f), 1000, 2);
});
test("חיבור מסלולים בוחר כיוון עם הפער הקטן", () => {
  const A = tr(line(51)), B = tr(line(51, 10, 0, 600).reverse()), o = M.joinOptions(A, B)[0]; assert.equal(o.id, "aB"); near(o.gap, 100); assert.equal(M.flat(M.join(A, B, o.id)).gaps.length, 1);
});
test("נקודת חובה מגינה על הטווח", () => {
  const t = tr(line(101)), w = [{ lock: true, p: at(400, 5), name: "מעיין" }]; assert.equal(M.locksIn(t, w, 300, 500).length, 1); assert.equal(M.locksIn(t, w, 500, 800).length, 0);
});
test("ביטול וביצוע חוזר", () => { const h = new M.History({ v: 1 }); h.push({ v: 2 }, "א"); h.push({ v: 3 }, "ב"); assert.equal(h.undo(), "ב"); assert.equal(h.now.v, 2); h.redo(); assert.equal(h.now.v, 3); h.undo(); h.push({ v: 9 }, "ג"); assert.equal(h.redo(), null); });
test("התחלה חדשה במסלול מעגלי", () => {
  const P = Array.from({ length: 73 }, (_, i) => at(300 * Math.cos(i * Math.PI / 36), 300 * Math.sin(i * Math.PI / 36))), t = tr(P); assert.ok(M.isLoop(t)); const r = M.rotateStart(t, 500); near(len(r), len(t), 1); assert.equal(M.flat(r).gaps.length, 0); assert.ok(hav(M.flat(r).pts[0], P[0]) > 100);
});
test("ניקוי GPS: קפיצה ומנוחה מוסרות, השאר נשמר", () => {
  const P = line(100); P[40] = at(400, 300, 140, P[40][3]); const rest = Array.from({ length: 30 }, (_, i) => at(700 + 8 * Math.cos(i * 2), 8 * Math.sin(i * 2), 170, P[70][3] + i)); P.splice(71, 0, ...rest);
  const g = S.gpsIssues(P); assert.equal(g.spikes.length, 1); assert.equal(g.rests.length, 1); near(lineLen(S.cleanGps(P)), 990, 20);
});
test("הקלטה תקינה לא נפגעת מניקוי, גם בהלוך־חזור", () => { const P = [...line(60), ...line(60).reverse().map((p, i) => [p[0], p[1], p[2], 1.7e12 + (60 + i) * 8000])]; assert.equal(S.cleanGps(P).length, P.length); });
test("חפיפה ומפגשים", () => {
  const A = M.flat(tr(line(201))), B = M.flat(tr([...line(60, 10, 400).reverse().map(p => p), ...Array.from({ length: 80 }, (_, i) => at(0, 400 - i * 10))])); const m = S.meets(A, B); assert.ok(m.length >= 1); assert.ok(m[0].a < 40); near(S.overlap(A, M.flat(tr(line(101, 10, 8)))).share, .5, .03);
});
test("הלוך־חזור: זיהוי, וקיצור ליעד רציף", () => {
  const t = tr([...line(101), ...line(101).reverse().slice(1)]), f = M.flat(t); assert.ok(S.selfOverlap(f) > .4); assert.equal(passes(at(500, 0), f.pts, f.cum, 20).length, 2);
  const o = S.shorten(f, 1200).find(x => x.id === "loop"); near(o.len, 1200, 60); const n = M.removeRange(t, ...o.cuts[0]); assert.equal(M.flat(n).gaps.length, 0);
});
test("קיצור לא מוחק נקודת חובה", () => { const f = M.flat(tr(line(101))), o = S.shorten(f, 600, [900]); assert.ok(o.every(x => x.id !== "end")); assert.ok(o.some(x => x.id === "start")); });
test("טיפוס מצטבר: רעש לא נספר", () => {
  const P = Array.from({ length: 400 }, (_, i) => at(i * 10, 0)), c = cumLen(P); assert.ok(climb(P, P.map((_, i) => 200 + (i % 2 ? 1.5 : -1.5)), c).up < 5); near(climb(P, P.map((_, i) => i < 200 ? i : 400 - i), c).up, 200, 12);
});
test("שקיעה בירושלים ב־21 בדצמבר סביב 16:39", () => { const s = sunTimes(new Date(2026, 11, 21), 35.2, 31.78).set; const m = s.getUTCHours() * 60 + s.getUTCMinutes(); near(m, 14 * 60 + 39, 5); });
test("זמן הליכה", () => { near(walkHours(3950, 0, 0), 1, .001); near(walkHours(3600, 326, 0) * 60, 93, 4); near(walkHours(6400, 783, 51) * 60, 193, 8); near(walkHours(14400, 1185, 386) * 60, 382, 16); near(walkHours(4600, 0, 336) * 60, 83, 3); });

test("חיבור מנקודה לנקודה: שומר עד x ומ־y, והנקודות הקרובות נמצאות", () => { const A = tr(line(101)), B = tr(line(101, 10, 0, 300)), fa = M.flat(A), fb = M.flat(B), q = M.cutJoin(A, 400, B, 700); near(M.flat({ clips: q.a }).len, 400, 1); near(M.flat({ clips: q.b }).len, fb.len - 700, 1); const all = M.cutJoin(A, fa.len, B, 0); assert.equal(all.a, A.clips); assert.equal(all.b, B.clips); assert.ok(M.closest(A, B).dist <= all.gap + 1); });
const J = (a, b) => { const A = tr(a), B = tr(b), fa = M.flat(A), fb = M.flat(B), j = S.joiner(fa, fb), ms = S.meets(fa, fb), q = j.best((r, k) => [j.ends(r, k), ...ms.flatMap(m => m.bs.map(d => [m.a, d]))]); return { A, B, fa, fb, j, ms, q }; };
const made = ({ A, B, fb, q }) => { const b = q.rev ? M.reverseTrack(B) : B, y = q.rev ? fb.len - q.b : q.b, c = q.before ? M.cutJoin(b, y, A, q.a) : M.cutJoin(A, q.a, b, y); return { c, f: M.flat({ clips: [...c.a, ...c.b] }) }; };
test("חיבור: חפיפה חלקית לא נכנסת פעמיים", () => {   // A הולך 0–600, B הולך 400–1000 על אותה דרך
  const x = J(line(61), line(61, 10, 3, 400)), { c, f } = made(x); assert.ok(x.q.repeat < 80, "חזרה " + x.q.repeat); near(f.len, 1000, 40); assert.ok(c.gap < 8);
});
test("חיבור: מפגש בהצטלבות הוא בדיוק בנקודת החצייה, ובלי זנב", () => {   // נקודות דלילות, כדי שקפיצה לנקודה מוקלטת תיתפס
  const A = [at(0, 0), at(290, 0), at(325, 0)], B = [at(300, 22), at(300, -9), at(300, -400)], x = J(A, B), { c, f } = made(x); assert.ok(c.gap < 1, "פער " + c.gap); assert.ok(f.pts.every(p => (p[0] - 35) * K < 301.5), "נשאר זנב"); near(f.len, 700, 25);
});
test("חיבור: מקצה לקצה נשאר ברירת המחדל כשאין חפיפה", () => { const x = J(line(51), line(51, 10, 0, 600)); assert.equal(x.q.rev, false); assert.equal(x.q.before, false); near(x.q.a, 500); near(x.q.b, 0); });
test("נקודת התחלה במסלול מעגלי: האורך נשמר, ומתחילים ומסיימים באותו מקום", () => {
  const P = [...line(51), ...Array.from({ length: 50 }, (_, i) => at(500, (i + 1) * 10)), ...Array.from({ length: 50 }, (_, i) => at(490 - i * 10, 500)), ...Array.from({ length: 50 }, (_, i) => at(0, 490 - i * 10))], t = tr(P), r = M.rotateStart(t, 700), f = M.flat(r);
  assert.ok(M.isLoop(t) && M.isLoop(r)); near(f.len, len(t), 1); assert.ok(hav(f.pts[0], at(500, 200)) < 1); assert.ok(hav(f.pts.at(-1), at(500, 200)) < 1); assert.equal(f.gaps.length, 0);
});
const xy = l => { const o = []; for (let i = 0; i < l.length - 1; i++) { const n = Math.ceil(Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) / 10); for (let k = 0; k < n; k++) o.push(at(l[i][0] + (l[i + 1][0] - l[i][0]) * k / n, l[i][1] + (l[i + 1][1] - l[i][1]) * k / n)); } o.push(at(...l.at(-1))); return o; };
test("ניקוי כפילויות: אותו מסלול שחובר שלוש פעמים חוזר למעגל אחד", () => {
  const A = xy([[0, 0], [2000, 0], [2000, 1000]]), x = xy([[0, 0], [0, 1000], [2000, 1000]]), t = tr([...A, ...A.slice().reverse(), ...x, ...A.slice(-60).reverse()]), q = S.dedupe(t), r = { clips: q.clips };
  near(len(t), 3000 * 3 + 590, 30); near(len(r), 6000, 40); assert.ok(M.isLoop(r)); assert.equal(M.flat(r).gaps.length, 0); assert.ok(q.thrice > 300);
});
test("ניקוי כפילויות: מסלול רגיל, פיתולים צפופים ושלוחה לתצפית לא נחתכים", () => {
  const z = []; for (let i = 0; i < 20; i++) z.push([i % 2 ? 0 : 120, i * 14], [i % 2 ? 120 : 0, i * 14]); near(S.dedupe(tr(xy(z))).saved, 0, 1);
  const l = tr(xy([[0, 0], [1000, 0], [1000, 1000], [0, 1000], [0, 0]])); near(S.dedupe(l).saved, 0, 20); const v = S.dedupe(tr(xy([[0, 0], [1000, 0], [1000, 400], [1000, 0], [2000, 0]]))); near(v.saved, 0, 1); assert.equal(v.thrice, 0);
});
test("ניקוי כפילויות: הלוך ושוב נשאר הלוך, בכיוון המקורי", () => { const a = xy([[0, 0], [2000, 0]]), q = S.dedupe(tr([...a, ...a.slice().reverse()])), f = M.flat({ clips: q.clips }); near(f.len, 2000, 60); assert.ok(hav(f.pts[0], at(0, 0)) < 1); assert.equal(q.thrice, 0); });
test("חיבור שלושה מסלולים: סדר, כיוון ורציפות, בלי לאבד או להכפיל", () => {
  const T = (id, l) => ({ id, clips: [M.mkClip("rec", xy(l))] }), a = T("a", [[0, 0], [2000, 0]]), b = T("b", [[4000, 0], [2010, 0]]), c = T("c", [[4000, 10], [4000, 3000]]);
  const r = S.chain([b, c, a], { first: "a" }); assert.deepEqual(r.map(p => [p.id, p.rev]), [["a", false], ["b", true], ["c", false]]); near(M.flat({ clips: r.flatMap(p => p.clips) }).len, 7000, 60);
  const f = S.chain([c, b, a], { fixed: true }); assert.deepEqual(f.map(p => [p.id, p.rev]), [["c", true], ["b", false], ["a", true]]);
  const g = S.chain([a, c, b], { fixed: true }); assert.deepEqual(g.map(p => p.id), ["a", "c", "b"]);
});
test("חיבור שלושה מסלולים שנפגשים באמצע: עוברים בדיוק במפגש", () => {
  const T = (id, l) => ({ id, clips: [M.mkClip("rec", xy(l))] }), r = S.chain([T("a", [[0, 0], [3000, 0]]), T("b", [[2900, -100], [2900, 3000]]), T("c", [[2800, 2900], [6000, 2900]])], { first: "a" });
  assert.deepEqual(r.map(p => p.id), ["a", "b", "c"]); const f = M.flat({ clips: r.flatMap(p => p.clips) }); near(f.len, 2900 + 2900 + 3100, 80); assert.equal(f.gaps.length, 0);
});
test("חיבור הוא מהסוף להתחלה: מסלול שחוצה מסלול אחר באמצע לא נחתך", () => {
  const T = (id, l) => ({ id, clips: [M.mkClip("rec", xy(l))] }), r = S.chain([T("a", [[0, 0], [4000, 0]]), T("b", [[2000, -2000], [2000, 2000]])], { first: "a" }); near(r.reduce((s, p) => s + M.flat(p).len, 0), 8000, 40);
});
test("מסלול כמעט סגור הוא מעגלי, אבל עדיין אפשר לסגור את הרווח", () => {
  const c = M.mkClip("rec", xy([[0, 0], [1000, 0], [1000, 1000], [20, 20]])), t = { id: "a", clips: [c] }, f = M.flat(t); assert.ok(M.isLoop(t)); near(M.openBy(t), 28, 2);
  const x = M.setClips(t, [c, M.mkClip("line", [f.pts.at(-1), f.pts[0]])]); near(M.openBy(x), 0, .5); near(M.flat(x).len, f.len + M.openBy(t), 1); assert.equal(M.flat(x).gaps.length, 0);
});
const zig = (P, m = 6) => P.map((p, i) => { const s = Math.sin(i * 1.7) * m; return [p[0] + s / K, p[1] + Math.cos(i * 2.3) * m / 111320, p[2], p[3]]; });
test("סטייה הלוך־חזור: מזהים אותה בנגיעה בכל מקום עליה, והמחיקה משאירה מסלול אחד רציף", () => {
  const t = tr(zig(xy([[0, 2000], [0, 0], [500, 0], [0, 0], [0, -2000]]))), f = M.flat(t);
  for (const d of [2100, 2300, 2520, 2800, 2950]) { const s = S.spurAt(f, d * f.len / 5000); assert.ok(s, `ב־${d}`); near(s.b - s.a, 1000 * f.len / 5000, 90); const x = S.cutOut(t, s.a, s.b), g = M.flat(x.t); assert.equal(x.t.clips.length, 1); assert.equal(g.gaps.length, 0); assert.equal(x.gap, 0); near(g.len, 4000 * f.len / 5000, 90); }
  assert.ok(S.spurAt(f, 1950 * f.len / 5000, 80), "גם נגיעה ליד המפגש"); assert.equal(S.spurAt(f, 700), null); assert.equal(S.spurAt(f, 4500), null);
});
test("סטייה: בחירה קצת אחרי המפגש לא משאירה זנב", () => {
  const t = tr(xy([[0, 2000], [0, 0], [500, 0], [0, 0], [0, -2000]])), x = S.cutOut(t, 2050, 2950), f = M.flat(x.t); near(f.len, 4000, 45); assert.equal(f.gaps.length, 0); assert.equal(x.t.clips.length, 1);
});
test("סטייה: הליכה שכולה הלוך־חזור, מעגל ומסלול שחוצה את עצמו הם לא סטייה", () => {
  const a = M.flat(tr(xy([[0, 0], [3000, 0], [0, 0]]))); for (const d of [500, 2990, 4000]) assert.equal(S.spurAt(a, d), null);
  const l = M.flat(tr(xy([[0, 0], [1000, 0], [1000, 1000], [500, 1000], [500, -1000]]))); for (const d of [500, 1500, 3400, 3500]) assert.equal(S.spurAt(l, d, 60), null);
});
test("מחיקה מהאמצע: חור גדול נשאר פתוח, וסוגי קו שונים נתפרים בלי פער", () => {
  const x = S.cutOut(tr(line(201)), 500, 1500); near(x.gap, 1000, 15); assert.equal(M.flat(x.t).gaps.length, 1);
  const P = xy([[0, 1000], [0, 0], [400, 0], [0, 0], [0, -1000]]), t = { id: "a", clips: [M.mkClip("rec", P.slice(0, 120)), M.mkClip("trail", P.slice(119))] }, y = S.cutOut(t, 1000, 1800); assert.equal(M.flat(y.t).gaps.length, 0); near(M.flat(y.t).len, 2000, 45);
});
test("חלקים נפרדים: חור גדול מפריד, חיתוך רציף לא, ופירור לא נהפך למסלול", () => {
  const c = l => M.mkClip("rec", xy(l)), P = S.pieces([c([[0, 0], [1000, 0]]), c([[1010, 0], [2000, 0]]), c([[9000, 0], [10000, 0]]), c([[12000, 0], [12040, 0]])]);
  assert.equal(P.length, 2); assert.equal(P[0].length, 2);
  const x = S.cutOut(tr(line(201)), 500, 1500); assert.equal(x.k, 1); assert.equal(S.pieces(x.t.clips).length, 2);
});
test("מספר הגרסה שמוצג באתר זהה לזה של קובץ השירות", () => {
  const f = p => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.equal(f("../js/modes.js").match(/const VER = (\d+)/)[1], f("../sw.js").match(/tefer-v(\d+)/)[1]);
});
test("מחק על סטייה: המחיקה נמתחת עד המפגש, ובהלוך־חזור ארוך לא", () => {
  const f = M.flat(tr(xy([[0, 0], [1000, 0], [1000, 300], [1020, 300], [1010, 0], [2000, 0]].flatMap((p, i, A) => i ? Array.from({ length: 30 }, (_, k) => [A[i - 1][0] + (p[0] - A[i - 1][0]) * (k + 1) / 30, A[i - 1][1] + (p[1] - A[i - 1][1]) * (k + 1) / 30]) : [p]).map(p => p))));
  const r = S.closeEnds(f, 1150, 1450); assert.ok(Math.abs(r.a - 1005) < 40 && Math.abs(r.b - 1610) < 40, JSON.stringify(r));
  const g = M.flat(tr(xy([...Array.from({ length: 101 }, (_, i) => [i * 30, 0]), ...Array.from({ length: 101 }, (_, i) => [3000 - i * 30, 5])]))); const q = S.closeEnds(g, 2900, 3100); assert.deepEqual([q.a, q.b], [2900, 3100]);
  const half = S.closeEnds(f, 1100, 1450); assert.ok(Math.abs(half.a - 1005) < 40 && Math.abs(half.b - 1610) < 40, JSON.stringify(half));
});
