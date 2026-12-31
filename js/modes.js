// החלוניות: חיבור, שרטוט, הצמדה, צירוף, קיצור, ניקוי, השוואה, פרטים, שיתוף, פרויקטים
import { learn, lesson } from "./teach.js"; import { askDrive, findDrive } from "./driveui.js"; import { inner, drawKm, canStart, startAt, cutAway, updown, S, P, T, $, modes, commit, withTrack, dropTrack, addTrack, quiet, setMode, closeMode, head, toast, hideToast, render, stats, eles, eleOf, fillEle, sub, selR, partial, fit, setSrc, fc, ls, ptf, mark, overlay, origLines, zonesOn, setOp, activate, save, undo, backFwd, SIZES, size, applySize, applyCv, changed, esc, n, km, hm, mt, M, G, ic, DB } from "./core.js";
import { trailRoutes, trailLegs, matchTrail, withElevation, terrainRoutes, analyzeLines, MAX_TERRAIN } from "./route.js";
import * as SM from "./smart.js"; import { describe, shareText, coordText } from "./places.js"; import { trackCard, pointCard } from "./card.js"; import { featLines } from "./match.js"; import { spark } from "./timeline.js"; import { loadData, cv, cvc, cvNames, trailHex } from "./mapbase.js"; import * as F from "./formats.js";
const sw = (id, on, label, small = "", dis = false) => `<label class="row"><span>${label}${small ? `<small>${small}</small>` : ""}</span><input type="checkbox" class="sw" data-sw="${id}" ${on ? "checked" : ""} ${dis ? "disabled" : ""}></label>`;
const spin = '<span class="spin"></span>', busy = t => `<p class="note">${spin} ${t}</p>`;
const flatOf = pts => M.flat({ clips: [{ pts }] });
const lineStats = pts => stats(flatOf(pts));

// ================= חיבור בין שתי נקודות: כל החלופות זו מול זו =================
let C = null, token = 0;
const COL = { line: "#111827", trail: "#0b6bcb", get gentle() { return cvc("#15803d"); }, direct: "#ea580c", other: "#7c3aed" };
modes.connect = {
  gap(g) { const t = T(), k = g.clip, X = { ...t, clips: t.clips.slice(0, k) }, Y = { ...t, clips: t.clips.slice(k) }; link({ X, Y, x: M.flat(X).len, y: 0, title: "חיבור לפי שבילים" }, (E, c) => commit(withTrack(M.setClips(t, [...E.a, c, ...E.b])), "חיבור פער", { msg: "החלקים חוברו" })); },
  enter(o) { C = { vias: [], past: [], next: [], opts: [], on: null, others: [], ...o }; if (C.ends) S.hideEdit = true; S.wide = () => { const l = C?.opts.filter(o => o.st === "ok" && o.kind !== "other").map(o => o.line); if (l?.length && !C.moved) fit(l); }; if (C.aim) { return void S.map.once("dragstart", C.stop = () => { if (C) C.moved = true; S.refit = null; }); } compute(); if (C.to) fit([[C.from, C.to]], 15); else fit([[C.from, C.from]], 14); S.map.once("dragstart", C.stop = () => { if (C) C.moved = true; S.refit = null; }); },
  leave() { if (C.pen) { S.map.dragPan.enable(); S.map.dragRotate.enable(); document.body.dataset.pen = ""; } token++; S.map.off("dragstart", C.stop); S.hideEdit = false; C = S.refit = null; },
  html() {
    if (C.aim) return exitHtml(); if (C.pen) return { head: head("ציור ביד", C.hand?.length ? km(C.opts.find(x => x.key === "hand")?.len || 0) : "", { ok: "חיבור", okDis: !C.hand?.length, extra: backFwd(C.past.length, C.next.length) }), body: penHtml("ציירו מהנקודה הירוקה לאדומה") };
    const o = C.opts.find(x => x.key === C.on && x.st === "ok"), ter = C.opts.some(x => x.kind === "terrain" && x.st === "ok");
    return { head: head(C.title, C.sub || "", { ok: C.okl || "חיבור", okDis: !o, extra: C.to || C.past.length || C.next.length ? backFwd(C.past.length, C.next.length) : "" }), body: `<div class="cards">${C.opts.map(card).join("")}</div>${o?.why ? `<div class="tip">${o.why}</div>` : ""}${o ? warns(o) : ""}${o && o.kind !== "trail" && C.q && !C.q.cliffs ? `<div class="warn">אין לנו נתוני מצוקים באזור הזה. ההצעה לא יודעת להימנע ממצוק. בדקו בקווי הגובה.</div>` : ""}
      ${C.to ? `<p class="note">${C.vias.length ? `${n(C.vias.length)} נקודות מעבר. גררו אותן כדי לשנות, הקשה מסירה.` : C.ends ? "אפשר לגרור את ״מכאן״ ו״לכאן״ לאורך המסלול, או להקיש על המפה כדי לעבור במקום מסוים." : "רוצים לעבור במקום מסוים? הקישו עליו במפה."}</p>` : ""}${ter ? `<p class="note">ניתוח השטח מבוסס על מודל גובה ברזולוציה של כ־30 מ׳ ועל מצוקים, מים ומבנים ממופים. מצוק קטן, גדר או סבך לא יופיעו בו.${C.q?.miss ? " חלק ממפת השבילים לא נטען." : ""}</p>` : ""}` };
  },
  draw() {
    if (!C.from) return;
    setSrc("spots", fc([ptf(C.from, { c: "#15803d" }), ...(C.to ? [ptf(C.to, { c: "#b91c1c" })] : [])]));
    setSrc("alts", fc(C.opts.filter(o => o.st === "ok").sort((a, b) => (a.key === C.on) - (b.key === C.on)).map(o => ls(o.line, { c: o.c, on: o.key === C.on, dash: o.kind === "terrain", key: o.key }))));
    overlay.forEach(m => m.remove()); overlay.length = 0;
    if (C.ends) { const c = C, b = csnap(); pair(c.ends, (w, d, q) => { token++; Object.assign(c.ends, q); c.from = q.from; c.to = q.to; setSrc("alts", fc([])); }, () => { c.sub = `${km(c.ends.gap)} בקו אווירי`; c.touched = false; if (b.ends.x !== c.ends.x || b.ends.y !== c.ends.y) { c.past.push(b); c.next = []; } compute(); }); }
    C.vias.forEach((v, i) => { const el = document.createElement("div"); el.className = "via"; const m = mark(v, el, { draggable: true }); el.onclick = e => { e.stopPropagation(); vias(C.vias.filter((_, j) => j !== i)); }; m.on("dragend", () => { const l = m.getLngLat(); vias(C.vias.map((v, j) => j === i ? [l.lng, l.lat] : v)); }); });
  },
  tap(ll, pt) { if (C.pen) { if (Date.now() - (C.stroke || 0) > 350) handAdd([[ll.lng, ll.lat]]); return; } const h = S.map.queryRenderedFeatures([[pt.x - 9, pt.y - 9], [pt.x + 9, pt.y + 9]], { layers: ["alts-l", "alts-d"] })[0]; if (h && h.properties.key !== C.on) { C.on = h.properties.key; C.touched = true; return render(); } if (C.aim) return exitFrom([ll.lng, ll.lat], false); if (C.to && C.vias.length < 8) vias([...C.vias, [ll.lng, ll.lat]]); },
  undo() { cback(C.past, C.next); }, redo() { cback(C.next, C.past); },
  acts: {
    async me() { const c = C; if (c.busy) return; c.busy = true; render(); try { const p = await locate(); if (C === c) exitFrom(p, true); } catch (e) { if (C === c) { c.busy = false; render(); toast(e.message + ". אפשר גם ללחוץ על המפה", { err: true }); } } },
    send() { const p = C.from; setMode("dest", { p: [p[0], p[1]] }); },
    pen() { connPen(true); }, close() { C.pen ? connPen(false) : C.back ? C.back() : closeMode(); },
    pick(e) { const o = C.opts.find(x => x.key === e.dataset.key); if (o?.key === "hand" && C.on === "hand") return connPen(true); if (o?.st === "ok") { C.on = o.key; C.touched = true; render(); } },
    async ok(e) { const o = C.opts.find(x => x.key === (C.pen ? "hand" : C.on)); if (!o?.line) return; e.disabled = true; e.innerHTML = spin; const my = C, pts = o.pts || await withElevation(o.line, C.from, C.to).catch(() => o.line.map(p => [p[0], p[1], null, null])); if (C !== my) return; my.done(M.mkClip(o.clip || o.kind, pts), o); if (S.mode === "connect" && C === my) closeMode(); },
  },
};
// ציור ביד בין שני הקצוות. כל קו שמציירים מתווסף, והסוף נסגר בקו ישר אל הנקודה הכי קרובה
const facing = (p, a, b) => G.hav(p[0], b) + G.hav(p.at(-1), a) < G.hav(p[0], a) + G.hav(p.at(-1), b) ? p.slice().reverse() : p;
function handOpt(c) { const h = (c.hand || []).flat(), o = { key: "hand", kind: "hand", clip: "free", title: "ציור ביד", c: "#0e7490", st: "draw", h: 0 }; if (h.length) { o.line = [c.from, ...h, c.to].map(p => p.slice(0, 2)); o.len = G.lineLen(o.line); o.st = "ok"; } return o; }
async function handSet(on = true) { const c = C, i = c.opts.findIndex(o => o.key === "hand"), o = handOpt(c); if (i < 0) return; c.opts[i] = o; if (o.st === "ok") { if (on) { c.on = "hand"; c.touched = true; } render(); await dress(o); } else if (c.on === "hand") { c.on = null; c.touched = false; choose(c); } if (C === c) render(); }
function handAdd(pts) { const c = C; if (!c.hand?.length) pts = facing(pts, c.from, c.to); c.past.push(csnap()); c.next = [];
  if (c.ends) { const E = c.ends, s = [...(c.hand || []).flat(), ...pts], a = nearEnd(s[0], E.fx), b = nearEnd(s.at(-1), E.fy); Object.assign(E, M.cutJoin(E.X, Math.max(a.d, E.fx.len * .1), E.Y, Math.min(b.d, E.fy.len * .9))); c.from = E.from; c.to = E.to; c.stale = true; }
  c.hand = [...(c.hand || []), pts]; handSet(); }
function connPen(on) { const c = C; c.pen = on; document.body.dataset.pen = on ? "pen" : ""; S.map.dragPan[on ? "disable" : "enable"](); S.map.dragRotate[on ? "disable" : "enable"](); if (on) { c.moved = true; S.refit = null; fit([[c.from, ...(c.hand || []).flat(), c.to]], 17); } else if (c.stale) { c.stale = false; c.keep = c.hand?.length ? "hand" : null; compute(); } render(); }
// מי מצייר עכשיו: מסך החיבור של כמה מסלולים, או מסך הדרכים
const pen = () => S.mode === "multi" && penLink() ? { from: penLink().from, to: penLink().to, had: (Mj.hand[Mj.pen] || []).flat(), add: penAdd, mark: () => Mj.stroke = Date.now() } : S.mode === "connect" && C?.pen ? { from: C.from, to: C.to, had: (C.hand || []).flat(), add: handAdd, mark: () => C.stroke = Date.now() } : null;
const penHtml = t => `<div class="tip"><span>${t}, או הקישו נקודה אחר נקודה. הקצוות מתחברים לבד.</span></div><p class="note">${mouse.matches ? "להזזת המפה: גוררים בכפתור הימני, או עם מקש הרווח." : "שתי אצבעות מזיזות את המפה."}</p>`;
const csnap = () => ({ hand: C.hand, vias: C.vias, ends: C.ends && { ...C.ends } });
function cback(from, to) { if (!from.length) return; to.push(csnap()); const s = from.pop(); C.vias = s.vias; C.hand = s.hand; if (s.ends) { Object.assign(C.ends, s.ends); C.from = s.ends.from; C.to = s.ends.to; C.sub = `${km(s.ends.gap)} בקו אווירי`; C.touched = false; } if (C.pen) return handSet(); compute(); }
const vias = v => { C.past.push(csnap()); C.next = []; C.vias = v; compute(); };
function card(o) {
  if (o.st === "wait") return `<div class="opt" style="--c:${o.c}"><h5><i></i>${o.title}</h5><p>${spin} ${o.msg || "מחשב…"}</p>${o.kind === "terrain" ? '<span class="big n" data-prog></span>' : ""}</div>`;
  if (o.st === "draw") return `<button class="opt" data-act="pen" style="--c:${o.c}"><h5><i></i>${o.title}</h5><span class="hdraw">${ic("pen")}</span><p>מציירים על המפה איפה לעבור, והקצוות מתחברים לבד</p></button>`;
  if (o.st === "err") return `<div class="opt err" style="--c:${o.c}"><h5><i></i>${o.title}</h5><p>${o.msg}</p></div>`;
  const r = o.rep, tags = [];
  if (o.best) tags.push('<span class="tag g">מומלץ</span>'); if (r?.cliffs && o.kind === "line") tags.push('<span class="tag r">חוצה מצוק</span>'); if (o.kind === "terrain") tags.push('<span class="tag w">לא מאומת</span>'); if (r?.mil > 40) tags.push('<span class="tag r">שטח אש</span>'); if (o.ov > .3) tags.push(`<span class="tag">${n(Math.round(o.ov * 100) + "%")} באותו שביל</span>`);
  return `<button class="opt" data-act="pick" data-key="${o.key}" style="--c:${o.c}" aria-pressed="${o.key === C.on}"><h5><i></i>${o.title}</h5><span class="big">${km(o.len)}</span><span class="m">${o.s ? updown(o.s) : ""}<span class="sx">${ic("clock")}<span>כ־${hm(o.h)}</span></span>${r ? `<span>שיפוע עד ${n(Math.round(r.max) + "°")}</span>` : ""}</span>${o.el ? spark(o.el, o.c) : ""}<span class="tags">${tags.join("")}</span></button>`;
}
function warns(o) {
  const r = o.rep, w = []; if (!r) return "";
  if (o.kind === "terrain" && r.off > 15) w.push(["warn", `<b>הצעת תכנון בלבד.</b> ${km(r.off)} מחוץ לשביל, על סמך נתוני גובה. איש לא אימת שאפשר לעבור כאן.`]);
  if (r.cliffs && o.kind !== "trail") w.push(["bad", `הקו חוצה ${r.cliffs === 1 ? "מצוק ממופה" : `${n(r.cliffs)} מצוקים ממופים`}.`]);
  if (r.mil > 40) w.push(["bad", `${km(r.mil)} בתוך שטח אש ומחוץ לשביל. הכניסה מותנית בתיאום עם צה״ל.`]);
  if (r.nr > 40) w.push(["warn", `${km(r.nr)} מחוץ לשביל בתוך שמורה. בשמורות אסור לרדת מהשביל המסומן.`]);
  if (r.stream > 150) w.push(["warn", `${km(r.stream)} בערוץ נחל. לא בזמן גשם או התרעת שיטפונות.`]);
  if (o.stub > 25) w.push(["tip", `${km(o.stub)} בקו ישר עד השביל הממופה.`]);
  if (r.blocked > 30) w.push(["warn", "הקו עובר דרך מים או מבנים."]);
  return w.map(([c, t]) => `<div class="${c}">${t}</div>`).join("");
}
async function dress(o) {                      // מדדים אחידים לכל החלופות
  const pts = o.pts || G.densify(o.line, 25); await fillEle(pts); const f = flatOf(pts), s = stats(f), e = eles(f), k = Math.max(1, Math.floor(e.length / 60));
  o.s = s; o.len = f.len; o.el = e.filter((_, i) => i % k === 0); o.h = s.h;
}
async function compute() {
  const my = ++token, c = C, live = () => my === token && C === c, stops = c.to ? [c.from, ...c.vias, c.to] : [c.from], D = G.lineLen(stops); c.here = false; c.on = c.keep || null; c.q = null;
  const O = c.opts = [];
  if (c.to) { O.push({ key: "trail", kind: "trail", title: "בשבילים", c: COL.trail, st: "wait", msg: "מחפש שבילים…" }); }
  if (c.to) O.push(handOpt(c));
  O.push({ key: "gentle", kind: "terrain", title: c.to ? "בשטח, מתון" : "הדרך המתונה", c: COL.gentle, st: "wait", msg: "קורא את השטח…" }, { key: "direct", kind: "terrain", title: c.to ? "בשטח, ישיר" : "הדרך הקצרה", c: COL.direct, st: "wait", msg: "קורא את השטח…" });
  if (c.to) O.push({ key: "line", kind: "line", title: "קו ישר", c: COL.line, st: "ok", line: stops, len: D, h: G.walkHours(D, 0, 0, S.pace) });
  if (!c.vias.length) (c.others || []).forEach((x, i) => O.push({ key: "o" + i, kind: "other", clip: x.kind, title: x.title, c: x.color || COL.other, st: "ok", line: x.pts, pts: x.pts, len: G.lineLen(x.pts), h: 0 }));
  render();
  const paint = () => { if (!live()) return; choose(c); render();
    if (!c.moved && !c.opts.some(o => o.st === "wait")) { let h = 0; S.refit = () => { const x = $("panel").offsetHeight, l = c.opts.filter(o => o.st === "ok" && o.kind !== "other").map(o => o.line); if (live() && l.length && x > h + 12) { h = x; fit(l); } }; requestAnimationFrame(() => S.refit?.()); } };
  Promise.all(O.filter(o => o.st === "ok").map(dress)).then(paint);
  const trail = c.to ? trailRoutes(stops, c.vias.length ? 0 : 2).then(async R => { if (!live()) return []; const i = O.findIndex(o => o.key === "trail"), N = R.map((r, j) => ({ key: j ? "trail" + j : "trail", kind: "trail", title: j ? `בשבילים, דרך ${j + 1}` : "בשבילים", c: j ? ["", "#0e7490", "#4f46e5"][j] : COL.trail, st: "ok", line: r.line, len: r.len, stub: r.stub, far: r.far, h: 0 })); if (c.over) N.forEach(o => o.ov = SM.overlap(flatOf(o.line), c.over).share); await Promise.all(N.map(dress)); if (!live()) return []; O.splice(i, 1, ...N); paint(); return N; }).catch(e => { if (live()) { const o = O.find(o => o.key === "trail"); o.st = "err"; o.msg = e.message; paint(); } return []; }) : Promise.resolve([]);
  const straight = O.find(o => o.key === "line");
  const ter = D > MAX_TERRAIN ? Promise.reject(new Error(`ניתוח שטח אפשרי עד ${MAX_TERRAIN / 1000} ק״מ בקו ישר`)) : terrainRoutes({ start: c.from, goal: c.to || null, vias: c.vias, lines: straight ? [straight.line] : [], alive: live, onStep: s => { if (live() && s.total) { const k = Math.min(99, Math.round(s.done / s.total * 100)), i = O.filter(o => o.kind === "terrain" && o.st === "wait"); i.forEach(o => o.msg = `מסלול ארוך, מחשב קטע אחר קטע`); for (const e of $("pb").querySelectorAll("[data-prog]")) e.textContent = k + "%"; if (!c.long) { c.long = true; render(); } } else if (live() && s === "search") { O.filter(o => o.kind === "terrain" && o.st === "wait").forEach(o => o.msg = "משווה מסלולי עלייה…"); render(); } } });
  ter.then(async r => { if (!live()) return; c.q = r.quality; if (straight) straight.rep = r.reports[0];
    for (const key of ["gentle", "direct"]) { const o = O.find(x => x.key === key), q = r.routes.find(x => x.prof === key); if (q) { Object.assign(o, { line: q.line, rep: q.report }); await dress(o); o.h = o.h * (1 + .5 * q.report.off / Math.max(1, q.report.dist)); o.st = "ok"; } else if (r.routes.length) O.splice(O.indexOf(o), 1); else { o.st = "err"; o.msg = "לא נמצא מעבר סביר: מדרון תלול מדי, מצוק או מכשול"; } }
    if (!c.to && (r.here || r.routes[0]?.report.dist < 25)) { O.length = 1; c.here = true; O[0].title = "אין צורך בחיבור"; O.forEach(o => { o.st = "err"; o.msg = "הנקודה כבר נמצאת על שביל ממופה"; }); } if (r.routes.length === 1 && O.filter(o => o.kind === "terrain").length > 1) O.splice(O.findIndex(o => o.key === "direct"), 1); paint(); })
    .catch(e => { if (!live()) return; const o = O.filter(o => o.kind === "terrain"); o[0].st = "err"; o[0].title = "בשטח"; o[0].msg = /ניתוח|גובה|נתוני/.test(e.message) ? e.message : "ניתוח השטח לא הושלם. בדקו את החיבור ונסו שוב"; if (o[1]) O.splice(O.indexOf(o[1]), 1); console.warn("terrain", e); paint(); });
  const extra = [...await trail, ...O.filter(o => o.kind === "other")]; if (live() && extra.length) analyzeLines(extra.map(o => o.line), live).then(r => { if (!live()) return; extra.forEach((o, i) => o.rep = r.reports[i]); paint(); }).catch(() => {});
}
function choose(c) {                           // ההמלצה: שביל אם הוא לא עוקף מוגזם, אחרת התוואי המתון. תמיד עם הסבר
  const ok = c.opts.filter(o => o.st === "ok"); c.opts.forEach(o => { o.best = false; o.why = ""; }); const st = ok.find(o => o.key === "line"), g = ok.find(o => o.key === "gentle"), d = ok.find(o => o.key === "direct"), tr = ok.filter(o => o.kind === "trail" && !(o.ov > .6));
  const T1 = tr.sort((a, b) => a.h * (1 + (a.ov || 0)) - b.h * (1 + (b.ov || 0)))[0], waiting = c.opts.some(o => o.st === "wait"); let best = null;
  if (T1 && (!T1.far && (!g || T1.h < g.h * 3))) best = T1; else if (g) best = g; else if (d) best = d; else if (T1) best = T1; else if (!waiting && st && !st.rep?.cliffs && !(st.rep?.max > 30)) best = st;
  if (c.prefer === "trail" && T1 && !T1.far) best = T1; if (best && !waiting) best.best = true;
  const cmp = (a, b) => a && b && a.rep && b.rep && a.rep.max + 5 < b.rep.max ? `${a.len > b.len ? `ארוך ב־${km(a.len - b.len)}` : "לא ארוך יותר"}, אבל השיפוע המרבי יורד מ־${n(Math.round(b.rep.max) + "°")} ל־${n(Math.round(a.rep.max) + "°")}.` : "";
  if (g) g.why = cmp(g, d) || cmp(g, st) || (d ? "" : "כאן התוואי המתון הוא גם הישיר ביותר."); if (T1) T1.why = cmp(T1, st); if (st?.rep?.cliffs) st.why = "הקו הישר מתעלם מהשטח. הוא מתאים לסימון, לא להליכה.";
  if (!ok.some(o => o.key === c.on)) c.on = best?.key || null; if (!c.touched && best?.best) c.on = best.key;
}

// ================= יציאה לשביל: נמצאים בשטח בלי שביל, ומחפשים את הדרך ההגיונית אל השביל או הדרך הקרובים =================
const SOS = "הנתיב מיועד לתכנון בלבד. במצוקה בשטח עם קליטה חייגו 100 למשטרה.";
export function openExit() {
  setMode("connect", { aim: true, from: null, to: null, done(c) {
    const me = C.me, r = addTrack("יציאה לשביל", [c]); commit(r.p, "יציאה לשביל", { head: 0 }); closeMode(); fit([c.pts]);
    if (me) setMode("nav"); else toast("הדרך לשביל מוכנה", { act: "ניווט", fn: () => setMode("nav"), ms: 9000 }); } });
}
function exitHtml() {
  const mine = `<button class="${C.from ? "btn" : "primary"}" data-act="me" ${C.busy ? "disabled" : ""}>${C.busy ? spin : ic("me")}מהמיקום שלי</button>`;
  if (!C.from) return { head: head("יציאה לשביל", "כשאתם בשטח, בלי שביל ובלי סימון"), body: `<p style="margin:0 0 10px">נמצא את הדרך ההגיונית אל השביל או הדרך הקרובים, בלי מצוקים ממופים ובלי מדרונות תלולים מדי.</p>${mine}<p style="margin:10px 0 6px;text-align:center">או לחצו על המפה, במקום שממנו יוצאים</p><p class="note">${SOS}</p>` };
  const o = C.opts.find(x => x.key === C.on && x.st === "ok"), wait = C.opts.some(x => x.st === "wait"), none = !C.here && !o && !wait && C.opts.length;
  return { head: head("יציאה לשביל", none ? "לא נמצאה דרך סבירה" : C.here ? "אתם כבר שם" : o ? `${km(o.len)} עד השביל או הדרך` : wait ? "מחפש את הדרך הטובה ביותר" : "", C.here || none ? {} : { ok: C.me ? "ניווט" : "לבחור", okDis: !o }),
    body: `${none ? `<div class="bad">לא מצאנו מכאן דרך לשביל בלי מצוק, מדרון תלול או מכשול. עדיף לחזור בדרך שבה באתם, או להישאר במקום ולשלוח מיקום.</div>` : C.here ? `<p style="margin:0 0 8px">הנקודה הזו כבר על שביל או דרך ממופים.</p>` : `<div class="cards">${C.opts.map(card).join("")}</div>`}${o?.why && C.opts.length > 1 ? `<div class="tip">${o.why}</div>` : ""}${o ? warns(o) : ""}${C.q && !C.q.cliffs ? `<div class="bad">אין לנו נתוני מצוקים באזור הזה, ולכן הדרך עלולה לעבור במצוק. בדקו בקווי הגובה.</div>` : o ? `<p class="note">מצוק קטן, גדר או סבך לא תמיד ממופים. אם הדרך נראית מסוכנת, אל תמשיכו בה.</p>` : ""}<div class="btns">${mine}<button class="btn" data-act="send">${ic("share")}לשלוח מיקום</button></div><p class="note">אפשר ללחוץ על מקום אחר במפה. ${SOS}</p>` };
}
function exitFrom(p, me) { C.from = [p[0], p[1], null]; C.me = me; C.busy = C.touched = C.moved = false; compute(); fit([[C.from]], 15); }

// ================= החלפת קטע =================
export function openReplace() {
  const t = T(), f = M.flat(t), [a, b] = selR(), A = G.pointAt(f.pts, f.cum, a), B = G.pointAt(f.pts, f.cum, b), others = [];
  if (S.board) others.push({ title: "הקטע שהועתק", pts: S.board.flatMap(c => c.pts), kind: "other" });
  for (const x of P().tracks) { if (x === t) continue; const g = M.flat(x), q = G.nearestOn(A, g.pts, g.cum), r = G.nearestOn(B, g.pts, g.cum); if (q.dist < 300 && r.dist < 300 && Math.abs(q.d - r.d) > 30) { let l = sub(g, Math.min(q.d, r.d), Math.max(q.d, r.d)).flat(); if (q.d > r.d) l = l.reverse(); others.push({ title: esc(x.name), pts: [A, ...l, B], kind: "other", color: x.color }); } }
  setMode("connect", { title: "החלפת הקטע", sub: `במקום ${km(b - a)}`, from: A, to: B, others, done: c => { const lk = M.locksIn(t, P().waypoints, a, b).filter(w => G.nearestOn(w.p, c.pts, G.cumLen(c.pts)).dist > 60); guard(lk, () => commit(withTrack(M.replaceRange(t, a, b, c)), "החלפת קטע", { msg: "הקטע הוחלף", ghost: sub(f, a, b) })); } });
}
export function guard(locks, go) { if (!locks.length) return go(); setMode("confirm", { locks, go }); }
let Q = null; modes.confirm = { enter(d) { Q = d; }, html: () => ({ head: head("מקום ששמרתם ייצא מהמסלול"), body: `<div class="warn">אחרי הפעולה הזו המסלול לא יעבור יותר ב־ ${Q.locks.map(w => `<b>${esc(w.name)}</b>`).join(", ")}.</div><div class="btns"><button class="btn red" data-act="go">להמשיך בכל זאת</button><button class="btn" data-act="close">לא, להשאיר</button></div>` }), acts: { go() { const g = Q.go; closeMode(); g(); } } };

// ================= שרטוט =================
let D = null;                                  // הקו הוא רצף קטעים. בכל מפגש בין קטעים יש נקודה שאפשר להזיז, וכל מקום בקו אפשר לתפוס ולמשוך
const DM = [["trail", "trail", "שבילים"], ["line", "line", "קו ישר"], ["free", "free", "חופשי"], ["terrain", "ground", "שטח"]];
const NOTE = { trail: "הקו הולך רק על שבילים ודרכים ממופים.", line: "כל הקשה מותחת קו ישר.", free: matchMedia("(hover: hover) and (pointer: fine)").matches ? "גוררים עם העכבר כדי לצייר." : "אצבע אחת מציירת, שתי אצבעות מזיזות את המפה.", terrain: "הולכים בשבילים, ויורדים לשטח רק כשאין שביל סביר. קטעי שטח לא אומתו." };
const EDIT = "לחיצה ארוכה על הקו ואז גרירה: הקו זז. הקשה על המפה ממשיכה אותו.";
// המסלול הקיים כרצף קטעים שאפשר לתפוס. פער אמיתי נשאר פער
const lift = t => { const out = []; t.clips.forEach((c, i) => { const p = t.clips[i - 1]?.pts.at(-1); if (p && G.hav(p, c.pts[0]) > M.GAP) out.push({ kind: "gap", pts: [p, c.pts[0]] }); out.push({ kind: c.kind, pts: c.pts, clip: c }); }); return out; };
const atStart = () => D.edit && D.end === "start", real = () => D.legs.filter(l => l.kind !== "gap"), tail = () => atStart() ? D.start : nodes().at(-1);
const attach = L => { if (atStart()) { D.legs = [...L.map(l => ({ kind: l.kind, pts: l.pts.slice().reverse() })).reverse(), ...D.legs]; D.start = D.legs[0].pts[0]; } else D.legs = [...D.legs, ...L]; };
const nodes = () => D.start ? [D.start, ...D.legs.map(l => l.pts.at(-1))] : [], snap = () => ({ start: D.start, legs: D.legs }), step = () => { D.past.push(snap()); D.next = []; };
const say = () => { const d = D; d.noteT = Date.now(); clearTimeout(d.noteH); d.noteH = setTimeout(() => { if (D === d) { d.noteT = 0; const e = $("pb").querySelector(".fleet"); if (e) e.classList.add("bye"); } }, 4500); };
// כל ההסברים יושבים באותו מקום, זה על זה. ההסבר מתחלף או נעלם, והחלונית נשארת בדיוק באותו גובה
const notes = () => { const on = D.edit && !D.modeSet ? "edit" : D.mode; return `<div class="fleet ${D.noteT ? "" : "bye"}">${Object.entries({ edit: EDIT, ...NOTE }).map(([k, t]) => `<p class="note" ${k === on ? "" : 'aria-hidden="true" style="visibility:hidden"'}>${t}</p>`).join("")}</div>`; };
// תווית שקטה ליד הקצה שממשיכים ממנו: מופיעה לכמה שניות ונמוגה, ונעלמת כשמתחילים לערוך
const END_MS = 6000, endLabel = () => {
  if (!D.start || D.end === "new" || picked() != null) return; if (D.endK !== D.end) { D.endK = D.end; D.endT = Date.now(); D.endN = D.past.length; } const age = Date.now() - D.endT; if (age > END_MS || D.past.length !== D.endN) return;
  const el = document.createElement("div"); el.className = "endl"; el.innerHTML = `<span style="animation-delay:${-age}ms">ממשיכים מכאן</span>`; const L = atStart() ? D.legs[0]?.pts : D.legs.at(-1)?.pts, p = S.map.project(tail().slice(0, 2)), i = L ? Math.min(L.length - 1, 25) : 0, q = L ? S.map.project((atStart() ? L[i] : L.at(-1 - i)).slice(0, 2)) : p;
  const right = p.x < 100 || p.x < innerWidth - 100 && q.x <= p.x; mark(tail(), el, { anchor: right ? "left" : "right", offset: [right ? 13 : -13, 0] });
};
modes.draw = {
  dots: () => D ? nodes().filter((p, i) => shown(i)) : [],
  line: () => D?.legs.length ? M.flat({ clips: real() }) : null,
  enter(o = {}) { D = { legs: [], past: [], next: [], mode: localStorage.getItem("tf_draw") || "trail", end: o.fresh || !T() ? "new" : "end", busy: 0, start: null, ...o }; D.edit = D.end !== "new"; anchor(); setDrag(); say(); },
  leave() { clearTimeout(D.noteH); D = null; S.lift = false; token++; S.map?.dragPan.enable(); S.map?.dragRotate.enable(); document.body.dataset.pen = ""; handUI(false); hideToast(); },
  html() {
    const L = real().reduce((s, l) => s + G.lineLen(l.pts), 0), t = T();
    return { head: head(D.legs.length ? km(L) : "מסלול חדש", D.busy ? `${spin} מחפש דרך…` : D.edit ? "עריכת הקו" : D.legs.length ? "הקישו כדי להמשיך" : D.start ? "הקישו לאן להמשיך" : D.mode === "free" ? "גררו אצבע על המפה" : "הקישו על ההתחלה", { ok: "סיום", okDis: !D.legs.length || D.busy || D.edit && !D.past.length, extra: backFwd(D.past.length && !D.busy, D.next.length && !D.busy) }),
      body: `<div class="seg" role="group" aria-label="איך הקו עובר">${DM.map(([k, i, l]) => `<button data-act="mode" data-v="${k}" aria-pressed="${D.mode === k}">${ic(i)}${l}</button>`).join("")}</div>${t && !D.fresh ? `<div class="chips" ${D.edit || !D.legs.length ? "" : 'style="visibility:hidden"'}><button class="chip" style="--c:var(--stop)" data-act="end" data-v="end" aria-pressed="${D.end === "end"}"><i></i>להמשיך מהסוף</button><button class="chip" style="--c:var(--go)" data-act="end" data-v="start" aria-pressed="${D.end === "start"}"><i></i>מההתחלה</button>${D.past.length ? "" : `<button class="chip" data-act="end" data-v="new" aria-pressed="${D.end === "new"}">מסלול נוסף</button>`}</div>` : ""}${notes()}` };
  },
  draw() { const c = dcol(); setSrc("draft", fc(real().map(l => ls(l.pts, { c })))); setSrc("alts", fc(D.legs.filter(l => l.kind === "gap").map(l => ls(l.pts, { c: "#b3195a", on: false, dash: true })))); overlay.forEach(m => m.remove()); overlay.length = 0; endLabel();
    setSrc("spots", fc(nodes().map((p, i, a) => i && D.legs[i]?.soft ? null : ptf(p, { c: !i ? "#15803d" : D.edit && i === a.length - 1 ? "#b91c1c" : c })).filter(Boolean))); if (picked() != null) nodeMenu(picked()); else dockPill(); },
  tap(ll) { if (Date.now() - (D.stroke || 0) <= 350 || D.hand && D.mode === "free") return; if (D.busy) return; const p = [ll.lng, ll.lat], tol = mpp(p[1]) * 20; if (picked() != null) { D.pick = null; return render(); } let b = null; nodes().forEach((q, i) => { const m = G.hav(p, q); if (shown(i) && m <= tol && (!b || m < b.m)) b = { i, m }; }); if (b) { D.pick = { i: b.i, legs: D.legs }; hideToast(); return render(); } if (D.edit && hitLine(p, 14)) return toast("כדי להזיז את הקו: לחיצה ארוכה עליו, ואז גרירה", { ms: 3500 }); addLeg(p); },
  undo() { if (D.busy || !D.past.length) return; D.pick = null; D.next.push(snap()); Object.assign(D, D.past.pop()); render(); }, redo() { if (D.busy || !D.next.length) return; D.past.push(snap()); Object.assign(D, D.next.pop()); render(); },
  acts: {
    mode(e) { D.modeSet = 1; D.pick = null; D.mode = e.dataset.v; localStorage.setItem("tf_draw", D.mode); setDrag(); say(); render(); }, end(e) { const v = e.dataset.v, was = D.edit; D.end = v; D.edit = v !== "new"; if (was !== D.edit) { D.past = []; D.next = []; D.legs = []; anchor(); } render(); },
    async ok(e, to) {
      const d = D, t = T(); d.busy = 1; render(); let clips = await clipsOf(d.legs); if (D !== d) return; if (to) { clips = await dockJoin(clips, to); if (D !== d) return; return dockSave(clips, to, d, t); }
      if (d.edit) commit(withTrack(M.setClips(t, clips)), "עריכת הקו", { msg: "המסלול עודכן" }); else { const r = addTrack(`מסלול ${P().tracks.length + 1}`, clips); commit(r.p, "מסלול חדש", { head: 0 }); } closeMode();
    },
  },
};
// סוף השרטוט קרוב למסלול אחר: כפתור על המפה שמחבר ביניהם מיד, בקו ישר
function dockTarget() {
  if (!D.past.length || D.busy || !D.legs.length) return null; const e = tail(), me = D.edit ? T().id : null; let b = null; if (!e) return null;
  for (const t of P().tracks) { if (t.hidden || t.id === me) continue; const f = M.flat(t); let q = nearEnd(e, f); if (q.dist <= 1500 && (!b || q.dist < b.dist)) b = { ...q, id: t.id }; } return b;
}
function nearEnd(e, f) { const q = G.nearestOn(e, f.pts, f.cum); for (const [d, p] of [[0, f.pts[0]], [f.len, f.pts.at(-1)]]) { const m = G.hav(e, p); if (m < q.dist * 1.3 + 30) return { d, p, dist: m }; } return { d: q.d, p: G.pointAt(f.pts, f.cum, q.d), dist: q.dist }; }
function dockPill() {
  const q = dockTarget(); if (!q) return; const t = byId(q.id), el = document.createElement("button"); el.className = "dockp"; el.style.setProperty("--c", t.color); el.innerHTML = `${ic("join")}<span>לחבר לכאן${q.dist > M.GAP ? ` · ${km(q.dist)}` : ""}</span>`; el.setAttribute("aria-label", `לחבר את סוף הקו אל ${t.name}`);
  el.onclick = e => { e.stopPropagation(); el.disabled = true; modes.draw.acts.ok(null, q); }; const up = S.map.project([q.p[0], q.p[1]]).y > 190; mark(q.p, el, { anchor: up ? "bottom" : "top", offset: [0, up ? -9 : 9] }); if (q.dist > 5) { const s = D.legs.filter(l => l.kind === "gap").map(l => ls(l.pts, { c: "#b3195a", on: false, dash: true })); setSrc("alts", fc([...s, ls([tail(), q.p], { c: "#b3195a", on: false, dash: true })])); }
}
async function dockJoin(clips, q) {           // ממשיכים על המסלול השני לצד הארוך יותר
  const t = byId(q.id), L = M.flat(t).len, start = atStart(), back = q.d > L / 2, Y = start ? (back ? t : M.reverseTrack(t)) : back ? M.reverseTrack(t) : t, y = start ? Math.max(q.d, L - q.d) : Math.min(q.d, L - q.d), A = { clips }, r = start ? M.cutJoin(Y, y, A, 0) : M.cutJoin(A, M.flat(A).len, Y, y);
  const c = r.gap > 3 ? [M.mkClip("line", await withElevation([r.from.slice(0, 2), r.to.slice(0, 2)], r.from, r.to).catch(() => [r.from, r.to].map(p => [p[0], p[1], p[2] ?? null, null])))] : []; return [...r.a, ...c, ...r.b];
}
function dockSave(clips, q, d, t) {
  const o = byId(q.id), msg = `חובר אל ${esc(o.name)}`; let p;
  if (d.edit) p = withTrack({ ...M.setClips(t, clips), name: [...new Set(`${t.name} + ${o.name}`.split(" + "))].join(" + "), srcs: [...new Set([...(t.srcs || []), ...(o.srcs || [])])] }); else { const r = addTrack(o.name, clips, P(), { srcs: o.srcs || [] }); p = r.p; }
  commit({ ...p, tracks: p.tracks.filter(x => x.id !== o.id) }, "חיבור מסלולים", { head: 0, msg }); closeMode(); fit([M.flat(T()).pts]);
}
async function clipsOf(legs) {                // מה שלא נגעו בו נשמר בדיוק כמו שהיה, עם הגבהים והזמנים
  const out = []; let gap = true; for (const l of legs) { if (l.kind === "gap") { gap = true; continue; } const p = out.at(-1); if (l.clip) out.push(l.clip); else if (p && !gap && p.fresh && p.kind === l.kind) p.pts.push(...l.pts.slice(1)); else out.push({ fresh: true, kind: l.kind, pts: l.pts.slice() }); gap = false; }
  const near = (c, i) => c && !c.fresh && c.pts.at(i)[2] != null ? c.pts.at(i) : null;
  return Promise.all(out.map(async (c, i) => c.fresh ? M.mkClip(c.kind, await withElevation(c.pts, near(out[i - 1], -1), near(out[i + 1], 0)).catch(() => c.pts.map(p => [p[0], p[1], null, null]))) : c));
}
// ---- תפריט של נקודה: הקשה קצרה עליה
const picked = () => D.pick && D.pick.legs === D.legs && !D.busy ? D.pick.i : null, shown = i => !i || i === D.legs.length || !D.legs[i].soft;
// הקצוות נוגעים זה בזה, ולכן אפשר להתחיל מכל נקודה
const closed = () => { const a = D.start, b = D.legs.at(-1)?.pts.at(-1), L = real().reduce((s, l) => s + G.lineLen(l.pts), 0); return !!b && L > 300 && G.hav(a, b) < Math.max(60, L * .01); };
function beginNode(i) { const L = D.legs, p = nodes()[i], a = L.at(-1).pts.at(-1), b = L[0].pts[0]; step(); D.legs = [...L.slice(i), ...(G.hav(a, b) > M.GAP ? [{ kind: "gap", pts: [a, b] }] : []), ...L.slice(0, i)]; D.start = p; render(); toast("המסלול מתחיל ונגמר כאן", { ms: 2500 }); }
const nodeInfo = i => { const L = D.legs, k = L.length, end = !i || i === k, gap = L[i - 1]?.kind === "gap" || L[i]?.kind === "gap"; return { end, split: !end && L.slice(0, i).some(l => l.kind !== "gap") && L.slice(i).some(l => l.kind !== "gap"), del: !gap && (!end || !D.edit || endCut(i).length > 0), begin: !end && !gap && closed(), loop: end && k > (D.edit ? 0 : 1) && i === (atStart() ? k : 0) && G.hav(D.start, L[k - 1].pts.at(-1)) > 5 }; };
const endCut = i => { const L = D.legs; if (!i) { let k = 1; while (k < L.length && (L[k].soft || L[k].kind === "gap")) k++; return L.slice(k); } let k = L.length - 1; while (k > 0 && (L[k].soft || L[k - 1].kind === "gap")) k--; return L.slice(0, k); };
function nodeMenu(i) {
  const q = nodeInfo(i), p = nodes()[i], at = S.map.project([p[0], p[1]]), w = S.map.getContainer().clientWidth, el = document.createElement("div"), up = at.y > 190;
  el.className = "nodem"; el.innerHTML = (q.loop ? `<button data-n="loop">${ic("loop")}סגירת מעגל</button>` : "") + (q.begin ? `<button data-n="begin">${ic("begin")}להתחיל מכאן</button>` : "") + (q.split ? `<button data-n="split">${ic("split")}פיצול כאן</button>` : "") + (q.del ? `<button data-n="del" class="red">${ic("del")}מחיקת הנקודה</button>` : ""); if (!el.firstChild) el.innerHTML = "<span>קצה המסלול. לחיצה ארוכה וגרירה מזיזות אותו</span>";
  el.onclick = e => { e.stopPropagation(); const b = e.target.closest("[data-n]"); if (!b || !D || D.busy) return; D.pick = null; ({ del: () => removeNode(i), split: () => splitNode(i), begin: () => beginNode(i), loop: () => { render(); addLeg([p[0], p[1]]); } })[b.dataset.n](); };
  const ring = document.createElement("div"); ring.className = "noder"; mark(p, ring); const m = mark(p, el, { anchor: up ? "bottom" : "top", offset: [0, up ? -20 : 20] }), half = el.offsetWidth / 2 + 8; m.setOffset([G.clamp(at.x, half, Math.max(half, w - half)) - at.x, up ? -20 : 20]);
}
async function splitNode(i) {
  const d = D, t = T(), [A, B] = [d.legs.slice(0, i), d.legs.slice(i)]; d.busy = 1; render(); const [a, b] = await Promise.all([clipsOf(A), clipsOf(B)]); if (D !== d) return;
  let q; if (d.edit) { q = addTrack(t.name + " ב׳", b, withTrack(M.setClips(t, a)), { srcs: t.srcs }); q.p = { ...q.p, active: t.id }; } else { const k = P().tracks.length, x = addTrack(`מסלול ${k + 1}`, a); q = addTrack(`מסלול ${k + 2}`, b, x.p); q.p = { ...q.p, active: x.t.id }; }
  commit(q.p, "פיצול בנקודה", { msg: "נוצרו שני מסלולים", head: 0 }); closeMode();
}
// מחיקה: הקו מתחבר מחדש בדרך הטובה ביותר בשבילים בין הנקודות הסמוכות. נקודה שנוצרה בגרירה משחזרת רק את החלק שהגרירה שינתה
async function removeNode(i) {
  const d = D, L = d.legs, k = L.length, set = (l, s = d.start) => { step(); d.start = s; d.legs = l; };
  if (!i || i === k) { const r = k ? endCut(i) : [], cut = L.reduce((s, l) => s + G.lineLen(l.pts), 0) - r.reduce((s, l) => s + G.lineLen(l.pts), 0); set(r, r.length ? r[0].pts[0] : k ? (i ? d.start : L[k - 1].pts.at(-1)) : null); render(); if (cut > 300) toast(`נמחקו ${km(cut)} ${i ? "מהסוף" : "מההתחלה"}`, { ms: 3500 }); return; }
  const A = L[i - 1], B = L[i], la = G.lineLen(A.pts), lb = G.lineLen(B.pts), ra = Math.min(la, A.tail || (A.clip ? 1500 : la)), rb = Math.min(lb, B.head || (B.clip ? 1500 : lb)), cutA = la - ra > 5, cutB = lb - rb > 5;
  let pre = L.slice(0, i - 1), post = L.slice(i + 1); const keep = () => set([...pre, A, { ...B, soft: true }, ...post]);
  if (A.kind === "free" && B.kind === "free") { keep(); return render(); }
  const a = G.pointAt(A.pts, G.cumLen(A.pts), la - ra).slice(0, 2), b = G.pointAt(B.pts, G.cumLen(B.pts), rb).slice(0, 2);
  if (A.kind === "line" && B.kind === "line" && !A.clip && !B.clip) { set([...pre, { soft: A.soft, kind: "line", pts: [a, b] }, ...post]); return render(); }
  d.busy = 1; render();
  try {
    let leg = null; if (G.hav(a, b) > 8) { if (d.mode === "terrain") leg = await groundLeg(a, b, d); else { const [l] = await trailLegs([a, b]); if (l.length > 1 && G.hav(a, l[0]) < 40 && G.hav(b, l.at(-1)) < 40) leg = { kind: "trail", pts: dockTo(l, a, b) }; } } if (D !== d) return;
    if (!leg || G.lineLen(leg.pts) > (ra + rb) * .98 - 5) { keep(); toast(leg ? "הנקודה נמחקה. הקו כבר עובר בדרך הטובה ביותר" : "הנקודה נמחקה. אין כאן שביל ממופה אחר, ולכן הקו נשאר", { ms: 3500 }); }
    else { if (cutA) pre = [...pre, ...legCut(A, 0, la - ra)]; if (cutB) post = [...legCut(B, rb, lb), ...post]; let pts = leg.pts; if (cutA) [pre, pts] = trimA(pre, pts); if (cutB) [pts, post] = trimB(pts, post); const mid = [{ kind: leg.kind, pts, soft: cutA ? true : A.soft }]; set(weld(pre, mid, post, cutA, cutB)); }
  } catch (e) { if (D === d) { keep(); toast("לא הצלחתי לחשב דרך חדשה. הנקודה נמחקה והקו נשאר", { err: true }); } }
  if (D === d) { d.busy = 0; render(); }
}
lesson({ k: "node", text: "הקשה על נקודה: מחיקה או פיצול", when: () => S.mode === "draw" && D?.legs.length > 1 && !D.busy && picked() == null, run: () => () => {} });
lesson({ k: "bend", text: "לחיצה ארוכה על הקו, ואז גוררים אותו לשביל אחר", when: () => S.mode === "draw" && !!D?.legs.length && !D.busy, run: () => () => {} });
const dcol = () => D.end === "new" ? "#111827" : T().color, mpp = la => 78271.5 * Math.cos(la * Math.PI / 180) / 2 ** S.map.getZoom();
const anchor = () => { const t = T(); S.lift = D.edit; if (!D.edit) D.start = null; else { D.legs = lift(t); D.start = t.clips[0].pts[0]; } };
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
// בטלפון שתי אצבעות מזיזות. בעכבר: מתג על המפה, או גרירה בכפתור הימני, או עם מקש הרווח
const setDrag = () => { if (!S.map) return; const free = D.mode === "free"; free && !D.hand ? S.map.dragPan.disable() : S.map.dragPan.enable(); S.map.dragRotate.disable(); document.body.dataset.pen = free ? D.hand ? "hand" : "pen" : ""; handUI(free && mouse.matches); };
function handUI(on) {
  let e = $("handsw"); if (!on) return e?.remove(); if (!e) { e = document.createElement("div"); e.id = "handsw"; e.className = "glass"; document.body.append(e); e.onclick = x => { const b = x.target.closest("[data-h]"); if (!b || !D) return; D.hand = b.dataset.h === "1"; b.blur(); setDrag(); }; }
  e.innerHTML = `<div class="seg" role="group" aria-label="מה העכבר עושה"><button data-h="0" aria-pressed="${!D.hand}">${ic("pen")}לצייר</button><button data-h="1" aria-pressed="${!!D.hand}">${ic("hand")}להזיז את המפה</button></div><small>או: גוררים בכפתור הימני, או עם מקש הרווח</small>`;
}
// נקודה שהוקשה ליד שביל עוברת אל השביל עצמו. רחוק ממנו היא נשארת במקום, עם קו ישר עד השביל
const grip = p => Math.min(220, Math.max(45, mpp(p[1]) * 30));
const dockTo = (l, a, b) => { const o = l.slice(); if (G.hav(a, o[0]) > 2) o.unshift(a.slice(0, 2)); else o[0] = a.slice(0, 2); if (G.hav(b, o.at(-1)) > 2) o.push(b.slice(0, 2)); else if (o.length > 1) o[o.length - 1] = b.slice(0, 2); return o.length > 1 ? o : [a.slice(0, 2), b.slice(0, 2)]; };
async function terrainLeg(a, b, d) { const r = await terrainRoutes({ start: a, goal: b, alive: () => D === d, onStep: s => { if (D === d && s.total) { const e = $("ph").querySelector(".ttl small"); if (e) e.innerHTML = `${spin} מסלול ארוך, מחשב… ${n(Math.min(99, Math.round(s.done / s.total * 100)) + "%")}`; } } }); if (!r.routes.length) throw new Error("לא נמצא מעבר סביר בשטח בין הנקודות"); return r.routes[0].line; }
const nearTrail = (p, o) => trailLegs([p, o]).then(r => r[0][0].slice(0, 2), () => null), SNAP = 250;
// מצב שטח: אם יש שביל סביר בין שתי הנקודות הולכים בו, ורק אחרת חוצים את השטח
async function groundLeg(a, b, d) {
  const [t, g] = await Promise.all([trailLegs([a, b]).then(r => r[0], () => null), terrainLeg(a, b, d).catch(e => ({ e }))]);
  if (t && t.length > 1 && G.hav(a, t[0]) < 25 && G.hav(b, t.at(-1)) < 25 && (g.e || G.lineLen(t) <= G.lineLen(g) * 1.6 + 60)) return { kind: "trail", pts: dockTo(t, a, b) }; if (g.e) throw g.e; return { kind: "terrain", pts: g };
}
// חלקי הדרך מ־a ל־b. הסוף תמיד על השביל. רק אם ממשיכים מקו שכבר נמצא מחוץ לשביל, נוסף קטע שמחבר אותו אליו
async function trailLegsOf(line, a, b, d) {
  const out = [], j = async (x, y) => { let pts = [x.slice(0, 2), y.slice(0, 2)], kind = "line"; if (G.hav(x, y) > 70) try { pts = await terrainLeg(x, y, d); kind = "terrain"; } catch {} out.push({ kind, pts }); }, s = line[0], e = line.at(-1);
  if (G.hav(a, s) > 15) { await j(a, s); a = s; } out.push({ kind: "trail", pts: dockTo(line, a, G.hav(b, e) > 15 ? e : b) }); if (G.hav(b, e) > 15) await j(e, b); return out;
}
async function addLeg(p) {
  const d = D; if (d.busy) return; const from = tail(); if (!from) { step(); d.start = p; return render(); }
  if (d.legs.length > (d.edit ? 0 : 1)) { const o = atStart() ? nodes().at(-1) : d.start, a = S.map.project([o[0], o[1]]), b = S.map.project(p); if (Math.hypot(a.x - b.x, a.y - b.y) < 22) { p = [o[0], o[1]]; toast("נסגר מעגל", { ms: 1800 }); } }
  const put = (kind, pts) => { step(); attach([{ kind, pts }]); }, first = !d.legs.length;
  if (d.mode === "line" || d.mode === "free") { put(d.mode, [from.slice(0, 2), p]); return render(); }
  d.busy = 1; render();
  try {
    if (d.mode !== "trail") { let a = from; const [za, zb] = await Promise.all([first ? nearTrail(from, p) : null, nearTrail(p, from)]); if (za && G.hav(za, from) <= SNAP) a = za; if (zb && G.hav(zb, p) <= SNAP && G.hav(zb, a) > 10) p = zb; const l = await groundLeg(a, p, d); if (D === d) { step(); if (first) d.start = a; attach([l]); } }
    else {
      const [line] = await trailLegs([from, p]), a = first ? line[0].slice(0, 2) : from, e = line.at(-1).slice(0, 2), off = G.hav(p, e); if (G.lineLen(line) < 8) { if (D === d) { d.busy = 0; render(); toast("אין כאן שביל אחר ממופה. אפשר לעבור ל״שטח״ או ל״קו ישר״", { ms: 5000 }); } return; } const L = await trailLegsOf(line, a, e, d);
      if (D === d && off > grip(p)) toast(`אין שביל ממופה בנקודה שהקשתם. הקו הגיע לשביל הקרוב, ${off < 1000 ? mt(off) : km(off)} משם`, { ms: 5000 });
      if (D === d) { const before = snap(); step(); if (first) d.start = a; attach(L); const km1 = L.reduce((s, l) => s + G.lineLen(l.pts), 0), D0 = G.hav(from, p), was = d.legs; if (km1 > 800 && km1 > D0 * 4) toast(`בשבילים זה ${km(km1)}, ובקו ישר ${D0 < 1000 ? mt(D0) : km(D0)}`, { act: "דרך השטח", ms: 7000, fn: async () => { if (D !== d || d.busy || d.legs !== was) return; d.busy = 1; render(); try { const t = await terrainLeg(from, p, d); if (D === d) { step(); Object.assign(d, before); attach([{ kind: "terrain", pts: t }]); } } catch (e) { if (D === d && e.message) toast(esc(e.message), { err: true }); } if (D === d) { d.busy = 0; render(); } } }); }
    }
  }
  catch (e) { if (D === d) toast(esc(e.message) + ". הקטע לא נוסף", { act: "קו ישר", fn: () => { if (D === d) { put("line", [from.slice(0, 2), p]); render(); } }, ms: 8000 }); }
  if (D === d) { d.busy = 0; render(); }
}
// ---- גרירה של הקו עצמו. h = { node } או { leg, d }
function hitLine(p, px) {
  const tol = mpp(p[1]) * px, N = nodes(); let best = null; N.forEach((q, i) => { const m = G.hav(p, q); if (m <= tol && (!best || m < best.m)) best = { node: i, m }; }); if (best) return best;
  D.legs.forEach((l, i) => { if (l.kind === "gap") return; const q = G.nearestOn(p, l.pts, l.cum ||= G.cumLen(l.pts)); if (q.dist <= tol && (!best || q.dist < best.m)) best = { leg: i, d: q.d, m: q.dist }; }); return best;
}
const legCut = (l, a, b) => M.slice({ clips: [l.clip || { id: "x", kind: l.kind, pts: l.pts }] }, a, b).map((c, i, x) => ({ soft: i || a ? false : l.soft, head: i || a ? 0 : l.head, tail: i < x.length - 1 || b < G.lineLen(l.pts) - 1 ? 0 : l.tail, ...(l.clip ? { kind: c.kind, pts: c.pts, clip: c } : { kind: l.kind, pts: c.pts.map(p => p.slice(0, 2)) }) }));
const cutL = (l, a, b) => { const c = G.cumLen(l), m = M.slice({ clips: [{ id: "x", kind: "line", pts: l }] }, Math.max(0, a), Math.min(c.at(-1), b)); return m[0].pts.map(p => p.slice(0, 2)); };
// בגבול של החלק שזז: הקו החדש לא חוזר אחורה על הקו הישן
function trimA(pre, la) { const o = pre.at(-1), z = retrace(o.pts, la, 15), Lo = G.lineLen(o.pts), Ln = G.lineLen(la); if (!z || Lo - z.s <= 5 || Ln - z.t <= 5) return [pre, la]; pre = [...pre.slice(0, -1), ...legCut(o, 0, Lo - z.s)]; la = cutL(la, z.t, Ln); la.unshift(pre.at(-1).pts.at(-1).slice(0, 2)); return [pre, la]; }
function trimB(lb, post) { const o = post[0], z = retrace(lb, o.pts, 15), Lo = G.lineLen(o.pts), Ln = G.lineLen(lb); if (!z || Lo - z.t <= 5 || Ln - z.s <= 5) return [lb, post]; post = [...legCut(o, z.t, Lo), ...post.slice(1)]; lb = cutL(lb, 0, Ln - z.s); lb.push(post[0].pts[0].slice(0, 2)); return [lb, post]; }
// קצות החלון הם לא נקודות של המשתמש: מאחדים אותם עם הקטע שלידם, או לפחות לא מציגים נקודה
function weld(pre, mid, post, cutA, cutB) {
  const fuse = (x, y) => ({ soft: x.soft, head: x.head, tail: y.tail, kind: x.kind, pts: [...x.pts, ...y.pts.slice(1)] }), same = (x, y) => !x.clip && !y.clip && x.kind === y.kind; pre = pre.slice(); mid = mid.slice(); post = post.slice();
  if (cutA && pre.length && mid.length) { if (same(pre.at(-1), mid[0])) mid[0] = fuse(pre.pop(), mid[0]); else mid[0] = { ...mid[0], soft: true }; }
  if (cutB && post.length && mid.length) { if (same(mid.at(-1), post[0])) mid[mid.length - 1] = fuse(mid.at(-1), post.shift()); else post[0] = { ...post[0], soft: true }; }
  return [...pre, ...mid, ...post];
}
// כמה מהסוף של x חוזר על עצמו בהתחלה של y: הלוך וחזור מיותר. מחזיר כמה מטרים לחתוך מכל צד
export function retrace(x, y, tol, max = 3000) {
  const cx = G.cumLen(x), cy = G.cumLen(y), Lx = cx.at(-1), Ly = cy.at(-1), lim = Math.min(Lx, max); let best = null, last = 0;
  for (let s = 4; s <= lim; s += 4) { const q = G.nearestOn(G.pointAt(x, cx, Lx - s), y, cy, 0, Math.min(Ly, s * 1.4 + 30)); if (q.dist > tol) { if (s - last > 12) break; continue; } last = s; best = { s, t: q.d }; }
  return best && best.s >= Math.max(8, tol * 2.2) && best.t >= best.s * .5 ? best : null;
}
// זזה רק הסביבה של האצבע, ככל שגוררים רחוק יותר היא גדלה. שאר המסלול נשאר בדיוק כמו שהיה
function carve(h, reach = 0) {
  const L = D.legs, R0 = p => Math.max(reach, G.clamp(mpp(p[1]) * 110, 120, 2500)), cl = (l, a, b) => M.slice({ clips: [l.clip || { id: "x", kind: l.kind, pts: l.pts }] }, a, b), piece = (l, a, b) => legCut(l, a, b), own = l => l.kind !== "gap" && (l.clip || l.kind !== "free" || D.mode !== "free"), mid = (l, a, b) => ({ kind: D.mode, pts: cl(l, a, b).flatMap(c => c.pts.map(p => p.slice(0, 2))) });
  if (h.leg != null) { const l = L[h.leg]; if (!own(l)) return { h, L }; const len = G.lineLen(l.pts), R = R0(l.pts[0]); let a = Math.max(0, h.d - R), b = Math.min(len, h.d + R); if (a < 15) a = 0; if (len - b < 15) b = len; const pre = a ? piece(l, 0, a) : [], post = b < len ? piece(l, b, len) : []; return { cutA: !!a, cutB: b < len, h: { leg: h.leg + pre.length, d: h.d - a }, L: [...L.slice(0, h.leg), ...pre, mid(l, a, b), ...post, ...L.slice(h.leg + 1)] }; }
  const A = L[h.node - 1], B = L[h.node], out = L.slice(0, Math.max(0, h.node - 1)); let node = h.node, cutA = false, cutB = false;
  if (A && own(A)) { const len = G.lineLen(A.pts), R = R0(A.pts[0]); if (len - R > 15) { cutA = true; const q = piece(A, 0, len - R); out.push(...q, mid(A, len - R, len)); node += q.length; } else out.push(mid(A, 0, len)); } else if (A) out.push(A);
  if (B && own(B)) { const len = G.lineLen(B.pts), R = R0(B.pts[0]); if (len - R > 15) cutB = true, out.push(mid(B, 0, R), ...piece(B, R, len)); else out.push(mid(B, 0, len)); } else if (B) out.push(B);
  return { cutA, cutB, h: { node }, L: [...out, ...L.slice(h.node + 1)] };
}
const around = (h, L) => { const N = [D.start, ...L.map(l => l.pts.at(-1))]; return h.node != null ? [N[h.node - 1], N[h.node + 1]] : [N[h.leg], N[h.leg + 1]]; };
function pull(pts, d, to, R) { const c = G.cumLen(pts), at = G.pointAt(pts, c, d), dx = to[0] - at[0], dy = to[1] - at[1], src = G.densify(pts, Math.max(8, R / 14)), k = G.cumLen(src); return src.map((p, i) => { const u = Math.max(0, 1 - Math.abs(k[i] - d) / R), w = u * u * (3 - 2 * u); return [p[0] + dx * w, p[1] + dy * w]; }); }
async function drop({ h, L, cutA, cutB }, p) {
  const d = D, i = h.leg != null ? h.leg : h.node - 1, A = h.leg != null ? L[i] : L[h.node - 1], B = h.leg != null ? L[i] : L[h.node], [a, b] = around(h, L); let start = d.start;
  const set = (list, s = start) => { step(); d.start = s; d.legs = list; learn("bend"); };
  if (h.leg != null && A.kind === "free") { const c = G.cumLen(A.pts), at = G.pointAt(A.pts, c, h.d), R = Math.min(Math.max(60, G.hav(at, p) * 1.6), Math.max(h.d, c.at(-1) - h.d), Math.max(30, Math.min(h.d, c.at(-1) - h.d))); set(L.map((l, k) => k === i ? { kind: "free", pts: pull(A.pts, h.d, p, R) } : l)); return render(); }
  if (!A && !B) { set([], p); return render(); }
  d.busy = 1; render();
  try {
    let q = p, la, lb, far = false, ka = A?.kind, kb = B?.kind; const tr = l => l?.kind === "trail", drp = p;
    // גם במצב שטח: אם יש שביל בסביבה, הנקודה עוברת אליו ולא נשארת תלויה לידו
    if (A?.kind === "terrain" || B?.kind === "terrain") { const o = a || b, z = await trailLegs([p, o]).then(r => r[0][0], () => null); if (D !== d) return; if (z && G.hav(p, z) <= SNAP) p = q = z.slice(0, 2); }
    if (tr(A) && tr(B)) { [la, lb] = await trailLegs([a, p, b]);
      // הלוך וחזור על אותו שביל: מעדיפים להמשיך הלאה בשביל שאליו גררו, אם זה לא עיקוף גדול
      if (G.hav(p, la.at(-1)) <= grip(p) && retrace(la, lb, 3)) { const T2 = await trailLegs([a, p, b], true).catch(() => null), ln = x => G.lineLen(x[0]) + G.lineLen(x[1]); if (T2 && ln(T2) < ln([la, lb]) * 1.3 + 150 && !retrace(T2[0], T2[1], 3)) [la, lb] = T2; }
      q = la.at(-1); la = dockTo(la, a, q); lb = dockTo(lb, q, b); far = G.hav(p, q) > grip(p); if (far) toast(`אין שביל במקום ששחררתם. הקו עבר לשביל הקרוב, ${mt(G.hav(p, q))} משם`, { ms: 4500 }); }
    else {
      if (tr(A)) { [la] = await trailLegs([a, p]); q = la.at(-1); if (B) la = dockTo(la, a, q); else p = q; } if (tr(B)) { [lb] = await trailLegs([la ? q : p, b]); if (!A) p = lb[0].slice(0, 2); else { if (!la) q = lb[0]; lb = dockTo(lb, q, b); } }
      const go = async (l, x, y, end) => l.kind === "terrain" ? groundLeg(x, y, d).then(z => { if (end) ka = z.kind; else kb = z.kind; return z.pts; }) : l.kind === "free" ? pull(l.pts, end ? G.lineLen(l.pts) : 0, end ? y : x, Math.max(40, G.lineLen(l.pts) * .5)) : [x.slice(0, 2), y.slice(0, 2)];
      if (A && !la) la = await go(A, a, q, true); if (B && !lb) lb = await go(B, q, b, false);
    }
    let pre = L.slice(0, Math.max(0, i)), post = L.slice(h.leg != null ? i + 1 : h.node + 1); const onTr = l => l && (l.kind === "trail" || l.kind === "terrain");
    if (la && lb && onTr(A) && onTr(B)) { const z = retrace(la, lb, tr(A) && tr(B) ? 3 : 12), snapped = !(tr(A) && tr(B)) && G.hav(drp, p) > 1; if (z && (far || snapped || z.s < 60)) { const Ln = G.lineLen(la), Lm = G.lineLen(lb); if (Ln - z.s > 5 && Lm - z.t > 5) { la = cutL(la, 0, Ln - z.s); lb = cutL(lb, z.t, Lm); q = la.at(-1); lb[0] = q; } } }
    if (cutA && la && pre.length) [pre, la] = trimA(pre, la); if (cutB && lb && post.length) [lb, post] = trimB(lb, post);
    const mid = []; if (la) mid.push(...(tr(A) && !B ? await trailLegsOf(la, a, p, d) : [{ kind: ka, pts: la }])); if (lb) mid.push(...(tr(B) && !A ? await trailLegsOf(lb, p, b, d) : [{ kind: kb, pts: lb }])); if (D !== d) return; if (mid.length && h.node === 0) q = mid[0].pts[0];
    if (A && B && la && lb && mid.length > 1) { mid[0].tail = G.lineLen(la); mid[mid.length - 1].head = G.lineLen(lb); }
    set(weld(pre, mid, post, cutA, cutB), h.node === 0 ? q : start);
  } catch (e) { if (D === d) toast(esc(e.message) + ". הקו לא הוזז", { err: true }); }
  if (D === d) { d.busy = 0; render(); }
}
// אצבע אחת: ציור במצב חופשי, או לחיצה ארוכה שתופסת את הקו. שתי אצבעות תמיד מזיזות את המפה
export function bindFree(el) {
  let s = null, g = null, tm = 0; const ids = new Set(), ll = e => { const r = el.getBoundingClientRect(), q = S.map.unproject([e.clientX - r.left, e.clientY - r.top]); return [q.lng, q.lat]; };
  const show = p => { const need = G.hav(g.p0 ||= g.p, p) * 1.6; if (!g.c || need > g.R) { g.R = need * 1.3; g.c = carve(g.h, g.R); } const { h, L } = g.c, [a, b] = around(h, L), c = dcol(), cut = h.leg != null ? [h.leg] : [h.node - 1, h.node]; setSrc("km", fc([])); setSrc("draft", fc(L.filter((l, i) => l.kind !== "gap" && !cut.includes(i)).map(l => ls(l.pts, { c })))); setSrc("alts", fc([...cut.map(i => L[i]).filter(Boolean).map(l => ls(l.pts, { c: "#9ca3af", on: false, dash: false })), ...[a, b].filter(Boolean).map(q => ls([q, p], { c: "#b3195a", on: false, dash: true }))])); if (!g.m) { const e = document.createElement("div"); e.className = "grabm"; g.m = mark(p, e); } g.m.setLngLat(p); };
  const grab = () => { s = null; g.on = true; if (picked() != null) { D.pick = null; render(); } D.stroke = Date.now(); S.map.dragPan.disable(); try { navigator.vibrate?.(14); } catch {} show(g.p); }, cancel = () => { clearTimeout(tm); s = null; if (g) { g = null; if (D) render(); } };
  let pan = null, space = false; let hs = null; const drawing = () => S.mode === "draw" && D || pen(), held = v => { space = v; document.body.classList.toggle("spc", v); };
  addEventListener("keydown", e => { if (e.code !== "Space" || !drawing() || e.target.matches("input, textarea") || e.target.matches("button:focus-visible")) return; e.preventDefault(); if (!space) { held(true); if (!pan) S.map.dragPan.disable(); } }); addEventListener("keyup", e => { if (e.code === "Space" && space) { held(false); if (D && !pan) setDrag(); } }); addEventListener("blur", () => { if (space) { held(false); if (D) setDrag(); } });
  el.addEventListener("contextmenu", e => { if (drawing()) e.preventDefault(); });
  el.addEventListener("pointerdown", e => {
    if (drawing() && e.pointerType === "mouse" && (e.button === 2 || e.button === 1 || space && !e.button)) { e.preventDefault(); clearTimeout(tm); if (g || s) { g = s = null; render(); } pan = { id: e.pointerId, x: e.clientX, y: e.clientY }; document.body.classList.add("panning"); return; }
    ids.add(e.pointerId); if (pen()) { if (ids.size > 1) { hs = null; S.map.dragPan.enable(); render(); } else if (!e.button && !e.target.closest(".maplibregl-marker")) hs = { pts: [ll(e)], x: e.clientX, y: e.clientY }; return; } if (S.mode !== "draw" || !D) return; if (ids.size > 1) { cancel(); S.map.dragPan.enable(); if (D.mode === "free") render(); return; } if (D.busy || e.button || D.hand && D.mode === "free" || e.target.closest(".maplibregl-marker")) return; const p = ll(e), h = hitLine(p, e.pointerType === "mouse" ? 11 : 24);
    if (h) { g = { h, p, x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" }; if (g.mouse) { S.map.dragPan.disable(); return; } tm = setTimeout(() => g && D && grab(), 330); }
    if (D.mode === "free") s = { pts: [p], x: e.clientX, y: e.clientY, far: false };
  });
  addEventListener("pointermove", e => {
    if (pan && e.pointerId === pan.id) { S.map.panBy([pan.x - e.clientX, pan.y - e.clientY], { duration: 0 }); pan.x = e.clientX; pan.y = e.clientY; return; }
    if (hs && pen() && ids.has(e.pointerId)) { if (Math.hypot(e.clientX - hs.x, e.clientY - hs.y) < 4) return; hs.x = e.clientX; hs.y = e.clientY; hs.pts.push(ll(e)); const k = pen(), o = k.had.length ? k.had : []; return setSrc("alts", fc([ls([...o, ...hs.pts], { c: "#111827", on: true, dash: false })])); }
    if (!D || !ids.has(e.pointerId)) return; const far = g && Math.hypot(e.clientX - g.x, e.clientY - g.y);
    if (g && !g.on) { if (g.mouse && far > 4) grab(); else if (!g.mouse && far > 9) { clearTimeout(tm); g = null; } } if (g?.on) { g.moved ||= far > 6; g.p = ll(e); show(g.p); return; }
    if (!s || Math.hypot(e.clientX - s.x, e.clientY - s.y) < 4) return; s.far = true; s.x = e.clientX; s.y = e.clientY; s.pts.push(ll(e)); setSrc("draft", fc([...real().map(l => ls(l.pts, { c: dcol() })), ls(s.pts, { c: "#b3195a" })]));
  });
  addEventListener("pointerup", e => {
    if (pan && e.pointerId === pan.id) { pan = null; document.body.classList.remove("panning"); if (D) { D.stroke = Date.now(); if (!space) setDrag(); } return; }
    ids.delete(e.pointerId); clearTimeout(tm); if (hs) { const q = hs.pts; hs = null; if (q.length > 2 && pen()) { pen().mark(); pen().add(G.simplify(q, mpp(q[0][1]) * 1.2)); } } if (pen() && !ids.size) S.map.dragPan.disable(); if (!D) { s = g = null; return; } const k = g, q = s; g = s = null; if (!ids.size) setDrag();
    if (k?.on) { D.stroke = Date.now(); return k.moved ? void drop(k.c, k.p) : render(); } if (!q || !q.far || q.pts.length < 3) return;
    D.stroke = Date.now(); const from = tail(); let l = G.simplify(q.pts, mpp(q.pts[0][1]) * 1.2); step(); if (from) l = [from.slice(0, 2), ...l]; else D.start = l[0]; attach([{ kind: "free", pts: l }]); render();
  });
  addEventListener("pointercancel", e => { if (pan?.id === e.pointerId) { pan = null; document.body.classList.remove("panning"); } ids.delete(e.pointerId); cancel(); if (D && !ids.size) setDrag(); });
}

// ================= הצמדת הקלטה לשביל =================
let H = null;
modes.match = { need: 1,
  async enter(o) {
    const far = !!o?.far, t = T(), f = M.flat(t), [a, b] = selR(), src = sub(f, a, b); H = { t, src, st: "wait" }; const my = H; fit(src);
    try {
      const mk = await loadData("trails").then(featLines, () => []), keep = t.clips.every(c => ["rec", "clean", "match"].includes(c.kind)), R = await Promise.all(src.map(l => matchTrail(l, mk, far, keep))); /* הקלטה: רק איפה שבאמת הלכו על שביל */ H.est = R.reduce((q, r) => q + r.est, 0); H.wide = far || R.some(r => r.far); if (H !== my) return; const tot = R.reduce((q, r) => q + r.total, 0) || 1; H.pct = R.reduce((q, r) => q + r.on, 0) / tot; H.net = R.every(r => r.net);
      if (H.pct < .005) { H.st = "none"; return render(); }
      await Promise.all(R.flatMap(r => r.parts.filter(p => p.snap).map(async p => { p.pts = await withElevation(p.pts, p.from, p.to).catch(() => p.pts.map(q => [q[0], q[1], null, null])); }))); if (H !== my) return;
      let d = a; H.jobs = R.map((r, i) => { const L = G.lineLen(src[i]), j = { a: d, b: d + L, parts: r.parts, pts: r.parts.flatMap(p => p.pts.map(q => [q[0], q[1], q[2] ?? null, null])) }; d += L; return j; }).filter(j => j.parts.length); H.avg = R.reduce((q, r) => q + r.avg * r.on, 0) / (H.pct * tot); H.max = Math.max(...R.map(r => r.max)); H.off = tot * (1 - H.pct); H.st = "ok";
    } catch (e) { if (H !== my) return; console.warn(e); H.st = "err"; } render();
  },
  leave() { H = null; },
  html() {
    if (H.st === "wait") return { head: head("הצמדה לשביל", partial() ? "רק הקטע שנבחר" : "כל המסלול"), body: busy("מחפש את השבילים שליד המסלול…") }; if (H.st === "err") return { head: head("הצמדה לשביל"), body: `<div class="warn">ההצמדה לא הושלמה. בדקו את החיבור ונסו שוב.</div><div class="btns"><button class="btn" data-act="again">לנסות שוב</button></div>` };
    if (H.st === "none") return { head: head("הצמדה לשביל"), body: `<div class="warn">${H.net ? "לא נמצאה דרך בשבילים ממופים בין שני קצות המסלול." : "שירות השבילים לא זמין כרגע, ובמפה השמורה במכשיר אין כאן שביל מסומן."}</div>${H.net ? "" : '<div class="btns"><button class="btn" data-act="again">לנסות שוב</button></div>'}` };
    const low = H.pct < .35, pc = n(Math.max(1, Math.round(H.pct * 100)) + "%"), len = P => P.reduce((q, l) => q + G.lineLen(l), 0);
    return { head: head("הצמדה לשביל", "המסלול הקודם נשמר ואפשר לחזור אליו", { ok: low ? "" : "הצמדה" }), body: `${low ? `<div class="warn">רק חלק קטן מההקלטה (${pc}) תואם לשביל ממופה. להצמיד בכל זאת? השאר יישאר כמו שהוא.</div><button class="primary" style="margin:8px 0" data-act="ok">${ic("magnet")}להצמיד בכל זאת</button>` : ""}<div class="split-bar" aria-hidden="true"><i style="width:${H.pct * 100}%"></i></div><div class="keys"><span><i style="background:${COL.trail}"></i>${pc} יוצמדו לשביל</span>${H.off > 30 ? `<span><i class="dash"></i>${km(H.off)} לא על שביל, נשארים כמו שהם</span>` : ""}</div>
      <table class="tbl" style="margin-top:4px"><tr><td>מרחק</td><td>${km(len(H.src))} ← ${km(len(H.jobs.map(j => j.pts)))}</td></tr><tr><td>כמה הקו זז</td><td>ממוצע ${mt(H.avg)}, עד ${H.max < 1000 ? mt(H.max) : km(H.max)}</td></tr></table>${H.wide ? `<div class="warn">השביל רחוק מהקו שציירתם. בדקו במפה שזאת הדרך שרציתם.</div>` : ""}${H.est > 0 ? `<div class="warn">${km(H.est)} עד השביל מחושבים לפי השטח, במקום שאין בו שביל. הדרך לא אומתה.</div>` : ""}${H.off > 30 && !H.wide && H.net ? `<button class="btn" style="width:100%;margin-top:8px" data-act="farther">${ic("magnet")}להצמיד גם את השאר, לשביל רחוק יותר</button>` : ""}${H.net ? "" : '<p class="note">שירות השבילים לא זמין כרגע. ההצמדה היא רק לשבילים מסומנים שבמפה.</p>'}` };
  },
  draw() { if (H.jobs) setSrc("alts", fc(H.jobs.flatMap(j => j.parts.filter(p => p.pts.length > 1).map(p => ls(p.pts, { c: p.snap ? COL.trail : "#ea580c", on: true, dash: !p.snap }))))); },
  acts: { again() { modes.match.enter(); render(); }, farther() { modes.match.enter({ far: true }); render(); }, ok() { let t = H.t; for (const j of H.jobs.slice().reverse()) t = M.replaceRange(t, j.a, j.b, M.mkClip("match", j.pts, H.est ? { est: H.est / H.jobs.length } : {})); const p = Math.max(1, Math.round(H.pct * 100)); commit(withTrack(t), "הצמדה לשביל", { msg: H.pct > .97 ? "המסלול הוצמד לשביל" : `${n(p + "%")} מהמסלול הוצמדו לשביל` }); closeMode(); } },
};

// ================= חיבור מסלולים: מסמנים אילו, והסדר, הכיוון והדרך ביניהם מחושבים =================
let Mj = null; export const openJoin = () => setMode("multi");
const qsnap = () => ({ on: Mj.on, order: Mj.order, pick: Mj.pick, hand: Mj.hand, more: Mj.more }), qdo = fn => { Mj.past.push(qsnap()); Mj.next = []; fn(); solve(); render(); }, qback = (a, b) => { if (!a.length) return; b.push(qsnap()); Object.assign(Mj, a.pop()); solve(); render(); };
const ends2 = (a, b) => { const p = a.clips.at(-1).pts.at(-1), q = b.clips[0].pts[0]; return { from: p, to: q, gap: G.hav(p, q), key: [p[0], p[1], q[0], q[1]].join() }; };
function solve() {
  const L = (Mj.order || Mj.on).filter(id => Mj.on.includes(id)).map(byId).filter(Boolean), my = Mj; Mj.parts = L.length < 2 ? L.map(t => ({ id: t.id, rev: false, clips: t.clips })) : SM.chain(L, { fixed: !!Mj.order, first: P().active });
  Mj.links = Mj.parts.slice(1).map((p, i) => ends2(Mj.parts[i], p));
  for (const l of Mj.links) { if (l.gap <= M.GAP || Mj.ways.has(l.key)) continue; const w = { st: "wait", trail: null }; Mj.ways.set(l.key, w); trailRoutes([l.from, l.to], 0).then(R => { if (R[0]) w.trail = { pts: [l.from.slice(0, 2), ...R[0].line, l.to.slice(0, 2)], len: R[0].len }; }).catch(() => {}).then(() => { w.st = "ok"; if (Mj === my) render(); }); }
}
// פער בין מסלולים: שביל אם יש דרך סבירה, אחרת קו ישר. אפשר גם לבחור, או לצייר ביד
function hop(l) {
  if (l.gap <= M.GAP) return null; const w = Mj.ways.get(l.key), h = Mj.hand[l.key], c = Mj.pick[l.key] || (w.trail && w.trail.len <= l.gap * 2.5 + 300 ? "trail" : "line");
  if (c === "trail" && w.trail) return { k: c, clip: "trail", ...w.trail }; if (c === "hand" && h?.length) { const pts = [l.from, ...h.flat(), l.to].map(p => p.slice(0, 2)); return { k: c, clip: "free", pts, len: G.lineLen(pts) }; }
  if (c === "more" && Mj.more[l.key]) { const m = Mj.more[l.key]; return { k: c, clip: m.kind, made: m, pts: m.pts, len: G.lineLen(m.pts) }; }
  return { k: "line", clip: "line", wait: w.st === "wait" && !Mj.pick[l.key], pts: [l.from.slice(0, 2), l.to.slice(0, 2)], len: l.gap };
}
// ציור ביד מתחבר למסלולים במקום הכי קרוב לקצוות שלו. מה שמעבר לזה לא נכנס
function laid() {
  const parts = Mj.parts.map(p => ({ ...p })), mids = Mj.links.map((l, i) => {
    const h = hop(l); if (!h || h.k !== "hand") return h && { ...h, from: l.from, to: l.to }; const s = Mj.hand[l.key].flat(), a = parts[i], b = parts[i + 1], fa = M.flat(a), fb = M.flat(b), qa = nearEnd(s[0], fa), qb = nearEnd(s.at(-1), fb), c = M.cutJoin(a, Math.max(qa.d, fa.len * .1), b, Math.min(qb.d, fb.len * .9));
    parts[i] = { ...a, clips: c.a }; parts[i + 1] = { ...b, clips: c.b }; const pts = [c.from, ...s, c.to].map(p => p.slice(0, 2)); return { ...h, pts, len: G.lineLen(pts), from: c.from, to: c.to };
  }); return { parts, mids };
}
const qlen = L => L.parts.reduce((s, p) => s + M.flat(p).len, 0) + L.mids.reduce((s, h, i) => s + (h ? h.len : Mj.links[i].gap), 0);
const penLink = () => Mj?.pen && Mj.links.find(l => l.key === Mj.pen);
function setPen(key) { Mj.pen = key; const l = penLink(); document.body.dataset.pen = l ? "pen" : ""; if (l) { S.map.dragPan.disable(); S.map.dragRotate.disable(); fit([[l.from, ...(Mj.hand[key] || []).flat(), l.to]], 17); } else { S.map.dragPan.enable(); S.map.dragRotate.enable(); } render(); }
const penAdd = pts => { const l = penLink(); if (l) qdo(() => { if (!Mj.hand[l.key]?.length) pts = facing(pts, l.from, l.to); Mj.hand = { ...Mj.hand, [l.key]: [...(Mj.hand[l.key] || []), pts] }; Mj.pick = { ...Mj.pick, [l.key]: "hand" }; }); };
// כל הדרכים שמחושבות, עם גובה ושיפוע. בסוף חוזרים לכאן
function moreWays(l) { const g = qsnap(), key = l.key, back = x => setMode("multi", { again: { ...g, ...x } }); setMode("connect", { title: "הדרך בין המסלולים", sub: `${km(l.gap)} בקו אווירי`, okl: "בחירה", from: l.from, to: l.to, back: () => back({}), done: c => back({ pick: { ...g.pick, [key]: "more" }, more: { ...g.more, [key]: c } }) }); }
modes.multi = { need: 1,
  enter(d) { const me = P().active, o = partners(), vis = o.filter(t => !t.hidden); Mj = { all: [me, ...o.map(t => t.id)], on: [me, ...(vis.length ? vis : o.slice(0, 1)).map(t => t.id)].slice(0, 8), order: null, pick: {}, hand: {}, more: {}, pen: null, inn: P().tracks.filter(t => t.id !== me && !t.hidden && !o.includes(t)), ways: new Map(), past: [], next: [] }; if (d?.again) { Object.assign(Mj, d.again); Mj.all = [...new Set([...Mj.all, ...Mj.on])]; } Mj.ask = !d?.again && Mj.all.length > 2; if (Mj.ask) Mj.on = [];   // יותר משני מסלולים: שואלים אילו, ולא מחברים את כולם
    S.hideEdit = Mj.all.length > 1; solve(); S.wide = () => fit(Mj.all.map(byId).filter(Boolean).map(t => M.flat(t).pts)); S.wide(); }, leave() { if (Mj.pen) { S.map.dragPan.enable(); S.map.dragRotate.enable(); document.body.dataset.pen = ""; } Mj = null; S.hideEdit = false; },
  html() {
    if (Mj.ask) return { head: head("אילו מסלולים לחבר?", "", { ok: "המשך", okDis: Mj.on.length < 2 }), body: `<p class="note" style="margin:0 0 6px">סמנו לפחות שניים, כאן או במפה.</p><div class="jm-l">${Mj.all.map(byId).filter(Boolean).map(t => { const on = Mj.on.includes(t.id); return `<div class="jr" style="--c:${t.color}"><button class="jt" data-act="tog" data-v="${t.id}" role="checkbox" aria-checked="${on}" aria-label="${esc(t.name)}"><i>${on ? "✓" : ""}</i><span><b>${esc(t.name)}</b><small>${km(M.flat(t).len)}</small></span></button></div>`; }).join("")}</div>` };
    if (penLink()) { const i = Mj.links.indexOf(penLink()); return { head: head("ציור הקטע ביד", km(laid().mids[i].len), { ok: Mj.links.length > 1 ? "סיום" : "חיבור", okDis: Mj.links.length < 2 && !Mj.hand[Mj.pen]?.length, extra: backFwd(Mj.past.length, Mj.next.length) }), body: penHtml(`ציירו מ־${n(i + 1)} אל ${n(i + 2)}`) }; }
    if (Mj.all.length < 2) return { head: head("חיבור מסלולים"), body: `<p>${Mj.inn.length ? `${Mj.inn.map(t => esc(t.name)).join(", ")}: כבר נמצא בתוך המסלול הפעיל, ואין מה לחבר.` : "צריך עוד מסלול אחד לפחות."}</p>${canAgain() ? `<button class="btn wide" data-act="again">${ic("join")}לשנות את החיבור האחרון</button>` : ""}<button class="primary" style="margin-top:8px" data-act="open">${ic("file")}פתיחת קובץ נוסף</button>` };
    const now = laid(), ps = now.parts, wait = Mj.links.some(l => hop(l)?.wait) || Mj.busy, off = Mj.all.filter(id => !Mj.on.includes(id)).map(byId).filter(Boolean), straight = Mj.links.some(l => hop(l)?.k === "line" && !hop(l).wait);
    const link = (l, i) => { const w = hop(l), q = l.gap > M.GAP && Mj.ways.get(l.key), b = (k, t, dis) => `<button class="chip" data-act="way" data-v="${i}" data-k="${k}" aria-pressed="${w.k === k && !w.wait}" ${dis ? "disabled" : ""}>${t}</button>`; return `<div class="jk">${!w ? "נפגשים" : `<div class="chips">${b("trail", q.st === "wait" ? `${spin} שבילים` : q.trail ? `שבילים · ${km(q.trail.len)}` : "אין כאן שביל", !q.trail)}${b("line", `קו ישר · ${km(l.gap)}`)}${b("hand", w.k === "hand" ? `ציור ביד · ${km(now.mids[i].len)}` : `${ic("pen")}לצייר ביד`)}${b("more", w.k === "more" ? `דרך אחרת · ${km(w.len)}` : "עוד דרכים")}</div>`}</div>`; };
    const row = (t, i, p) => { const L = M.flat(t).len, u = p ? M.flat(p).len : L; return `<div class="jr" style="--c:${t.color}"><button class="jt" data-act="tog" data-v="${t.id}" role="checkbox" aria-checked="${!!p}" aria-label="${esc(t.name)}"><i>${p ? i + 1 : ""}</i><span><b>${esc(t.name)}</b><small>${p && L - u > 25 ? `${n((u / 1000).toFixed(1))} מתוך ` : ""}${km(L)}</small></span></button>${p && i && ps.length > 1 ? `<button class="rb" data-act="up" data-v="${i}" aria-label="להקדים את ${esc(t.name)}">${ic("up1")}</button>` : ""}</div>`; };
    return { head: head("חיבור מסלולים", "", { ok: "חיבור", okDis: ps.length < 2 || !!wait, extra: backFwd(Mj.past.length, Mj.next.length) }), body: `<p class="note" style="margin:0 0 6px">${ps.length > 1 ? "הסוף של כל מסלול מתחבר להתחלה של הבא. נגיעה במסלול מוסיפה או מורידה אותו." : "סמנו עוד מסלול אחד לפחות."}</p><div class="jm-l">${ps.map((p, i) => (i ? link(Mj.links[i - 1], i - 1) : "") + row(byId(p.id), i, p)).join("")}</div>${off.length ? `<div class="jm-l" style="margin-top:8px">${off.map(t => row(t, 0, null)).join("")}</div>` : ""}
      ${Mj.inn.length ? `<p class="note">${Mj.inn.map(t => esc(t.name)).join(", ")}: כבר נמצא בתוך המסלול הפעיל.</p>` : ""}${straight ? `<p class="note">קו ישר לא עובר על שביל. בדקו במפה שאפשר לעבור שם.</p>` : ""}${ps.length > 1 ? `<div class="jsum"><span>ביחד <b>${km(qlen(now))}</b></span></div>` : ""}` };
  },
  draw() {
    if (Mj.ask) { overlay.forEach(m => m.remove()); overlay.length = 0; S.hideEdit = true; const L = Mj.all.map(byId).filter(Boolean); setSrc("trk", fc([])); setSrc("alts", fc([])); setSrc("spots", fc([])); setSrc("ghost", fc(L.flatMap(t => M.segments(t).map(s => ls(s, { c: t.color }))))); setSrc("draft", fc(L.filter(t => Mj.on.includes(t.id)).flatMap(t => M.segments(t).map(s => ls(s, { c: t.color })))));
      for (const t of L) { const f = M.flat(t), on = Mj.on.includes(t.id), el = document.createElement("div"); el.className = "jm"; el.style.setProperty("--c", t.color); el.textContent = on ? "✓" : ""; if (!on) el.style.opacity = ".6"; mark(G.pointAt(f.pts, f.cum, f.len / 2), el); } return; }
    if (Mj.all.length < 2) return; const now = laid(); overlay.forEach(m => m.remove()); overlay.length = 0; S.hideEdit = true; setSrc("trk", fc([]));
    setSrc("ghost", fc(Mj.all.map(byId).filter(Boolean).flatMap(t => M.segments(t).map(s => ls(s, { c: t.color }))))); setSrc("draft", fc(now.parts.length > 1 ? now.parts.flatMap(p => M.segments(p).map(s => ls(s, { c: byId(p.id).color }))) : []));
    setSrc("alts", fc(now.mids.filter(Boolean).map(w => ls(w.pts, { c: w.k === "line" ? "#b3195a" : "#111827", on: w.k !== "line", dash: w.k === "line" || w.clip === "terrain" }))));
    if (Mj.parts.length > 1) { setSrc("spots", fc([ptf(Mj.parts[0].clips[0].pts[0], { c: "#15803d" }), ptf(Mj.parts.at(-1).clips.at(-1).pts.at(-1), { c: "#b91c1c" })])); Mj.parts.forEach((p, i) => { const f = M.flat(p), el = document.createElement("div"); el.className = "jm"; el.style.setProperty("--c", byId(p.id).color); el.textContent = i + 1; mark(G.pointAt(f.pts, f.cum, f.len / 2), el); }); } else setSrc("spots", fc([]));
  },
  tap(ll) { const p = [ll.lng, ll.lat]; if (Mj.pen) { if (Date.now() - (Mj.stroke || 0) > 350) penAdd([p]); return; } const tol = mpp(ll.lat) * 26, h = Mj.all.map(byId).filter(Boolean).map(t => ({ t, d: G.nearestOn(p, M.flat(t).pts, M.flat(t).cum).dist })).sort((a, b) => a.d - b.d)[0]; if (h?.d <= tol) modes.multi.acts.tog({ dataset: { v: h.t.id } }); },
  zoomOut() { S.wide(); }, undo() { qback(Mj.past, Mj.next); }, redo() { qback(Mj.next, Mj.past); },
  acts: {
    way(e) { const l = Mj.links[+e.dataset.v], k = e.dataset.k; if (k === "hand") { if (Mj.hand[l.key]?.length && Mj.pick[l.key] !== "hand") qdo(() => { Mj.pick = { ...Mj.pick, [l.key]: k }; }); return setPen(l.key); } if (k === "more") return moreWays(l); qdo(() => { Mj.pick = { ...Mj.pick, [l.key]: k }; }); }, close() { Mj.pen ? setPen(null) : closeMode(); },
    tog(e) { const id = e.dataset.v, has = Mj.on.includes(id); if (!has && Mj.on.length >= 8) return toast("אפשר לחבר עד 8 מסלולים בבת אחת"); if (Mj.ask) { Mj.on = has ? Mj.on.filter(x => x !== id) : [...Mj.on, id]; return render(); } qdo(() => { Mj.on = has ? Mj.on.filter(x => x !== id) : [...Mj.on, id]; if (Mj.order) Mj.order = has ? Mj.order.filter(x => x !== id) : [...Mj.order, id]; }); },
    up(e) { const i = +e.dataset.v; qdo(() => { const o = Mj.parts.map(p => p.id); [o[i - 1], o[i]] = [o[i], o[i - 1]]; Mj.order = o; }); },
    again() { const g = JL.pick; S.h.undo(); save(); setMode("multi", { again: g }); },
    async ok() {
      if (Mj.ask) { if (Mj.on.length < 2) return; Mj.ask = false; solve(); render(); return fit(Mj.on.map(byId).filter(Boolean).map(t => M.flat(t).pts)); }
      if (Mj.pen) { const one = Mj.links.length === 1; setPen(null); if (!one) return modes.multi.zoomOut(); } const my = Mj; my.busy = true; render();
      const now = laid(), mid = await Promise.all(now.mids.map(async w => w && (w.made || M.mkClip(w.clip, await withElevation(w.pts, w.from, w.to).catch(() => w.pts.map(p => [p[0], p[1], null, null])))))); if (Mj !== my) return;
      const me = Mj.on.includes(P().active) ? P().active : Mj.parts[0].id, A = byId(me), L = Mj.parts.map(p => byId(p.id)), names = [...new Set(L.flatMap(t => t.name.split(" + ")))], pick = qsnap(), ids = new Set(L.map(t => t.id));
      const clips = now.parts.flatMap((p, i) => [...(mid[i - 1] ? [mid[i - 1]] : []), ...p.clips]), t = { ...M.setClips(A, clips), hidden: false, name: names.length > 2 ? `${names[0]} ועוד ${names.length - 1}` : names.join(" + "), srcs: [...new Set(L.flatMap(x => x.srcs || []))] }, p = withTrack(t);
      closeMode(); commit({ ...p, active: me, tracks: p.tracks.filter(x => x.id === me || !ids.has(x.id)) }, "חיבור מסלולים", { head: 0 }); JL = { top: S.h.past.at(-1), pick }; fit([M.flat(T()).pts]); toast(`${n(L.length)} מסלולים חוברו למסלול אחד`, { act: "ביטול", fn: undo, ms: 7000 });
    },
  },
};

const byId = id => P().tracks.find(t => t.id === id);
let JL = null; const canAgain = () => JL && S.h.past.at(-1) === JL.top;   // החיבור האחרון, כל עוד לא נערך אחריו דבר
// מסלול שכל כולו כבר בתוך הפעיל, או שהפעיל בתוכו, לא מוצע
const inside = B => SM.overlap(M.flat(B), M.flat(T())).share > .95, partners = () => T() ? P().tracks.filter(t => t.id !== P().active && !(inside(t) || SM.overlap(M.flat(T()), M.flat(t)).share > .95 || t.hidden && (t.used || SM.overlap(M.flat(t), M.flat(T())).share > .5))).sort((a, b) => a.hidden - b.hidden) : [];
// שתי נקודות שגוררים לאורך המסלולים. מה שמעבר להן מצויר חלש, כי הוא לא ייכנס
const along = (f, p, cur) => { const q = G.nearestOn(p, f.pts, f.cum); return G.passes(p, f.pts, f.cum, q.dist + 12).map(x => x.d).sort((a, b) => Math.abs(a - cur) - Math.abs(b - cur))[0] ?? q.d; };
function pieces(q, line) {
  setSrc("ghost", fc([[q.X, q.X0 || q.X], [q.Y, q.Y0 || q.Y]].flatMap(([t, c]) => M.segments(t).map(s => ls(s, { c: c.color }))))); setSrc("draft", fc([[q.a, q.X0 || q.X], [q.b, q.Y0 || q.Y]].flatMap(([cl, c]) => M.segments({ clips: cl }).map(s => ls(s, { c: c.color })))));
  setSrc("spots", fc([ptf(q.from, { c: "#15803d" }), ptf(q.to, { c: "#b91c1c" })])); if (line !== undefined) setSrc("alts", fc(line ? [ls([q.from, q.to], { c: "#b3195a", on: false, dash: true })] : []));
}
function pair(q, put, end, line) {
  S.hideEdit = true; setSrc("trk", fc([])); pieces(q, line); let cur = q;
  for (const [w, txt, f] of [["x", "מכאן", q.fx], ["y", "לכאן", q.fy]]) {
    const el = document.createElement("div"); el.className = "pinp " + w; el.innerHTML = `<b>${txt}</b>`; el.setAttribute("aria-label", w === "x" ? "הנקודה שממנה יוצאים" : "הנקודה שאליה מגיעים"); el.addEventListener("click", e => e.stopPropagation()); const m = mark(w === "x" ? q.from : q.to, el, { draggable: true, anchor: w === "x" ? "bottom" : "top", offset: [0, w === "x" ? -7 : 7] });
    m.on("drag", () => { const l = m.getLngLat(), d = along(f, [l.lng, l.lat], cur[w]); cur = { ...cur, ...M.cutJoin(q.X, w === "x" ? d : cur.x, q.Y, w === "y" ? d : cur.y) }; m.setLngLat((w === "x" ? cur.from : cur.to).slice(0, 2)); put(w, cur[w], cur); pieces(cur, line); }); m.on("dragend", () => end(w));
  }
}
// בחירת הדרך בין שתי נקודות על שני חלקים. אפשר להזיז את הנקודות גם כאן, והדרך מחושבת מחדש
function link(o, done) {
  const E = { X: o.X, Y: o.Y, fx: M.flat(o.X), fy: M.flat(o.Y) }, set = (x, y) => Object.assign(E, M.cutJoin(E.X, x, E.Y, y)); set(o.x, o.y);
  setMode("connect", { title: o.title, sub: `${km(E.gap)} בקו אווירי`, from: E.from, to: E.to, ends: E, prefer: "trail", done: c => { const w = P().waypoints; guard([...new Set([...M.locksIn(E.X, w, E.x + 5, E.fx.len + 1), ...M.locksIn(E.Y, w, -1, E.y - 5)])].filter(l => G.nearestOn(l.p, c.pts, G.cumLen(c.pts)).dist > 60), () => done(E, c)); } });
}

// ================= קיצור למרחק יעד =================
let X = null; const xCards = () => X.opts.map((o, i) => `<button class="opt" data-act="pick" data-v="${i}" aria-pressed="${i === X.on}"><h5>${o.title}</h5><span class="big">${km(o.len)}</span><span class="m">${o.note}</span></button>`).join("") || "<p>אין דרך לקצר לאורך הזה בלי לוותר על מקום ששמרתם במסלול.</p>";
modes.shorten = { need: 1,
  enter() { const L = M.flat(T()).len; X = { L, target: Math.round(L * .7 / 100) * 100, on: 0, extra: [] }; opts(); S.wide = () => fit([M.flat(T()).pts]); S.wide(); },
  html() { return { head: head("קיצור אורך המסלול", "", { ok: "קיצור", okDis: !X.opts[X.on] }), body: `<div style="display:flex;align-items:baseline;justify-content:space-between"><span class="st"><b id="x-t">${km(X.target)}</b></span><small class="note">מתוך ${km(X.L)}</small></div>${SM.messy(T()) ? `<button class="btn wide" data-act="dups" style="margin:6px 0">${ic("copy")}יש כאן קטעים כפולים. לנקות קודם</button>` : ""}<input type="range" id="x-r" aria-label="מרחק יעד" min="${Math.ceil(X.L * .1 / 100) * 100}" max="${Math.floor(X.L / 100) * 100}" step="100" value="${X.target}"><div class="cards">${xCards()}</div><button class="btn" style="width:100%;margin-top:6px" data-act="find" ${X.busy ? "disabled" : ""}>${X.busy ? spin + " בודק קיצורי דרך…" : ic("path") + "חיפוש קיצורי דרך בשבילים"}</button>${X.msg ? `<p class="note">${X.msg}</p>` : ""}${P().waypoints.some(w => w.lock) ? `<p class="note">המקומות ששמרתם נשארים במסלול.</p>` : ""}` }; },
  bind(B) { const r = B.querySelector("#x-r"); let raf = 0; r.oninput = () => { X.target = +r.value; B.querySelector("#x-t").innerHTML = km(X.target); if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!X) return; const id = X.opts[X.on]?.id; X.extra = []; X.msg = ""; opts(); X.on = Math.max(0, X.opts.findIndex(o => o.id === id)); B.querySelector(".cards").innerHTML = xCards(); $("ph").querySelector(".pillb").disabled = !X.opts[X.on]; modes.shorten.draw(); }); }; r.onchange = () => { X.extra = []; X.msg = ""; opts(); X.on = Math.min(X.on, Math.max(0, X.opts.length - 1)); render(); }; },
  draw() { const f = M.flat(T()), o = X.opts[X.on]; S.map.setPaintProperty("ghost-l", "line-opacity", 1); setSrc("ghost", fc(o ? o.cuts.flatMap(c => sub(f, ...c)).map(l => ls(l, { c: "#ffffff" })) : [])); setSrc("spots", fc(o ? o.cuts.flatMap(([a, b]) => [a > 1 ? ptf(G.pointAt(f.pts, f.cum, a), { c: "#b91c1c" }) : null, b < f.len - 1 ? ptf(G.pointAt(f.pts, f.cum, b), { c: "#15803d" }) : null].filter(Boolean)) : [])); setSrc("alts", fc(o?.line ? [ls(o.line, { c: COL.trail, on: true, dash: false })] : [])); },
  leave() { S.map.setPaintProperty("ghost-l", "line-opacity", .5); X = null; },
  acts: {
    pick(e) { X.on = +e.dataset.v; render(); }, dups() { setMode("dups"); },
    async find() { const my = X, f = M.flat(T()), lk = M.lockPos(T(), P().waypoints).map(x => x.d), pr = SM.shortcutPairs(f, X.target, lk); X.busy = true; X.msg = ""; render();
      const r = await Promise.all(pr.map(async p => { try { const q = (await trailRoutes([p.pa, p.pb], 0))[0], len = f.len - (p.b - p.a) + q.len; if (Math.abs(len - my.target) > f.len * .13 || SM.overlap(flatOf(q.line), f).share > .7) return null; return { id: "sc", title: "קיצור דרך בשביל", note: `${km(q.len)} במקום ${km(p.b - p.a)}`, cuts: [[p.a, p.b]], len, line: q.line, from: p.pa, to: p.pb }; } catch { return null; } }));
      if (X !== my) return; X.busy = false; X.extra = r.filter(Boolean).sort((a, b) => Math.abs(a.len - X.target) - Math.abs(b.len - X.target)); X.on = 0; X.msg = X.extra.length ? "" : "לא נמצא שביל שמקצר לאורך הזה. נסו יעד אחר."; opts(); render(); },
    async ok() { const t = T(), o = X.opts[X.on], f = M.flat(t); if (o.line) { const [a, b] = o.cuts[0], pts = await withElevation(o.line, G.pointAt(f.pts, f.cum, a), G.pointAt(f.pts, f.cum, b)); if (!X) return; commit(withTrack(M.replaceRange(t, a, b, M.mkClip("trail", pts))), "קיצור דרך", { msg: "המסלול קוצר" }); } else { let x = t; for (const c of o.cuts.slice().reverse()) x = M.removeRange(x, ...c); commit(withTrack(x), "קיצור אורך", { msg: `המסלול קוצר ל־${km(M.flat(x).len)}` }); } closeMode(); },
  },
};
const opts = () => { const f = M.flat(T()); X.opts = [...X.extra, ...SM.shorten(f, X.target, M.lockPos(T(), P().waypoints).map(x => x.d))]; };

// ================= ניקוי GPS =================
let W = null;
modes.clean = { need: 1,
  enter() { const t = T(), [a, b] = selR(), r = M.range(t.clips, a, b); W = { t, r, dr: findDrive(t), use: { spikes: true, rests: true, eles: true }, g: [] }; for (let i = r.i; i < r.j; i++) if (r.clips[i].kind === "rec") W.g.push({ i, ...SM.gpsIssues(r.clips[i].pts) }); W.c = k => W.g.reduce((s, x) => s + x[k].length, 0); },
  html() { const s = W.c("spikes"), r = W.c("rests"), e = W.c("eles"), x = W.g.reduce((q, g) => q + g.rests.reduce((a, b) => a + b.extra, 0), 0), any = (s && W.use.spikes) || (r && W.use.rests) || (e && W.use.eles);
    return { head: head("ניקוי הקלטה", s + r + e ? "מסומן על המפה" : "ההקלטה נקייה", s + r + e ? { ok: "ניקוי", okDis: !any } : {}), body: `<div class="tip" style="margin:0 0 6px">בהקלטה בשטח ה־GPS טועה לפעמים: הקו קופץ הצידה, או מסתובב במקום כשנחים, והמרחק והעלייה יוצאים גדולים מדי. כאן מוחקים את הטעויות האלה.</div>` + (W.dr ? `<button class="btn wide" data-act="drive" style="margin-bottom:6px">${ic("car")}נמצאה נסיעה ברכב · ${km(W.dr.cut)}</button>` : "") + (s + r + e ? sw("spikes", W.use.spikes && s, `קפיצות הצידה: ${n(s)}`, "נקודות שזינקו וחזרו ברגע", !s) + sw("rests", W.use.rests && r, `סיבובים בזמן מנוחה: ${n(r)}`, r ? `הוסיפו ${km(x)} שלא הלכתם` : "", !r) + sw("eles", W.use.eles && e, `קפיצות בגובה: ${n(e)}`, "", !e) + `<p class="note">ההקלטה המקורית נשמרת ואפשר לחזור אליה.</p>` : `<p class="note">לא נמצאו קפיצות, סיבובים במקום או גבהים שגויים${W.g.length ? "" : ". הבדיקה פועלת רק על קטעים מוקלטים"}.</p>`) }; },
  draw() { setSrc("spots", fc(W.g.flatMap(g => [...g.spikes.map(s => ptf(s.p, { c: "#dc2626" })), ...g.rests.map(s => ptf(s.p, { c: "#ea580c" }))]))); },
  leave() { W = null; }, sw: { spikes(v) { W.use.spikes = v; }, rests(v) { W.use.rests = v; }, eles(v) { W.use.eles = v; } },
  acts: { drive() { askDrive([W.t]); }, ok() { const on = new Set(W.g.filter(g => g.spikes.length + g.rests.length + g.eles.length).map(g => g.i)), cs = W.r.clips.map((c, i) => on.has(i) ? { ...M.mkClip("clean", SM.cleanGps(c.pts, W.use)), orig: [c] } : c), d = M.flat(W.t).len, x = M.setClips(W.t, cs); commit(withTrack(x), "ניקוי הקלטה", { msg: `ההקלטה נוקתה. המרחק השתנה ב־${km(Math.abs(d - M.flat(x).len))}` }); closeMode(); } },
};

// ================= השוואה =================
modes.compare = { need: 1,
  enter() { S.showOrig = true; const o = origLines(T()); if (o.length) fit([...o, M.flat(T()).pts]); },
  html() { const o = origLines(T()); if (!o.length) return { head: head("השוואה למקור"), body: `<p class="note">המסלול הזה שורטט כאן, ולכן אין קובץ מקורי להשוות אליו.</p>` };
    const a = stats(M.flat({ clips: orig(o) })), b = stats(M.flat(T())), d = (x, y, f) => { const v = y - x; return Math.abs(v) < 1 ? "ללא שינוי" : n((v > 0 ? "+" : "−") + f(Math.abs(v))); }, k = v => v < 1000 ? Math.round(v) + " m" : (v / 1000).toFixed(1) + " km";
    return { head: head("השוואה למקור", "הקו המקווקו הוא הקובץ המקורי"), body: `<table class="tbl"><tr><th></th><th>מקור</th><th>אחרי עריכה</th><th>הפרש</th></tr><tr><td>מרחק</td><td>${km(a.dist)}</td><td>${km(b.dist)}</td><td>${d(a.dist, b.dist, k).replace("km", "ק״מ").replace(" m", " מ׳")}</td></tr><tr><td>עלייה</td><td>${mt(a.up)}</td><td>${mt(b.up)}</td><td>${d(a.up, b.up, Math.round)}</td></tr><tr><td>ירידה</td><td>${mt(a.down)}</td><td>${mt(b.down)}</td><td>${d(a.down, b.down, Math.round)}</td></tr><tr><td>זמן</td><td>${hm(a.h)}</td><td>${hm(b.h)}</td><td></td></tr></table><div class="btns"><button class="btn" id="hold">${ic("eye")}החזיקו לראות את המקור</button><button class="btn" data-act="reset">${ic("restore")}שחזור המקור</button></div>` }; },
  bind(B) { const h = B.querySelector("#hold"); if (!h) return; const s = v => { S.hideEdit = v; for (const l of ["trk-c", "trk-l", "trk-d", "trk-a", "ends", "gap-l"]) S.map.setLayoutProperty(l, "visibility", v ? "none" : "visible"); S.map.setPaintProperty("orig-l", "line-dasharray", v ? [1, 0] : [1, 1.8]); }; h.onpointerdown = e => { h.setPointerCapture(e.pointerId); s(true); }; h.onpointerup = h.onpointercancel = h.onlostpointercapture = () => s(false); h.oncontextmenu = e => e.preventDefault(); h.onkeydown = e => { if (e.key === " ") s(true); }; h.onkeyup = () => s(false); },
  acts: { reset() { commit(withTrack({ ...T(), clips: orig(origLines(T())) }), "שחזור המקור", { msg: "המסלול חזר למקור", head: 0 }); closeMode(); } },
};
const OC = new WeakMap(), orig = l => { if (!OC.has(l[0])) OC.set(l[0], l.map(s => M.mkClip("rec", s))); const c = OC.get(l[0]); return c.length === l.length ? c : l.map(s => M.mkClip("rec", s)); };

// ================= פרטים =================
const OFF = new WeakMap(), offTrail = clips => { let q = OFF.get(clips); if (!q) { const ter = clips.filter(c => c.kind === "terrain" || c.est).map(c => c.pts); q = !ter.length ? Promise.resolve(0) : analyzeLines(ter, () => true).then(r => r.reports.reduce((s, x) => s + x.off - x.road, 0), () => { OFF.delete(clips); return -1; }); OFF.set(clips, q); q.then(v => q.v = v); } return q; };
let I = null;
modes.details = { need: 1,
  async enter() { const t = T(); I = { at: "07:00" }; const my = I, seg = M.segments(t); zonesOn(seg).then(z => { if (I === my) { I.z = z; render(); } }); poisOn(t).then(p => { if (I === my) { I.pois = p; render(); } });
    // כמה באמת עובר מחוץ לשביל: קו שתוכנן ב״שטח״ הולך ברובו על דרכים, ולכן מודדים ולא סופרים את כולו
    offTrail(t.clips).then(v => { if (I === my && v) { I.off = v; render(); } }); },
  leave() { I = null; },
  html() {
    const t = T(), f = M.flat(t), s = stats(f), e = eles(f), mv = t.clips.every(c => c.kind === "rec" || c.kind === "clean") ? G.movingHours(f.pts) : null; let mg = 0; for (let d = 0; d < f.len; d += Math.max(30, f.len / 500)) mg = Math.max(mg, Math.abs(G.gradeAt(f.cum, e, G.lowerIdx(f.cum, d))));
    const [hh, mm] = I.at.split(":").map(Number), st = new Date(); st.setHours(hh, mm, 0, 0); if (st < Date.now()) st.setDate(st.getDate() + 1); const fin = new Date(+st + s.h * 36e5), sun = G.sunTimes(st, f.pts[0][0], f.pts[0][1]).set, tm = d => n(d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })), late = fin > new Date(+sun - 30 * 6e4), so = SM.selfOverlap(f);
    const z = (m, cls, l) => m?.size ? `<div class="${cls}">${l} ${[...m].map(([k, v]) => `${esc(k)} (${km(v)})`).join(", ")}</div>` : "";
    const tile = (i, l, v) => `<div><small>${ic(i)}${l}</small><b>${v}</b></div>`, at = e => s.h * S.eff / e;
    return { head: head(esc(t.name), "פרטי המסלול"), body: `<div class="tiles">${tile("walk", "מרחק", km(s.dist))}${tile("climb", "עלייה", mt(s.up))}${tile("drop", "ירידה", mt(s.down))}${tile("peak", "נקודה גבוהה", s.max == null ? "—" : mt(s.max))}${tile("low", "נקודה נמוכה", s.min == null ? "—" : mt(s.min))}${tile("slope", "שיפוע מרבי", n(Math.round(mg) + "%"))}</div>
      ${z(I.z?.mil, "bad", "עובר בשטח אש:")}${I.off > 40 ? `<div class="warn">כ־${I.off < 1000 ? mt(Math.round(I.off / 10) * 10) : `${n((I.off / 1000).toFixed(1))} ק״מ`} מהמסלול עוברים בשטח פתוח, בלי שביל במפה. כדאי לבדוק את הקטע הזה לפני שיוצאים.</div>` : I.off === -1 ? `<div class="warn">חלק מהמסלול תוכנן בשטח, ואולי אין שם שביל. כדאי לבדוק לפני שיוצאים.</div>` : ""}
      <h4 style="margin-top:12px">קצב הליכה ממוצע במסלול הזה</h4><div class="seg two">${[[.75, "רגוע"], [1, "רגיל"], [1.25, "מהיר"]].map(([v, l]) => `<button data-act="pace" data-v="${v}" aria-pressed="${S.eff === v}"><b>${l}</b><small>${n((s.dist / 1000 / (at(v) || 1)).toFixed(1))} קמ״ש</small></button>`).join("")}</div>
      <div class="trip"><label><small>יציאה</small><b class="n">${I.at}</b><input type="time" id="i-at" value="${I.at}" aria-label="שעת יציאה"></label><div class="trl"><span>${ic("clock")}${hm(s.h)} שע׳</span></div><div><small>סיום</small><b>${tm(fin)}</b></div></div>
      <div class="${late ? "warn" : "tip"}">השקיעה ב־${tm(sun)}. ${late ? "הסיום קרוב לחושך או אחריו." : `יישארו ${hm((sun - fin) / 36e5)} שעות אור.`} בלי זמן להפסקות.</div>
      <button class="lnk" data-act="mypace"><span>הקצב האישי שלי: ${n(S.kmh.toFixed(1))} קמ״ש במישור. שינוי</span></button>${mv ? `<p class="note">בהקלטה עצמה זמן התנועה היה ${hm(mv)} שעות, בלי עצירות.</p>` : ""}${so > .08 ? `<p class="note">${n(Math.round(so * 200 > 100 ? 100 : so * 200) + "%")} מהדרך הולכים פעמיים, הלוך וחזור.</p>` : ""}
      ${z(I.z?.nr, "tip", "בתוך שמורות:")}${I.pois?.length ? `<h4 style="margin-top:12px">בדרך</h4><ul class="list">${I.pois.map((p, i) => `<li><button data-act="go" data-v="${i}"><b>${esc(p.name)}</b><small>ק״מ ${n((p.d / 1000).toFixed(1))}</small></button><button class="rb" data-act="must" data-v="${i}" aria-label="לשמור את ${esc(p.name)} במסלול">${ic("lock")}</button></li>`).join("")}</ul>` : ""}${T()?.srcs?.some(k => P().sources[k]?.segs?.every(g => g.every(p => p[2] == null))) ? `<p class="note">בקובץ לא היו גבהים, ולכן הם מהמפה הטופוגרפית.</p>` : ""}${I.z?.mil?.size || I.z?.nr?.size ? `<p class="note">שמורות ושטחי אש מ־OpenStreetMap, לא מידע רשמי.</p>` : ""}` };
  },
  bind(B) { B.querySelector("#i-at").onchange = e => { if (e.target.value) { I.at = e.target.value; render(); } }; },
  acts: { pace(e) { S.eff = +e.dataset.v; localStorage.setItem("tf_pace", S.eff); render(); }, mypace() { setMode("menu", { tab: "s" }); }, go(e) { const p = I.pois[+e.dataset.v]; S.map.easeTo({ center: p.p, zoom: 15, offset: [0, -innerHeight * .2] }); }, must(e) { const p = I.pois[+e.dataset.v]; if (P().waypoints.some(w => G.hav(w.p, p.p) < 30)) return toast("הנקודה כבר מסומנת"); commit({ ...P(), waypoints: [...P().waypoints, { id: M.uid(), p: [...p.p, null], name: p.name, desc: "", lock: true }] }, "שמירת מקום במסלול", { msg: `${esc(p.name)} נשמר. נזהיר לפני שעריכה מוציאה אותו מהמסלול` }); } },
};
async function poisOn(t) { const fcx = await loadData("pois").catch(() => null); if (!fcx) return []; const f = M.flat(t), b = G.bbox(f.pts, 200), o = []; for (const x of fcx.features) { const p = x.geometry.coordinates; if (!x.properties.name || p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue; const q = G.nearestOn(p, f.pts, f.cum); if (q.dist < 130) o.push({ p, name: x.properties.name, d: q.d }); } return o.sort((a, c) => a.d - c.d).slice(0, 30); }

// ================= שיתוף והורדה =================
let E = null; const clean = s => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "מסלול";
// מה משתפים: קודם מה שעובדים עליו עכשיו. אם מסומן קטע, הוא ראשון, כי את המרחק שלו רואים ליד הכפתור
function shareOpts(sel) {
  const t = T(), ed = changed(t), o = [], vis = P().tracks.filter(x => !x.hidden), base = t.name.replace(/ \((מעודכן|מקור)\)$/, "");
  if (sel) o.push({ k: "sel", l: "הקטע שסימנתם", name: `${base}, קטע`, v: [M.keepRange(t, ...sel)] });
  o.push({ k: "cur", l: esc(t.name), tag: ed ? "מעודכן" : "", name: ed ? `${base} (מעודכן)` : t.name, v: [t] });
  if (ed) { const ids = new Set(t.srcs), L = Object.entries(P().sources).filter(([id]) => ids.has(id)).map(([, x]) => x), v = L.map(x => M.mkTrack(x.name || base, x.segs.filter(g => g.length > 1).map(g => M.mkClip("rec", g)), t.color)).filter(x => x.clips.length); if (v.length) o.push({ k: "orig", l: "המסלול המקורי, בלי השינויים", name: `${v.length === 1 ? v[0].name : base} (מקור)`, v }); }
  if (vis.length > 1) o.push({ k: "all", l: `כל המסלולים במפה · ${n(vis.length)}`, name: P().name || t.name, v: vis });
  return o;
}
const pickd = () => E.o.find(x => x.k === E.k), isOwn = v => v.some(t => { const q = offTrail(t.clips); return q.v == null ? t.clips.some(c => c.kind === "terrain" || c.est) : q.v < 0 || q.v > 40; });
// תצוגה מקדימה של תמונת השיתוף. נבנית ברקע, וכשהיא מוכנה הכפתור נדלק ונשלח מיד
const cardUi = () => `<button class="cardp" data-act="big" aria-label="הגדלת התמונה"><span>${spin} מכין תמונה…</span></button><div class="btns"><button class="primary" data-act="cshare" disabled>${ic("share")}שיתוף התמונה</button><button class="btn" data-act="csave" style="flex:.55" disabled>${ic("down")}הורדה</button></div>`;
function cardFill(c) { const b = $("pb").querySelector(".cardp"); if (!b || !c) return; if (c.url && b.dataset.u !== c.url) { b.dataset.u = c.url; b.innerHTML = `<img src="${c.url}" alt="תמונת השיתוף">`; } else if (c.err) b.innerHTML = "<span>התמונה לא נוצרה. נסו שוב</span>"; $("pb").querySelectorAll("[data-act=cshare],[data-act=csave]").forEach(x => x.disabled = !c.url); }
let cardQ = Promise.resolve(); const cardJob = (alive, make) => { const c = {}; cardQ = cardQ.then(async () => { if (!alive()) return; try { Object.assign(c, await make()); if (!alive()) return; c.url = URL.createObjectURL(c.blob); } catch (e) { console.warn("card", e); c.err = true; } cardFill(alive() && c); }); return c; };
const cardFree = l => { for (const c of l) if (c?.url) setTimeout(() => URL.revokeObjectURL(c.url), 60000); };
async function cardSend(c, name) {
  const f = new File([c.blob], `${clean(name)}.jpg`, { type: "image/jpeg" }); let can = false; try { can = !!navigator.canShare?.({ files: [f] }); } catch {}
  if (can) try { await navigator.share({ files: [f], text: c.text }); return true; } catch (e) { if (e.name === "AbortError") return; }
  download(f); const ok = await navigator.clipboard?.writeText(c.text).then(() => true, () => false); toast(ok ? "התמונה ירדה למכשיר, והטקסט הועתק להדבקה" : "התמונה ירדה למכשיר", { ms: 6000 }); return true;
}
function cardBig(c) { if (!c?.url) return; const d = document.createElement("div"); d.className = "cardbig"; d.setAttribute("role", "dialog"); d.innerHTML = `<img src="${c.url}" alt="תמונת השיתוף בגדול"><button class="rb" aria-label="סגירה">${ic("x")}</button>`; const end = () => { d.remove(); removeEventListener("keydown", k, true); }, k = e => { if (e.key === "Escape") { e.stopPropagation(); end(); } }; d.onclick = end; addEventListener("keydown", k, true); document.body.append(d); d.querySelector("button").focus(); }
const bare = s => s.replace(/ \((מעודכן|מקור)\)$/, "").trim() || "מסלול";
function exportCard() { const my = E, o = pickd(), nm = bare(o.name), k = o.k + "|" + nm; my.last = k; if (my.cards[k]) return cardFill(my.cards[k]); my.cards[k] = cardJob(() => E === my && S.mode === "export" && my.last === k, () => trackCard(o.v, nm, { wps: my.wps && o.k !== "orig" ? wpsFor(o.v) : [] })); }
const F_MIME = { gpx: "application/gpx+xml", kml: "application/vnd.google-earth.kml+xml", geojson: "application/geo+json" }, canFile = (nm, type) => { try { return !!navigator.canShare?.({ files: [new File(["1"], nm, { type })] }); } catch { return false; } };
// ציור של קובץ, עם הצורה האמיתית של המסלול
function fileArt(v, X) {
  const L = v.map(t => [t.color, M.segments(t)]), b = G.bbox(L.flatMap(x => x[1]).flat()), kx = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), w = (b[2] - b[0]) * kx || 1e-6, h = b[3] - b[1] || 1e-6, k = Math.min(72 / w, 58 / h), X0 = 50 - w * k / 2, Y0 = 52 + h * k / 2;
  const d = l => { const s = Math.max(1, Math.floor(l.length / 160)); return "M" + l.filter((_, i) => i % s === 0 || i === l.length - 1).map(p => `${(X0 + (p[0] - b[0]) * kx * k).toFixed(1)} ${(Y0 - (p[1] - b[1]) * k).toFixed(1)}`).join("L"); };
  return `<svg viewBox="0 0 100 126"><path d="M8 0h66l26 26v92a8 8 0 0 1-8 8H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" fill="#fff"/><path d="M74 0v18a8 8 0 0 0 8 8h18Z" fill="#dfe5e3"/>${L.map(([c, s]) => s.filter(l => l.length > 1).map(l => `<path d="${d(l)}" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`).join("")).join("")}<rect x="14" y="89" width="72" height="19" rx="6" fill="var(--accent)"/><text x="50" y="103" text-anchor="middle" font-size="12.5" font-weight="700" fill="#fff">${X}</text></svg>`;
}
modes.export = { need: 1,
  enter() { const sel = partial() ? selR() : null; E = { more: false, cards: {}, fmt: "gpx", times: true, wps: P().waypoints.length > 0, o: shareOpts(sel) }; E.k = E.o[0].k; const my = E; Promise.all(E.o.flatMap(x => x.v).map(t => offTrail(t.clips))).then(v => { if (E === my && S.mode === "export" && v.some(Boolean)) render(); }); },
  html() {
    const c = pickd(), v = c.v, segs = v.map(M.segments), hasT = segs.some(s => s.some(q => q.some(p => p[3] != null))), okT = segs.every(F.timesOk), g = v.reduce((s, t) => s + M.flat(t).gaps.length, 0), X = E.fmt === "geojson" ? "GeoJSON" : E.fmt.toUpperCase(), off = x => `style="visibility:${x ? "visible" : "hidden"}" ${x ? "" : "inert"}`;
    const note = g ? `יש ${g === 1 ? "פער אחד" : `${n(g)} פערים`} במסלול, ובאפליקציות אחרות הקו יופיע קטוע.` : isOwn(v) && v.every(t => offTrail(t.clips).v != null) ? "חלק מהקו תוכנן בשטח ולא נבדק. זה ייכתב גם בקובץ." : "";
    const go = (act, can, cls, dis) => `<button class="${cls}" data-act="${act}" ${dis}>${ic(can ? "share" : "down")}${can ? "שליחה" : "הורדה"}</button>`;
    return { head: E.more ? head("שם, סוג קובץ והורדה").replace(ic("x"), ic("right")).replace("סגירה", "חזרה") : head("שיתוף", E.o.length > 1 ? "" : esc(bare(c.name))), body: `<div class="duo"><div ${E.more ? "inert" : ""}>
      ${E.o.length > 1 ? `<div class="shp" role="radiogroup" aria-label="מה לשתף">${E.o.map(x => `<button role="radio" data-act="what" data-v="${x.k}" aria-checked="${x.k === E.k}"><i></i><span>${x.l}</span>${x.tag ? `<em>${x.tag}</em>` : ""}<b>${km(x.v.reduce((s, t) => s + M.flat(t).len, 0))}</b></button>`).join("")}</div>` : ""}
      <div class="give"><section><button class="cardp" data-act="big" aria-label="הגדלת התמונה"><span>${spin}</span></button><h3>תמונה</h3><p>מפה ונתונים, לראות בוואטסאפ</p>${go("cshare", canFile("a.jpg", "image/jpeg"), "primary", "disabled")}</section>
      <section><div class="filep" aria-hidden="true">${fileArt(v, X)}</div><h3>קובץ מסלול</h3><p>לפתוח ולנווט באפליקציית מפות</p>${go("share", canFile("a." + E.fmt, F_MIME[E.fmt]), "primary soft", "")}</section></div>
      ${note ? `<div class="warn">${note}</div>` : ""}<button class="morer" data-act="more"><span>שינוי שם, סוג קובץ והורדה</span>${ic("left")}</button></div>
      <div class="opts" ${E.more ? "" : "inert"}><input class="inp" id="e-n" value="${esc(c.name)}" maxlength="80" enterkeyhint="done" aria-label="שם">
      <div><h4>סוג הקובץ</h4><div class="seg">${[["gpx", "GPX"], ["kml", "KML"], ["geojson", "GeoJSON"]].map(([k, l]) => `<button data-act="fmt" data-v="${k}" aria-pressed="${E.fmt === k}">${l}</button>`).join("")}</div></div>
      ${hasT || P().waypoints.length ? `<div>${P().waypoints.length ? `<div ${off(E.more && E.k !== "orig" && wpsFor(v).length)}>${sw("wps", E.wps, "כולל נקודות מסומנות")}</div>` : ""}${hasT ? `<div ${off(E.more && E.fmt === "gpx")}>${sw("times", E.times && okT, "זמני ההקלטה", okT ? "כבו אם לא רוצים לשתף מתי הלכתם" : "הוסרו: אחרי שינוי הסדר או הוספת קטעים הם כבר לא רציפים", !okT)}</div>` : ""}</div>` : ""}
      <div class="btns"><button class="btn" data-act="csave" disabled>${ic("down")}הורדת התמונה</button><button class="btn" data-act="save">${ic("down")}הורדת הקובץ</button></div></div></div>` };
  },
  bind(B) { const i = B.querySelector("#e-n"); i.oninput = e => pickd().name = e.target.value; i.onchange = () => { render(); }; exportCard(); }, leave() { cardFree(Object.values(E?.cards || {})); }, sw: { wps(v) { E.wps = v; }, times(v) { E.times = v; } },
  acts: {
    close() { if (!E.more) return closeMode(); E.more = false; render(); }, more() { E.more = true; render(); }, big() { cardBig(E.cards[E.last]); }, async cshare() { const c = E.cards[E.last]; if (await cardSend(c, bare(pickd().name))) done(); }, csave() { download(new File([E.cards[E.last].blob], `${clean(bare(pickd().name))}.jpg`, { type: "image/jpeg" })); toast("התמונה ירדה למכשיר"); },
    what(e) { E.k = e.dataset.v; render(); }, fmt(e) { E.fmt = e.dataset.v; render(); }, save() { const f = makeFile(); download(f); done(); toast(`הקובץ ${esc(f.name)} ירד למכשיר`); }, share() { send(makeFile()); },
  },
};
async function send(f) {
      let can = false; try { can = !!navigator.canShare?.({ files: [f] }); } catch {}
      if (can) try { await navigator.share({ files: [f], title: pickd().name }); return done(); } catch (e) { if (e.name === "AbortError") return; }
      download(f); done(); setMode("sent", { f });
}
let Z = null; modes.sent = { enter(d) { Z = d; }, html: () => ({ head: head("הקובץ ירד למכשיר"), body: `<div class="tip">הדפדפן הזה לא מאפשר לשלוח קובצי ${esc(Z.f.name.split(".").pop().toUpperCase())} ישירות לאפליקציה אחרת, לכן שמרנו אותו במכשיר.</div><p style="font-size:14px;line-height:1.6">בוואטסאפ: פותחים שיחה, לוחצים על צירוף, בוחרים <b>מסמך</b> ואז את <b dir="auto">${esc(Z.f.name)}</b> מתיקיית ההורדות.</p><div class="btns"><a class="btn" href="https://wa.me/" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">פתיחת וואטסאפ</a><button class="btn" data-act="again">${ic("down")}הורדה שוב</button></div>` }), acts: { again() { download(Z.f); } } };
// כשמשתפים חלק מהפרויקט, הקובץ מקבל רק את הנקודות שלידו
const wpsFor = v => E.k !== "sel" && (P().tracks.length < 2 || v.length === P().tracks.length) ? P().waypoints : P().waypoints.filter(w => v.some(t => { const f = M.flat(t); return G.nearestOn(w.p, f.pts, f.cum).dist < 500; }));
export function makeFile() {
  const c = pickd(), v = c.v, name = c.name.trim() || "מסלול", d = { name, desc: isOwn(v) ? "כולל קטע תכנון מחושב מחוץ לשביל, שלא אומת בשטח." : "", tracks: v.map(t => ({ name: v.length > 1 ? t.name : name, segs: M.segments(t) })), waypoints: E.wps && E.k !== "orig" ? wpsFor(v) : [], times: E.times ? "auto" : false };
  const [txt, mime] = E.fmt === "kml" ? [F.toKml(d), "application/vnd.google-earth.kml+xml"] : E.fmt === "geojson" ? [F.toGeoJson(d), "application/geo+json"] : [F.toGpx(d), "application/gpx+xml"];
  return new File([txt], `${clean(name)}.${E.fmt}`, { type: mime });
}
function download(f) { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
function done() { DB.addVersion(P(), "שותף: " + (E ? pickd().name : ""), false).catch(() => {}); if (S.mode === "export") closeMode(); }

// ================= מסלול, נקודה, פרויקטים =================
let Y = null;
// לוח צבעים: גוררים אצבע, הקו על המפה מתחלף תוך כדי, וההרמה קובעת. צעד ביטול אחד לכל גרירה
let palOn = false; const PW = 72, PH = 28, hslAt = (x, y) => { const h = x * 360, s = .82, l = .8 - y * .58, a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); };
function palette(box, t) {
  const cv = box.querySelector("canvas"), dot = box.querySelector("i"), g = cv.getContext("2d"); let best = [1e9, 0, 0]; const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), T0 = rgb(t.color);
  for (let x = 0; x < PW; x++) for (let y = 0; y < PH; y++) { const c = hslAt(x / (PW - 1), y / (PH - 1)); g.fillStyle = c; g.fillRect(x, y, 1, 1); const d = rgb(c).reduce((q, v, i) => q + (v - T0[i]) ** 2, 0); if (d < best[0]) best = [d, x / (PW - 1), y / (PH - 1)]; }
  let [, u, v] = best, on = false; const put = c => { dot.style.left = u * 100 + "%"; dot.style.top = v * 100 + "%"; dot.style.setProperty("--c", c); }; put(t.color);
  const live = () => { const c = hslAt(u, v); put(c); S.paint = { id: t.id, c }; const r = $("pb").querySelector(".rain"); r.style.setProperty("--c", c); r.classList.add("own"); setOp(); return c; }, done = () => { const c = S.paint?.c; S.paint = null; if (c && T()?.id === t.id) commit(withTrack({ ...T(), color: c }), "שינוי צבע"); };
  const at = e => { const r = cv.getBoundingClientRect(); u = G.clamp((e.clientX - r.left) / r.width, 0, 1); v = G.clamp((e.clientY - r.top) / r.height, 0, 1); live(); };
  box.onpointerdown = e => { on = true; box.setPointerCapture(e.pointerId); dot.classList.add("up"); at(e); }; box.onpointermove = e => on && at(e); box.onpointerup = () => { if (!on) return; on = false; dot.classList.remove("up"); done(); }; box.onpointercancel = () => { on = false; dot.classList.remove("up"); S.paint = null; render(); };
  box.onkeydown = e => { const k = { ArrowRight: [.02, 0], ArrowLeft: [-.02, 0], ArrowUp: [0, -.06], ArrowDown: [0, .06] }[e.key]; if (!k) return; e.preventDefault(); u = G.clamp(u + k[0], 0, 1); v = G.clamp(v + k[1], 0, 1); live(); }; box.onblur = () => { if (!on && S.paint) done(); };
}
// d: אם נבחרה גם נקודת התחלה, המעגל נסגר ומתחיל ממנה, בפעולה אחת
export function closeLoop(d) {
  const t = T(), f = M.flat(t), s = f.pts[0], e = f.pts.at(-1), gap = M.openBy(t);
  if (gap <= 60 && f.len > 300) { closeMode(); const x = M.setClips(t, [...t.clips, M.mkClip("line", [e, s].map(p => [p[0], p[1], p[2], null]))]); return commit(withTrack(d ? M.rotateStart(x, d) : x), "הפיכה למעגלי", { head: 0, msg: `המעגל נסגר בקו ישר של ${km(gap)}` }); }   // רווח קטן נסגר מיד, בלי לשאול
  setMode("connect", { title: "הפיכה למסלול מעגלי", sub: "איך חוזרים להתחלה?", from: e, to: s, over: f, others: [{ title: "חזרה באותה דרך", pts: f.gaps.length ? null : f.pts.slice().reverse().map(p => [p[0], p[1], p[2], null]), kind: "other", color: t.color }].filter(o => o.pts && SM.dedupe(t).saved < 300), done: c => { const x = M.setClips(t, [...t.clips, c]); commit(withTrack(d ? M.rotateStart(x, d) : x), "הפיכה למעגלי", { head: 0, msg: d ? "המסלול מעגלי, ומתחיל בנקודה שבחרתם" : "המסלול מעגלי" }); } });
}
// ניקוי כפילויות: אותו קטע שנכנס למסלול יותר מפעם אחת. כל מקום נשאר, רק החזרות יורדות
modes.dups = { need: 1,
  enter() { fit([M.flat(T()).pts]); }, line: () => M.flat({ clips: SM.dedupe(T()).clips }),
  html() {
    const t = T(), q = SM.dedupe(t), a = M.flat(t), b = M.flat({ clips: q.clips }), lost = M.isLoop(t) && !M.isLoop({ clips: q.clips }), some = q.saved > 50;
    return { head: head("ניקוי כפילויות", "", { ok: "ניקוי", okDis: !some }), body: some ? `<div class="bfaf"><div><small>עכשיו</small><b>${km(a.len)}</b></div>${ic("left")}<div><small>אחרי הניקוי</small><b>${km(b.len)}</b></div></div><p class="note">${km(q.saved)} עוברים שוב באותה דרך. רק החזרות יורדות, וכל מקום במסלול נשאר.</p>${lost ? `<div class="warn">אם אתם באמת חוזרים באותה דרך, אל תנקו: יישאר רק הכיוון הלוך.</div>` : ""}` : `<p>אין במסלול הזה קטעים שחוזרים.</p>` };
  },
  acts: { ok() { const t = T(), q = SM.dedupe(t); closeMode(); commit(withTrack(M.setClips(t, q.clips)), "ניקוי כפילויות", { head: 0, msg: `ירדו ${km(q.saved)} כפולים` }); } },
};
// כל המסלולים יחד
modes.tracks = { need: 1,
  html() {
    const L = P().tracks, on = L.filter(t => !t.hidden).length;
    return { head: head("כל המסלולים", `${n(on)} מתוך ${n(L.length)} על המפה`), body: `<div class="btns" style="margin-top:0"><button class="btn" data-act="${on ? "hide" : "show"}">${ic("eye")}${on ? "להסתיר הכול" : "להציג הכול"}</button><button class="btn red" data-act="wipe">${ic("del")}למחוק הכול</button></div><ul class="list alltr">${L.map(t => `<li><button data-act="go" data-v="${t.id}" aria-pressed="${t.id === P().active}"><i style="--c:${t.color}"></i><span><b>${esc(t.name)}</b><small><bdi>${km(M.flat(t).len)}</bdi></small></span></button><input type="checkbox" class="sw" data-v="${t.id}" ${t.hidden ? "" : "checked"} aria-label="${esc(t.name)} על המפה"><button class="rb" data-act="rm" data-v="${t.id}" aria-label="מחיקת ${esc(t.name)}">${ic("del")}</button></li>`).join("")}</ul>` };
  },
  bind(B) { B.querySelectorAll(".sw").forEach(x => { x.onchange = () => { quiet({ ...P(), tracks: P().tracks.map(t => t.id === x.dataset.v ? { ...t, hidden: !x.checked } : t) }); render(); }; }); },
  acts: {
    hide() { quiet({ ...P(), tracks: P().tracks.map(t => ({ ...t, hidden: true })) }); render(); }, show() { quiet({ ...P(), tracks: P().tracks.map(t => ({ ...t, hidden: false })) }); render(); fit(P().tracks.map(t => M.flat(t).pts)); },
    wipe() { const k = P().tracks.length; closeMode(); commit({ ...P(), tracks: [], active: null }, "מחיקת כל המסלולים", { head: 0, msg: `${n(k)} מסלולים נמחקו` }); },
    rm(e) { const t = byId(e.dataset.v), last = P().tracks.length < 2; if (last) closeMode(); commit(dropTrack(t.id), "מחיקת מסלול", { head: 0, msg: `${esc(t.name)} נמחק` }); },
    go(e) { const t = byId(e.dataset.v); if (t.hidden) quiet(withTrack({ ...t, hidden: false })); closeMode(); activate(t.id); fit([M.flat(t).pts]); },
  },
};
// נקודת ההתחלה של מסלול מעגלי: נוגעים בו, ומספרי הקילומטרים מסתדרים מחדש עוד לפני שמאשרים
let Bg = null; const zSet = (d, c = []) => { if (Bg.d === d) return; Bg.past.push(Bg.d); Bg.next = []; Bg.d = d; Bg.c = c; }, zGo = (a, b) => { if (!a.length) return; b.push(Bg.d); Bg.d = a.pop(); Bg.c = []; render(); };
modes.start = { need: 1,
  enter(o = {}) { Bg = { d: inner(T(), o.d) ? o.d : null, c: [], past: [], next: [] }; S.sel = S.pick = null; if (Bg.d == null) fit([M.flat(T()).pts]); }, leave() { Bg = null; }, from: () => Bg?.d || 0, open: () => !M.isLoop(T()),
  html() {
    const t = T(), f = M.flat(t), lp = M.isLoop(t), has = inner(t, Bg.d), a = f.pts[0], b = f.pts.at(-1), dis = has ? "" : "disabled";
    return { head: head("התחלה מכאן", "", { ok: lp ? "להתחיל כאן" : "", okDis: !has, extra: backFwd(Bg.past.length, Bg.next.length) }), body: `<div class="tip"><span>${Bg.d == null ? "געו במסלול, במקום שבו רוצים להתחיל." : "אפשר לגרור את הסימון, או לגעת במקום אחר."}</span></div>${Bg.c.length > 1 ? `<button class="chip" style="margin-top:8px" data-act="next">המסלול עובר כאן פעמיים. לבחור את המעבר השני</button>` : ""}
      ${lp ? `<p class="note">האורך וכיוון ההליכה לא משתנים.</p>` : `<p class="note">המסלול לא מעגלי: בין הסוף להתחלה יש ${km(G.hav(a, b))}. איך להתחיל מהנקודה?</p><div class="btns"><button class="btn" data-act="cut" ${dis}>${ic("trim")}<span>${has ? `להוריד ${km(Bg.d)} שלפניה` : "להוריד את מה שלפניה"}</span></button><button class="btn" data-act="close2" ${dis}>${ic("loop")}לסגור למעגל</button></div>`}` };
  },
  draw() { overlay.forEach(m => m.remove()); overlay.length = 0; if (Bg.d == null) return setSrc("spots", fc([])); const f = M.flat(T()), p = G.pointAt(f.pts, f.cum, Bg.d), el = document.createElement("div"), dot = q => setSrc("spots", fc([ptf(q, { c: "#15803d" })])); dot(p); el.className = "pinp x"; el.innerHTML = "<b>מתחילים כאן</b>"; const m = mark(p, el, { anchor: "bottom", offset: [0, -8], draggable: true }), d0 = Bg.d; let d = d0;
    m.on("drag", () => { const l = m.getLngLat(), q = [l.lng, l.lat], w = Math.max(300, f.len * .06); let x = G.nearestOn(q, f.pts, f.cum, d - w, d + w); const all = G.nearestOn(q, f.pts, f.cum); if (all.dist * 3 + 60 < x.dist) x = all; d = x.d; const c = G.pointAt(f.pts, f.cum, d); m.setLngLat([c[0], c[1]]); Bg.d = d; dot(c); drawKm(); }); m.on("dragend", () => { Bg.d = d0; zSet(d); render(); }); },
  tap(ll) { const p = [ll.lng, ll.lat], f = M.flat(T()), c = G.passes(p, f.pts, f.cum, mpp(p[1]) * 30).map(x => x.d); if (!c.length) return toast("געו במסלול עצמו", { ms: 2200 }); zSet(c[0], c); render(); },
  undo() { zGo(Bg.past, Bg.next); }, redo() { zGo(Bg.next, Bg.past); },
  acts: { next() { const c = Bg.c, i = (c.indexOf(Bg.d) + 1) % c.length; zSet(c[i], c); render(); }, ok() { const d = Bg.d; closeMode(); startAt(d); }, close2() { closeLoop(Bg.d); }, cut() { const t = T(), d = Bg.d, L = M.flat(t).len; closeMode(); guard(M.locksIn(t, P().waypoints, -1, d), () => commit(withTrack(M.keepRange(t, d, L)), "התחלה מכאן", { head: 0, msg: `המסלול מתחיל כאן. ירדו ${km(d)}` })); } },
};
modes.track = { need: 1,
  enter() { palOn = false; }, leave() { S.paint = null; }, html() { const t = T(), own = !M.COLORS.includes(t.color), o = Math.round((t.op ?? 1) * 100); return { head: head("המסלול", `${km(M.flat(t).len)}`), body: `<input class="inp" id="t-n" value="${esc(t.name)}" maxlength="80" aria-label="שם המסלול" enterkeyhint="done"><div class="sw-c">${M.COLORS.map(c => `<button data-act="col" data-v="${c}" style="--c:${c}" aria-pressed="${c === t.color}" aria-label="צבע"></button>`).join("")}<button class="rain ${own ? "own" : ""}" data-act="pal" style="--c:${t.color}" aria-pressed="${own}" aria-expanded="${palOn}" aria-label="בחירת כל צבע"></button></div>${palOn ? `<div class="pal" tabindex="0" role="application" aria-label="לוח צבעים. גוררים, או משתמשים בחצים"><canvas width="${PW}" height="${PH}"></canvas><i></i></div>` : ""}${sw("vis", !t.hidden, "מוצג על המפה")}<label class="str" ${t.hidden ? "inert" : ""}><span>נראות על המפה</span><input type="range" id="t-op" min="10" max="100" step="1" value="${o}" style="--c:${t.color}" aria-label="נראות המסלול על המפה"><b class="n">${o}%</b></label><div class="btns"><button class="btn" data-act="dup">${ic("copy")}שכפול</button><button class="btn" data-act="fit">${ic("eye")}מיקוד</button><button class="btn red" data-act="rm">${ic("del")}מחיקה</button></div>` }; },
  bind(B) { B.querySelector("#t-n").onchange = e => { const v = e.target.value.trim(); if (v) commit(withTrack({ ...T(), name: v }), "שינוי שם"); }; const r = B.querySelector("#t-op"); r.oninput = () => { setOp({ on: r.value / 100 }); r.nextElementSibling.textContent = r.value + "%"; }; const p = B.querySelector(".pal"); if (p) palette(p, T()); }, sw: { vis(v) { quiet(withTrack({ ...T(), hidden: !v })); render(); } },
  acts: { pal() { palOn = !palOn; render(); }, col(e) { commit(withTrack({ ...T(), color: e.dataset.v }), "שינוי צבע"); }, dup() { const t = T(), r = addTrack(t.name + " (עותק)", t.clips.slice(), P(), { srcs: t.srcs }); commit(r.p, "שכפול", { msg: "נוצר עותק" }); closeMode(); }, fit() { const p = M.flat(T()).pts; closeMode(); fit([p]); }, rm() { const t = T(); closeMode(); commit(dropTrack(t.id), "מחיקת מסלול", { msg: `${esc(t.name)} נמחק`, head: 0 }); closeMode(); } },
};
modes.wp = {
  enter(d) { Y = d.w.id; }, html() { const w = P().waypoints.find(w => w.id === Y); if (!w) return { head: head("נקודה"), body: "" }; const t = T(), q = t && G.nearestOn(w.p, M.flat(t).pts, M.flat(t).cum); return { head: head("נקודה מסומנת", q && q.dist < 150 ? `ק״מ ${n((q.d / 1000).toFixed(1))} במסלול` : ""), body: `<button class="primary" style="margin-bottom:8px" data-act="go">${ic("nav")}להגיע לכאן</button><input class="inp" id="w-n" value="${esc(w.name)}" maxlength="80" aria-label="שם הנקודה" enterkeyhint="done">${w.desc ? `<p class="note">${esc(w.desc)}</p>` : ""}${sw("lock", w.lock, "חייבים לעבור כאן", "נזהיר לפני שעריכה מוציאה את המקום הזה מהמסלול")}<div class="btns"><button class="btn red" data-act="rm">${ic("del")}הסרה</button></div>` }; },
  bind(B) { const i = B.querySelector("#w-n"); if (i) i.onchange = e => { if (e.target.value.trim()) upW({ name: e.target.value.trim() }, "שם נקודה"); }; }, sw: { lock(v) { upW({ lock: v }, "חייבים לעבור כאן"); } }, acts: { go() { const w = P().waypoints.find(w => w.id === Y); setMode("dest", { p: w.p.slice(0, 2), name: w.name, saved: true }); }, rm() { commit({ ...P(), waypoints: P().waypoints.filter(w => w.id !== Y) }, "הסרת נקודה", { msg: "הנקודה הוסרה" }); closeMode(); } },
};
const upW = (o, l) => commit({ ...P(), waypoints: P().waypoints.map(w => w.id === Y ? { ...w, ...o } : w) }, l, { sel: S.sel });
const kmhT = () => `${n(S.kmh.toFixed(1))} <small>קמ״ש במישור</small>`;
const kmhS = () => { const t = T(), f = t && M.flat(t), s = f && stats(f); return s ? `המסלול הפתוח, ${km(s.dist)}${s.ele ? ` עם ${n("↑" + Math.round(s.up))} ${n("↓" + Math.round(s.down))}` : ""}: כ־${hm(s.h)} שעות${S.eff === 1 ? "" : S.eff < 1 ? " בקצב רגוע" : " בקצב מהיר"}.` : `10 ק״מ במישור: כ־${hm(10 / S.kmh)} שעות.`; };
const CVS = [["", "רגיל"], ["rg", "אדום וירוק"], ["by", "כחול וירוק"]];
const cvUI = () => `<h4 style="margin-top:12px">התאמה לעיוורון צבעים</h4><p class="note" style="margin:0 0 6px">אילו צבעים מתבלבלים לכם? בחרו את המצב שבו הכי קל להבדיל בין הקווים.</p><div class="seg">${CVS.map(([k, l]) => `<button data-act="cv" data-v="${k}" aria-pressed="${cv() === k}">${l}</button>`).join("")}</div>
  <div class="cvs" aria-hidden="true">${["אדום", "ירוק", "כחול", "שחור"].map(k => `<div><svg viewBox="0 0 60 22" preserveAspectRatio="none"><path d="M3 16C18 2 34 22 57 6" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M3 16C18 2 34 22 57 6" fill="none" stroke="${trailHex(k)}" stroke-width="4" stroke-linecap="round"/></svg>${k}</div>`).join("")}</div>
  <div style="margin-top:6px">${sw("names", cvNames(), "שם הצבע כתוב על השביל", "כדי לדעת איזה סימון לחפש בשטח")}</div>`;
const prefs = () => `${cvUI()}<h4 style="margin-top:14px">קצב ההליכה שלי</h4><div class="st"><b id="s-kv">${kmhT()}</b></div><input type="range" id="s-k" min="2" max="7" step="0.1" value="${S.kmh.toFixed(1)}" aria-label="קצב הליכה אישי בקמ״ש"><p class="note" style="margin-top:0"><span id="s-kt">${kmhS()}</span><br>זה הקצב בדרך ישרה. עליות וירידות מוסיפות זמן, וגם הזמן שנשאר עד הסוף מחושב כך.</p>
  <h4 style="margin-top:14px">גודל הכפתורים והכיתוב</h4><div class="seg">${SIZES.map(([k, l]) => `<button data-act="size" data-v="${k}" aria-pressed="${size() === k}">${l}</button>`).join("")}</div>`;
export const VER = 71;   // זהה למספר ב-sw.js, ויש על זה בדיקה
let R = null; const when = t => new Date(t).toLocaleString("he-IL", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
modes.menu = {
  async enter(o) { R = { tab: o?.tab || "p" }; await save(true); R.p = await DB.listProjects().catch(() => []); R.v = await DB.listVersions(P().id).catch(() => []); if (S.mode === "menu") render(); },
  html() { return { head: R.tab === "s" ? head("הגדרות אישיות", `נשמרות במכשיר הזה · גרסה ${n(VER)}`) : head("הפרויקטים שלי", `נשמר אוטומטית במכשיר הזה · גרסה ${n(VER)}`), body: `<div class="seg"><button data-act="tab" data-v="p" aria-pressed="${R.tab === "p"}">פרויקטים</button><button data-act="tab" data-v="v" aria-pressed="${R.tab === "v"}">גרסאות</button><button data-act="tab" data-v="s" aria-pressed="${R.tab === "s"}">${ic("gear")}הגדרות</button></div>${R.tab === "s" ? prefs() : R.tab === "p" ? `<label><h4 style="margin-top:10px">שם הפרויקט הפתוח</h4><input class="inp" id="p-n" value="${esc(P().name)}" maxlength="80" enterkeyhint="done"></label><ul class="list" style="margin-top:6px">${(R.p || []).filter(x => x.id !== P().id && x.n).map(x => `<li><button data-act="load" data-v="${x.id}"><b>${esc(x.name)}</b><small>${n(x.n)} מסלולים · ${n(when(x.updated))}</small></button><button class="rb" data-act="del" data-v="${x.id}" aria-label="מחיקת ${esc(x.name)}">${ic("del")}</button></li>`).join("")}</ul><div class="btns"><button class="btn" data-act="new">${ic("page")}מסך נקי (הכול נשמר)</button><button class="btn" data-act="tour">${ic("info")}איך זה עובד</button></div><div class="btns"><button class="btn" data-act="intro">מה אפשר לעשות כאן</button></div>` : `<ul class="list" style="margin-top:6px">${(R.v || []).map((x, i) => `<li><button data-act="ver" data-v="${i}"><b>${esc(x.label)}</b><small>${n(when(x.t))}</small></button></li>`).join("") || '<p class="note">עוד אין גרסאות. גרסה נשמרת בפתיחת קובץ, בשיתוף ואחרי כל כמה פעולות.</p>'}</ul><div class="btns"><button class="btn" data-act="snap">${ic("restore")}שמירת גרסה עכשיו</button>${(R.v || []).some(v => v.auto) ? `<button class="btn" data-act="tidy">${ic("del")}ניקוי גרסאות</button>` : ""}</div>`}` }; },
  sw: { names(v) { applyCv(undefined, v); }, },
  bind(B) { const r = B.querySelector("#s-k"); if (r) { r.oninput = () => { S.kmh = +r.value; localStorage.setItem("tf_kmh", S.kmh); B.querySelector("#s-kv").innerHTML = kmhT(); B.querySelector("#s-kt").innerHTML = kmhS(); }; } const i = B.querySelector("#p-n"); if (i) i.onchange = e => { if (e.target.value.trim()) quiet({ ...P(), name: e.target.value.trim() }); }; },
  acts: {
    tab(e) { R.tab = e.dataset.v; render(); }, size(e) { applySize(e.dataset.v); render(); }, cv(e) { applyCv(e.dataset.v); render(); }, new() { freshStart(); }, intro() { closeMode(); S.intro(); }, tour() { closeMode(); S.tour(); }, async load(e) { const r = await DB.loadProject(e.dataset.v); if (r) openProject(r.p, r.hist); },
    async del(e) { if (!e.dataset.sure) { e.dataset.sure = 1; e.style.background = "#fdecec"; e.style.color = "#b42318"; toast("לחיצה נוספת תמחק את הפרויקט לצמיתות", { ms: 3000 }); setTimeout(() => { delete e.dataset.sure; e.style = ""; }, 3000); return; } await DB.deleteProject(e.dataset.v); R.p = await DB.listProjects(); render(); toast("הפרויקט נמחק"); },
    // נמחקות רק הגרסאות האוטומטיות. מה שנשמר בלחיצה נשאר
    async tidy() { const old = R.v.filter(v => v.auto), id = P().id, load = async () => { if (S.mode === "menu" && P().id === id) { R.v = await DB.listVersions(id); render(); } }; await DB.dropVersions(old); await load(); toast(old.length === 1 ? "גרסה אוטומטית אחת נמחקה" : `${n(old.length)} גרסאות אוטומטיות נמחקו`, { act: "להחזיר", fn: async () => { await DB.putVersions(old); await load(); }, ms: 9000 }); },
    async snap() { await DB.addVersion(P(), "גרסה שמורה", false); R.v = await DB.listVersions(P().id); render(); }, ver(e) { const v = R.v[+e.dataset.v]; commit(v.p, "חזרה לגרסה", { msg: "חזרנו לגרסה מ־" + n(when(v.t)), head: 0 }); closeMode(); },
  },
};
// מסך נקי: מה שפתוח נשמר קודם, ורק אז מתחילים ריק. אם השמירה נכשלה לא מנקים כלום
export async function freshStart() {
  if (S.mode !== "edit") closeMode(); const old = P(), h = { past: S.h.past, next: S.h.next }; if (!old.tracks.length && !old.waypoints.length) return;
  if (await save(true) === false) return toast("המסלול הפתוח לא נשמר בדפדפן הזה, ולכן לא ניקינו. הורידו אותו דרך שיתוף, ואז נסו שוב", { err: true });
  if (P() !== old) return; S.board = null; openProject(M.newProject()); toast(`המסך נקי. ״${esc(old.name)}״ נשמר בפרויקטים שלי`, { act: "להחזיר", fn: () => openProject(old, h), ms: 9000 });
}
export function openProject(p, hist) { S.h = new M.History(p, hist); S.sel = S.pick = null; S.head = 0; setMode("edit"); save(); const a = p.tracks.filter(t => !t.hidden).map(t => M.flat(t).pts); if (a.length && S.map) fit(a); }

// ================= להגיע לנקודה: מתחילים איפה שרוצים, ומקבלים את אותן חלופות של חיבור =================
let GO = null;
export const locate = () => new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok([p.coords.longitude, p.coords.latitude]), e => no(new Error(e.code === 1 ? "אין הרשאה למיקום. אפשר לאשר אותה בהגדרות הדפדפן לאתר הזה" : "המיקום לא נמצא. נסו שוב תחת שמיים פתוחים")), { enableHighAccuracy: true, timeout: 15000, maximumAge: 15000 }) : no(new Error("אין במכשיר הזה שירות מיקום")));
function center(p, z) {
  const m = $("panel").getBoundingClientRect(), box = S.map.getContainer().getBoundingClientRect(), wide = m.width < box.width * .7, q = $("tracks").getBoundingClientRect(), top = (q.height ? q.bottom : 70) - box.top, low = wide && m.top - box.top < top + 40 ? box.height : m.top - box.top; if (low - top < 40) return;
  const c = S.map.getZoom(); S.map.easeTo({ center: p, zoom: z || (c < 12 ? 13.5 : c), offset: [0, (top + low) / 2 + 20 - box.height / 2], duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450 });
}
modes.dest = {
  enter(d) { GO = { ...d, pick: false }; const my = GO; describe(GO.p).then(x => { if (GO !== my) return; GO.d = x; if (!GO.name) GO.name = x.title; render(); }, () => {}); const t = T(), f = t && !t.hidden && M.flat(t); if (f) { GO.q = G.nearestOn(GO.p, f.pts, f.cum); GO.end = G.hav(f.pts[f.pts.length - 1], GO.p); }
    // הסיכה תמיד באמצע החלק הפנוי של המפה, גם כשהחלונית משנה גובה. אם הזיזו את המפה ביד, לא מזיזים אותה בחזרה
    let tm = 0; GO.stop = () => { my.moved = true; }; S.map.on("dragstart", GO.stop); GO.ro = new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(() => { if (GO === my && !my.moved) center(my.p, my.z); }, my.seen ? 160 : 30); my.seen = true; }); GO.ro.observe($("panel"));
    if (d.held) addEventListener("touchend", GO.up = () => setTimeout(() => { if (GO === my && !my.moved) center(my.p, my.z); }, 40), { once: true }); },   // האצבע עוד על המפה, וההרמה שלה עוצרת תנועה
  leave() { GO.ro.disconnect(); S.map.off("dragstart", GO.stop); if (GO.up) removeEventListener("touchend", GO.up); GO = null; hideToast(); },
  html() {
    const t = T(), has = GO.q, r = (a, i, l, s) => `<li><button data-act="${a}"><span class="li">${ic(i)}<b>${l}</b></span><small>${s}</small></button></li>`, ll = `${GO.p[1].toFixed(5)}, ${GO.p[0].toFixed(5)}`;
    return { head: head(esc(GO.name || "נקודת ציון"), GO.name === ll ? "" : GO.d && GO.d.full !== GO.name ? esc(GO.d.full) : n(ll)), body: GO.pick ? `<div class="tip">הקישו על המפה במקום שממנו יוצאים.</div><div class="btns"><button class="btn" data-act="nopick">חזרה</button></div>` : `<button class="btn" style="width:100%;margin-bottom:8px" data-act="wx">${ic("sun")}תחזית למקום הזה</button><div class="tools four">${[["wa", "wa", "וואטסאפ"], ["shr", "share", "שיתוף"], ["cp", "copy", "העתקה"], ...(GO.saved ? [] : [["save", "lock", "לסמן במפה"]])].map(([a, i, l]) => `<button class="t" data-act="${a}">${ic(i)}<span>${l}</span></button>`).join("")}</div><h4 style="margin-top:8px">להגיע לכאן. מאיפה יוצאים?</h4><ul class="list">${r("me", "me", "מהמיקום שלי", GO.busy ? spin : "")}${r("map", "pin", "ממקום שאבחר במפה", "")}${has ? r("tail", "exit", `מהסוף של ${esc(t.name)}`, `${km(GO.end)} בקו אווירי`) + (GO.end - GO.q.dist > 100 ? r("near", "split", "מהמקום הכי קרוב במסלול", `ק״מ ${n((GO.q.d / 1000).toFixed(1))} · ${km(GO.q.dist)}`) : "") : ""}</ul>` };
  },
  draw(o = GO) { overlay.forEach(m => m.remove()); overlay.length = 0; if (!o.saved) { const el = document.createElement("div"); el.className = "destm"; el.innerHTML = ic("pin"); mark(o.p, el, { anchor: "bottom" }); } },
  tap(ll, _, held) { const p = [+ll.lng.toFixed(6), +ll.lat.toFixed(6)]; if (GO.pick) way(p); else setMode("dest", { p, held }); },      // נעיצה במקום אחר מחליפה את הסיכה
  acts: {
    async me() { const z = GO; z.busy = true; render(); try { const p = await locate(); if (GO === z) way(p); } catch (e) { if (GO === z) { z.busy = false; render(); toast(e.message, { err: true }); } } },
    map() { GO.pick = true; render(); }, nopick() { GO.pick = false; render(); }, tail() { const p = M.flat(T()).pts; way(p[p.length - 1], true); }, near() { const f = M.flat(T()); way(G.pointAt(f.pts, f.cum, GO.q.d)); },
    save() { const w = { id: M.uid(), p: [...GO.p, null], name: GO.name || "נקודת ציון", desc: "", lock: false }; commit({ ...P(), waypoints: [...P().waypoints, w] }, "סימון נקודה", { msg: "הנקודה סומנה במפה" }); GO.saved = true; render(); },
    wx() { setMode("day", { p: GO.p, name: GO.name && !/^-?\d+\.\d+, /.test(GO.name) ? GO.name : "" }); },
    wa() { window.open("https://wa.me/?text=" + encodeURIComponent(placeText()), "_blank", "noopener"); }, shr() { setMode("pcard", { p: GO.p, name: GO.name, saved: GO.saved }); },
    async cp() { try { await navigator.clipboard.writeText(placeText()); toast("המיקום הועתק, עם הנ״צ ועם קישורים ל־Waze ול־Google Maps"); } catch { toast("ההעתקה נחסמה בדפדפן", { err: true }); } },
  },
};
// שיתוף נקודה: אותה תמונה יפה, עם סיכה
let PC = null; modes.pcard = {
  enter(d) { const my = PC = { ...d }, nm = d.name && !/^-?\d+\.\d+, /.test(d.name) ? d.name : ""; my.nm = nm || "נקודה"; my.c = cardJob(() => PC === my, () => pointCard(d.p, nm)); }, leave() { cardFree([PC?.c]); PC = null; },
  html: () => ({ head: head("שיתוף הנקודה", PC.name ? esc(PC.name) : ""), body: cardUi() }), bind() { cardFill(PC.c); }, draw() { modes.dest.draw(PC); },
  acts: { close() { const { p, name, saved } = PC; setMode("dest", { p, name, saved }); }, big() { cardBig(PC.c); }, cshare() { cardSend(PC.c, PC.nm); }, csave() { download(new File([PC.c.blob], `${clean(PC.nm)}.jpg`, { type: "image/jpeg" })); toast("התמונה ירדה למכשיר"); } },
};
const placeText = () => { const nm = GO.name && !/^-?\d+\.\d+, /.test(GO.name) ? GO.name : "", full = GO.d?.full || ""; return shareText(GO.p, nm && full && !full.includes(nm) ? `${nm} (${full})` : full || nm); };
function way(from, append) {
  const { p, name, saved } = GO, to = [p[0], p[1], null], nm = name || "נקודת ציון", D = G.hav(from, to); if (D < 15) return toast("כבר נמצאים בנקודה הזו");
  const pin = q => saved || q.waypoints.some(w => G.hav(w.p, p) < 15) ? q : { ...q, waypoints: [...q.waypoints, { id: M.uid(), p: to, name: nm, desc: "", lock: false }] };
  setMode("connect", { okl: "לבחור", title: /^-?\d+\.\d+, /.test(nm) ? "הדרך לנקודת הציון" : `הדרך אל ${esc(nm)}`, sub: `${km(D)} בקו אווירי`, from, to, done(c) {
    if (append) { const t = T(); commit(pin(withTrack(M.setClips(t, [...t.clips, c]))), "המשך לנקודה", {}); } else { const r = addTrack(`אל ${nm}`, [c]); commit(pin(r.p), "דרך לנקודה", { head: 0 }); }
    closeMode(); fit([c.pts]); toast(append ? "המסלול ממשיך עד הנקודה" : "הדרך מוכנה", { act: "ניווט", fn: () => setMode("nav"), ms: 9000 });
  } });
}

// ================= פיצול: תמיד שני מסלולים נפרדים =================
let SP = null;
export function splitTrack(d) {
  const t = T(), x = M.cutAt(t.clips, d), a = M.setClips(t, x.clips.slice(0, x.k)), b = x.clips.slice(x.k); if (!a.clips.length || !b.length) return toast("זה כבר קצה המסלול");
  const q = addTrack(t.name + " ב׳", b, withTrack(a), { srcs: t.srcs }); commit({ ...q.p, active: t.id }, "פיצול", { head: 0 }); setMode("parts", { ids: [t.id, q.t.id], top: S.h.past.at(-1) });
}
modes.parts = { need: 1,
  enter(o) { SP = o; S.hideEdit = true; fit(o.ids.map(byId).filter(Boolean).map(t => M.flat(t).pts)); }, leave() { S.hideEdit = false; SP = null; },
  draw() { overlay.forEach(m => m.remove()); overlay.length = 0; SP.ids.map(byId).forEach((t, i) => { if (!t) return; const f = M.flat(t), el = document.createElement("div"); el.className = "jm"; el.style.setProperty("--c", t.color); el.textContent = i + 1; mark(G.pointAt(f.pts, f.cum, f.len / 2), el); }); setSrc("alts", fc(SP.ids.map(byId).filter(Boolean).flatMap(t => M.flat(t).pts.length ? [ls(M.flat(t).pts, { c: t.color, on: true, dash: false })] : []))); },
  html() { const L = SP.ids.map(byId); if (L.some(t => !t)) return { head: head("פיצול"), body: "" }; const two = L.length === 2; return { head: head(two ? "נוצרו שני מסלולים" : `נוצרו ${n(L.length)} מסלולים`, "", { ok: two ? "להשאיר את שניהם" : "להשאיר הכול" }), body: `<div class="btns parts">${L.map((t, i) => `<button class="btn red" data-act="drop" data-v="${i}" style="--c:${t.color}">${ic("del")}<span>מחיקת <i>${i + 1}</i> · ${km(M.flat(t).len)}</span></button>`).join("")}<button class="btn wide" data-act="merge">${ic("magnet")}לאחד למסלול אחד</button></div>` }; },
  undo() { S.h.undo(); save(); closeMode(); }, redo() {},
  acts: { ok() { closeMode(); },
    drop(e) { const k = +e.dataset.v, gone = SP.ids[k], ids = SP.ids.filter(x => x !== gone); closeMode(); commit({ ...dropTrack(gone), active: ids[0] }, "מחיקת מסלול", { head: 0, msg: "המסלול נמחק" }); if (ids.length > 1) setMode("parts", { ids }); else fit([M.flat(T()).pts]); },
    merge() { const L = SP.ids.map(byId); let p = withTrack(M.setClips(L[0], L.flatMap(t => t.clips))); for (const t of L.slice(1)) p = dropTrack(t.id, p); closeMode(); commit({ ...p, active: L[0].id }, "איחוד למסלול אחד", { head: 0, msg: "אוחדו למסלול אחד" }); fit([M.flat(T()).pts]); },
  },
};

// ================= מחק: מחליקים לאורך המסלול =================
// מתחילים על הקו וגוררים. הסימון מתקדם רק לאורך המסלול, גם במעגל ובמקום שבו הוא חוצה את עצמו. מחוץ לקו ובשתי אצבעות המפה זזה כרגיל
let ER = null;
const erUn = () => S.h.past.length && S.h.past.at(-1) !== ER.top, erRe = () => ER.un > 0 && S.h.next.length;
function erDone() { S.head = Math.min(S.head, T() ? M.flat(T()).len : 0); hideToast(); save(); render(true); }
function erBind(signal) {
  const el = S.map.getCanvasContainer(), ids = new Set(); let s = null, raf = 0;
  const at = e => { const r = el.getBoundingClientRect(), q = S.map.unproject([e.x - r.left, e.y - r.top]); return [q.lng, q.lat]; };
  const near = (p, px) => { const t = T(); if (!t || t.hidden) return null; const f = M.flat(t), tol = mpp(p[1]) * px; return { f, tol, c: G.passes(p, f.pts, f.cum, tol) }; };
  const snap = (f, d, tol) => { const r = Math.min(tol, 60), q = [0, f.len, ...f.gaps.map(g => g.d)].find(x => Math.abs(x - d) < r); return q ?? d; };   // בקצה או בחור לא נשאר פירור
  const span = () => { const c = s.c.reduce((a, b) => b.err < a.err ? b : a); return [Math.min(c.a, c.d), Math.max(c.a, c.d), c.d]; };
  const paint = () => { const [a, b, d] = span(), q = G.pointAt(s.f.pts, s.f.cum, d); setSrc("alts", fc(b - a > 1 ? sub(s.f, a, b).map(l => ls(l, { c: "#dc2626", on: true, dash: false })) : [])); if (!s.m) { const el = document.createElement("div"); el.className = "erm"; el.innerHTML = ic("erase"); s.m = mark(q, el, { anchor: "bottom", offset: [0, -14] }); } s.m.setLngLat([q[0], q[1]]); setSrc("spots", fc([ptf(q, { c: "#dc2626" })])); const e = $("er-n"); if (e) e.textContent = b - a > 1 ? (b - a < 1000 ? Math.round(b - a) + " מ׳" : ((b - a) / 1000).toFixed(2) + " ק״מ") : ""; };
  const track = (e, moved) => { const p = at(e), tol = s.tol, w = moved * mpp(p[1]) * 2 + tol;
    for (const c of s.c) { const q = G.nearestOn(p, s.f.pts, s.f.cum, c.d - w, c.d + w); if (q.dist < tol * 3) { c.d = q.d; c.err = c.err * .9 + q.dist; } else c.err = c.err * .9 + tol * 3; } paint(); };
  const drop = () => { cancelAnimationFrame(raf); raf = 0; s?.m?.remove(); s = null; S.map.dragPan.enable(); setSrc("alts", fc([])); setSrc("spots", fc([])); const e = $("er-n"); if (e) e.textContent = ""; };
  const edge = () => { raf = requestAnimationFrame(edge); if (!s?.far) return; const m = 56, bottom = $("panel").getBoundingClientRect().top, go = k => s.last[k] - s.start[k], x = s.last.x < m && go("x") < -24 ? -1 : s.last.x > innerWidth - m && go("x") > 24 ? 1 : 0, y = s.last.y < 110 && go("y") < -24 ? -1 : s.last.y > bottom - m && go("y") > 24 ? 1 : 0; if (x || y) { S.map.panBy([x * 6, y * 6], { duration: 0 }); track(s.last, 6); } };   // ליד קצה המסך המפה ממשיכה לבד
  const o = { signal };
  el.addEventListener("pointerdown", e => {
    ids.add(e.pointerId); if (ids.size > 1) return drop(); if (e.button || e.target.closest(".maplibregl-marker")) return;
    const p = at({ x: e.clientX, y: e.clientY }), px = e.pointerType === "mouse" ? 14 : 24; let h = near(p, px);
    if (!h?.c.length) { const o = P().tracks.find(t => !t.hidden && t.id !== P().active && G.passes(p, M.flat(t).pts, M.flat(t).cum, mpp(p[1]) * px).length); if (!o) { document.body.dataset.pen = "hand"; return; } activate(o.id); h = near(p, px); }   // אפשר למחוק מכל מסלול שרואים
    S.map.dragPan.disable(); hideToast(); const last = { x: e.clientX, y: e.clientY }; s = { id: e.pointerId, f: h.f, tol: h.tol, c: h.c.map(x => ({ a: snap(h.f, x.d, h.tol), d: x.d, err: x.dist })), last, start: last, far: false }; raf = requestAnimationFrame(edge); paint();
  }, o);
  addEventListener("pointermove", e => {
    if (!s) return;
    if (e.pointerId !== s.id) return; const moved = Math.hypot(e.clientX - s.last.x, e.clientY - s.last.y); if (moved < 3) return; s.last = { x: e.clientX, y: e.clientY }; s.far ||= Math.hypot(e.clientX - s.start.x, e.clientY - s.start.y) > 10; track(s.last, moved);
  }, o);
  addEventListener("pointerup", e => {
    ids.delete(e.pointerId); document.body.dataset.pen = "erase"; if (!s || e.pointerId !== s.id) return; const f = s.f, tol = s.tol, far = s.far; let [a, b, d] = span(); const x = snap(f, d, tol); if (x !== d) { if (d === a) a = x; else b = x; } drop();
    if (!far || b - a < 12) return toast("כדי למחוק, גוררים לאורך הקו", { ms: 2500 }); ER.un = 0; try { navigator.vibrate?.(15); } catch {} cutAway(a, b, false, true);
  }, o);
  addEventListener("pointercancel", e => { ids.delete(e.pointerId); if (s?.id === e.pointerId) drop(); }, o);
  signal.addEventListener("abort", drop);
}
modes.erase = { need: 1,
  enter() { ER = { top: S.h.past.at(-1), un: 0, ac: new AbortController() }; S.sel = S.pick = null; S.map.dragRotate.disable(); document.body.dataset.pen = "erase"; erBind(ER.ac.signal); },
  leave() { ER.ac.abort(); ER = null; S.map.dragRotate.enable(); document.body.dataset.pen = ""; },
  html() { return { head: head("מחק", `<span id="er-n" dir="auto"></span>`, { ok: "סיום", extra: backFwd(erUn(), erRe()) }), body: `<div class="tip"><span>גוררים לאורך המסלול. מה שנצבע אדום נמחק.</span></div><p class="note">להזזת המפה: גוררים מחוץ לקו${mouse.matches ? "" : ", או בשתי אצבעות"}.</p>` }; },
  undo() { if (erUn()) { S.h.undo(); ER.un++; erDone(); } }, redo() { if (erRe()) { S.h.redo(); ER.un--; erDone(); } },
  acts: { ok() { closeMode(); } },
};
