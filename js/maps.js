// כפתור המפות פותח רשימה מלאה: סוג המפה ומה רואים עליה.
// "השוואת מפות בלייב" מחליפה אותה בשורה נמוכה של תמונות חיות, ותפר שגוררים בין שתי מפות של אותו מקום
import { S, $, setMode } from "./core.js"; import { region } from "./countries.js"; import { ic } from "./icons.js"; import { layerState as L, applyLayers, dressMap } from "./mapbase.js";
const MAPS = [["outdoor", "טיולים"], ["ihm", "Israel Hiking"], ["otm", "טופו"], ["sat", "לוויין"], ["white", "מפה לבנה"]], nameOf = k => MAPS.find(m => m[0] === k)[1];
const SHOW = [["trails", "שבילים מסומנים"], ["paths", "שבילים לא מסומנים ודרכי עפר"], ["zones", "שמורות ושטחי אש"], ["streams", "נחלים"], ["pois", "נקודות עניין"], ["km", "מספרי ק״מ על המסלול"], ["grid", "רשת ריבועים של ק״מ"], ["contours", "קווי גובה"], ["hillshade", "הצללת תבליט"], ["relief", "מפת חום של גובה"]];
const HEAVY = ["trk", "gaps", "sel", "orig", "alts", "draft", "ghost", "spots", "ends", "head", "km", "nav-p", "nav-b", "rec", "grid", "trails", "streams", "zones", "pois", "contour-src"], el = $("layers"), slow = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let on = false, cmp = false, seam = null, last = null, shots = null;

function list() {
  const b = k => `<button data-base="${k}" aria-pressed="${k === L.base}">${nameOf(k)}</button>`;
  el.innerHTML = `<div class="lh"><b>מפות</b><button class="rb" data-x aria-label="סגירה">${ic("x")}</button></div><section><div class="seg">${b("outdoor")}${b("white")}${b("sat")}</div><div class="seg">${b("ihm")}${b("otm")}</div><button class="btn cmpb" data-cmp>${ic("cmp")}השוואת מפות בלייב</button></section>
  <section><h3>מה רואים על המפה</h3>${SHOW.map(([k, t]) => `<label class="row">${t}<input type="checkbox" class="sw" data-l="${k}" ${L[k] ? "checked" : ""}></label>`).join("")}</section><section><button class="btn" data-region>${region().flag || "🌍"} איפה מטיילים: ${region().rname || region().name}</button><button class="btn" id="off-btn">${ic("down")}מפות בלי קליטה</button><button class="btn" id="cv-btn">${ic("eye")}התאמה לעיוורון צבעים</button></section>
  <div class="credits">מפה ושבילים: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>, Israel Hiking Map, OpenTopoMap. גבהים: Terrain Tiles (Mapzen, SRTM). ניתוב: Valhalla (FOSSGIS) ו־BRouter. לוויין: Esri, Maxar. בחיפוש שביל והצמדה נשלחות לשירות הניתוב הקואורדינטות של הקטע בלבד.</div>`;
}
function html() {
  if (!cmp) return list(); const cur = seam ? seam.base : L.base;
  el.innerHTML = `<div class="mh"><button class="rb" data-back aria-label="חזרה לרשימת המפות">${ic("right")}</button><div class="seg">${[[1, "שתי מפות"], [0, "מפה אחת"]].map(([k, t]) => `<button data-two="${k}" aria-pressed="${!!seam === !!k}">${t}</button>`).join("")}</div><button class="rb" data-x aria-label="סגירה">${ic("x")}</button></div>
  <div class="mrow" role="radiogroup" aria-label="בחירת מפה">${MAPS.map(([k, t]) => `<button class="mcard" role="radio" data-base="${k}" aria-checked="${k === cur}"><canvas width="360" height="240"></canvas><span>${t}</span></button>`).join("")}</div>`;
  row().addEventListener("scroll", settle, { passive: true }); shots?.paint();
}
function compare(v) { cmp = v; el.classList.toggle("low", v); document.body.classList.toggle("cmpon", v); if (v) { sew(); html(); center(); shots = photographer(); } else { unseam(); shots?.end(); shots = null; byHand = false; if (on) html(); } }
const row = () => el.querySelector(".mrow"), mid = e => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }, chosen = () => el.querySelector('.mcard[aria-checked="true"]');
const center = smooth => { const r = row(), c = chosen(); if (r && c) r.scrollTo({ left: r.scrollLeft + mid(c) - mid(r), behavior: smooth && !slow() ? "smooth" : "instant" }); };
// החלקה ביד בוחרת את המפה שנעצרה באמצע
let touch = false, byHand = false, wait = 0;
function settle() { clearTimeout(wait); wait = setTimeout(() => { if (touch || !byHand || !on) return; byHand = false; if (row().scrollWidth <= row().clientWidth + 2) return; const m = mid(row()), c = [...el.querySelectorAll(".mcard")].sort((a, b) => Math.abs(mid(a) - m) - Math.abs(mid(b) - m))[0]; if (c) pick(c.dataset.base); }, 110); }
el.addEventListener("touchstart", e => { if (e.target.closest(".mrow")) touch = byHand = true; }, { passive: true }); for (const n of ["touchend", "touchcancel"]) addEventListener(n, e => { if (touch && !e.touches.length) { touch = false; settle(); } }, { passive: true });
function pick(k, smooth) {
  if (seam) { seam.base = k; dressMap(seam.m, k); seam.names(); } else if (k !== L.base) { last = L.base; L.base = k; applyLayers(); }
  if (!cmp) return el.querySelectorAll("[data-base]").forEach(b => b.setAttribute("aria-pressed", b.dataset.base === k));
  el.querySelectorAll(".mcard").forEach(c => c.setAttribute("aria-checked", c.dataset.base === k)); if (smooth) center(true);
}
el.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; if ("x" in b.dataset) return S.layers(false); if ("region" in b.dataset) { S.layers(false); return setMode("region"); } if ("back" in b.dataset) return compare(false); if ("cmp" in b.dataset) return compare(true); if (b.dataset.base) { byHand = false; return pick(b.dataset.base, true); }
  if (b.dataset.two) { if (!!+b.dataset.two !== !!seam) { seam ? unseam() : sew(); html(); center(); } }
});
el.addEventListener("change", e => { const k = e.target.dataset.l; if (k) { L[k] = e.target.checked; applyLayers(); } });
el.addEventListener("keydown", e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!d || !e.target.closest(".mcard")) return; e.preventDefault(); const c = [...el.querySelectorAll(".mcard")], n = c[c.indexOf(e.target.closest(".mcard")) + d]; if (n) { n.focus({ preventScroll: true }); pick(n.dataset.base, true); } });

const clone = (box, drop, o) => {
  const st = S.map.getStyle(); st.layers = st.layers.filter(l => !drop.includes(l.source)); for (const k of drop) delete st.sources[k]; delete st.terrain;
  const m = new maplibregl.Map({ container: box, style: st, interactive: false, attributionControl: false, fadeDuration: 0, center: S.map.getCenter(), zoom: S.map.getZoom(), bearing: S.map.getBearing(), pitch: S.map.getPitch(), maxPitch: 60, ...o });
  m.on("styleimagemissing", e => { const i = S.map.getImage(e.id); if (i && !m.hasImage(e.id)) m.addImage(e.id, i.data, { pixelRatio: i.pixelRatio, sdf: i.sdf }); }); return m;
};
// ---------- התמונות: מפה קטנה אחת, נסתרת, מתלבשת בכל פעם כמפה אחרת ומצטלמת ----------
function photographer() {
  const box = document.createElement("div"); box.style.cssText = "position:fixed;left:-999px;top:0;width:180px;height:120px"; box.setAttribute("aria-hidden", "true"); document.body.append(box);
  const got = {}; let m = null, run = 0, dead = false, bad = false, tm = 0;
  const idle = () => new Promise(r => { const t = setTimeout(r, 5000); m.once("idle", () => { clearTimeout(t); r(); }); m.triggerRepaint(); });
  const paint = () => { for (const c of el.querySelectorAll(".mcard")) { const g = got[c.dataset.base]; c.classList.toggle("none", !!g?.bad); if (g?.c) c.querySelector("canvas").getContext("2d").drawImage(g.c, 0, 0, 360, 240); } };
  const shoot = async () => {
    const me = ++run; if (!m) { m = clone(box, HEAVY, { pixelRatio: 2, canvasContextAttributes: { preserveDrawingBuffer: true } }); m.on("error", e => { if (/^r-/.test(e.sourceId || "")) bad = true; }); await new Promise(r => { m.once("load", r); setTimeout(r, 5000); }); }
    if (dead || me !== run) return; m.jumpTo({ center: S.map.unproject(eye()), zoom: Math.max(4, S.map.getZoom() - .6), bearing: S.map.getBearing() });
    for (const [k] of [...MAPS].sort((a, b) => (b[0] === L.base) - (a[0] === L.base))) { if (dead || me !== run) return; bad = false; try { dressMap(m, k); await idle(); if (dead || me !== run) return; const c = document.createElement("canvas"); c.width = 360; c.height = 240; c.getContext("2d").drawImage(m.getCanvas(), 0, 0, 360, 240); got[k] = { c, bad }; paint(); } catch (e) { console.warn("thumb", e); } }
  };
  const later = () => { clearTimeout(tm); tm = setTimeout(shoot, 450); }; S.map.on("moveend", later); tm = setTimeout(shoot, 260);
  return { paint, end() { dead = true; clearTimeout(tm); S.map.off("moveend", later); m?.remove(); box.remove(); } };
}
// אמצע החלק הפנוי של המפה, מעל החלונית
const eye = () => { const r = el.getBoundingClientRect(); return [innerWidth / 2, Math.max(120, r.top) / 2 + 40]; };

// ---------- התפר ----------
function sew() {
  const cc = S.map.getCanvasContainer(), box = document.createElement("div"); box.className = "twin"; box.setAttribute("aria-hidden", "true"); S.map.getCanvas().after(box);
  const h = document.createElement("div"); h.id = "seam"; h.innerHTML = `<div class="sline"></div><button class="sknob" role="slider" aria-label="התפר בין שתי המפות. חצים מזיזים" aria-valuemin="0" aria-valuemax="100">${ic("left")}${ic("right")}</button><button class="sname l"></button><button class="sname r"></button>`; document.body.append(h);
  const size = () => { const c = S.map.getContainer(); box.style.width = c.clientWidth + "px"; box.style.height = c.clientHeight + "px"; }; size();
  const base = last && last !== L.base ? last : L.base === "outdoor" ? "ihm" : "outdoor", m = clone(box, []), knob = h.querySelector(".sknob"); let x = .5, raf = 0;
  const ready = () => dressMap(m, seam?.base || base); m.once("style.load", ready); m.on("error", () => {});
  const put = v => { x = Math.min(.96, Math.max(.04, v)); const p = x * innerWidth; box.style.clipPath = `inset(0 ${innerWidth - p}px 0 0)`; h.style.setProperty("--x", p + "px"); knob.setAttribute("aria-valuenow", Math.round(x * 100)); };
  const sync = () => m.jumpTo({ center: S.map.getCenter(), zoom: S.map.getZoom(), bearing: S.map.getBearing(), pitch: S.map.getPitch() }), re = () => { size(); m.resize(); sync(); put(x); };
  S.map.on("move", sync); addEventListener("resize", re); let off = null;
  h.onpointerdown = e => { if (!e.target.closest(".sknob, .sline")) return; e.preventDefault(); cancelAnimationFrame(raf); off = e.clientX - x * innerWidth; h.setPointerCapture(e.pointerId); }; h.onpointermove = e => { if (off != null) put((e.clientX - off) / innerWidth); }; h.onpointerup = h.onpointercancel = () => { off = null; };
  knob.onkeydown = e => { const d = { ArrowRight: .04, ArrowLeft: -.04 }[e.key]; if (d) { e.preventDefault(); put(x + d); } };
  const names = () => { for (const [q, k] of [[".l", seam.base], [".r", L.base]]) { const b = h.querySelector(q); b.innerHTML = `${nameOf(k)}<b>לבחור</b>`; b.setAttribute("aria-label", `לבחור: ${nameOf(k)}`); b.onclick = () => { unseam(); pick(k); S.layers(false); }; } };
  seam = { m, base, names, end() { cancelAnimationFrame(raf); S.map.off("move", sync); removeEventListener("resize", re); m.remove(); box.remove(); h.remove(); } }; names(); put(.5);
  if (!slow()) { const t0 = performance.now(), go = t => { const u = Math.min(1, (t - t0) / 1100); put(.5 + Math.sin(u * Math.PI * 2) * .14 * (1 - u)); if (u < 1) raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go); }      // זז פעם אחת, כדי שיראו שאפשר לגרור
}
function unseam() { seam?.end(); seam = null; }

export function maps(v) {
  if (v === on) return; on = v; el.classList.toggle("open", v); $("layers-btn").setAttribute("aria-expanded", v); document.body.classList.toggle("layon", v);
  if (v) { html(); el.scrollTop = 0; } else { compare(false); el.innerHTML = ""; }
}
export const mapsOpen = () => on;
new ResizeObserver(() => el.offsetHeight && document.documentElement.style.setProperty("--lay-h", el.offsetHeight + "px")).observe(el);
