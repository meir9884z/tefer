// עלייה, ייבוא קבצים, חיפוש, שכבות וחיבור הכפתורים
import { S, P, T, $, setOp, zonesOn, modes, commit, withTrack, addTrack, dropTrack, quiet, setMode, closeMode, toast, hideToast, render, sub, selR, partial, fit, activate, save, undo, redo, editTap, canSplit, initMap, esc, n, km, stats, M, G, ic, DB, tl } from "./core.js";
import { openReplace, guard, bindFree, openProject, freshStart } from "./modes.js"; import { tick } from "./teach.js"; import { featLines, trailShare } from "./match.js";
import { createMap, applyLayers, layerState, loadData } from "./mapbase.js"; import { parseFile } from "./formats.js"; import { intro } from "./intro.js"; import { tour, maybeTour } from "./tour.js"; import { resumeNav } from "./nav.js"; import { basics } from "./offline.js"; import { ui as recUI, resumeRec } from "./rec.js"; import { completeEle, needsEle } from "./ele.js"; import { elevations } from "./route.js"; import { parseCoords } from "./coords.js"; import { find, loadPlaces, ready } from "./places.js";

// ---------- ייבוא ----------
export async function importFiles(files) {
  files = [...files]; if (!files.length) return; toast(`<span class="spin"></span> קורא ${files.length > 1 ? n(files.length) + " קבצים" : "את הקובץ"}…`, { ms: 60000 });
  let p = P(), got = [], wps = 0, note = ""; const bad = [], first = !p.tracks.length;
  for (const f of files) {
    try {
      if (f.size > 60e6) throw new Error("הקובץ גדול מדי (מעל 60MB)"); const r = await parseFile(await f.arrayBuffer(), f.name || "");
      for (const t of r.tracks) { const sid = M.uid(), a = addTrack(t.name, t.segs.map(s => M.mkClip("rec", s)), p, { srcs: [sid] }); p = { ...a.p, sources: { ...a.p.sources, [sid]: { name: t.name, file: f.name, format: r.format, segs: t.segs } } }; got.push(a.t); }
      p = { ...p, waypoints: [...p.waypoints, ...r.waypoints.map(w => ({ ...w, id: M.uid(), lock: false }))] }; wps += r.waypoints.length; if (r.note) note = r.note;
    } catch (e) { bad.push(`${esc(f.name || "קובץ")}: ${esc(e.message || "לא נקרא")}`); console.warn(e); }
  }
  const then = got.length ? after : null; after = null;
  if (got.length) {
    if (first && p.name === "פרויקט חדש") p = { ...p, name: got[0].name }; p = { ...p, active: got[0].id }; if (S.mode !== "edit") closeMode(); commit(p, "פתיחת קובץ", { head: 0 }); if (then) setTimeout(() => { if (S.mode === "edit") { hideToast(); setMode(then); } }, 0); DB.addVersion(p, "נפתח: " + got[0].name).catch(() => {});
    const go = () => fit(got.map(t => M.flat(t).pts)); S.ready ? go() : S.onReady = go;
  }
  if (bad.length) toast(bad.join("<br>"), { err: true }); else if (note) toast(esc(note), { ms: 9000 }); else if (P().tracks.filter(t => !t.hidden).length > 1) toast(got.length > 1 ? `${n(got.length)} מסלולים נטענו` : "המסלול נוסף", { act: "לחבר ביניהם", fn: () => setMode("join"), ms: 8000 }); else toast("גררו את הקצוות הצהובים שבגרף כדי לקצר, או הקישו על המסלול במפה", { ms: 6500 });
}
$("file").onchange = async e => { const f = [...e.target.files]; e.target.value = ""; await importFiles(f); };
let after = null; const pick = then => { after = typeof then === "string" ? then : null; $("file").click(); };
let dc = 0; const hasF = e => [...(e.dataTransfer?.types || [])].includes("Files");
addEventListener("dragenter", e => { if (hasF(e)) { dc++; $("drop").hidden = false; } }); addEventListener("dragleave", e => { if (hasF(e) && --dc <= 0) { dc = 0; $("drop").hidden = true; } }); addEventListener("dragover", e => { if (hasF(e)) e.preventDefault(); });
addEventListener("drop", e => { if (!hasF(e)) return; e.preventDefault(); dc = 0; $("drop").hidden = true; if (!$("intro").hidden) S.closeIntro?.(); importFiles(e.dataTransfer.files); });
async function demo() {
  const names = ["demo-a.gpx", "demo-b.gpx"]; try { const fs = await Promise.all(names.map(async f => { const r = await fetch("data/" + f); if (!r.ok) throw 0; return new File([await r.blob()], f); })); if (P().tracks.length) openProject(M.newProject("מסלול לדוגמה")); else quiet({ ...P(), name: "מסלול לדוגמה" }); await importFiles(fs); } catch { toast("המסלול לדוגמה לא נטען. בדקו את החיבור", { err: true }); }
}

// ---------- פעולות עריכה ----------
const range = () => { const t = T(), f = M.flat(t), [a, b] = selR(); return { t, f, a, b }; };
const acts = {
  close: closeMode, undo, redo, open: () => pick(), opennav: () => pick("nav"), demo, offmaps: () => setMode("off"), recnew: () => setMode("rec"), drawnew: () => setMode("draw", { fresh: true, end: "new" }), export: () => setMode("export"), draw: () => setMode("draw"), join: () => setMode("join"), clips: () => setMode("clips"), shorten: () => setMode("shorten"), match: () => setMode("match"), clean: () => setMode("clean"), compare: () => setMode("compare"), details: () => setMode("details"), replace: openReplace,
  unsel() { S.sel = S.pick = null; render(); },
  split() { const t = T(), f = M.flat(t); if (!canSplit(t)) return; if (S.head < 5 || S.head > f.len - 5) return toast("גררו את הסמן בציר למקום הפיצול, ואז לחצו שוב"); const x = M.splitAt(t, S.head); if (x.clips.length === t.clips.length) return toast("כבר יש כאן חיתוך"); try { navigator.vibrate?.(15); } catch {} commit(withTrack(x), "פיצול"); const d = S.head; toast("המסלול פוצל לשני קטעים", { act: "להפריד למסלולים", fn: () => { const t = T(), r = M.cutAt(t.clips, d), a = M.setClips(t, r.clips.slice(0, r.k)), b = r.clips.slice(r.k); const q = addTrack(t.name + " ב׳", b, withTrack(a), { srcs: t.srcs }); commit({ ...q.p, active: t.id }, "הפרדה לשני מסלולים", { msg: "נוצרו שני מסלולים" }); }, ms: 7000 }); },
  del() { const { t, f, a, b } = range(); guard(M.locksIn(t, P().waypoints, a, b), () => { const x = M.removeRange(t, a, b), g = x.clips.length ? M.flat(x).gaps.length > f.gaps.length : false; commit(withTrack(x), "מחיקת קטע", { ghost: sub(f, a, b), head: a, msg: `נמחקו ${km(b - a)}` }); if (g) toast(`נמחקו ${km(b - a)}`, { act: `${ic("magnet")}לחבר בשבילים`, fn: acts.gapfix, ms: 12000 }); }); },
  gapfix() { const g = M.flat(T()).gaps.slice().sort((p, q) => Math.abs(p.d - S.head) - Math.abs(q.d - S.head))[0]; if (g) modes.connect.gap(g); },
  keep() { const { t, f, a, b } = range(), w = P().waypoints; guard([...new Set([...M.locksIn(t, w, -1, a), ...M.locksIn(t, w, b, f.len + 1)])], () => commit(withTrack(M.keepRange(t, a, b)), "קיצור", { ghost: [...sub(f, 0, a), ...sub(f, b, f.len)], head: 0, msg: `נשארו ${km(b - a)}` })); },
  copy() { const { t, a, b } = range(); S.board = M.slice(t, a, b); toast(`הועתקו ${km(b - a)}. ההדבקה מחכה בסרגל`); S.sel = null; render(); },
  paste() { const t = T(), f = M.flat(t), h = S.head, end = h > f.len - 5, st = h < 5; const x = end ? M.setClips(t, [...t.clips, ...S.board.map(c => ({ ...c, id: M.uid() }))]) : st ? M.setClips(t, [...S.board.map(c => ({ ...c, id: M.uid() })), ...t.clips]) : M.insertAt(t, h, S.board); commit(withTrack(x), "הדבקה", { msg: end ? "הודבק בסוף המסלול" : st ? "הודבק בהתחלה" : "הודבק במקום הסמן" }); },
  newtrack() { const { t, a, b } = range(), c = M.slice(t, a, b), q = addTrack(`${t.name} · קטע`, c, P(), { srcs: t.srcs }); commit(q.p, "העתקה למסלול חדש", { head: 0, msg: "הקטע נפתח כמסלול חדש. המקור לא השתנה" }); },
  reverse() { const { t, a, b } = range(); commit(withTrack(partial() ? M.reverseRange(t, a, b) : M.reverseTrack(t)), partial() ? "היפוך קטע" : "היפוך כיוון", { msg: partial() ? "הקטע התהפך" : "כיוון ההליכה התהפך", head: partial() ? a : 0 }); },
  restore() { const { t, a, b } = range(); commit(withTrack(M.restoreRange(t, a, b)), "חזרה להקלטה", { msg: "ההקלטה המקורית חזרה" }); },
  loop() {
    const t = T(), f = M.flat(t); if (M.isLoop(t)) { if (S.head < 5 || S.head > f.len - 5) return toast("גררו את הסמן בציר לנקודת ההתחלה החדשה, ואז לחצו שוב"); return commit(withTrack(M.rotateStart(t, S.head)), "שינוי נקודת התחלה", { head: 0, msg: "המסלול מתחיל עכשיו כאן" }); }
    const s = f.pts[0], e = f.pts[f.pts.length - 1]; setMode("connect", { title: "הפיכה למסלול מעגלי", sub: "איך חוזרים להתחלה?", from: e, to: s, over: f, others: [{ title: "חזרה באותה דרך", pts: f.gaps.length ? null : f.pts.slice().reverse().map(p => [p[0], p[1], p[2], null]), kind: "other", color: t.color }].filter(o => o.pts), done: c => commit(withTrack(M.setClips(t, [...t.clips, c])), "הפיכה למעגלי", { msg: "המסלול מעגלי" }) });
  },
  exit() { const t = T(), f = M.flat(t), st = S.head < f.len / 2 && S.head < 5 ? true : false, p = st ? f.pts[0] : f.pts[f.pts.length - 1]; setMode("connect", { title: "יציאה לשביל הקרוב", sub: st ? "מתחילת המסלול" : "מסוף המסלול", note: "כשהמסלול נגמר באמצע השטח, או כשצריך לקצר ולצאת: כאן מחשבים איך להגיע מהקצה שלו אל השביל או הדרך הקרובים. זו הצעה לפי מפה, ולא הנחיית חילוץ. במצוקה מתקשרים 100.", from: p, to: null, done: c => commit(withTrack(M.setClips(t, st ? [M.revClip(c), ...t.clips] : [...t.clips, c])), "יציאה לשביל", { msg: "המסלול ממשיך עד השביל" }) }); },
};
$("panel").addEventListener("click", e => { const b = e.target.closest("[data-act]"); if (!b || b.disabled) return; const a = b.dataset.act; (S.mode !== "edit" && modes[S.mode].acts?.[a] || acts[a])?.(b); });
$("panel").addEventListener("change", e => { const k = e.target.dataset?.sw; if (k) { modes[S.mode].sw?.[k]?.(e.target.checked); render(); } });
$("panel").addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input.inp")) e.target.blur(); if ((e.key === "Enter" || e.key === " ") && e.target.matches(".clip,.st")) { e.preventDefault(); e.target.click(); } });
$("tracks").addEventListener("click", e => { const b = e.target.closest("[data-track]"); if (!b) return; const id = b.dataset.track; if (id === "+") return pick(); if (id === "new") return freshStart(); if (S.mode !== "edit") closeMode(); if (id === P().active) setMode("track"); else { if (P().tracks.find(t => t.id === id).hidden) quiet(withTrack({ ...P().tracks.find(t => t.id === id), hidden: false })); activate(id); fit([M.flat(T()).pts]); } });
addEventListener("keydown", e => { if (e.target.matches("input")) return; const z = (e.metaKey || e.ctrlKey) && e.code === "KeyZ"; if (z) { e.preventDefault(); e.shiftKey ? redo() : undo(); } else if (e.key === "Escape") { if (S.mode !== "edit") closeMode(); else if (S.sel || S.pick != null) acts.unsel(); } else if ((e.key === "Delete" || e.key === "Backspace") && S.mode === "edit" && S.sel) acts.del(); else if (e.code === "KeyS" && !e.metaKey && !e.ctrlKey && S.mode === "edit" && T()) acts.split(); });

// ---------- שכבות ----------
$("menu-btn").innerHTML = ic("menu"); $("layers-btn").innerHTML = ic("layers"); $("menu-btn").onclick = () => S.mode === "menu" ? closeMode() : setMode("menu");
function layersUI() {
  const L = layerState, b = (k, t) => `<button data-base="${k}" aria-pressed="${L.base === k}">${t}</button>`, r = (k, t) => `<label class="row">${t}<input type="checkbox" class="sw" data-l="${k}" ${L[k] ? "checked" : ""}></label>`;
  $("layers").innerHTML = `<section><h3>מפת בסיס</h3><div class="seg">${b("outdoor", "טיולים")}${b("white", "מפה לבנה")}${b("sat", "לוויין")}</div><div class="seg" style="margin-top:6px">${b("ihm", "Israel Hiking")}${b("otm", "טופו")}</div></section><section>${r("trails", "שבילים מסומנים")}${r("paths", "שבילים לא מסומנים ודרכי עפר")}${r("zones", "שמורות ושטחי אש")}${r("streams", "נחלים")}${r("pois", "נקודות עניין")}${r("grid", "רשת ריבועים של ק״מ")}${r("contours", "קווי גובה")}${r("hillshade", "הצללת תבליט")}${r("relief", "מפת חום של גובה")}</section><section><button class="btn" id="off-btn" style="width:100%">${ic("down")}מפות בלי קליטה</button></section><div class="credits">מפה ושבילים: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>. גבהים: Terrain Tiles (Mapzen, SRTM). ניתוב: Valhalla (FOSSGIS) ו־BRouter. לוויין: Esri, Maxar. בחיפוש שביל והצמדה נשלחות לשירות הניתוב הקואורדינטות של הקטע בלבד.</div>`;
}
const layersOpen = v => { $("layers").classList.toggle("open", v); $("layers-btn").setAttribute("aria-expanded", v); document.body.classList.toggle("layon", v); if (v) hideToast(); }; $("veil").onclick = () => { layersOpen(false); if (S.mode !== "edit") closeMode(); }; $("layers-btn").onclick = () => { layersUI(); layersOpen(!$("layers").classList.contains("open")); };
$("layers").addEventListener("click", e => { if (e.target.closest("#off-btn")) { layersOpen(false); return setMode("off"); } const b = e.target.closest("[data-base]"); if (b) { layerState.base = b.dataset.base; applyLayers(); layersUI(); } }); $("layers").addEventListener("change", e => { layerState[e.target.dataset.l] = e.target.checked; applyLayers(); });

// ---------- חוזק המסלולים, ועל מה המסלול עובר ----------
const fade = $("fade"); let fk = null, fi = null; const others = () => P().tracks.filter(t => !t.hidden && t.id !== P().active).length;
const pcs = v => v == null ? "…" : v > 0 && v < .01 ? n("&lt;1%") : n(Math.round(v * 100) + "%");
function fadeUI() {
  const t = T(), sl = (k, c, l) => `<label class="fs"><span><i style="background:${c}"></i>${l}<b class="n" data-o="${k}">${Math.round(S.op[k] * 100)}%</b></span><input type="range" min="0" max="100" step="1" value="${Math.round(S.op[k] * 100)}" data-op="${k}" aria-label="${l}"></label>`;
  if (!t) return;
  const ot = others(), pre = (a, b) => S.op.on === a && (!ot || S.op.off === b);
  fade.innerHTML = `<div class="fh"><b>נראות המסלולים על המפה</b><button class="rb" data-x aria-label="סגירה">${ic("x")}</button></div><div class="seg">${[["רגיל", 1, .85], ["להבליט אותו", 1, .25], ["לראות מתחת", .3, .15]].filter((x, i) => ot || i !== 1).map(([l, a, b]) => `<button data-pre="${a},${b}" aria-pressed="${pre(a, b)}">${l}</button>`).join("")}</div>${sl("on", t.color, esc(t.name))}${ot ? sl("off", "#9ca3af", ot === 1 ? "המסלול השני" : `שאר המסלולים (${ot})`) : ""}
    <h3>${S.sel ? "על מה הקטע שנבחר עובר" : "על מה המסלול עובר"}</h3><div class="under">${[["#0b6bcb", "שביל מסומן", fi?.tr], ["#15803d", "שמורת טבע", fi?.nr], ["#dc2626", "שטח אש", fi?.mil]].map(([c, l, v]) => `<div><b>${pcs(v)}</b><span><i style="background:${c}"></i>${l}</span></div>`).join("")}</div>`;
}
async function fadeInfo() {
  const t = T(); if (fade.hidden || !t) return; const f = M.flat(t), [a, b] = selR(), key = [t.id, f.len, a, b].join(); if (key === fk) return; fk = key; fi = null; const L = sub(f, a, b), len = L.reduce((q, l) => q + G.lineLen(l), 0) || 1; await new Promise(r => setTimeout(r, 60)); if (fk !== key) return;
  const [tr, z] = await Promise.all([loadData("trails").then(featLines, () => null), zonesOn(L)]); if (fk !== key) return; const s = m => m ? Math.min(1, Math.max(0, ...m.values()) / len) : null;
  fi = { tr: tr && L.reduce((q, l) => q + trailShare(l, G.cumLen(l), tr) * G.lineLen(l), 0) / len, nr: z && s(z.nrAll), mil: z && s(z.milAll) }; if (!fade.hidden && !fade.matches(":active")) fadeUI();
}
new ResizeObserver(() => fade.offsetHeight && document.documentElement.style.setProperty("--fade-h", fade.offsetHeight + "px")).observe(fade);
const fadeOpen = v => { fade.hidden = !v; $("fade-btn")?.setAttribute("aria-expanded", v); if (v) { layersOpen(false); hideToast(); fk = null; fadeUI(); fadeInfo(); } };
S.onRender = () => { recUI(); topo(); const any = P().tracks.some(t => !t.hidden); document.body.classList.toggle("bare", !any); if (!any && !fade.hidden) fadeOpen(false); $("nav-btn").hidden = !(S.mode === "edit" && T() && !T().hidden); if (!fade.hidden) { fadeUI(); fadeInfo(); } };
fade.addEventListener("input", e => { const k = e.target.dataset.op; if (!k) return; const v = +e.target.value; setOp({ [k]: v / 100 }); fade.querySelector(`[data-o="${k}"]`).textContent = v + "%"; fade.querySelectorAll("[data-pre]").forEach(b => b.setAttribute("aria-pressed", "false")); });
fade.addEventListener("click", e => { if (e.target.closest("[data-x]")) return fadeOpen(false); const b = e.target.closest("[data-pre]"); if (!b) return; const [on, off] = b.dataset.pre.split(",").map(Number); setOp(others() ? { on, off } : { on }); fadeUI(); });
document.addEventListener("click", e => { if (e.target.closest("#fade-btn")) fadeOpen(fade.hidden); else if (!fade.hidden && e.target.closest(".top, .maplibregl-popup")) fadeOpen(false); });
addEventListener("keydown", e => { if (e.key === "Escape" && !fade.hidden) fadeOpen(false); });

$("nav-btn").innerHTML = ic("nav") + "ניווט"; $("nav-btn").onclick = () => { fadeOpen(false); setMode("nav"); fit([M.flat(T()).pts]); };

$("rec-btn").onclick = () => { fadeOpen(false); setMode("rec"); };

// ---------- מסלול בלי גבהים: משלימים לפי הטופוגרפיה ושומרים בתוך המסלול ----------
let tpBusy = false; const tpFail = new WeakMap();
async function topo() {
  if (tpBusy || S.mode !== "edit") return; const t = P().tracks.find(t => t.clips.some(c => needsEle(c.pts) && !(Date.now() - (tpFail.get(c.pts) || 0) < 45000))); if (!t) return; tpBusy = true; const L = t.clips.filter(c => needsEle(c.pts)), done = new Map(); let bad = 0;
  for (const c of L) try { const p = await completeEle(c.pts, elevations); if (needsEle(p)) tpFail.set(p, Infinity); done.set(c.pts, p); } catch { bad++; tpFail.set(c.pts, Date.now()); }
  while (S.mode !== "edit") await new Promise(r => setTimeout(r, 400)); tpBusy = false;
  const now = P().tracks.find(x => x.id === t.id); if (now && done.size) { const len = M.flat(now).len, x = { ...now, dem: true, clips: now.clips.map(c => done.has(c.pts) ? { ...c, pts: done.get(c.pts) } : c) }; quiet({ ...P(), tracks: P().tracks.map(y => y.id === x.id ? x : y) }); const k = M.flat(x).len / (len || 1); if (x.id === P().active) { S.head *= k; if (S.sel) S.sel = { a: S.sel.a * k, b: S.sel.b * k }; } render(); if (!tpTold.has(t.id) && !t.srcs?.some(k => P().sources[k]?.format === "GPS")) { tpTold.add(t.id); const s = stats(M.flat(x)); if (s.ele && x.id === P().active) toast(`לא היו גבהים בקובץ. השלמנו לפי הטופוגרפיה: ${n("↑" + Math.round(s.up))} ${n("↓" + Math.round(s.down))} מ׳`, { ms: 8000 }); } }
  else if (bad) { if (!tpTold.has("off")) { tpTold.add("off"); toast("הגבהים לא נטענו. ננסה שוב כשתהיה קליטה", { ms: 7000 }); } setTimeout(topo, 50000); }
}
const tpTold = new Set(); addEventListener("online", () => { tpTold.delete("off"); setTimeout(() => { for (const t of P().tracks) for (const c of t.clips) if (tpFail.get(c.pts) !== Infinity) tpFail.delete(c.pts); topo(); }, 1500); });

// ---------- חיפוש ----------
const q = $("q"), res = $("results"); let hits = [], shortL = null, back = false;
const norm = s => s.replace(/\s+/g, " ").trim(); loadPlaces().catch(() => {});
async function search(online) {
  const s = norm(q.value), co = parseCoords(q.value); if (s.length < 2) return res.classList.remove("open"); hits = []; if (co) { if (co.short) { shortL = co; res.innerHTML = `<li><button data-i="short"><span>לפתוח את הקישור ולהעתיק ממנו</span><small>קישור מקוצר</small></button></li>${co.name.length > 2 ? `<li><button data-i="sname"><span>לחפש ״${esc(co.name)}״</span></button></li>` : ""}<li class="none">הנ״צ לא כתוב בקישור עצמו. במפה שתיפתח לחצו לחיצה ארוכה על הנקודה, העתיקו את המספרים וחזרו לכאן.</li>`; return res.classList.add("open"); } hits = [{ n: `${co.p[1].toFixed(5)}, ${co.p[0].toFixed(5)}`, t: co.t, p: co.p }]; res.innerHTML = `<li><button data-i="0"><span class="n">${hits[0].n}</span><small>${co.t}</small></button></li>`; return res.classList.add("open"); }
  const show = (tail = "") => { res.innerHTML = hits.map((h, i) => `<li><button data-i="${i}"><span>${esc(h.n)}</span><small>${h.t}</small></button></li>`).join("") + tail; res.classList.add("open"); };
  const c = S.map?.getCenter(), local = () => find(s, c && [c.lng, c.lat]), more = '<li><button data-i="net"><span>חיפוש נוסף ברשת</span></button></li>'; if (!ready()) { show('<li class="none"><span class="spin"></span> טוען את רשימת המקומות…</li>'); await loadPlaces().catch(() => {}); if (norm(q.value) !== s) return; }
  hits = local(); if (!online) return show(more); show('<li class="none"><span class="spin"></span> מחפש ברשת…</li>');
  try { const r = await (await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q.value)}&format=jsonv2&countrycodes=il,ps&accept-language=he&limit=6`, { signal: AbortSignal.timeout?.(9000) })).json(); if (norm(q.value) !== s) return; hits.push(...r.map(x => ({ n: x.display_name.split(",").slice(0, 2).join(","), t: "מקום", p: [+x.lon, +x.lat] })).filter(x => !hits.some(h => G.hav(h.p, x.p) < 400))); } catch { toast("החיפוש ברשת לא זמין כרגע"); }
  if (norm(q.value) === s) show(hits.length ? "" : '<li class="none">לא נמצא מקום בשם הזה</li>');
}
q.oninput = () => search(); q.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); search(true); } if (e.key === "Escape") { res.classList.remove("open"); q.blur(); } };
res.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.i === "net") return search(true); if (b.dataset.i === "short") { back = true; return void window.open(shortL.url, "_blank", "noopener"); } if (b.dataset.i === "sname") { q.value = shortL.name; return search(true); } if (b.dataset.i === "paste") return navigator.clipboard.readText().then(t => { const c = parseCoords(t); q.value = t.trim().slice(0, 300); if (!c) toast("לא נמצאה נקודת ציון במה שהועתק"); search(); }).catch(() => { q.focus(); toast("ההדבקה נחסמה. לחצו לחיצה ארוכה בשורת החיפוש ובחרו הדבקה"); }); const h = hits[+b.dataset.i]; res.classList.remove("open"); q.blur(); if (parseCoords(q.value)) q.value = ""; S.map.flyTo({ center: h.p, zoom: 14, duration: 900 }); if (S.mode === "edit" || S.mode === "dest") setMode("dest", { p: h.p, name: h.n }); };
document.addEventListener("visibilitychange", () => { if (document.hidden || !back) return; back = false; q.value = ""; res.innerHTML = `<li><button data-i="paste"><span>הדבקת הנ״צ שהעתקתי</span></button></li>`; res.classList.add("open"); });
q.addEventListener("focus", () => { if (q.value || !navigator.clipboard?.readText) return; res.innerHTML = `<li><button data-i="paste"><span>הדבקת נ״צ או קישור שקיבלתם</span></button></li>`; res.classList.add("open"); });
document.addEventListener("pointerdown", e => { if (!e.target.closest(".search")) res.classList.remove("open"); if (!e.target.closest("#layers,#layers-btn")) layersOpen(false); });

// ---------- עלייה ----------
S.h = new M.History(M.newProject()); render();
const saved = await (async () => { try { const id = localStorage.getItem("tf_last"); return id ? await DB.loadProject(id) : null; } catch { return null; } })();
if (saved?.p) S.h = new M.History(saved.p, saved.hist);
render();
const map = createMap([35.12, 31.77], 10.5, m => { if (S.ready) return; initMap(m); render(); if (S.onReady) { S.onReady(); S.onReady = null; } else { const l = P().tracks.filter(t => !t.hidden).map(t => M.flat(t).pts); if (l.length) fit(l); } });
S.map = map; bindFree(map.getCanvasContainer());
map.on("click", e => { if (S.lp && Date.now() - S.lp < 700) return; if (S.mode === "edit") editTap(e.lngLat, e.point); else modes[S.mode].tap?.(e.lngLat, e.point); });
map.on("contextmenu", e => hold(e.lngLat)); const hold = ll => { if (S.mode !== "edit" || Date.now() - (S.lp || 0) < 900) return; S.lp = Date.now(); try { navigator.vibrate?.(12); } catch {} setMode("dest", { p: [+ll.lng.toFixed(6), +ll.lat.toFixed(6)] }); };
{ let t = 0, p = null; const c = map.getCanvas(); c.addEventListener("touchstart", e => { clearTimeout(t); if (e.touches.length > 1) return; const r = c.getBoundingClientRect(); p = [e.touches[0].clientX - r.left, e.touches[0].clientY - r.top]; t = setTimeout(() => hold(map.unproject(p)), 560); }, { passive: true }); c.addEventListener("touchmove", e => { const r = c.getBoundingClientRect(); if (p && Math.hypot(e.touches[0].clientX - r.left - p[0], e.touches[0].clientY - r.top - p[1]) > 9) clearTimeout(t); }, { passive: true }); for (const k of ["touchend", "touchcancel"]) c.addEventListener(k, () => clearTimeout(t)); }
addEventListener("pagehide", () => save(true)); document.addEventListener("visibilitychange", () => { if (document.hidden) save(true); });
S.intro = () => intro({ open: pick, demo, done: () => { tick(); maybeTour(); } }); S.tour = async d => { if (d && !T()) await demo(); setTimeout(tour, 350); }; { const f = S.onRender; S.onRender = () => { f?.(); maybeTour(); }; } maybeTour();
const DEMO = [[35.1115, 31.75], [35.1399, 31.7779]];
if (new URLSearchParams(location.search).has("inbox")) { history.replaceState(null, "", "./"); try { const c = await caches.open("tefer-inbox"), ks = await c.keys(), fs = []; for (const k of ks) { const r = await c.match(k); fs.push(new File([await r.blob()], decodeURIComponent(r.headers.get("x-name") || "file"))); await c.delete(k); } localStorage.setItem("tf_seen2", 1); await importFiles(fs); } catch (e) { console.warn(e); } }
else if (!localStorage.getItem("tf_seen2")) { S.intro(); if (!P().tracks.length) S.onReady = () => map.fitBounds(DEMO, { padding: 50, duration: 0 }); }
window.launchQueue?.setConsumer(async l => { if (l.files?.length) { S.closeIntro?.(); importFiles(await Promise.all(l.files.map(f => f.getFile()))); } });
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) { const had = navigator.serviceWorker.controller; navigator.serviceWorker.register("sw.js").catch(() => {}); if (had) navigator.serviceWorker.addEventListener("controllerchange", () => { if (S.mode === "edit") toast("יש גרסה חדשה", { act: "לרענן", ms: 12000, fn: () => save(true).then(() => location.reload()) }); }); setTimeout(() => { if (navigator.onLine !== false && !navigator.connection?.saveData) basics().catch(() => {}); }, 9000); }
navigator.storage?.persist?.().catch(() => {});
resumeRec(); resumeNav();
window.TEFER = { S, P, T, M, importFiles };
