// חלונית העריכה הולכת אחרי האצבע: למטה מקפלים אותה לשורה אחת ורואים יותר מפה, למעלה פותחים, ועוד למעלה כשיש מה לגלול
import { learn } from "./teach.js";
export function sheet(p, ph, inner, settled) {
  let st = "open", mine = false, decided = true, y0 = 0, x0 = 0, h0 = 0, dy = 0, ly = 0, lt = 0, v = 0, S = null, tm = 0;
  const foldH = () => ph.offsetTop + ph.offsetHeight + 10, body = () => p.querySelector(".body");
  const natural = s => { const h = p.style.height, f = p.classList.contains("full"), t = p.style.transition; p.style.transition = "none"; p.style.height = "auto"; p.classList.toggle("full", s === "full"); const r = p.offsetHeight; p.classList.toggle("full", f); p.style.height = h; void p.offsetHeight; p.style.transition = t; return r; };
  const stops = () => { const o = { fold: foldH(), open: natural("open") }, f = natural("full"); if (f > o.open + 24) o.full = f; return o; };
  const set = (s, quiet) => {
    if (s === st && !p.classList.contains("moving")) return; const from = p.getBoundingClientRect().height, to = s === "fold" ? foldH() : natural(s); st = s; clearTimeout(tm);
    p.classList.toggle("fold", s === "fold"); p.classList.toggle("full", s === "full"); for (const e of inner) e.inert = s === "fold"; p.querySelector("#grab").setAttribute("aria-expanded", s !== "fold");
    const end = () => { p.classList.remove("moving", "settle"); p.style.height = st === "fold" ? foldH() + "px" : ""; settled(); };
    if (quiet) return end(); p.classList.add("moving"); p.style.height = from + "px"; void p.offsetHeight; p.classList.add("settle"); p.style.height = to + "px"; tm = setTimeout(end, 300);
  };
  p.addEventListener("touchstart", e => {
    mine = false; decided = true; if (e.touches.length !== 1 || e.target.closest("#tl, .film, input, textarea")) return;
    const t = e.touches[0]; y0 = ly = t.clientY; x0 = t.clientX; lt = e.timeStamp; v = dy = 0; decided = false; h0 = p.getBoundingClientRect().height; S = null;
  }, { passive: true });
  p.addEventListener("touchmove", e => {
    if (decided && !mine) return; const t = e.touches[0]; dy = t.clientY - y0;
    if (!decided) {
      const dx = t.clientX - x0, b = body(), inB = b && b.contains(e.target), top = !inB || b.scrollTop <= 0, over = inB && b.scrollHeight > b.clientHeight + 2;
      if (Math.abs(dy) < 5 && Math.abs(dx) < 5) return; decided = true; if (Math.abs(dy) <= Math.abs(dx)) return;
      S = stops(); mine = dy > 0 ? top && st !== "fold" : st === "fold" || !!S.full && st !== "full" || !over && !inB; if (!mine) return; clearTimeout(tm); p.classList.remove("settle", "fold"); p.classList.add("moving"); if (S.full) p.classList.add("full");
    }
    if (e.cancelable) e.preventDefault(); const dt = e.timeStamp - lt; if (dt > 0) v = .7 * (t.clientY - ly) / dt + .3 * v; ly = t.clientY; lt = e.timeStamp;
    const hi = S.full || S.open, h = h0 - dy, soft = o => o * 60 / (60 + o); p.style.height = (h > hi ? hi + soft(h - hi) * .5 : h < S.fold ? S.fold - soft(S.fold - h) * .2 : h) + "px";
  }, { passive: false });
  const end = () => {
    if (!mine) return; mine = false; const h = p.getBoundingClientRect().height, N = Object.keys(S), was = st; let to;
    if (Math.abs(v) > .4) { const c = N.filter(n => v < 0 ? S[n] > h + 1 : S[n] < h - 1); to = c.length ? c[v < 0 ? 0 : c.length - 1] : N[v < 0 ? N.length - 1 : 0]; } else to = N.reduce((a, n) => Math.abs(S[n] - h) < Math.abs(S[a] - h) ? n : a);
    if (N.indexOf(to) < N.indexOf(was)) learn("dn"); else if (N.indexOf(to) > N.indexOf(was)) learn("up"); set(to);
  };
  p.addEventListener("touchend", end); p.addEventListener("touchcancel", end);
  p.querySelector("#grab").onclick = () => { learn(st === "fold" ? "up" : "dn"); set(st === "fold" ? "open" : "fold"); };
  return { set, get: () => st, sync() { if (st === "fold" && !p.classList.contains("moving")) p.style.height = foldH() + "px"; } };
}
