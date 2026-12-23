// מסך הפתיחה: סיור קצר כמו במכ״ם. החלון הראשון חי ואפשר לגעת בו, והשאר צילומים אמיתיים מהאפליקציה.
// בזמן שמסתכלים, המפה, הנתונים והמסלול לדוגמה כבר נטענים מאחור
import { S, $ } from "./core.js"; import { ic } from "./icons.js"; import { loadData } from "./mapbase.js";
const A = "M34 214C62 196 60 168 88 158S128 176 150 152 158 106 190 98 222 116 240 96", B = "M292 74C318 60 326 88 350 78S372 40 392 34", ST = "M240 96C252 80 262 104 274 92S284 78 292 74";
const H = [8, 14, 24, 22, 34, 46, 40, 52, 62, 56, 44, 50, 38, 28, 33, 24, 16, 20, 12];
const F = [
  ["", "עורכים מסלול כמו סרטון", "פותחים מסלול שקיבלתם, גוררים ידיות, מחברים קטעים ומשתפים בחזרה. נסו לגרור את הידיות שבציר."],
  ["pick", "בוחרים קטע בשתי הקשות", "מקישים על המסלול בהתחלה ובסוף, ומחליטים: למחוק, להשאיר רק אותו, להעתיק או להפוך. תמיד אפשר לבטל."],
  ["join", "מחברים מסלולים", "משווים בין שביל קיים, תוואי מתון וקו ישר, עם מרחק, עלייה והסבר. תוואי מחוץ לשביל הוא הצעה לתכנון, לא דרך בדוקה."],
  ["draw", "משרטטים על המפה", "מקישים נקודות והקו נצמד לשבילים. אפשר גם קו ישר, ציור ביד חופשית או תוואי לפי השטח."],
  ["short", "מקצרים למרחק שרוצים", "בוחרים כמה קילומטרים ללכת ומקבלים הצעות: לסיים מוקדם, להתחיל מאוחר או לחתוך דרך שביל אחר."],
  ["nav", "מנווטים על המסלול", "רואים איפה אתם, כמה נשאר ומתי תגיעו, ומקבלים התרעה כשיורדים מהמסלול. המפה נשמרת גם לשימוש בלי קליטה."],
  ["share", "משתפים בחזרה", "קובץ מסלול שנפתח באפליקציות הניווט, ישר לוואטסאפ או להורדה. המקור נשמר, ואפשר לחזור אליו."],
  [null, "שלוש תנועות שכדאי להכיר", "הקבצים נשארים במכשיר שלכם. בחיפוש שביל נשלחות לשירות הניתוב נקודות הקטע בלבד."],
];
const TIPS = [["גרירה והרמה", "גוררים ידית כדי לקצר, ומרימים את האצבע תוך כדי לדיוק עדין"], ["משיכת החלונית", "למטה כדי לראות יותר מפה, למעלה כדי להמשיך לערוך"], ["לחיצה ארוכה", "על המפה מוסיפה נקודה, ועל קטע מרימה אותו כדי לשנות סדר"]];

// ---------- טעינה ברקע ----------
const warm = { n: 0, of: 0, ready: false, run: null }, W = ms => new Promise(r => setTimeout(r, ms));
function warmUp(say) {
  warm.say = say; say(); if (warm.run) return; const get = u => fetch(u).then(r => { if (!r.ok) throw 0; return r.blob(); });
  const jobs = [() => new Promise(r => { const t = setInterval(() => { if (S.ready) { clearInterval(t); r(); } }, 120); }), () => get("data/demo-a.gpx"), () => get("data/demo-b.gpx"), () => loadData("trails"), () => loadData("pois"), () => loadData("streams"), () => loadData("zones"), () => new Promise(r => { if (S.map.loaded()) r(); else { S.map.once("idle", r); setTimeout(r, 12000); } })];
  if (!navigator.connection?.saveData) jobs.push(() => get("data/cliffs.json")); warm.of = jobs.length; const step = p => Promise.resolve().then(p).catch(() => { warm.bad = true; }).finally(() => { warm.n++; warm.say(); });
  warm.run = (async () => { await step(jobs.shift()); for (const j of jobs) { await step(j); await W(60); } warm.ready = true; warm.say(); })();
}

export function intro({ open, demo, done }) {
  const el = $("intro"), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; el.hidden = false; el.classList.remove("bye");
  const x0 = 46, x1 = 374, hx = i => x0 + (x1 - x0) * i / (H.length - 1), prof = H.map((h, i) => `${hx(i)},${318 - h * .9}`).join(" ");
  const hills = [[110, 120, 64], [292, 170, 78], [214, 40, 44]].map(([cx, cy, r]) => [1, .76, .54, .33].map(k => `<ellipse cx="${cx}" cy="${cy}" rx="${r * k * 1.25}" ry="${r * k * .8}" transform="rotate(-18 ${cx} ${cy})"/>`).join("")).join("");
  el.innerHTML = `<div class="in in-h"><img src="img/icon-192.png" alt=""><b>תפר</b><button id="in-x">דילוג</button></div>
  <div class="in in-ph" id="in-ph"><div class="stage"><svg viewBox="0 0 420 340" role="img" aria-label="הדגמה: חיתוך וחיבור של מסלול">
    <g fill="none" stroke="#cbb58c" stroke-width="1.1" opacity=".75">${hills}</g><path d="M0 196C60 236 120 214 178 236S300 226 420 262" fill="none" stroke="#8cc4ea" stroke-width="3" opacity=".8"/>
    <path d="${A}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path id="i-g" d="${A}" fill="none" stroke="#c2185b" stroke-width="5" stroke-linecap="round" opacity=".18"/><path id="i-a" d="${A}" fill="none" stroke="#c2185b" stroke-width="5.5" stroke-linecap="round"/>
    <g id="i-bg"><path d="${B}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="${B}" fill="none" stroke="#0b6bcb" stroke-width="5.5" stroke-linecap="round"/></g><path id="i-s" d="${ST}" fill="none" stroke="#ffb800" stroke-width="5.5" stroke-linecap="round"/>
    <circle id="i-da" r="8" fill="#ffb800" stroke="#fff" stroke-width="3"/><circle id="i-db" r="8" fill="#ffb800" stroke="#fff" stroke-width="3"/>
    <rect x="22" y="252" width="376" height="74" rx="16" fill="#fff" opacity=".94"/><clipPath id="i-c"><rect id="i-cr" x="${x0}" y="250" width="${x1 - x0}" height="80"/></clipPath>
    <g opacity=".25"><polyline points="${prof}" fill="none" stroke="#c2185b" stroke-width="2"/></g><g clip-path="url(#i-c)"><polygon points="${x0},320 ${prof} ${x1},320" fill="#c2185b" opacity=".2"/><polyline points="${prof}" fill="none" stroke="#c2185b" stroke-width="2.5"/></g>
    <rect id="i-t" y="257" height="4" fill="#ffb800"/><rect id="i-b" y="318" height="4" fill="#ffb800"/><g id="i-ha" style="cursor:grab"><rect x="-34" y="246" width="44" height="86" fill="transparent"/><rect x="-14" y="257" width="14" height="65" rx="5" fill="#ffb800"/><path d="M-5 283-9 289.5-5 296" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/></g><g id="i-hb" style="cursor:grab"><rect x="-10" y="246" width="44" height="86" fill="transparent"/><rect width="14" y="257" height="65" rx="5" fill="#ffb800"/><path d="M5 283 9 289.5 5 296" fill="none" stroke="#111827" stroke-width="2" stroke-linecap="round"/></g>
  </svg><div class="cap" id="i-cap">חותכים</div></div><img id="in-img" alt="" hidden><ul class="in-t" id="in-tips" hidden>${TIPS.map(([b, t]) => `<li><b>${b}</b>${t}</li>`).join("")}</ul></div>
  <div class="in in-w" id="in-w" aria-live="polite"><h1 id="in-ttl"></h1><p id="in-txt"></p></div>
  <div class="in"><div class="in-dots" id="in-dots">${F.map((f, i) => `<button data-i="${i}" aria-label="חלון ${i + 1} מתוך ${F.length}: ${f[1]}"></button>`).join("")}</div>
  <div class="in-nav"><button class="btn" id="in-p">הקודם</button><button class="btn" id="in-d">${ic("path")}מסלול לדוגמה</button><button class="primary" id="in-n">הבא</button><button class="primary" id="in-o">${ic("file")}פתיחת קובץ</button></div><p class="note" id="in-st"></p></div>`;
  const q = i => el.querySelector("#" + i), pa = q("i-a"), L = pa.getTotalLength(), ps = q("i-s"), SL = ps.getTotalLength(); let a = 0, b = 1, touched = false, raf = 0, dead = false, pos = 0;
  const put = (join = 0) => {
    pa.setAttribute("stroke-dasharray", `0 ${a * L} ${(b - a) * L} ${L}`); const xa = x0 + (x1 - x0) * a, xb = x0 + (x1 - x0) * b; q("i-cr").setAttribute("x", xa); q("i-cr").setAttribute("width", Math.max(0, xb - xa)); for (const r of ["i-t", "i-b"]) { q(r).setAttribute("x", xa); q(r).setAttribute("width", xb - xa); }
    q("i-ha").setAttribute("transform", `translate(${xa})`); q("i-hb").setAttribute("transform", `translate(${xb})`); for (const [i, v] of [["i-da", a], ["i-db", b]]) { const p = pa.getPointAtLength(v * L); q(i).setAttribute("cx", p.x); q(i).setAttribute("cy", p.y); }
    q("i-bg").style.opacity = Math.min(1, join * 2.5); q("i-bg").setAttribute("transform", `translate(${(1 - Math.min(1, join * 2.5)) * 46} ${(1 - Math.min(1, join * 2.5)) * -22})`); const s = Math.max(0, Math.min(1, (join - .45) / .45)); ps.style.opacity = s > 0 ? 1 : 0; ps.setAttribute("stroke-dasharray", `${s * SL} ${SL}`);
  };
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, t0 = performance.now(), cap = q("i-cap");
  const loop = now => { if (touched || dead || pos) return; const t = (now - t0) / 1000 % 9.5, k = ease((t - .7) / 1.3) - ease((t - 3.1) / 1), j = ease((t - 4.1) / 2.2) * (1 - ease((t - 8.7) / .6)); a = .26 * k; b = 1 - .2 * (ease((t - 1.3) / 1.2) - ease((t - 3.1) / 1)); cap.textContent = t < 3.5 ? "חותכים" : t < 6.8 ? "מחברים" : "ומשתפים בחזרה"; put(j); raf = requestAnimationFrame(loop); };
  if (reduce) { a = .2; b = 1; put(1); cap.textContent = "חותכים ומחברים"; } else { put(); raf = requestAnimationFrame(loop); }
  const svg = el.querySelector("svg"); for (const [id, k] of [["i-ha", "a"], ["i-hb", "b"]]) { const g = q(id); let d = false; g.addEventListener("pointerdown", e => { d = touched = true; g.setPointerCapture(e.pointerId); cap.textContent = "ככה חותכים"; put(); }); g.addEventListener("pointermove", e => { if (!d) return; const r = svg.getScreenCTM().inverse(), v = (new DOMPoint(e.clientX, e.clientY).matrixTransform(r).x - x0) / (x1 - x0); if (k === "a") a = Math.max(0, Math.min(b - .08, v)); else b = Math.min(1, Math.max(a + .08, v)); put(); }); g.addEventListener("pointerup", () => d = false); g.addEventListener("pointercancel", () => d = false); }
  let run = 0; const imgs = F.filter(f => f[0]).map(f => { const i = new Image(); i.decoding = "async"; i.src = `img/intro/${f[0]}.jpg`; return i; });
  const put2 = i => {
    pos = i; const [img, t, x] = F[i], end = i === F.length - 1; el.querySelector(".stage").hidden = img !== ""; q("in-img").hidden = !img; q("in-tips").hidden = img !== null; if (img) { q("in-img").src = `img/intro/${img}.jpg`; q("in-img").alt = "צילום מסך: " + t; }
    q("in-ttl").textContent = t; q("in-txt").textContent = x; el.querySelectorAll("#in-dots button").forEach((b, j) => j === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")); q("in-p").hidden = !i || end; q("in-n").hidden = end; q("in-o").hidden = q("in-d").hidden = !end;
    cancelAnimationFrame(raf); if (!i && !touched && !reduce && !dead) raf = requestAnimationFrame(loop);
  };
  const parts = () => [q("in-ph"), q("in-w")];
  const go = async i => {                      // החלון הישן זז קצת הצידה ונמוג, והחדש נכנס מהצד השני
    if (i < 0 || i >= F.length || i === pos) return; const d = i > pos ? 1 : -1, me = ++run;
    if (!reduce) { for (const p of parts()) p.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${d * 16}px)` }], { duration: 140, easing: "ease-in", fill: "forwards" }); await W(140); if (me !== run || dead) return; }
    put2(i); if (F[i][0]) await Promise.race([q("in-img").decode?.().catch(() => {}), W(400)]); if (me !== run || dead) return;
    for (const p of parts()) { p.getAnimations().forEach(a => a.cancel()); if (!reduce) p.animate([{ opacity: 0, transform: `translateX(${-d * 16}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)" }); }
  };
  put2(0); warmUp(() => { const s = q("in-st"); if (!s || dead) return; s.innerHTML = warm.ready ? warm.bad ? "חלק מהמפה עוד לא נטען. אפשר להתחיל, והיא תושלם" : `${ic("check")}המפה מוכנה` : `<span class="spin"></span> המפה נטענת בינתיים, <span class="n">${warm.n}/${warm.of}</span>`; });
  const bye = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); localStorage.setItem("tf_seen2", 1); el.classList.add("bye"); removeEventListener("keydown", key); setTimeout(() => { el.hidden = true; el.innerHTML = ""; done?.(); }, reduce ? 0 : 300); }; S.closeIntro = bye;
  const key = e => { if (e.key === "ArrowLeft") go(pos + 1); else if (e.key === "ArrowRight") go(pos - 1); else if (e.key === "Escape") bye(); }; addEventListener("keydown", key);
  q("in-x").onclick = bye; q("in-n").onclick = () => go(pos + 1); q("in-p").onclick = () => go(pos - 1); q("in-dots").onclick = e => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); };
  q("in-o").onclick = () => { open(); $("file").addEventListener("change", bye, { once: true }); }; q("in-d").onclick = () => { bye(); demo(); };
  let sx = null, sy = 0; el.ontouchstart = e => { sx = e.target.closest("#i-ha,#i-hb") ? null : e.touches[0].clientX; sy = e.touches[0].clientY; }; el.ontouchend = e => { if (sx == null) return; const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(pos + Math.sign(dx)); };
}
