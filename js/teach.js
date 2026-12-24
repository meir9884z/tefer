// שיעורים קטנים בתנועה, כמו במכ״ם: מה שאפשר לגרור או להרים קופץ שלוש פעמים עם משפט קצר.
// כל שיעור מופיע עד 3 ביקורים, ונעלם לתמיד ברגע שעושים את הפעולה. נגיעה במסך עוצרת אותו.
const K = "tf_l_", get = k => { try { return localStorage.getItem(K + k); } catch { return "ok"; } }, put = (k, v) => { try { localStorage.setItem(K + k, v); } catch {} };
export const knows = k => get(k) === "ok"; export const learn = k => { if (!knows(k)) put(k, "ok"); if (cur?.k === k) stop(); };
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches, list = [], shown = new Set(); let cur = null, tm = 0, last = 0, mute = false;
export const hushed = v => { mute = v; if (v) { clearTimeout(tm); stop(); clearTimeout(tm); } else { last = Date.now(); tick(); } };
export const lesson = o => list.push(o);
function stop() { if (!cur) return; const c = cur; cur = null; clearTimeout(c.t); c.undo?.(); c.tip.classList.remove("on"); setTimeout(() => c.tip.remove(), 260); last = Date.now(); tick(); }
export function tick(ms = 1800) { if (cur) { if (!cur.when()) stop(); return; } clearTimeout(tm); tm = setTimeout(next, Math.max(ms, last + 3200 - Date.now())); }
function next() {
  if (cur || mute || document.hidden || !document.getElementById("intro").hidden) return;
  const o = list.find(o => !shown.has(o.k) && !knows(o.k) && (+get(o.k) || 0) < 3 && o.when()); if (!o) return;
  shown.add(o.k); put(o.k, (+get(o.k) || 0) + 1); const tip = document.createElement("div"); tip.className = "sheet-tip"; tip.setAttribute("role", "status"); tip.textContent = o.text; document.body.append(tip);
  const tops = [document.getElementById("panel").getBoundingClientRect().top], h = document.getElementById("hint"); if (h.classList.contains("show")) tops.push(h.getBoundingClientRect().top); tip.style.top = Math.max(116, Math.min(...tops) - 50) + "px"; requestAnimationFrame(() => tip.classList.add("on"));
  cur = { k: o.k, when: o.when, tip, undo: reduce() ? null : o.run() }; cur.t = setTimeout(stop, 5200);
}
addEventListener("pointerdown", () => cur && stop(), { capture: true, passive: true });
// שלוש קפיצות, ומנוחה אחרי כל אחת
export const hop = (el, move, opt = {}) => { const els = [el].flat().filter(Boolean), z = "translate(0,0)", a = els.map(e => e.animate([{ transform: z }, { transform: move, offset: .22 }, { transform: z, offset: .45 }, { transform: z }], { duration: 1500, iterations: 3, easing: "ease-in-out", ...opt })); return () => a.forEach(x => x.cancel()); };
export const hopValue = set => { const t0 = performance.now(); let raf = 0; const f = t => { const q = (t - t0) / 1500, u = q % 1; if (q >= 3) return set(0); set(u < .45 ? Math.sin(u / .45 * Math.PI) ** 1.4 : 0); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => { cancelAnimationFrame(raf); set(0); }; };
