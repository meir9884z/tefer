// מסלול השמש: בכניסה לאתר היא עולה פעם אחת מהזריחה עד המקום שבו היא עכשיו, ונשארת שם
// קצות הקשת נופלים מעל שני האייקונים: זריחה מימין, שקיעה משמאל
const DUR = 2400, W = 300, H = 82, RX = 136, RY = 64;
const at = p => [W / 2 + RX * Math.cos(Math.PI * p), H - RY * Math.sin(Math.PI * p)];
// [חלק מהיום, צבע שמיים עליון, תחתון, צבע השמש]
const SKY = [[0, "#ffe3c2", "#fff6e9", "#fb923c"], [.2, "#d8ecff", "#f6fbff", "#fbbf24"], [.5, "#c4e2ff", "#f1f9ff", "#fbbf24"], [.8, "#d8ecff", "#f6fbff", "#fbbf24"], [1, "#ffd7a8", "#fff1de", "#fb923c"]];
const NIGHT = ["#111c3d", "#293a66"];
const mix = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
const clamp = v => Math.max(0, Math.min(1, v));

// p הוא המקום של השמש ביום: 0 זריחה, 1 שקיעה. מתחת ל-0 או מעל 1 זה לילה
export function frame(p) {
  const q = clamp(p), i = Math.max(1, SKY.findIndex(s => s[0] >= q)), a = SKY[i - 1], b = SKY[i], k = clamp((q - a[0]) / (b[0] - a[0] || 1)), night = p < 0 ? 1 : clamp((p - 1) / .12), [x, y] = at(q);
  return { x, y: y + night * 14, p: p < 0 ? 0 : q, top: mix(mix(a[1], b[1], k), NIGHT[0], night), low: mix(mix(a[2], b[2], k), NIGHT[1], night), sun: mix(a[3], b[3], k), show: 1 - night, night };
}

let started = 0;      // מתי התחילה העלייה. פעם אחת בכל כניסה לאתר, גם אם המסך נבנה מחדש באמצע

export function sunsky(el) {
  if (!el) return; const q = s => el.querySelector(s), orb = q(".orb"), trail = q(".trail"), moon = q(".moon"), stars = q(".stars");
  const draw = f => {
    el.style.background = `linear-gradient(${f.top}, ${f.low})`; el.classList.toggle("night", f.night > .5);
    orb.setAttribute("transform", `translate(${f.x.toFixed(1)} ${f.y.toFixed(1)})`); orb.style.opacity = f.show; orb.style.color = f.sun;
    trail.style.strokeDasharray = `${(f.p * 100).toFixed(1)} 100`; trail.style.opacity = f.p > .01 ? 1 - f.night : 0;
    moon.style.opacity = stars.style.opacity = f.night; moon.setAttribute("transform", `translate(52 ${(40 - 14 * f.night).toFixed(1)})`);
  };
  const to = Math.min(+el.dataset.p, 1.12);
  if (to < 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(frame(to));
  const tick = () => { if (!el.isConnected) return; const k = clamp((performance.now() - started) / DUR); draw(frame(to * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(tick); };
  started ||= performance.now(); tick();
}

const plain = v => String(v).replace(/<[^>]*>/g, "");
// שמש על קו האופק, וחץ שאומר אם היא עולה או יורדת
const horizon = up => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18a5 5 0 0 1 10 0" fill="#fbbf24"/><path d="M3 21h18M3.5 16.5l1.800 .7M20.5 16.5l-1.800 .7M6 12l1.300 1.300M18 12l-1.300 1.300"/><path d="${up ? "M12 10V3M9.500 5.500L12 3l2.500 2.500" : "M12 3v7M9.500 7.500L12 10l2.500-2.500"}"/></svg>`;
export const skyHtml = (rise, set, hours, p) => `<div class="sky" data-p="${p.toFixed(3)}" role="img" aria-label="זריחה ${plain(rise)}, שקיעה ${plain(set)}, ${plain(hours)} שעות אור">
  <svg viewBox="0 0 ${W} 96" aria-hidden="true">
    <g class="stars" fill="#fff" style="opacity:0"><circle cx="96" cy="26" r="1.3"/><circle cx="132" cy="12" r="1"/><circle cx="188" cy="22" r="1.5"/><circle cx="232" cy="14" r="1"/><circle cx="262" cy="46" r="1.2"/><circle cx="24" cy="30" r="1"/><circle cx="160" cy="40" r=".9"/></g>
    <path d="M${W / 2 + RX} ${H}A${RX} ${RY} 0 0 0 ${W / 2 - RX} ${H}" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 6"/>
    <path class="trail" d="M${W / 2 + RX} ${H}A${RX} ${RY} 0 0 0 ${W / 2 - RX} ${H}" pathLength="100" fill="none" stroke="#f59e0b" stroke-width="2.5" style="stroke-dasharray:0 100"/>
    <path d="M12 ${H + 9}H${W - 12}" stroke="currentColor" stroke-opacity=".18" stroke-width="1.5" stroke-linecap="round"/>
    <g class="orb" transform="translate(${W / 2} ${H - RY})" style="color:#fbbf24"><circle r="17" fill="currentColor" opacity=".2"/><circle r="9" fill="currentColor"/><g stroke="currentColor" stroke-width="2.2" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M0 -12.5v-3.5" transform="rotate(${a})"/>`).join("")}</g></g>
    <path class="moon" d="M7 4.500A10 10 0 0 1 -4 -9a10 10 0 1 0 11 13.500z" fill="#f1f5f9" style="opacity:0"/>
  </svg>
  <div class="sk-mid"><b>${hours}</b><small>שעות אור</small></div>
  <div class="sk-ends"><div>${horizon(true)}<span>זריחה</span><b>${rise}</b></div><div>${horizon(false)}<span>שקיעה</span><b>${set}</b></div></div>
</div>`;
