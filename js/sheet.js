// חלונית העריכה הולכת אחרי האצבע או העכבר: למטה מקפלים אותה לשורה אחת ורואים יותר מפה, למעלה פותחים, ועוד למעלה: גרף גבוה וכל הכלים, או תוכן שיש מה לגלול בו
import { learn } from "./teach.js";
export function sheet(p, ph, inner, flex, settled) {     // flex: הגרף, שגדל ברצף יחד עם החלונית
  const grab = p.querySelector("#grab"), ORD = ["fold", "open", "full"];
  let st = "open", mine = false, decided = true, y0 = 0, x0 = 0, h0 = 0, dy = 0, ly = 0, lt = 0, v = 0, S = null, tm = 0;
  const foldH = () => ph.offsetTop + ph.offsetHeight + 10, body = () => p.querySelector(".body");
  const natural = s => { const h = p.style.height, g = flex.style.height, f = p.classList.contains("full"), t = p.style.transition; p.style.transition = flex.style.transition = "none"; p.style.height = "auto"; flex.style.height = ""; p.classList.toggle("full", s === "full"); const r = { h: p.offsetHeight, g: flex.offsetHeight }; p.classList.toggle("full", f); p.style.height = h; flex.style.height = g; void p.offsetHeight; p.style.transition = t; flex.style.transition = ""; return r; };
  const stops = () => { const o = natural("open"), f = natural("full"), r = { fold: foldH(), open: o.h }; if (f.h > o.h + 24) r.full = f.h; r.g = [o.g, f.g]; return r; };
  const names = s => ORD.filter(n => s[n]);
  const set = (s, quiet) => {
    if (s === st && !p.classList.contains("moving")) return; const from = p.getBoundingClientRect().height, g0 = flex.offsetHeight, to = natural(s === "full" ? "full" : "open"), H = s === "fold" ? foldH() : to.h, down = st === "full" || p.classList.contains("full"); st = s; clearTimeout(tm);
    p.classList.toggle("fold", s === "fold"); for (const e of inner) e.inert = s === "fold"; grab.setAttribute("aria-expanded", s !== "fold");
    const end = () => { p.classList.remove("moving", "settle"); p.classList.toggle("full", st === "full"); flex.style.height = ""; p.style.height = st === "fold" ? foldH() + "px" : ""; settled(); };
    if (quiet) return end(); p.classList.add("moving"); p.classList.toggle("full", s === "full" || down); p.style.height = from + "px"; if (to.g) flex.style.height = g0 + "px"; void p.offsetHeight; p.classList.add("settle"); p.style.height = H + "px"; if (to.g) flex.style.height = to.g + "px"; tm = setTimeout(end, 300);
  };
  const go = d => { const N = names(stops()), i = N.indexOf(st) + d; if (!N[i]) return; learn(d > 0 ? N[i] === "full" ? "more" : "up" : "dn"); set(N[i]); };
  const start = (x, y, t) => { mine = false; y0 = ly = y; x0 = x; lt = t; v = dy = 0; decided = false; h0 = p.getBoundingClientRect().height; S = null; };
  const move = (x, y, t, target) => {            // מחזיר true כשהגרירה שלנו
    if (decided && !mine) return false; dy = y - y0;
    if (!decided) {
      const dx = x - x0, b = body(), inB = b && b.contains(target), top = !inB || b.scrollTop <= 0, over = inB && b.scrollHeight > b.clientHeight + 2;
      if (Math.abs(dy) < 5 && Math.abs(dx) < 5) return false; decided = true; if (Math.abs(dy) <= Math.abs(dx)) return false;
      S = stops(); mine = dy > 0 ? top && st !== "fold" : st === "fold" || !!S.full && st !== "full" || !over && !inB; if (!mine) return false; clearTimeout(tm); p.classList.remove("settle", "fold"); p.classList.add("moving"); if (S.full) p.classList.add("full");
    }
    const dt = t - lt; if (dt > 0) v = .7 * (y - ly) / dt + .3 * v; ly = y; lt = t;
    const hi = S.full || S.open, h = h0 - dy, soft = o => o * 60 / (60 + o), H = h > hi ? hi + soft(h - hi) * .5 : h < S.fold ? S.fold - soft(S.fold - h) * .2 : h; p.style.height = H + "px";
    if (S.full && S.g[0]) flex.style.height = S.g[0] + (S.g[1] - S.g[0]) * Math.min(1, Math.max(0, (H - S.open) / (S.full - S.open))) + "px"; return true;
  };
  const end = t => {
    decided = true; if (!mine) return false; mine = false; if (t - lt > 90) v = 0; const h = p.getBoundingClientRect().height, N = names(S), was = st; let to;
    if (Math.abs(v) > .4) { const c = N.filter(n => v < 0 ? S[n] > h + 1 : S[n] < h - 1); to = c.length ? c[v < 0 ? 0 : c.length - 1] : N[v < 0 ? N.length - 1 : 0]; } else to = N.reduce((a, n) => Math.abs(S[n] - h) < Math.abs(S[a] - h) ? n : a);
    if (N.indexOf(to) < N.indexOf(was)) learn("dn"); else if (N.indexOf(to) > N.indexOf(was)) learn(to === "full" ? "more" : "up"); set(to); return true;
  };
  p.addEventListener("touchstart", e => { mine = false; decided = true; if (e.touches.length !== 1 || e.target.closest("#tl, .film, input, textarea")) return; start(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp); }, { passive: true });
  p.addEventListener("touchmove", e => { const t = e.touches[0]; if (move(t.clientX, t.clientY, e.timeStamp, e.target) && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const n of ["touchend", "touchcancel"]) p.addEventListener(n, e => end(e.timeStamp));
  // עכבר ועט: גוררים מהפס או מהכותרת. הקשה בלי גרירה ממשיכה לכפתור כרגיל
  p.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch" || e.button || e.target.closest("input, textarea") || !(grab.contains(e.target) || ph.contains(e.target))) return; start(e.clientX, e.clientY, e.timeStamp);
    const id = e.pointerId, mv = q => { if (q.pointerId === id && move(q.clientX, q.clientY, q.timeStamp, ph)) { q.preventDefault(); document.body.classList.add("lifting"); } };
    const up = q => { if (q.pointerId !== id) return; removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); document.body.classList.remove("lifting"); if (end(q.timeStamp)) { const no = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener("click", no, { capture: true, once: true }); setTimeout(() => removeEventListener("click", no, true)); } };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });
  grab.onclick = () => { const N = names(stops()), i = N.indexOf(st); go(i < N.length - 1 ? 1 : -1); };   // הקשה: מרימה שלב, ומלמעלה מורידה
  grab.onkeydown = e => { const d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); go(d); } };
  return { set, get: () => st, sync() { if (st === "fold" && !p.classList.contains("moving")) p.style.height = foldH() + "px"; } };
}
