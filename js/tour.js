// הדרכה בתוך האפליקציה עצמה: האור עובר בין הכלים האמיתיים, וכל אחד מהם זז ומראה מה הוא עושה
import { S, T, $, tl, closeMode } from "./core.js"; import { hushed } from "./teach.js"; import { demoArt, HAND } from "./intro.js";
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches, tool = a => $("pb").querySelector(`[data-act=${a}]`), wave = u => u < .12 || u > .88 ? 0 : Math.sin((u - .12) / .76 * Math.PI) ** 1.2;
// מפה ריקה: איך מתחילים. החלון האחרון ממשיך למסלול לדוגמה, ושם להסבר על העריכה
const START = [
  { t: "מתחילים מסלול כאן", x: "מקישים על המפה, והקו מתחבר לבד לאורך השבילים.", at: () => tool("drawnew") },
  { t: "כבר יש לכם קובץ?", x: "פותחים מסלול שקיבלתם או הקלטתם, וממשיכים לערוך אותו.", at: () => tool("open") },
  { t: "מוצאים מקום ובוחרים מפה", x: "מחפשים בשם או בנ״צ. הכפתור שליד החיפוש מחליף את סוג המפה ואת מה שרואים עליה.", at: () => [$("q"), $("layers-btn")] },
  { t: "רוצים לראות איך עורכים?", x: "נפתח מסלול לדוגמה ונראה עליו את הכלים.", at: () => tool("demo"), art: 1, next: "להדגמה", skip: "סיום", then: () => S.tour(true) },
];
const EDIT = [
  { t: "כל המסלול, בגרף אחד", x: "מושכים את קצה הגרף פנימה, והמסלול מתקצר.", at: () => $("tl-wrap"), run(ov) {
    const h = finger(ov); return loop(3200, u => { const v = wave(u), r = $("tl").getBoundingClientRect(); tl.hop = v; tl.draw(); h(r.left + tl.x(tl.a) + v * Math.min(46, tl.span * .16) - 4, r.top + r.height * .5, v > .02); }, () => { tl.hop = 0; tl.draw(); }); } },
  { t: "כאן עורכים את הקו", x: "לחיצה ארוכה על הקו וגרירה מעבירות אותו לשביל אחר.", at: () => tool("draw"), art: 1 },
  { t: "עוד כלים מחכים בצד", x: "פיצול, חיבור מסלולים, קיצור אורך ועוד. גוללים הצידה.", at: () => $("pb").querySelector(".tools"), run() {
    const e = $("pb").querySelector(".tools"), m = Math.min(190, e.scrollWidth - e.clientWidth); return loop(4200, u => { e.scrollLeft = -m * wave(u); }, () => { e.scrollLeft = 0; }); } },
  { t: "טעיתם? פשוט מבטלים", x: "החצים מחזירים צעד אחורה וקדימה. כשמוכנים, משתפים.", at: () => ["undo", "redo", "export"].map(a => $("ph").querySelector(`[data-act=${a}]`)) },
];
function loop(ms, f, end) { if (reduce()) { f(.5); return end; } const t0 = performance.now(); let raf = 0; const g = t => { f((t - t0) % ms / ms); raf = requestAnimationFrame(g); }; raf = requestAnimationFrame(g); return () => { cancelAnimationFrame(raf); end(); }; }
function finger(ov) { const e = document.createElement("div"); e.className = "tr-f"; e.innerHTML = `<svg viewBox="-14 -14 44 48">${HAND}</svg>`; ov.append(e); const c = e.querySelector("circle"); return (x, y, on) => { e.style.transform = `translate(${x}px,${y}px)`; e.classList.toggle("on", on || reduce()); c.setAttribute("opacity", on ? .35 : 0); }; }
const box = q => { const r = [q].flat().filter(Boolean).map(e => e.getBoundingClientRect()); if (!r.length) return null; const l = Math.max(6, Math.min(...r.map(e => e.left)) - 6), t = Math.min(...r.map(e => e.top)) - 6, R = Math.min(innerWidth - 6, Math.max(...r.map(e => e.right)) + 6), b = Math.min(innerHeight - 4, Math.max(...r.map(e => e.bottom)) + 6); return { l, t, w: R - l, h: b - t }; };

let open = null;
export function tour() {
  if (open) return; const STEPS = T() ? EDIT : START; if (S.mode !== "edit") closeMode(); S.sheet.get() !== "open" && S.sheet.set?.("open"); hushed(true); try { localStorage.setItem(T() ? "tf_tour" : "tf_tour0", 1); } catch {}
  const back = document.activeElement, ov = document.createElement("div"); ov.id = "tour"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "tr-t");
  ov.innerHTML = `<div class="tr-hole"></div><div class="tr-card"><div class="tr-in" aria-live="polite"></div><div class="tr-nav"><button class="tr-skip">דילוג</button><span class="tr-dots">${STEPS.map(() => "<i></i>").join("")}</span><button class="tr-next">הבא</button></div></div>`; document.body.append(ov);
  const hole = ov.querySelector(".tr-hole"), card = ov.querySelector(".tr-card"), inn = ov.querySelector(".tr-in"), next = ov.querySelector(".tr-next"), skip = ov.querySelector(".tr-skip"); let i = -1, undo = null;
  const place = () => { const b = box(STEPS[i].at()); if (!b) return; Object.assign(hole.style, { transform: `translate(${b.l}px,${b.t}px)`, width: b.w + "px", height: b.h + "px" }); const p = $("panel").getBoundingClientRect(), w = card.offsetWidth, x = Math.max(12, Math.min(innerWidth - w - 12, b.l + b.w / 2 - w / 2)); card.style.transform = `translate(${x}px,${b.t < innerHeight * .3 ? b.t + b.h + 14 : Math.max(12, Math.min(p.top, b.t) - card.offsetHeight - 14)}px)`; };
  const go = n => {
    if (n < 0) return; if (n >= STEPS.length) { bye(); return STEPS[i].then?.(); } undo?.(); undo = null; i = n; const s = STEPS[i];
    inn.innerHTML = `${s.art != null ? `<svg class="tr-art" viewBox="0 0 132 86" aria-hidden="true">${demoArt.svg(s.art)}</svg>` : ""}<h2 id="tr-t">${s.t}</h2><p>${s.x}</p>`; if (!reduce()) inn.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" });
    ov.querySelectorAll(".tr-dots i").forEach((e, j) => e.classList.toggle("on", j === i)); next.textContent = s.next || (i === STEPS.length - 1 ? "מתחילים" : "הבא"); skip.textContent = s.skip || "דילוג"; skip.style.visibility = i === STEPS.length - 1 && !s.skip ? "hidden" : ""; place();
    const a = s.run?.(ov), g = inn.querySelector(".tr-art"), b = g ? loop(3000, u => demoArt.pose(g, s.art, reduce() ? 1.7 : u * 3), () => {}) : null; undo = () => { a?.(); b?.(); ov.querySelector(".tr-f")?.remove(); }; next.focus({ preventScroll: true });
  };
  const key = e => { if (e.key === "Escape") { e.stopImmediatePropagation(); bye(); } else if (e.key === "ArrowLeft") go(i + 1); else if (e.key === "ArrowRight") go(i - 1); else if (e.key === "Tab") { e.preventDefault(); (document.activeElement === next ? skip : next).focus(); } };
  const ro = new ResizeObserver(() => i >= 0 && place()); ro.observe($("panel"));
  const bye = () => { if (!open) return; open = null; undo?.(); ro.disconnect(); removeEventListener("resize", place); removeEventListener("keydown", key, true); ov.classList.remove("on"); ov.style.pointerEvents = "none"; setTimeout(() => { ov.remove(); hushed(false); }, 260); back?.focus?.({ preventScroll: true }); };
  open = bye; addEventListener("resize", place); addEventListener("keydown", key, true); next.onclick = () => go(i + 1); skip.onclick = bye;
  ov.classList.add("still"); go(0); requestAnimationFrame(() => { place(); requestAnimationFrame(() => { ov.classList.remove("still"); ov.classList.add("on"); }); });
}
// בפעם הראשונה על מפה ריקה, ובפעם הראשונה שיש מסלול על המסך, אחרי שהכול נרגע
let wait = 0; const free = () => !open && S.mode === "edit" && !S.sel && $("intro").hidden && $("nav-top").hidden && !document.hidden && !document.body.classList.contains("layon") && !localStorage.getItem(T() ? "tf_tour" : "tf_tour0");
export function maybeTour() { if (wait || !free()) return; wait = setTimeout(() => { wait = 0; if (free()) tour(); }, 1600); }
addEventListener("pointerdown", () => { if (wait) { clearTimeout(wait); wait = 0; setTimeout(maybeTour, 1500); } }, { capture: true, passive: true });
