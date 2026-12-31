// ליבת הממשק: מצב, ציור על המפה, ציר העריכה וכלי הבסיס
import { dedupe, messy, spurAt, cutOut, pieces, CRUMB, detour, closeEnds } from "./smart.js"; import * as G from "./geo.js"; import * as M from "./model.js"; import { Timeline } from "./timeline.js"; import { ic } from "./icons.js";
import { elevations, trailRoutes, withElevation } from "./route.js"; import * as DB from "./store.js"; import { loadData, POI, cv, cvc, trailCol, applyLayers } from "./mapbase.js";
import { lesson, learn, tick, hop, hopValue } from "./teach.js"; import { sheet } from "./sheet.js";
export const $ = id => document.getElementById(id);
export const S = { h: null, sel: null, head: 0, pick: null, cands: null, mode: "edit", board: null, kmh: +(localStorage.getItem("tf_kmh") || 3.95), eff: +(localStorage.getItem("tf_pace") || 1), get pace() { return this.kmh / 3.95 * this.eff; }, map: null, ready: false, showOrig: false, hideEdit: false };
export const P = () => S.h.now, T = () => P().tracks.find(t => t.id === P().active) || null;
export const modes = { edit: {} };
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const n = s => `<span class="n">${s}</span>`;
export const km = m => m < 1000 ? `${n(Math.round(m))} מ׳` : `${n((m / 1000).toFixed(m < 1e5 ? (m < 1e4 ? 2 : 1) : 0))} ק״מ`;
export const hm = h => { const m = Math.round(h * 12) * 5; return n(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`); };
export const clock = d => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
// שעת יציאה שנבחרה ב״היום בטיול״. בלי בחירה מחשבים מעכשיו
export const setOff = v => { S.off = v; };
export const arrival = h => { const d = new Date(); if (S.off) d.setHours(+S.off.slice(0, 2), +S.off.slice(3), 0, 0); return clock(new Date(d.getTime() + h * 36e5)); };
const eta = h => `<span class="sx eta" data-act="day" title="הגעה ${S.off ? "ביציאה ב־" + S.off : "ביציאה עכשיו"}">${ic("clock")}<span>כ־${hm(h)}</span>${ic("flag")}<span class="n">${arrival(h)}</span></span>`;
// מספר עם אייקון: עלייה, ירידה, זמן
export const sx = (i, label, v) => `<span class="sx" role="img" aria-label="${label}">${ic(i)}<span class="n">${v}</span></span>`;
export const updown = s => s.ele ? sx("climb", `עלייה ${Math.round(s.up)} מטר`, Math.round(s.up)) + sx("drop", `ירידה ${Math.round(s.down)} מטר`, Math.round(s.down)) : "";
export const mt = v => n(Math.round(v)) + " מ׳";
export const fc = f => ({ type: "FeatureCollection", features: f });
export const ls = (coords, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "LineString", coordinates: coords.map(p => [p[0], p[1]]) } });
export const ptf = (p, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: [p[0], p[1]] } });
export const setSrc = (id, data) => S.map?.getSource(id)?.setData(cv() && (id === "spots" || id === "alts") ? fc(data.features.map(f => ({ ...f, properties: { ...f.properties, c: cvc(f.properties.c) } }))) : data);
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- גבהים: מה שהוקלט נשאר, מה שחסר מושלם ממודל הגובה לתצוגה ----------
const EL = new Map(), ek = p => p[0].toFixed(5) + "," + p[1].toFixed(5), elCache = new WeakMap(), asked = new WeakSet();
export function eles(f) {
  let e = elCache.get(f); if (e) return e;
  let miss = 0; e = f.pts.map(p => { if (p[2] != null) return p[2]; const v = EL.get(ek(p)); if (v == null) miss++; return v ?? null; }); elCache.set(f, e);
  if (miss && !asked.has(f)) { asked.add(f); fillEle(f.pts).then(ok => { if (ok) { elCache.delete(f); if (T() && M.flat(T()) === f) render(); } }); }
  return e;
}
export async function fillEle(pts) { const q = pts.filter(p => p[2] == null && !EL.has(ek(p))); if (!q.length) return true; try { const v = await elevations(q); let ok = false; q.forEach((p, i) => { if (v[i] != null) { EL.set(ek(p), Math.round(v[i] * 10) / 10); ok = true; } }); return ok; } catch { return false; } }
export const eleOf = p => p[2] ?? EL.get(ek(p)) ?? null;
export function stats(f, a = 0, b = f.len) {   // סטטיסטיקה לטווח; פער לא נספר כמרחק ולא כטיפוס
  const e = eles(f), r = { dist: Math.max(0, b - a), up: 0, down: 0, min: null, max: null }; let i = G.lowerIdx(f.cum, a); if (f.cum[i] < a) i++; const j = b >= f.len ? f.pts.length - 1 : G.lowerIdx(f.cum, b), cuts = [...f.gaps.map(g => g.i), Infinity];
  for (const c of cuts) { if (c < i) continue; const z = Math.min(c, j); if (z > i) { const s = G.climb(f.pts, e, f.cum, i, z); r.up += s.up; r.down += s.down; if (s.min != null) { r.min = Math.min(r.min ?? Infinity, s.min); r.max = Math.max(r.max ?? -Infinity, s.max); } } i = z + 1; if (i > j) break; }
  r.h = G.walkHours(r.dist, r.up, r.down, S.pace); r.ele = e.some(v => v != null); return r;
}
export function sub(f, a, b) {                 // הגאומטריה של טווח, מחולקת בפערים
  const out = []; let cur = [G.pointAt(f.pts, f.cum, a)]; const br = new Set(f.gaps.map(g => g.i));
  for (let i = G.lowerIdx(f.cum, a); i < f.pts.length && f.cum[i] <= b; i++) { if (f.cum[i] >= a) cur.push(f.pts[i]); if (br.has(i) && f.cum[i] >= a) { if (cur.length > 1) out.push(cur); cur = []; } }
  if (b < f.len) cur.push(G.pointAt(f.pts, f.cum, b)); if (cur.length > 1) out.push(cur); return out;
}
export const selR = () => { const L = T() ? M.flat(T()).len : 0; return S.sel ? [S.sel.a, S.sel.b] : [0, L]; };
export const partial = () => !!S.sel;

// ---------- הודעות ----------
let ht = 0;
export function toast(msg, { act, fn, err, ms = 5000 } = {}) {
  const h = $("hint"); clearTimeout(ht); h.innerHTML = `<span>${msg}</span>${act ? `<button type="button">${act}</button>` : ""}`; h.classList.toggle("err", !!err); h.classList.add("show");
  if (act) h.querySelector("button").onclick = () => { h.classList.remove("show"); fn(); }; ht = setTimeout(() => h.classList.remove("show"), err ? 7000 : ms);
}
export const hideToast = () => { clearTimeout(ht); $("hint").classList.remove("show"); };

// ---------- שינוי מצב ----------
let st = 0, edits = 0;
export function save(now) { clearTimeout(st); const go = () => { const { past, next } = S.h; return DB.saveProject(P(), { past: past.slice(-20), next: next.slice(-10) }).then(() => { localStorage.setItem("tf_last", P().id); return true; }).catch(() => { if (!save.told) { save.told = true; toast("השמירה האוטומטית לא עובדת בדפדפן הזה (אולי גלישה פרטית). הורידו את הקובץ לפני שסוגרים", { err: true }); } return false; }); }; if (now) return go(); st = setTimeout(go, 500); }
export function commit(p, label, { msg, ghost, sel = null, head } = {}) {
  S.h.push(p, label); S.tip = false; S.sel = sel; S.pick = S.cands = null; const t = T(); S.head = Math.min(head ?? S.head, t ? M.flat(t).len : 0);
  if (ghost) ghostLine(ghost); if (++edits % 12 === 0) DB.addVersion(p, "גיבוי אוטומטי").catch(() => {});
  save(); render(true); if (msg) toast(msg, { act: "ביטול", fn: undo });
}
export const withTrack = (t, p = P()) => t.clips.length ? { ...p, tracks: p.tracks.map(x => x.id === t.id ? t : x) } : dropTrack(t.id, p);
export const dropTrack = (id, p = P()) => { const tracks = p.tracks.filter(t => t.id !== id); return { ...p, tracks, active: p.active === id ? tracks.find(t => !t.hidden)?.id || tracks[0]?.id || null : p.active }; };
export const freeColor = p => M.COLORS.find(c => !p.tracks.some(t => t.color === c)) || M.COLORS[p.tracks.length % M.COLORS.length];
export function addTrack(name, clips, p = P(), extra = {}) { const t = M.mkTrack(name, clips, freeColor(p), extra); return { p: { ...p, tracks: [...p.tracks, t], active: t.id }, t }; }
export const quiet = p => { S.h.now = p; save(); };       // שינוי שלא נכנס לביטול (בחירת מסלול פעיל, הסתרה)
export function undo() { if (modes[S.mode]?.undo) return modes[S.mode].undo(); const l = S.h.undo(); if (!l) return; after("בוטל: " + l); } export function redo() { if (modes[S.mode]?.redo) return modes[S.mode].redo(); const l = S.h.redo(); if (!l) return; after("בוצע שוב: " + l); }
function after(m) { if (S.mode !== "edit") setMode("edit"); S.sel = S.pick = null; const t = T(); S.head = Math.min(S.head, t ? M.flat(t).len : 0); save(); render(true); toast(m, { ms: 2200 }); }
export function activate(id) { if (P().active === id) return; S.tip = false; quiet({ ...P(), active: id }); S.sel = S.pick = null; S.head = 0; render(); }

// ---------- מצבים (חלוניות) ----------
export function setMode(name, data) {
  modes[S.mode]?.leave?.(); S.tip = false; S.hov = null; clearOverlays(); S.wide = null; S.dragged = false; if (name !== "edit") hideToast(); S.mode = name; document.body.dataset.mode = name; S.sheet?.set("open", true); modes[name].enter?.(data); render();
}
export const closeMode = () => setMode("edit");
export const head = (title, sub = "", { ok, okDis, back = true, extra = "" } = {}) => `${back ? `<button class="rb" data-act="close" aria-label="סגירה">${ic("x")}</button>` : ""}<div class="ttl">${title}${sub ? `<small>${sub}</small>` : ""}</div>${extra}${ok ? `<button class="pillb" data-act="ok" ${okDis ? "disabled" : ""}>${ic("check")}${ok}</button>` : ""}`;
export function clearOverlays() { for (const s of ["alts", "draft", "ghost", "spots"]) setSrc(s, fc([])); overlay.forEach(m => m.remove()); overlay.length = 0; S.showOrig = S.hideEdit = false; }
export const backFwd = (b, f) => `<button class="rb" data-act="undo" ${b ? "" : "disabled"} aria-label="אחורה">${ic("undo")}</button><button class="rb" data-act="redo" ${f ? "" : "disabled"} aria-label="קדימה">${ic("redo")}</button>`;
// גודל הכפתורים והכיתוב. בטלפון ברירת המחדל קטנה, כדי להשאיר מקום למפה
export const SIZES = [["xs", "קטן מאוד", .72, .86], ["s", "קטן", .82, .92], ["m", "רגיל", 1, 1], ["l", "גדול", 1.12, 1.08]];
export const size = () => localStorage.getItem("tf_size") || (Math.min(innerWidth, innerHeight) < 600 || matchMedia("(pointer: coarse)").matches ? "s" : "m");
export function applySize(v) { if (v) localStorage.setItem("tf_size", v); const [, , u, f] = SIZES.find(x => x[0] === size()) || SIZES[2], r = document.documentElement.style, w = Math.min(innerWidth, innerHeight), c = Math.max(.84, Math.min(1, w / 340));
  r.fontSize = 16 * u * c + "px"; r.setProperty("--f", (f * c).toFixed(3)); document.documentElement.dataset.size = size(); } applySize(); addEventListener("resize", () => applySize());   // מסך שהכול בו מוגדל הוא צר מאוד: מקטינים קצת כדי שהכול ייכנס
export const overlay = [];
export function mark(ll, el, opt = {}) { const m = new maplibregl.Marker({ element: el, ...opt }).setLngLat([ll[0], ll[1]]).addTo(S.map); overlay.push(m); return m; }

// ---------- מפה ----------
export function initMap(map) {
  S.map = map; const J = { "line-cap": "round", "line-join": "round" }, w = (a, b) => ["interpolate", ["linear"], ["zoom"], 9, a, 15, b];
  for (const s of ["trk", "gaps", "sel", "orig", "alts", "draft", "ghost", "spots", "ends", "head", "km"]) map.addSource(s, { type: "geojson", data: fc([]) });
  const add = (id, source, paint, extra = {}) => map.addLayer({ id, type: "line", source, layout: J, paint, ...extra });
  const act = ["get", "act"], op = ["get", "op"];
  add("orig-l", "orig", { "line-color": "#111827", "line-width": w(2, 3.5), "line-opacity": .75, "line-dasharray": [1, 1.8] });
  add("trk-c", "trk", { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 9, ["case", act, 7.2, 6.2], 15, ["case", act, 11.8, 9.2]], "line-opacity": ["get", "cs"] });
  add("sel-c", "sel", { "line-color": "#ffb800", "line-width": w(9.6, 16.4) }); add("sel-w", "sel", { "line-color": "#fff", "line-width": w(6, 10) });
  const tl = { "line-color": ["get", "c"], "line-width": ["interpolate", ["linear"], ["zoom"], 9, ["case", act, 4.4, 3.6], 15, ["case", act, 7.3, 5.7]], "line-opacity": op };
  add("trk-l", "trk", tl, { filter: ["!=", ["get", "k"], "terrain"] }); add("trk-d", "trk", { ...tl, "line-dasharray": [1.4, 1.7] }, { filter: ["==", ["get", "k"], "terrain"] });
  add("sel-l", "sel", { "line-color": ["get", "c"], "line-width": w(4.4, 7.3) });
  add("gap-l", "gaps", { "line-color": "#b3195a", "line-width": 2, "line-dasharray": [1, 2.2], "line-opacity": .8 });
  add("ghost-l", "ghost", { "line-color": ["coalesce", ["get", "c"], "#111827"], "line-width": w(4, 6.6), "line-opacity": .5, "line-opacity-transition": { duration: 600 } });
  add("alts-c", "alts", { "line-color": "#fff", "line-width": ["case", ["get", "on"], 10, 6] }); add("alts-l", "alts", { "line-color": ["get", "c"], "line-width": ["case", ["get", "on"], 5.5, 3], "line-opacity": ["case", ["get", "on"], 1, .6] }, { filter: ["!", ["get", "dash"]] }); add("alts-d", "alts", { "line-color": ["get", "c"], "line-width": ["case", ["get", "on"], 5.5, 3], "line-opacity": ["case", ["get", "on"], 1, .6], "line-dasharray": [1.4, 1.7] }, { filter: ["get", "dash"] });
  add("draft-c", "draft", { "line-color": "#fff", "line-width": 9.8 }); add("draft-l", "draft", { "line-color": ["get", "c"], "line-width": 5.7 });
  const cv = document.createElement("canvas"); cv.width = cv.height = 36; const g = cv.getContext("2d"); g.lineCap = g.lineJoin = "round"; for (const [w, c] of [[11, "rgba(17,24,39,.82)"], [5.4, "#fff"]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(13, 9); g.lineTo(23, 18); g.lineTo(13, 27); g.stroke(); } map.addImage("tf-dir", g.getImageData(0, 0, 36, 36), { pixelRatio: 3 });   // השם "arrow" תפוס במפת הבסיס, ולכן הופיע שם חץ אפור במקום שלנו
  endIcons(map);
  map.addLayer({ id: "trk-a", type: "symbol", source: "trk", filter: act, minzoom: 9.5, layout: { "symbol-placement": "line", "symbol-spacing": ["interpolate", ["linear"], ["zoom"], 10, 60, 14, 90], "icon-size": ["interpolate", ["linear"], ["zoom"], 10, .7, 14, 1], "icon-rotation-alignment": "map", "icon-image": "tf-dir", "icon-allow-overlap": true, "icon-ignore-placement": true }, paint: { "icon-opacity": op } });
  map.addLayer({ id: "km", type: "symbol", source: "km", layout: { "icon-image": ["get", "i"], "icon-padding": 1, "icon-rotation-alignment": "viewport", "icon-pitch-alignment": "viewport", "symbol-sort-key": ["get", "z"] }, paint: { "icon-opacity": ["get", "op"] } });
  document.fonts?.load("600 10px Heebo").then(() => { for (const k of kmI) kmIcon(k, true); }, () => {});
  map.addLayer({ id: "spots", type: "circle", source: "spots", paint: { "circle-radius": 6, "circle-color": ["coalesce", ["get", "c"], "#dc2626"], "circle-opacity": .85, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
  map.addLayer({ id: "ends", type: "symbol", source: "ends", layout: { "icon-image": ["get", "i"], "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-rotation-alignment": "viewport", "symbol-sort-key": ["get", "z"] } });
  map.on("zoom", () => { const f = endsF(); if (f && twin(f) !== S.twin) drawEnds(); if (kmKey() !== kmK) drawKm(); });
  map.addLayer({ id: "head", type: "circle", source: "head", paint: { "circle-radius": 6.5, "circle-color": "#111827", "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
  S.ready = true;
}
// ---------- מספרי קילומטרים: חרוז לבן קטן על הקו. בזום רחוק מדלגים, כדי שלא יצטופפו ----------
const kmI = new Set(), kmStep = () => { const px = 1000 / (78271.5 * Math.cos(S.map.getCenter().lat * Math.PI / 180) / 2 ** S.map.getZoom()); return [1, 2, 5, 10, 20, 50].find(k => k * px >= 26) || 100; }, kmKey = () => kmStep() + "|" + Math.round(S.map.getZoom() * 2); let kmK = "";
function kmIcon(k, again) {
  const id = "tf-km-" + k; if (S.map.hasImage(id) && !again) return id; kmI.add(k); const R = 4, h = 17, w = [17, 21, 26][String(k).length - 1] || 30, c = document.createElement("canvas"); c.width = w * R; c.height = h * R; const g = c.getContext("2d"); g.scale(R, R);
  g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, (h - 2) / 2); g.fillStyle = "#fff"; g.fill(); g.lineWidth = .8; g.strokeStyle = "rgba(17,24,39,.5)"; g.stroke(); g.fillStyle = "#111827"; g.font = '600 9.5px Heebo, system-ui, sans-serif'; g.textAlign = "center"; const m = g.measureText(k); g.fillText(k, w / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const d = g.getImageData(0, 0, c.width, c.height); S.map.hasImage(id) ? S.map.updateImage(id, d) : S.map.addImage(id, d, { pixelRatio: R }); return id;
}
// from: מאיפה סופרים. במסך בחירת ההתחלה המספרים מתחלפים כבר תוך כדי הבחירה
export function drawKm() {
  if (!S.ready) return; kmK = kmKey(); const m = modes[S.mode], f = m.line ? m.line() : endsF(), out = []; if (!f || f.len < 1000) return setSrc("km", fc([]));
  const from = m.from?.() || 0, st = kmStep(), at = d => { const p = G.pointAt(f.pts, f.cum, d); return [p, S.map.project([p[0], p[1]])]; }, tips = [at(from)[1], ...(from ? [] : [at(f.len)[1]]), ...(m.dots?.() || []).map(p => S.map.project([p[0], p[1]]))], ends = from ? 1 : 2, op = Math.max(.35, T()?.op ?? 1);
  for (let k = st; k * 1000 < f.len - (m.open?.() ? from : 0); k += st) { const [p, q] = at((from + k * 1000) % f.len); if (tips.some((e, i) => Math.hypot(e.x - q.x, e.y - q.y) < (i < ends ? 21 : 12))) continue; out.push(ptf(p, { i: kmIcon(k), op, z: k % 10 ? k % 5 ? 2 : 1 : 0 })); }
  setSrc("km", fc(out));
}
function ghostLine(lines) { if (reduce()) return; setSrc("ghost", fc(lines.map(l => ls(l)))); S.map.setPaintProperty("ghost-l", "line-opacity", .55); setTimeout(() => { if (S.mode === "edit") S.map.setPaintProperty("ghost-l", "line-opacity", 0); }, 60); setTimeout(() => { if (S.mode === "edit") { setSrc("ghost", fc([])); } S.map.setPaintProperty("ghost-l", "line-opacity", .5); }, 750); }
// ---------- חוזק המסלולים על המפה ----------
// לכל מסלול חוזק משלו, שנשמר איתו. off = כמה מחלישים את כל מי שלא פעיל עכשיו
S.op = { off: (() => { try { return JSON.parse(localStorage.getItem("tf_op"))?.off ?? .85; } catch { return .85; } })(), get on() { return T()?.op ?? 1; } };
export function setOp(o = {}) { if (o.on != null && T()) quiet(withTrack({ ...T(), op: o.on })); if (o.off != null) S.op.off = o.off; try { localStorage.setItem("tf_op", JSON.stringify({ off: S.op.off })); } catch {} if (S.opRaf) return; S.opRaf = requestAnimationFrame(() => { S.opRaf = 0; drawTracks(); }); }
function drawTracks() {
  if (!S.ready) return; const p = P(), t = T(), feats = [], { on, off } = S.op, focus = partial() && S.mode === "edit";
  for (const x of p.tracks) { if (x.hidden || S.hideEdit || S.lift && x === t) continue; const a = x === t, op = a ? on * (focus ? .42 : 1) : off * (x.op ?? 1); for (const c of x.clips) feats.push(ls(c.pts, { c: S.paint?.id === x.id ? S.paint.c : x.color, act: a, k: c.kind, id: x.id, op, cs: op * op * .92 })); }
  feats.sort((x, y) => x.properties.act - y.properties.act); setSrc("trk", fc(feats));
  const m = S.map; for (const [l, v] of [["sel-l", on], ["sel-c", .25 + .75 * on], ["sel-w", on * on]]) m.setPaintProperty(l, "line-opacity", v); m.setPaintProperty("alts-l", "line-opacity", ["case", ["get", "on"], 1, .2 + off * .5]); m.setPaintProperty("alts-d", "line-opacity", ["case", ["get", "on"], 1, .2 + off * .5]); m.setPaintProperty("alts-c", "line-opacity", ["case", ["get", "on"], 1, off * off]);
}
const pool = { a: null, b: null }, wpM = [], gapM = [];
export function renderMap() {
  if (!S.ready) return; const p = P(), t = T(); drawTracks();
  const f = t && !t.hidden && !S.hideEdit && !S.lift ? M.flat(t) : null;
  drawEnds(); drawKm(); setSrc("gaps", fc(f ? f.gaps.map(g => ls([g.a, g.b])) : []));
  setSrc("orig", fc(S.showOrig && t ? origLines(t).map(l => ls(l)) : []));
  gapM.forEach(m => m.remove()); gapM.length = 0;
  if (f && S.mode === "edit") for (const g of f.gaps.slice(0, 8)) { const b = document.createElement("button"); b.className = "gapb"; b.innerHTML = ic("magnet") + "חיבור"; b.setAttribute("aria-label", `חיבור פער של ${Math.round(g.len)} מטר`); b.onclick = e => { e.stopPropagation(); modes.connect.gap(g); }; gapM.push(new maplibregl.Marker({ element: b }).setLngLat([(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2]).addTo(S.map)); }
  wpM.forEach(m => m.remove()); wpM.length = 0;
  for (const w of p.waypoints) { const b = document.createElement("button"); b.className = "wpm" + (w.lock ? " lock" : ""); b.title = w.name; b.setAttribute("aria-label", w.name + (w.lock ? ", נשמרת במסלול" : "")); b.onclick = e => { e.stopPropagation(); if (S.mode !== "edit" && S.mode !== "wp") return modes[S.mode].tap?.({ lng: w.p[0], lat: w.p[1] }, S.map.project([w.p[0], w.p[1]])); setMode("wp", { w }); }; wpM.push(new maplibregl.Marker({ element: b, anchor: "bottom" }).setLngLat(w.p).addTo(S.map)); }
  drawSel(); drawHead(); drawFrom();
}
// התחלה: משולש "נגן" בירוק. סוף: ריבוע "עצור" באדום. כשהם נופלים על אותו מקום במסך (מסלול מעגלי) מופיע תג אחד עם שניהם
function endIcons(map) {
  const R = 3, mk = (id, w, h, draw) => { const c = document.createElement("canvas"); c.width = w * R; c.height = h * R; const g = c.getContext("2d"); g.scale(R, R); draw(g); const d = g.getImageData(0, 0, c.width, c.height); map.hasImage(id) ? map.updateImage(id, d) : map.addImage(id, d, { pixelRatio: R }); };
  const disc = (g, x, y, c) => { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = cvc(c); g.fill(); }, play = (g, x, y) => { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(x - 2.6, y - 4.2); g.lineTo(x + 4.6, y); g.lineTo(x - 2.6, y + 4.2); g.closePath(); g.fill(); }, stop = (g, x, y) => { g.fillStyle = "#fff"; g.fillRect(x - 3.2, y - 3.2, 6.4, 6.4); };
  const pill = (g, x, w) => { g.fillStyle = "#fff"; g.beginPath(); g.roundRect(x, 1, w, 24, 12); g.fill(); };
  mk("tf-start", 26, 26, g => { pill(g, 1, 24); disc(g, 13, 13, "#15803d"); play(g, 13, 13); }); mk("tf-end", 26, 26, g => { pill(g, 1, 24); disc(g, 13, 13, "#b91c1c"); stop(g, 13, 13); });
  mk("tf-both", 46, 26, g => { pill(g, 1, 44); disc(g, 13, 13, "#15803d"); play(g, 13, 13); disc(g, 33, 13, "#b91c1c"); stop(g, 33, 13); });
}
export function applyCv(v, names) {
  if (v !== undefined) { v ? localStorage.setItem("tf_cv", v) : localStorage.removeItem("tf_cv"); localStorage.removeItem("tf_names"); } if (names !== undefined) localStorage.setItem("tf_names", names ? "1" : "0");
  document.documentElement.dataset.cv = cv(); const m = S.map; if (!m?.getLayer("trails-names")) return;
  m.setPaintProperty("trails-line", "line-color", trailCol()); m.setPaintProperty("trails-label", "text-color", trailCol()); if (m.hasImage("tf-start")) endIcons(m); applyLayers();
} applyCv();
const endsF = () => { const t = T(); return t && !t.hidden && !S.hideEdit && !S.lift ? M.flat(t) : null; };
const twin = f => { const a = f.pts[0], b = f.pts[f.pts.length - 1], p = S.map.project([a[0], a[1]]), q = S.map.project([b[0], b[1]]); return Math.hypot(p.x - q.x, p.y - q.y) < 19; };
function drawEnds() { const f = modes[S.mode].from?.() ? null : endsF(), e = []; if (f) { const a = f.pts[0], b = f.pts[f.pts.length - 1]; S.twin = twin(f); if (S.twin) e.push(ptf(a, { i: "tf-both", z: 2 })); else e.push(ptf(b, { i: "tf-end", z: 1 }), ptf(a, { i: "tf-start", z: 2 })); } setSrc("ends", fc(e)); }
// האם המסלול שונה מהקובץ שנפתח. השלמת גבהים או פיצול לא נחשבים שינוי
const CH = new WeakMap(); export function changed(t) {
  if (CH.has(t)) return CH.get(t); const o = origLines(t); let r = false;
  if (o.length) { const same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7, one = L => { const q = []; for (const l of L) for (const p of l) if (!same(p, q[q.length - 1])) q.push(p); return q; }, a = one(o), b = one(t.clips.map(c => c.pts)); r = a.length !== b.length || a.some((p, i) => !same(p, b[i])); } CH.set(t, r); return r;
}
export const origLines = t => { const ids = new Set(t.srcs || []); return Object.entries(P().sources).filter(([id]) => ids.has(id)).flatMap(([, s]) => s.segs); };
function drawSel() {
  const t = T(), f = t && !t.hidden ? M.flat(t) : null, on = f && partial() && S.mode === "edit";
  setSrc("sel", fc(on ? sub(f, S.sel.a, S.sel.b).map(l => ls(l, { c: t.color })) : f && S.pick != null && S.spur && S.mode === "edit" ? sub(f, S.spur.a, S.spur.b).map(l => ls(l, { c: t.color })) : []));
  const show = { a: on ? S.sel.a : f && S.pick != null && S.mode === "edit" ? S.pick : null, b: on ? S.sel.b : null };
  for (const k of ["a", "b"]) {
    if (show[k] == null) { pool[k]?.remove(); pool[k] = null; continue; } const q = G.pointAt(f.pts, f.cum, show[k]);
    if (!pool[k]) { const el = document.createElement("div"); el.className = "hd"; el.dataset.t = k === "a" ? "א" : "ב"; el.setAttribute("aria-label", k === "a" ? "תחילת הבחירה" : "סוף הבחירה"); const m = pool[k] = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([q[0], q[1]]).addTo(S.map); let moved = 0; el.addEventListener("click", e => { e.stopPropagation(); if (S.pick != null && Date.now() - moved > 400) { const l = m.getLngLat(); editTap(l, S.map.project(l)); } });   // נגיעה שנייה באותו מקום: המעבר השני
      m.on("drag", () => dragHandle(k, m)); m.on("dragend", () => { moved = Date.now(); S.dragM = null; if (S.pick != null) S.spur = spurAt(M.flat(T()), S.pick); render(); }); }
    else if (S.dragM !== k) pool[k].setLngLat([q[0], q[1]]);
  }
}
// מסלול מעגלי: אחרי נגיעה בקו מופיע לידה כפתור שהופך אותה להתחלה
let fromM = null; const fromPos = (m, p) => { const q = S.map.project([p[0], p[1]]), w = innerWidth, half = m.getElement().offsetWidth / 2 + 8, up = q.y + 80 > $("panel").getBoundingClientRect().top; m.setLngLat([p[0], p[1]]).setOffset([G.clamp(q.x, half, Math.max(half, w - half)) - q.x, up ? -86 : 44]); };
function drawFrom() {
  fromM?.remove(); fromM = null; const t = T(); if (!t || t.hidden || S.mode !== "edit" || S.pick == null || !S.spur && !canStart(t, S.pick)) return; const el = document.createElement("div"), f = M.flat(t); el.className = "nodem one"; el.innerHTML = (S.spur ? `<button class="red" data-k="spur">${ic("del")}<b>למחוק את הסטייה · ${km(S.spur.b - S.spur.a)}</b></button>` : "") + (canStart(t, S.pick) ? `<button data-k="begin">${ic("begin")}להתחיל מכאן</button>` : "");
  el.onclick = e => { e.stopPropagation(); const b = e.target.closest("button"); if (b) b.dataset.k === "spur" ? cutAway(S.spur.a, S.spur.b, true) : startAt(S.pick); }; const p = G.pointAt(f.pts, f.cum, S.pick); fromM = new maplibregl.Marker({ element: el }).setLngLat([p[0], p[1]]).addTo(S.map); fromPos(fromM, p);
}
// מחיקת קטע. מהאמצע: שני הצדדים נתפרים למסלול אחד
export function cutAway(a, b, spur, erased) {
  if (erased) ({ a, b } = closeEnds(M.flat(T()), a, b));
  const t = T(), f = M.flat(t); hideToast(); const locks = M.locksIn(t, P().waypoints, a, b), go = () => {
    const x = cutOut(t, a, b), nf = x.t.clips.length ? M.flat(x.t) : null, len = f.len - (nf?.len || 0), mid = a > 1 && b < f.len - 1, open = x.gap > 0; S.spur = null;
    const label = spur ? "מחיקת סטייה" : "מחיקת קטע", ghost = sub(f, x.a, x.b);
    if (open && mid && detour(x.gap, x.b - x.a)) return bridge(t, x, label, ghost);
    if (open) {                                  // חור אמיתי: מה שלפניו ומה שאחריו הם שני מסלולים
      const parts = [x.t.clips.slice(0, x.k), x.t.clips.slice(x.k)].filter(c => M.flat({ clips: c }).len >= CRUMB);
      if (parts.length === 2) return commit(asTracks(t, parts), label, { ghost, head: 0, msg: `נמחקו ${km(b - a)}. נוצרו שני מסלולים` });
      if (parts.length) return commit(withTrack(M.setClips(t, parts[0])), label, { ghost, head: 0, msg: `נמחקו ${km(b - a)}` });
    }
    commit(withTrack(x.t), label, { ghost, head: x.a, msg: spur ? `הסטייה נמחקה, ${km(len)}. המסלול רציף` : `נמחקו ${km(b - a)}${mid && !open ? ". המסלול רציף" : ""}` });
  }; locks.length ? setMode("confirm", { locks, go }) : go();
}
// סוגרים את הסטייה מיד בקו ישר, ואם יש שביל שמחבר בלי עיקוף, מחליפים אליו
async function bridge(t, x, label, ghost) {
  const L = x.t.clips[x.k - 1], R = x.t.clips[x.k], e = L.pts.at(-1), s = R.pts[0], line = M.mkClip("line", [e, s]), put = c => withTrack(M.setClips(t, [...x.t.clips.slice(0, x.k), c, ...x.t.clips.slice(x.k)]));
  commit(put(line), label, { ghost, head: x.a, msg: `נמחקו ${km(x.b - x.a)}. נסגר בקו ישר` }); const mine = S.h.now;
  try {
    const r = (await trailRoutes([e, s], 0))[0]; if (!r || r.len > x.gap * 1.7 + 60 || S.h.now !== mine) return;
    const pts = await withElevation(r.line, e, s).catch(() => r.line.map(p => [p[0], p[1], null, null])); if (S.h.now !== mine) return;
    quiet(put(M.mkClip("trail", pts))); render(true); toast(`נמחקו ${km(x.b - x.a)}. נסגר לאורך השביל`, { act: "ביטול", fn: undo, ms: 6000 });
  } catch {}   // אין שביל או אין רשת: הקו הישר נשאר
}
// כל חלק נהפך למסלול בפני עצמו. הראשון שומר על השם, הצבע והמזהה
export function asTracks(t, parts) {
  let p = withTrack(M.setClips(t, parts[0])); parts.slice(1).forEach((c, i) => { p = addTrack(`${t.name} ${"בגדהוזחט"[i] || i + 2}׳`, c, p, { srcs: t.srcs }).p; }); return { ...p, active: t.id };
}
export function separate() { const t = T(), parts = pieces(t.clips); if (parts.length < 2) return; hideToast(); const p = asTracks(t, parts); commit(p, "הפרדה למסלולים", { head: 0 }); setMode("parts", { ids: [t.id, ...p.tracks.slice(1 - parts.length).map(x => x.id)] }); }
export const inner = (t, d) => d != null && d > 5 && d < M.flat(t).len - 5, canStart = (t, d) => d != null && M.isLoop(t) && d > 5 && d < M.flat(t).len - 5;
export function startAt(d) {
  const t = T(), x = M.rotateStart(t, d), g = M.flat(x).gaps, more = g.length > M.flat(t).gaps.length; hideToast();
  commit(withTrack(x), "שינוי נקודת ההתחלה", { head: 0, msg: more ? `המסלול מתחיל כאן. נשאר פער של ${mt(Math.max(...g.map(q => q.len)))} במקום ההתחלה הקודם` : "המסלול מתחיל ונגמר כאן" });
}
function dragHandle(k, m) { learn("hands");                    // הידית נשארת על המסלול, וממשיכה באותו מעבר גם כשהמסלול חוצה את עצמו
  S.dragM = k; const f = M.flat(T()), ll = m.getLngLat(), cur = S.sel ? S.sel[k] : S.pick, win = Math.max(300, f.len * .06), p = [ll.lng, ll.lat];
  let q = G.nearestOn(p, f.pts, f.cum, cur - win, cur + win); const all = G.nearestOn(p, f.pts, f.cum); if (q.dist > all.dist * 3 + 60) q = all;
  if (S.sel) { let { a, b } = S.sel; if (k === "a") a = Math.min(q.d, b - 5); else b = Math.max(q.d, a + 5); S.sel = { a: Math.max(0, a), b: Math.min(f.len, b) }; S.head = S.sel[k]; } else S.pick = S.head = q.d;
  const c = G.pointAt(f.pts, f.cum, S.sel ? S.sel[k] : S.pick); m.setLngLat([c[0], c[1]]); if (fromM) fromPos(fromM, c); drawSel(); drawHead(); tl.a = S.sel?.a ?? 0; tl.b = S.sel?.b ?? f.len; tl.head = S.head; tl.draw(); liveStats();
}
// בועה עם המרחק מההתחלה והגובה, על המפה ועל הגרף יחד
let tipM = null;
function tip(d) {
  const t = T(); if (d == null || !t || t.hidden || S.mode !== "edit" || !S.map) { tipM?.remove(); tipM = null; return; }
  const f = M.flat(t), p = G.pointAt(f.pts, f.cum, d), e = eles(f), i = G.lowerIdx(f.cum, d), h = p[2] ?? e[i], x = `<b>${km(d)}</b>${h != null ? `<span>גובה ${n(Math.round(h))} מ׳</span>` : ""}`;
  if (!tipM) { const el = document.createElement("div"); el.className = "tipm"; tipM = new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -20] }).setLngLat([p[0], p[1]]).addTo(S.map); } tipM.setLngLat([p[0], p[1]]).getElement().innerHTML = x;
}
const hover = d => { if (S.mode !== "edit" || S.pick != null) return; const t = T(); if (!t) return; S.hov = d; liveStats(); if (d == null) return drawHead(); tip(d); const f = M.flat(t); setSrc("head", fc([ptf(G.pointAt(f.pts, f.cum, d))])); };
function drawHead() { tip(S.tip ? S.head : null); const t = T(); if (!t || t.hidden || S.mode !== "edit") return setSrc("head", fc([])); const f = M.flat(t); if (S.head < 1 || S.head > f.len - 1) return setSrc("head", fc([])); setSrc("head", fc([ptf(G.pointAt(f.pts, f.cum, S.head))])); }
export function pad() { const h = $("panel").offsetHeight; return { top: Math.min(130, innerHeight * .2), bottom: Math.min(h + 40, innerHeight * .62), left: 44, right: 60 }; }
export function fit(lines, max = 16) { const pts = lines.flat(); if (!pts.length) return; const b = G.bbox(pts, 60); S.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(), maxZoom: max, duration: reduce() ? 0 : 700 }); }

// ---------- ציר ----------
export const tl = new Timeline($("tl"), {
  hover, head(d) { S.head = d; S.tip = true; drawHead(); liveStats(true); if (S.map) { const t = T(), f = M.flat(t), p = G.pointAt(f.pts, f.cum, d), q = S.map.project([p[0], p[1]]), b = innerHeight - $("panel").offsetHeight; if (q.x < 20 || q.x > innerWidth - 20 || q.y < 110 || q.y > b - 20) S.map.easeTo({ center: [p[0], p[1]], duration: 250, padding: pad() }); } },
  sel(a, b, k, live) { learn("trim"); const L = M.flat(T()).len, was = partial(); S.sel = a <= 1 && b >= L - 1 ? null : { a, b }; S.head = k === "a" ? a : b; S.tip = true; S.pick = null; drawSel(); drawHead(); liveStats(); if (!live || was !== partial()) { if (!live) render(); else { renderTools(); renderMap(); } } },
  gap: g => modes.connect.gap(g), fine: s => { if (s > 1) learn("fine"); const e = $("fine"); e.classList.toggle("on", s > 1); if (s > 1) e.textContent = `תנועה עדינה · פי ${s}`; },
});

// ---------- חלונית ----------
function liveStats(headOnly) {
  const t = T(); if (!t || S.mode !== "edit") return; const f = M.flat(t), [a, b] = selR(), at = S.hov ?? (S.tip ? S.head : null), e = eles(f), hEl = e[G.lowerIdx(f.cum, at ?? S.head)];
  $("tl-h").innerHTML = `${km(at ?? S.head)}${hEl != null ? ` · גובה ${n(Math.round(hEl))}` : ""}`; const el = $("ph").querySelector(".st"); if (!el || headOnly && at == null) return; el.classList.toggle("sel", partial());
  if (at != null && !partial()) {                // עם סמן על הגרף: מה נשאר מהנקודה הזאת עד הסוף
    const q = stats(f, at, f.len); el.innerHTML = `<b><small>עד הסוף</small> ${km(q.dist)}</b><span>${updown(q)}${eta(q.h)}</span>`; return;
  }
  const s = stats(f, a, b), more = $("pb").querySelector(".more"), N = 200; let mg = 0; if (more && s.ele) for (let i = 0; i <= N; i++) mg = Math.max(mg, Math.abs(G.gradeAt(f.cum, e, G.lowerIdx(f.cum, a + (b - a) * i / N))));
  if (more) more.innerHTML = [["peak", "נקודה גבוהה", s.max == null ? "—" : `${n(Math.round(s.max))} מ׳`], ["low", "נקודה נמוכה", s.min == null ? "—" : `${n(Math.round(s.min))} מ׳`], ["slope", "שיפוע מרבי", s.ele ? n(Math.round(mg) + "%") : "—"]].map(([i, l, x]) => `<div><small>${ic(i)}${l}</small><b>${x}</b></div>`).join("");
  el.innerHTML = `<b>${ic("walk")}${km(s.dist)}${partial() ? ` <small>/ ${n((f.len / 1000).toFixed(1))}</small>` : ""}</b><span>${updown(s)}${eta(s.h)}</span>`;
}
setInterval(() => { if (S.mode === "edit" && !document.hidden && S.ready && T()) liveStats(); }, 30000);   // שעת ההגעה מתקדמת עם השעון
const dup = t => { const q = dedupe(t); return q.saved > 300 ? q : null; }, tb = (act, icon, label, cls = "", dis = false) => `<button class="t ${cls}" data-act="${act}" ${dis ? "disabled" : ""}>${ic(icon)}<span>${label}</span></button>`;
let toolKey = "";
function renderTools() {
  const t = T(), f = M.flat(t), [a, b] = selR(), k = JSON.stringify([partial(), S.pick != null, t.id, changed(t), t.clips.some(c => c.kind === "rec"), !!S.board, M.canRestore(t, a, b), M.openBy(t) > 2, !!dup(t), f.gaps.length, t.clips.length > 1, P().tracks.length > 1]); if (k === toolKey && $("pb").querySelector(".tools")) return; toolKey = k;
  const paste = S.board ? tb("paste", "paste", "הדבקה") : "", rest = M.canRestore(t, a, b) ? tb("restore", "restore", "להקלטה המקורית") : "";
  $("pb").innerHTML = `<div class="tools" role="toolbar">${partial()
    ? tb("keep", "trim", "להשאיר רק את זה", "main") + tb("del", "del", "מחיקה", "red") + tb("replace", "swap", "החלפה") + tb("start", "begin", "התחלה מכאן") + tb("match", "magnet", "הצמדה") + tb("copy", "copy", "העתקה") + tb("look", "half", "נראות במפה") + tb("newtrack", "out", "למסלול חדש") + tb("reverse", "rev", "היפוך") + rest + (t.clips.some(c => c.kind === "rec") ? tb("clean", "clean", "ניקוי הקלטה") : "") + paste + tb("unsel", "x", "ביטול בחירה")
    : (f.gaps.length ? tb("gapfix", "magnet", f.gaps.length > 1 ? "חיבור פערים" : "חיבור הפער", "main") + (pieces(t.clips).length > 1 ? tb("separate", "split", "להפריד למסלולים", "main") : "") : "") + tb("draw", "pen", "עריכה") + tb("day", "sun", "שמש ותחזית") + tb("start", "begin", "התחלה מכאן") + (dup(t) ? tb("dups", "copy", "ניקוי כפילויות", messy(t) ? "main" : "") : "") + tb("split", "split", "פיצול") + tb("erase", "erase", "מחק") + tb("join", "join", "חיבור מסלולים") + tb("look", "half", "נראות במפה") + tb("shorten", "ruler", "קיצור אורך") + tb("reverse", "rev", "היפוך כיוון") + (M.openBy(t) > 2 ? tb("loop", "loop", "הפיכה למעגלי") : "") + tb("match", "magnet", "הצמדה לשביל") + (t.clips.some(c => c.kind === "rec") ? tb("clean", "clean", "ניקוי הקלטה") : "") + tb("exit", "exit", "יציאה לשביל") + rest + paste + (changed(t) ? tb("compare", "cmp", "השוואה למקור") : "") + tb("details", "info", "פרטים")}</div><div class="tiles more"></div>`;
}
export function render(animate) {
  if (modes[S.mode].need && !T()) return closeMode(); const t = T(), m = modes[S.mode]; renderChips(); $("tl-wrap").hidden = !(S.mode === "edit" && t);
  if (S.mode === "edit") {
    if (!t) { toolKey = ""; $("ph").innerHTML = `<div class="ttl">מסלול חדש<small>מציירים על המפה, או פותחים קובץ קיים</small></div>${S.h.past.length || S.h.next.length ? backFwd(S.h.past.length, S.h.next.length) : ""}`; $("pb").innerHTML = `<div class="body"><button class="primary" data-act="drawnew">${ic("pen")}יצירת מסלול חדש</button><div class="btns"><button class="btn" data-act="open">${ic("file")}פתיחת קובץ</button><button class="btn" data-act="demo">${ic("path")}מסלול לדוגמה</button></div><div class="btns"><button class="btn" data-act="opennav">${ic("nav")}ניווט לפי קובץ</button><button class="btn" data-act="offmaps">${ic("down")}מפות בלי קליטה</button></div><button class="btn" style="width:100%;margin-top:8px" data-act="day">${ic("sun")}שמש ותחזית</button><button class="btn" style="width:100%;margin-top:8px" data-act="exit">${ic("exit")}אני בשטח בלי שביל. איך יוצאים?</button><p class="note">קובץ מוואטסאפ: שומרים בקבצים או בהורדות, ופותחים מכאן. נקראים GPX, KML, KMZ, TCX, FIT ו־GeoJSON.</p></div>`; }
    else {
      const f = M.flat(t), last = S.h.past[S.h.past.length - 1]?.label, nx = S.h.next[S.h.next.length - 1]?.label;
      $("ph").innerHTML = `<div class="st" role="button" tabindex="0" data-act="details" title="פרטי המסלול" aria-label="פרטי המסלול"></div><button class="rb" data-act="undo" ${last ? `title="ביטול: ${esc(last)}"` : "disabled"} aria-label="ביטול">${ic("undo")}</button><button class="rb" data-act="redo" ${nx ? "" : "disabled"} aria-label="ביצוע חוזר">${ic("redo")}</button><button class="pillb" data-act="export">${ic("share")}שיתוף</button>`;
      renderTools(); $("tl-a").textContent = "התחלה"; $("tl-b").innerHTML = km(f.len);
      tl.set(f, eles(f), t.color, { a: S.sel?.a ?? 0, b: S.sel?.b ?? f.len, head: S.head, marks: M.lockPos(t, P().waypoints), clips: t.clips.slice(1).map((_, i) => f.cum[f.start[i + 1]]), animate }); liveStats();
    }
  } else { toolKey = ""; const sc = $("pb").querySelector(".body")?.scrollTop, cs = $("pb").querySelector(".cards, .film")?.scrollLeft, h = m.html(); $("ph").innerHTML = h.head; $("pb").innerHTML = `<div class="body" ${S.same === S.mode ? 'style="animation:none"' : ""}>${h.body}</div>`; const B = $("pb").firstChild; if (S.same === S.mode) { B.scrollTop = sc || 0; const c = B.querySelector(".cards, .film"); if (c && cs) c.scrollLeft = cs; }
    const c0 = B.querySelector(".cards, .film"), on = c0?.querySelector('[aria-pressed="true"]'); if (on) { const r = on.getBoundingClientRect(), q = c0.getBoundingClientRect(), dx = r.left < q.left + 16 ? r.left - q.left - 16 : r.right > q.right - 16 ? r.right - q.right + 16 : 0; if (dx) c0.scrollBy({ left: dx, behavior: S.same === S.mode ? "smooth" : "auto" }); } m.bind?.(B); }
  S.same = S.mode; cutEdge(); S.onRender?.(); renderMap(); m?.draw?.(); S.sheet?.sync(); tick();
}
function renderChips() {
  const p = P(); $("tracks").innerHTML = (p.tracks.length ? `<button class="chipt glass fresh" data-track="new" title="ציור מסלול נוסף. מה שפתוח נשאר על המפה">${ic("pen")}ציור מסלול</button>` : "") + p.tracks.filter(t => !(t.hidden && t.used)).map(t => `<button class="chipt glass ${t.hidden ? "off" : ""}" style="--c:${t.color}" data-track="${t.id}" aria-pressed="${t.id === p.active}"><i></i><span>${esc(t.name)}</span>${t.id === p.active ? ic("more") : ""}</button>`).join("") + (p.tracks.length > 1 ? `<button class="chipt glass" data-track="all">${ic("list")}כל המסלולים</button>` : "") + (p.tracks.length ? `<button class="chipt glass" data-track="+" aria-label="פתיחת קובץ מסלול, בנוסף למה שפתוח">${ic("file")}פתיחת קובץ</button>` : "");
  if (p.active !== S.chip) { const first = S.chip === undefined; S.chip = p.active; $("tracks").querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: first || reduce() ? "auto" : "smooth" }); }
}
new ResizeObserver(() => { const h = $("panel").offsetHeight; document.documentElement.style.setProperty("--panel-h", `calc(${h}px + var(--edge) - .5rem)`); cutEdge(); if ($("panel").classList.contains("moving")) return; document.body.classList.toggle("tall", h > innerHeight * .5); S.refit?.(); }).observe($("panel"));
S.sheet = sheet($("panel"), $("ph"), [$("tl-wrap"), $("pb")], $("tl"), () => { document.body.classList.toggle("tall", $("panel").offsetHeight > innerHeight * .5); if (S.wide && !S.dragged) S.wide(); tick(); });

// ---------- מה מלמדים, לפי הסדר ----------
const phone = () => innerWidth < 900 && matchMedia("(pointer: coarse)").matches, editing = () => S.mode === "edit" && !!T() && S.sheet.get() !== "fold";
lesson({ k: "trim", text: "מושכים את קצה הגרף פנימה כדי לקצר", when: () => editing() && !S.sel && S.pick == null, run: () => hopValue(v => { tl.hop = v; tl.draw(); }) });
lesson({ k: "hands", text: "אפשר לגרור את א ו־ב גם על המפה", when: () => editing() && !!S.sel && !!pool.a, run: () => hop([pool.a, pool.b].map(m => m?.getElement()), "translate(0,-16px)", { pseudoElement: "::after" }) });
lesson({ k: "fine", text: "לדיוק עדין: גוררים, ותוך כדי מרימים את האצבע", when: () => editing() && !!S.sel, run() { const r = $("tl").getBoundingClientRect(), d = document.createElement("div"); d.className = "finger"; d.style.left = r.left + tl.x(tl.a) - 22 + "px"; d.style.top = r.top + r.height / 2 - 15 + "px"; document.body.append(d); const u = hop(d, "translate(14px,-92px)"); return () => { u(); d.remove(); }; } });
lesson({ k: "dn", text: "אפשר להוריד את החלונית ולראות יותר מפה", when: () => phone() && editing() && !S.sel && S.sheet.get() === "open", run: () => hop($("panel"), "translate(0,40px)") });
lesson({ k: "up", text: "מרימים את החלונית כדי להמשיך לערוך", when: () => phone() && !!T() && S.sheet.get() === "fold", run: () => hop($("panel"), "translate(0,-34px)") });
lesson({ k: "more", text: "מרימים את הפס: גרף גדול וכל הכלים", when: () => editing() && !S.sel && S.sheet.get() === "open", run: () => hop($("grab"), "translate(0,-9px)") });
lesson({ k: "opts", text: "מורידים את החלונית ומחליקים בין האפשרויות", when: () => phone() && S.mode === "connect" && S.sheet.get() === "open" && $("pb").querySelectorAll(".opt[data-act]").length > 1, run: () => hop($("panel"), "translate(0,40px)") });
lesson({ k: "tools", text: "מחליקים את הכלים הצידה, יש עוד", when: () => { const t = $("pb").querySelector(".tools"); return phone() && editing() && !!t && t.scrollWidth > t.clientWidth + 40; }, run: () => hop([...$("pb").querySelectorAll(".tools .t")], "translate(46px,0)") });
function cutEdge() { const b = $("pb").querySelector(".body"); b?.classList.toggle("cut", b.scrollHeight - b.scrollTop - b.clientHeight > 8); };
$("pb").addEventListener("scroll", cutEdge, { capture: true, passive: true });
$("pb").addEventListener("scroll", e => { if (e.target.matches?.(".tools") && Math.abs(e.target.scrollLeft) > 24) learn("tools"); }, { capture: true, passive: true });

// ---------- הקשה על המפה במצב עריכה ----------
export function editTap(ll, pt) {
  const p = [ll.lng, ll.lat], mpp = 78271.5 * Math.cos(ll.lat * Math.PI / 180) / 2 ** S.map.getZoom(), tol = mpp * 22; let hit = null;
  for (const t of P().tracks) { if (t.hidden) continue; const f = M.flat(t), q = G.nearestOn(p, f.pts, f.cum), d = q.dist - (t.id === P().active ? tol * .4 : 0); if (q.dist <= tol && (!hit || d < hit.d)) hit = { t, f, d }; }
  if (!hit) {
    const poi = S.map.queryRenderedFeatures([[pt.x - 10, pt.y - 10], [pt.x + 10, pt.y + 10]], { layers: ["pois"].filter(l => S.map.getLayer(l)) })[0];
    if (poi) return poiPop(poi.geometry.coordinates, poi.properties.name, poi.properties.c);
    if (S.sel || S.pick != null || S.tip) { S.tip = false; S.sel = S.pick = S.cands = null; hideToast(); render(); } return;
  }
  if (hit.t.id !== P().active) { activate(hit.t.id); return toast(`עורכים עכשיו את ${esc(hit.t.name)}`, { ms: 2500 }); }
  const c = G.passes(p, hit.f.pts, hit.f.cum, tol).map(x => x.d);
  if (S.pick == null) { S.sel = null; S.pick = S.head = c[0]; S.tip = true; S.cands = c; S.spur = null; for (const d of c) if (S.spur = spurAt(hit.f, d, Math.min(tol, 120))) break; render(); toast(S.spur ? "הסטייה מסומנת. לקטע אחר: הקישו על הסוף שלו" : canStart(hit.t, S.pick) ? "לבחירת קטע: הקישו גם על הסוף שלו" : "עכשיו הקישו על נקודת הסיום של הקטע", c.length > 1 ? { act: "המעבר השני", fn: () => { const i = (S.cands.indexOf(S.pick) + 1) % S.cands.length; S.pick = S.head = S.cands[i]; render(); } } : {}); }
  else {
    const a0 = S.pick, f = hit.f, same = G.hav(G.pointAt(f.pts, f.cum, a0), p) < tol * 1.6, far = d => Math.abs(d - a0) > (same && c.length > 1 ? Math.max(40, tol * 2) : 10), o = c.slice().sort((x, y) => Math.abs(x - a0) - Math.abs(y - a0)).filter(far); let i = 0; if (same && S.spur) { S.sel = { ...S.spur }; S.pick = null; S.head = S.sel.b; hideToast(); if (S.sheet.get() === "fold") S.sheet.set("open"); return render(); } if (!o.length) return;   // נגיעה שנייה באותו מקום: הכוונה למעבר השני, לא לכמה מטרים הלאה
    const snap = (a, b) => { const w = Math.min(tol, 120), s = spurAt(f, (a + b) / 2) || spurAt(f, a, w); return s && Math.abs(s.a - a) < w * 2 + 40 && Math.abs(s.b - b) < w * 2 + 40 ? s : { a, b }; };
    const put = () => { S.sel = snap(Math.min(a0, o[i]), Math.max(a0, o[i])); S.pick = null; S.head = o[i]; if (S.sheet.get() === "fold") S.sheet.set("open"); render(); }; put();
    if (o.length > 1) toast("המסלול עובר כאן יותר מפעם אחת", { act: "המעבר השני", fn: () => { i = (i + 1) % o.length; put(); }, ms: 8000 }); else hideToast();
  }
}
// כרטיס קטן של מקום במפה: מה זה, כמה הוא רחוק מהמסלול, ושתי פעולות
export function poiPop(c, name, kind) {
  const k = POI[kind], t = T(), f = t && !t.hidden && M.flat(t), q = f && G.nearestOn(c, f.pts, f.cum), far = q && q.dist < 30000 ? q.dist < 40 ? `על המסלול, ק״מ ${n((q.d / 1000).toFixed(1))}` : `${q.dist < 1000 ? mt(q.dist) : km(q.dist)} מהמסלול` : "", d = document.createElement("div"); d.className = "place";
  d.innerHTML = `<header><i style="--c:${k?.color || "#111827"}"><canvas width="66" height="66"></canvas></i><div><b>${esc(name || k?.he || "מקום")}</b><small>${[name && k?.he, far].filter(Boolean).join(" · ")}</small></div></header><div class="acts"><button data-p="go" class="go">${ic("nav")}להגיע לכאן</button><button data-p="save">${ic("pin")}לסמן במפה</button></div>`;
  const g = d.querySelector("canvas").getContext("2d"); g.scale(3, 3); g.translate(11, 11); g.scale(1.35, 1.35); g.fillStyle = g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.lineCap = g.lineJoin = "round"; if (k) { g.beginPath(); k.draw(g); }
  const pop = new maplibregl.Popup({ closeButton: false, offset: 16, maxWidth: "none", className: "placep" }).setLngLat(c).setDOMContent(d).addTo(S.map), p = [c[0], c[1]], nm = name || k?.he;
  d.onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; pop.remove(); b.dataset.p === "go" ? setMode("dest", { p, name: nm }) : addWp(p, nm); };
}
export function addWp(p, name = "נקודה", lock = false) { const w = { id: M.uid(), p: [p[0], p[1], null], name, desc: "", lock }; commit({ ...P(), waypoints: [...P().waypoints, w] }, "הוספת נקודה", { sel: S.sel }); setMode("wp", { w }); }

// ---------- שטחי אש ושמורות לאורך קו ----------
export async function zonesOn(lines) {
  if (!lines.every(l => l.every(G.inIL))) return null; const z = await loadData("zones").catch(() => null); if (!z) return null; const out = { mil: new Map(), nr: new Map(), milAll: new Map([["", 0]]), nrAll: new Map([["", 0]]) };
  for (const l of lines) { const cum = G.cumLen(l), L = cum[cum.length - 1], st = Math.max(40, L / 400), S0 = []; for (let d = 0; d <= L; d += st) S0.push(G.pointAt(l, cum, d)); const b = G.bbox(l), hits = { mil: new Set(), nr: new Set() };
    for (const f of z.features) { const bb = f.bb ||= G.bbox((f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).flatMap(q => q[0])); if (bb[0] > b[2] || bb[2] < b[0] || bb[1] > b[3] || bb[3] < b[1]) continue; const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates; let k = 0; S0.forEach((p, i) => { if (polys.some(q => G.inPoly(p, q))) { k++; hits[f.properties.k === "mil" ? "mil" : "nr"].add(i); } }); if (k) { const m = f.properties.k === "mil" ? out.mil : out.nr, nm = f.properties.name || (f.properties.k === "mil" ? "שטח אש" : "שמורת טבע"); m.set(nm, (m.get(nm) || 0) + k * st); } } for (const k of ["mil", "nr"]) out[k + "All"].set("", out[k + "All"].get("") + hits[k].size / S0.length * L); }
  return out;
}
export { M, G, ic, DB };
