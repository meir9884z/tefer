// ניווט על המסלול: איפה אני, כמה נשאר, הפנייה הבאה, והתרעה כשיורדים מהמסלול
import { updown, S, P, T, $, modes, setMode, closeMode, head, toast, hideToast, render, stats, eles, fc, ls, setSrc, esc, n, km, hm, M, G, ic } from "./core.js"; import { Follow, turns, turnBy } from "./follow.js"; import { download, lineTiles, nameMap } from "./offline.js"; import { hold, free, pocket, dim } from "./wake.js"; import { startRec, finishRec, recording, recNav } from "./rec.js"; import { askDrive } from "./driveui.js";
let N = null, au = null; const spin = '<span class="spin"></span>', KEY = "tf_nav", DIRS = ["צפון", "צפון־מזרח", "מזרח", "דרום־מזרח", "דרום", "דרום־מערב", "מערב", "צפון־מערב"], dir = b => DIRS[Math.round(b / 45) % 8];
const pref = { voice: false, up: false, rec: true, ...JSON.parse(localStorage.getItem("tf_navp") || '{}') }, keep = () => localStorage.setItem("tf_navp", JSON.stringify(pref)), reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const track = () => N.rev ? M.reverseTrack(T()) : T(), clock = d => n(d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" }));
// ---------- קול ----------
function beep(k) { try { navigator.vibrate?.(k === "off" ? [180, 90, 180] : 60); } catch {} if (!au) return; const f = { off: [660, 440], back: [520, 780], turn: [700] }[k] || [600]; f.forEach((h, i) => { const o = au.createOscillator(), g = au.createGain(), t = au.currentTime + i * .2; o.frequency.value = h; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .18); o.connect(g).connect(au.destination); o.start(t); o.stop(t + .2); }); }
const heb = () => window.speechSynthesis?.getVoices().find(v => /^(he|iw)/i.test(v.lang));
function say(t) { if (!pref.voice || !window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(t), v = heb(); u.lang = "he-IL"; if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); }
const meters = m => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} מטר` : `${(m / 1000).toFixed(1)} קילומטר`;
// ---------- שמירת המפה לאורך המסלול, כדי שתעבוד בלי קליטה ----------
async function offline() {
  const my = N; if (navigator.onLine === false || !("caches" in window)) { my.off = navigator.onLine === false ? "אין קליטה עכשיו. יוצגו רק חלקי מפה שכבר נשמרו." : "הדפדפן הזה לא מאפשר לשמור מפות."; return prep(); }
  const f = N.f, L = [], id = "t-" + T().id; for (let d = 0; d <= f.len; d += 150) L.push(G.pointAt(f.pts, f.cum, d)); const r = await download(id, lineTiles(L), { on: j => { if (j && N === my) { my.total = j.n; my.saved = j.i; prep(); } } });
  if (r?.ok) nameMap(id, T()?.name ? "לאורך " + T().name : "מסלול"); if (N !== my || !r) return; my.ok = r.ok; my.off = r.ok ? "המפה לאורך המסלול נשמרה, וזמינה גם בלי קליטה." : r.full ? "אין מספיק מקום בטלפון לשמור את המפה." : "חלק מהמפה לא נשמר. נסו שוב עם קליטה טובה יותר."; prep();
}
const prep = () => { const e = $("nav-off"); if (e && N) e.innerHTML = N.off ? `${N.ok ? ic("check") : ""}${N.off}` : `${spin} שומר את המפה לשימוש בלי קליטה${N.total ? ` · ${n(Math.round((N.saved || 0) / N.total * 100) + "%")}` : ""}`; };

modes.nav = {
  enter(o = {}) { const t = T(); N = { rev: !!o.rev, d: o.d ?? null, follow: true, hist: [], mv: 0, pd: 0, spoke: -1 }; if (!t) return; N.f = M.flat(track()); eles(N.f); if (!S.map) return; if (o.resume) start(); else { offline(); S.map.once("idle", () => {}); } },
  leave() {
    navigator.geolocation?.clearWatch(N?.w); clearInterval(N?.tick); removeEventListener("deviceorientationabsolute", compass); removeEventListener("deviceorientation", compass); S.map.off("dragstart", drag); N?.m?.remove(); const went = N?.go; N = null; free("nav"); window.speechSynthesis?.cancel();
    for (const s of ["nav-p", "nav-b"]) setSrc(s, fc([])); $("nav-top").hidden = true; document.body.classList.remove("navon"); if (Math.abs(S.map.getBearing()) > 1) S.map.easeTo({ bearing: 0, duration: 400 }); try { localStorage.removeItem(KEY); } catch {}
    if (went && recNav()) setTimeout(() => { const r = finishRec({ active: false }); if (r && S.mode === "edit" && askDrive([r.t])) return; if (r) toast(`הניווט הסתיים. ההליכה נשמרה כמסלול · ${km(r.dist)}`, { ms: 8000 }); }, 0);
  },
  html() {
    const t = T(); if (!t) return { head: head("ניווט"), body: "" }; const f = N.f, s = stats(f);
    if (!N.go) return { head: head(esc(t.name), "ניווט על המסלול"), body: `<div class="tiles"><div><small>מרחק</small><b>${km(f.len)}</b></div><div><small>זמן הליכה</small><b>${hm(s.h)}</b></div><div><small>עלייה</small><b>${n(Math.round(s.up))} מ׳</b></div></div>
      <div class="seg" style="margin-top:10px"><button data-act="dir" data-v="" aria-pressed="${!N.rev}">מההתחלה לסוף</button><button data-act="dir" data-v="1" aria-pressed="${N.rev}">בכיוון ההפוך</button></div>
      <label class="row" style="margin-top:8px">להקליט את ההליכה<input type="checkbox" class="sw" data-sw="rec" ${pref.rec || recording() ? "checked" : ""} ${recording() ? "disabled" : ""}></label><button class="primary" style="margin-top:6px" data-act="go">${ic("nav")}התחלה</button><p class="note" id="nav-off"></p><p class="note">כשהמסך נכבה, הדפדפן עוצר את המיקום. להליכה עם הטלפון בכיס יש ״מצב כיס״: מסך שחור ונעול, וההתרעות ממשיכות. המיקום נשאר במכשיר.${f.gaps.length ? ` במסלול ${f.gaps.length === 1 ? "יש פער אחד" : `יש ${n(f.gaps.length)} פערים`} בלי דרך מסומנת.` : ""}</p>` };
    return { head: `<div class="navs"><div><b id="nv-km"></b><small>נשאר</small></div><div><b id="nv-h"></b><small>זמן</small></div><div><b id="nv-at"></b><small>הגעה</small></div></div><button class="pillb end" data-act="stop">סיום</button>`, body: `<div class="navp" id="nv-prof">${profile(f)}</div><div class="navm" id="nv-more"></div><div class="btns nb"><button class="btn" data-act="voice" aria-pressed="${pref.voice}">${ic(pref.voice ? "vol" : "mute")}${pref.voice ? "קול פועל" : "קול כבוי"}</button><button class="btn" data-act="up" aria-pressed="${pref.up}">${ic("north")}${pref.up ? "לפי ההליכה" : "צפון למעלה"}</button><button class="btn" data-act="center" ${N.follow ? "disabled" : ""}>${ic("me")}מרכוז</button><button class="btn" data-act="pk">${ic("pad")}כיס</button></div>` };
  },
  draw() { if (!N) return; if (N.go) paint(); else prep(); },
  sw: { rec(v) { pref.rec = v; keep(); } },
  acts: {
    pk() { try { au ||= new (window.AudioContext || window.webkitAudioContext)(); au.resume(); } catch {} pocket(() => N ? `<b>${$("nav-top").querySelector("b")?.innerHTML || ""}</b><span>נשאר ${$("nv-km")?.innerHTML || ""}</span>` : ""); },
    dir(e) { N.rev = !!e.dataset.v; N.f = M.flat(track()); eles(N.f); render(); }, go() { start(); }, stop() { closeMode(); toast("הניווט הסתיים"); },
    voice() { pref.voice = !pref.voice; keep(); render(); if (pref.voice) { if (window.speechSynthesis && !heb() && speechSynthesis.getVoices().length) toast("אין במכשיר הזה קול בעברית, ולכן ההוראות עלולות לא להישמע"); say("ההוראות הקוליות פועלות"); } },
    up() { pref.up = !pref.up; keep(); N.follow = true; render(); cam(true); }, center() { N.follow = true; render(); cam(true); },
  },
};
const W = 600, HH = 46;
function profile(f) { const e = eles(f), pts = []; let lo = Infinity, hi = -Infinity; for (let i = 0; i <= 150; i++) { const v = e[G.lowerIdx(f.cum, f.len * i / 150)]; pts.push(v); if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } if (lo === Infinity) return `<svg viewBox="0 0 ${W} ${HH}" preserveAspectRatio="none"><path class="a" d="M0 30H${W}V${HH}H0Z"/><rect id="nv-x" width="0" height="${HH}"/></svg>`; const r = Math.max(40, hi - lo), y = v => HH - 4 - ((v ?? lo) - lo) / r * (HH - 10); return `<svg viewBox="0 0 ${W} ${HH}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M0 ${HH}L${pts.map((v, i) => `${(i * W / 150).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}L${W} ${HH}Z"/><rect id="nv-x" width="0" height="${HH}"/></svg><i id="nv-dot"></i>`; }

function start() {
  if (!navigator.geolocation) return toast("אין במכשיר הזה שירות מיקום", { err: true });
  try { au ||= new (window.AudioContext || window.webkitAudioContext)(); au.resume(); } catch {} const O = window.DeviceOrientationEvent; if (O?.requestPermission) O.requestPermission().then(r => { if (r === "granted") addEventListener("deviceorientation", compass); }).catch(() => {}); else addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", compass);
  if (!S.map.getSource("nav-p")) { for (const s of ["nav-p", "nav-b"]) S.map.addSource(s, { type: "geojson", data: fc([]) }); const J = { "line-cap": "round", "line-join": "round" }; S.map.addLayer({ id: "nav-p", type: "line", source: "nav-p", layout: J, paint: { "line-color": "#9ca3af", "line-width": ["interpolate", ["linear"], ["zoom"], 9, 4, 15, 7.5] } }, "trk-a"); S.map.addLayer({ id: "nav-b", type: "line", source: "nav-b", layout: J, paint: { "line-color": "#b91c1c", "line-width": 3, "line-dasharray": [.2, 1.9] } }); }
  N.go = true; N.F = new Follow(N.f, N.d); N.turns = turns(N.f); N.wps = P().waypoints.map(w => ({ w, q: G.nearestOn(w.p, N.f.pts, N.f.cum) })).filter(x => x.q.dist < 120).map(x => ({ name: x.w.name, d: x.q.d })).sort((a, b) => a.d - b.d); N.t0 = Date.now();
  S.map.on("dragstart", drag); hold("nav"); if (pref.rec) startRec({ nav: true }); document.body.classList.add("navon"); $("nav-top").hidden = false; top("me", "מחפש את המיקום שלכם…", ""); S.sheet?.set("open", true); render();
  watch();
  N.tick = setInterval(() => { if (N?.p && Date.now() - N.at > 25000) top("me", "המיקום לא מתעדכן", `עדכון אחרון לפני ${n(Math.round((Date.now() - N.at) / 1000))} שניות`, "off"); }, 5000);
}
function watch() { navigator.geolocation.clearWatch(N.w); N.w = navigator.geolocation.watchPosition(fix, e => { if (!N) return; if (e.code === 1) { closeMode(); toast("אין הרשאה למיקום. אפשר לאשר אותה בהגדרות הדפדפן לאתר הזה", { err: true }); } else if (!N.p) top("me", "עוד אין קליטת לוויין", "צאו לשמיים פתוחים וחכו רגע"); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 }); }
document.addEventListener("visibilitychange", () => { if (!document.hidden && N?.go) watch(); });   // אחרי שהמסך נכבה חלק מהדפדפנים לא מחדשים את המיקום לבד
const drag = () => { if (N?.follow) { N.follow = false; render(); } };
function compass(e) { if (!N) return; const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null) return; N.comp = (h + (screen.orientation?.angle || 0)) % 360; if (!N.hdT) N.hdT = setTimeout(() => { if (N) { N.hdT = 0; face(); if (pref.up && N.follow && !(N.v > .7)) cam(); } }, 180); }
const heading = () => N.v > .7 && N.hd != null ? N.hd : N.comp ?? N.hd;
function face() { const h = heading(); if (!N.m || h == null) return; N.m.getElement().classList.add("h"); N.m.setRotation(h); }
function cam(snap) { if (document.hidden || document.body.classList.contains("inpocket") && !snap) return; if (!N?.p || !N.follow) return; const h = heading(), z = S.map.getZoom(), up = pref.up && h != null, y = innerHeight - $("panel").offsetHeight; S.map.easeTo({ center: N.p, bearing: up ? h : 0, zoom: !N.zoomed || snap && z < 14 ? 16 : z, offset: [0, (y - innerHeight) / 2 + (up ? y * .17 : 40)], duration: reduce() ? 0 : snap || !N.zoomed ? 700 : 900, easing: x => x }); N.zoomed = true; }
function fix({ coords: c, timestamp: t }) {
  if (!N) return; const p = [c.longitude, c.latitude], prev = N.p, dt = prev ? (t - N.ts) / 1000 : 0; if (c.accuracy > 150 && prev) return; N.p = p; N.at = Date.now(); N.ts = t; N.acc = c.accuracy; N.alt = c.altitude;
  N.hist.push({ p, t }); while (N.hist.length > 12) N.hist.shift(); const far = N.hist.slice().reverse().find(h => G.hav(h.p, p) > Math.max(8, Math.min(20, c.accuracy * .6))); if (far) N.hd = G.bearing(far.p, p); if (c.heading != null && c.speed > .7) N.hd = c.heading; const moved = prev ? G.hav(prev, p) : 0; N.v = c.speed ?? (dt > 0 ? moved / dt : 0);
  if (!N.m) { const el = document.createElement("div"); el.className = "medot"; N.m = new maplibregl.Marker({ element: el, rotationAlignment: "map" }).setLngLat(p).addTo(S.map); } N.m.setLngLat(p); face();
  const r = N.r = N.F.update(p, c.accuracy); if (r.state === "on" && r.ev !== "join" && N.ld != null && dt > 0 && dt < 60 && r.d > N.ld && r.d - N.ld < 400) { N.mv += dt; N.pd += stats(N.f, N.ld, r.d).h * 3600; } N.ld = r.state === "on" ? r.d : null;
  if (r.ev === "off") { beep("off"); say("ירדתם מהמסלול"); } if (r.ev === "back") { beep("back"); say("חזרתם למסלול"); } if (r.ev === "join" && N.t0 && Date.now() - N.t0 > 8000) beep("back");
  if (r.ev === "reverse") toast("נראה שהולכים בכיוון ההפוך", { act: "להפוך את הניווט", ms: 10000, fn: () => { const d = N.f.len - N.F.d; N.rev = !N.rev; N.f = M.flat(track()); N.F = new Follow(N.f, d); N.turns = turns(N.f); N.wps.forEach(w => w.d = N.f.len - w.d); N.wps.sort((a, b) => a.d - b.d); N.ld = null; N.spoke = -1; render(); } });
  if (r.ev === "done") { beep("back"); say("הגעתם לסוף המסלול"); }
  try { if (!N.sv || Date.now() - N.sv > 8000) { N.sv = Date.now(); localStorage.setItem(KEY, JSON.stringify({ p: P().id, t: P().active, d: N.F.on ? N.F.d : null, rev: N.rev, at: Date.now() })); } } catch {}
  paint(); cam(); if (N.first === undefined) { N.first = 1; render(); }
}
const top = (icon, a, b, cls = "", rot = null) => { const e = $("nav-top"); e.className = "navtop glass " + cls; e.innerHTML = `<span class="ni"${rot != null ? ` style="transform:rotate(${rot}deg)"` : ""}>${ic(icon)}</span><div><b>${a}</b>${b ? `<small>${b}</small>` : ""}</div>`; };
function paint() {
  if (!N?.go) return; const f = N.f, r = N.r, d = N.F.d, set = (id, h) => { const e = $(id); if (e && e._h !== h) e.innerHTML = e._h = h; };
  const s = stats(f, d, f.len), k = N.mv > 900 ? G.clamp(N.mv / N.pd, .6, 2) : 1, left = s.h * k; set("nv-km", km(f.len - d)); set("nv-h", hm(left)); set("nv-at", clock(new Date(Date.now() + left * 36e5)));
  const x = $("nv-x"), dot = $("nv-dot"); if (x) x.setAttribute("width", W * d / f.len); if (dot) dot.style.left = d / f.len * 100 + "%";
  if (!r) { set("nv-more", ""); return; } const ap = r.state === "approach", up = b => b - S.map.getBearing();
  const wp = N.wps.find(w => w.d > d + 15), sun = G.sunTimes(new Date(), N.p[0], N.p[1]).set, late = Date.now() + left * 36e5 > +sun - 18e5 && Date.now() < +sun;
  set("nv-more", [s.ele ? `<span class="sx">עוד ${updown(s)}</span>` : "", wp ? `<span>${esc(wp.name)} בעוד ${km(wp.d - d)}</span>` : "", k !== 1 ? "<span>הזמן לפי הקצב שלכם היום</span>" : "", N.acc > 35 ? `<span class="w">דיוק נמוך: ±${n(Math.round(N.acc))} מ׳</span>` : "", late ? `<span class="w">השקיעה ב־${clock(sun)}</span>` : "", dim ? '<span class="w">המסך עלול לכבות. האריכו את זמן הכיבוי בהגדרות</span>' : ""].join(""));
  setSrc("nav-p", fc(!ap && d > 5 ? [ls([...f.pts.slice(0, G.lowerIdx(f.cum, d) + 1), G.pointAt(f.pts, f.cum, d)])] : []));
  if (ap || r.state === "off") {
    const st = f.pts[0], toS = G.hav(N.p, st), q = ap && toS < r.near.dist * 1.6 + 100 ? st : G.pointAt(f.pts, f.cum, r.near.d), m = G.hav(N.p, q), b = G.bearing(N.p, q); setSrc("nav-b", fc([ls([N.p, q])]));
    return ap ? top("up", `${km(m)} עד ${q === st ? "תחילת המסלול" : "המסלול"}`, `לכיוון ${dir(b)}, בקו אווירי`, "", up(b)) : top("up", "ירדתם מהמסלול", `הוא במרחק ${km(m)}, לכיוון ${dir(b)}`, "off", up(b));
  }
  setSrc("nav-b", fc([])); if (N.F.fin) return top("check", "הגעתם לסוף המסלול", `${km(f.len)}`, "ok");
  const i = N.turns.findIndex(t => t.d > d + 6), t = N.turns[i], m = t ? t.d - d : Infinity, lr = t?.a < 0 ? "שמאלה" : "ימינה", w = t && Math.abs(t.a) > 120 ? `פנייה חדה ${lr}` : lr;
  if (m < 300) { top(t.a < 0 ? "tl" : "tr", `בעוד ${km(Math.max(5, Math.round(m / 5) * 5))} ${w}`, ""); if (m < 70 && N.spoke < t.d) { N.spoke = t.d; if (pref.voice) beep("turn"); say(`בעוד ${meters(m)}, ${w}`); } } else top("up", "ממשיכים על המסלול", t ? `הפנייה הבאה בעוד ${km(m)}` : `עוד ${km(f.len - d)} לסוף`);
}
// הדף נסגר באמצע ניווט (טלפון שהתאפס, רענון): מציעים להמשיך מאותו מקום
export function resumeNav() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return; localStorage.removeItem(KEY); if (Date.now() - s.at > 12 * 36e5 || s.p !== P().id || s.t !== P().active) return; toast("הניווט נעצר באמצע", { act: "להמשיך", ms: 15000, fn: () => setMode("nav", { resume: true, d: s.d, rev: s.rev }) }); } catch {} }
export const navigating = () => !!N?.go;
