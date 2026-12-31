// "היום בטיול": מתי מגיעים, זריחה ושקיעה, ותחזית לפי ימים ושעות
import { S, P, M, G, T, modes, head, stats, hm, n, esc, render, selR, clock, setOff, toast } from "./core.js"; import { describe } from "./places.js"; import { forecastCard } from "./wxcard.js"; import { ic } from "./icons.js";

const OM = "https://api.open-meteo.com/v1/forecast", DAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "שבת"];
const sun = (cx, cy, r) => `<g stroke="#f59e0b" stroke-width="1.6" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => { const k = Math.PI * a / 180; return `<path d="M${cx + Math.cos(k) * (r + 2.2)} ${cy + Math.sin(k) * (r + 2.2)}L${cx + Math.cos(k) * (r + 4.4)} ${cy + Math.sin(k) * (r + 4.4)}"/>`; }).join("")}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="#fbbf24"/>`;
const cloud = (dy = 0, c = "#cbd5e1", s = "#94a3b8") => `<path d="M8 ${20 + dy}h15a5 5 0 0 0 0-10a7 7 0 0 0-13-2a5.5 5.5 0 0 0-2 12z" transform="translate(0 -2)" fill="${c}" stroke="${s}" stroke-width="1"/>`;
const drops = k => [[11, 24], [16, 26], [21, 24]].slice(0, k).map(([x, y]) => `<path d="M${x} ${y}l-1.6 3.4" stroke="#2563eb" stroke-width="2" stroke-linecap="round"/>`).join("");
const flakes = k => [[11, 25], [17, 27], [22, 25]].slice(0, k).map(([x, y]) => `<g stroke="#60a5fa" stroke-width="1.3" stroke-linecap="round"><path d="M${x - 2} ${y}h4M${x} ${y - 2}v4"/></g>`).join("");
const ART = { sun: sun(15, 15, 6), partly: sun(19, 10, 4.5) + cloud(3), cloud: cloud(2), fog: cloud(-2) + '<path d="M7 23h16M9 27h12" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>', rain1: cloud(0) + drops(1), rain2: cloud(0, "#94a3b8", "#64748b") + drops(2), rain3: cloud(0, "#64748b", "#475569") + drops(3), storm: cloud(0, "#64748b", "#475569") + '<path d="M16 19l-3 5h3l-2 5 5-7h-3l2-3z" fill="#facc15" stroke="#ca8a04" stroke-width=".6"/>', moon: '<path d="M21 18.2A8.2 8.2 0 0 1 12 7.2a8.2 8.2 0 1 0 9 11z" fill="#e2e8f0" stroke="#94a3b8" stroke-width="1.2" stroke-linejoin="round"/>', snow: cloud(0) + flakes(3) };
const icon = k => `<span class="wi"><svg viewBox="0 0 30 30" aria-hidden="true">${ART[k]}</svg></span>`;
const kind = (c, day = 1) => c >= 95 ? "storm" : c >= 71 && c <= 77 || c === 85 || c === 86 ? "snow" : c === 65 || c === 82 ? "rain3" : c === 63 || c === 81 ? "rain2" : c >= 51 && c <= 67 || c === 80 ? "rain1" : c === 45 || c === 48 ? "fog" : c === 3 ? "cloud" : c === 2 ? day ? "partly" : "cloud" : day ? "sun" : "moon";
const NAME = { sun: "בהיר", partly: "מעונן חלקית", cloud: "מעונן", fog: "אובך או ערפל", rain1: "גשם קל", rain2: "גשם", rain3: "גשם חזק", storm: "סופות רעמים", snow: "שלג" };
const RAIN = [[7.6, "#1d4ed8"], [2.5, "#3b82f6"], [.5, "#7fb2f5"], [0, "#b6d3f8"]];

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayName = (s, today) => { const d = new Date(s + "T12:00"), k = Math.round((d - new Date(today + "T12:00")) / 864e5); return k === 0 ? "היום" : k === 1 ? "מחר" : s && (d.getDay() === 6 ? "שבת" : "יום " + DAYS[d.getDay()]); };
let V = null;   // { at, mine, date, data, err, stale }
function place(d) { if (d?.p) return { p: d.p, name: d.name, mine: false, spot: true }; const t = T(); if (t && !t.hidden && M.flat(t).pts.length) return { p: M.flat(t).pts[0], mine: false }; const c = S.map.getCenter(); return { p: [c.lng, c.lat], mine: true }; }
async function load() {
  const [x, y] = V.at.p, key = `tf_wx_${y.toFixed(2)},${x.toFixed(2)}`; let hit = null; try { hit = JSON.parse(localStorage.getItem(key)); } catch {}
  if (hit && Date.now() - hit.t < 3600e3) return put(hit.j, false);
  try {
    const r = await fetch(`${OM}?latitude=${y.toFixed(3)}&longitude=${x.toFixed(3)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&hourly=weather_code,temperature_2m,precipitation,is_day&timezone=auto&forecast_days=10`, { signal: AbortSignal.timeout?.(10000) }); if (!r.ok) throw 0; const j = await r.json();
    try { for (const k of Object.keys(localStorage).filter(k => k.startsWith("tf_wx_") && k !== key).slice(0, -3)) localStorage.removeItem(k); localStorage.setItem(key, JSON.stringify({ t: Date.now(), j })); } catch {}
    put(j, false);
  } catch { if (hit && Date.now() - hit.t < 48 * 3600e3) return put(hit.j, hit.t); if (V) { V.err = true; if (S.mode === "day") render(); } }
}
const put = (j, stale) => { if (!V) return; V.card = null; V.data = j; V.stale = stale; if (S.mode === "day") render(); };

function plan() {
  const t = T(); if (!t || t.hidden) return null; const f = M.flat(t), [a, b] = selR(); if (b - a < 10) return null; return stats(f, a, b);
}
function when() {
  const s = V.at.spot ? null : plan(), date = new Date((V.date || iso(new Date())) + "T12:00"), [x, y] = V.at.p, sn = G.sunTimes(date, x, y), today = !V.date || V.date === iso(new Date());
  // הקשת היא מסלול השמש: זורחת מימין ושוקעת משמאל, ובתוכה כמה שעות אור יש
  const end2 = (label, value) => `<div class="pl-end"><b>${value}</b><small>${label}</small></div>`;
  const ends = `<div class="pl-sun">${end2("זריחה", clock(sn.rise))}<div class="pl-arc"><svg viewBox="0 0 120 62" aria-hidden="true"><path d="M8 60a52 52 0 0 1 104 0" fill="none" stroke="#f2b84b" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 7"/><circle cx="60" cy="8" r="6.5" fill="#f2b84b"/></svg><b>${hm((sn.set - sn.rise) / 36e5)}</b><small>שעות אור</small></div>${end2("שקיעה", clock(sn.set))}</div>`;
  if (!s) return `<div class="plan">${V.at.spot ? "" : '<p class="note">פתחו מסלול כדי לראות מתי תגיעו.</p>'}${ends}</div>`;
  const go = new Date(date); const off = S.off || (today ? null : clock(new Date(sn.rise.getTime() + 36e5))); if (off) go.setHours(+off.slice(0, 2), +off.slice(3), 0, 0); else go.setTime(Date.now());
  const end = new Date(go.getTime() + s.h * 36e5), days = Math.round((new Date(end).setHours(0, 0, 0, 0) - new Date(go).setHours(0, 0, 0, 0)) / 864e5), later = days === 0 ? "" : days === 1 ? "למחרת" : `אחרי ${days} ימים`;
  const last = new Date(sn.set.getTime() - s.h * 36e5), warn = end > sn.set ? `<div class="warn">${days ? `ההליכה ארוכה מיום אחד: תגיעו ${later} ב־${clock(end)}.` : "תגיעו אחרי השקיעה."}${last > sn.rise ? ` כדי לסיים באור צריך לצאת עד ${clock(last)}.` : " המסלול ארוך משעות האור."}</div>` : go < sn.rise ? `<div class="warn">היציאה לפני הזריחה. קחו פנס.</div>` : end > sn.set - 36e5 ? `<div class="tip"><span>תסיימו פחות משעה לפני השקיעה.</span></div>` : "";
  return `<div class="plan">
  <div class="pl-row"><label class="pl-c"><small>יוצאים בשעה</small><input type="time" id="off-t" value="${off || clock(go)}"></label><span class="pl-arrow">${ic("left")}</span><div class="pl-c"><small>${later ? `מגיעים ${later}` : "מגיעים בשעה"}</small><b>${clock(end)}</b></div></div>
  ${S.off ? `<button class="pl-now" data-act="now">${today ? "לצאת עכשיו" : "איפוס שעת היציאה"}</button>` : ""}
  ${ends}${warn}</div>`;
}
function hours(date) {
  const H = V.data.hourly, i0 = H.time.indexOf(date + "T00:00"); if (i0 < 0) return "";
  const R = H.precipitation.slice(i0, i0 + 24).map(v => v || 0), wet = R.some(v => v >= .1), top = Math.max(3, ...Array.from({ length: 8 }, (_, s) => R[s * 3] + R[s * 3 + 1] + R[s * 3 + 2]));
  return `<div class="hrs">${Array.from({ length: 8 }, (_, s) => { const a = i0 + s * 3, three = R.slice(s * 3, s * 3 + 3), mm = three.reduce((q, v) => q + v, 0), pk = Math.max(...three), k = pk >= .1 ? a + three.indexOf(pk) : a + 1, t = Math.round((H.temperature_2m[a] + H.temperature_2m[a + 1] + H.temperature_2m[a + 2]) / 3);
    return `<div><span>${String(s * 3).padStart(2, "0")}</span>${icon(kind(H.weather_code[k], H.is_day[k]))}<b>${n(t + "°")}</b>${wet ? `<span class="bar">${mm >= .1 ? `<i style="height:${Math.max(3, Math.round(24 * mm / top))}px;background:${RAIN.find(v => pk >= v[0])[1]}"></i>` : ""}</span><small>${mm >= .1 ? n(mm.toFixed(1)) : ""}</small>` : ""}</div>`; }).join("")}</div>${wet ? '<p class="note">הפסים: מ״מ גשם בכל שלוש שעות.</p>' : ""}`;
}
function forecast() {
  if (V.err && !V.data) return `<div class="empty">אין קליטה ואין תחזית שמורה למקום הזה.</div>`;
  if (!V.data) return `<ul class="wxd sk" aria-label="טוען תחזית">${`<li><div><i></i></div></li>`.repeat(10)}</ul><p class="note"><span class="spin"></span> טוען תחזית…</p>`;
  const d = V.data.daily, today = iso(new Date());
  return `${V.stale ? `<div class="warn">אין קליטה. זו תחזית שמורה מ־${new Date(V.stale).toLocaleString("he-IL", { weekday: "short", hour: "2-digit", minute: "2-digit" })}.</div>` : ""}<ul class="wxd">${d.time.map((x, i) => { if (x < today) return ""; const k = kind(d.weather_code[i]), p = d.precipitation_probability_max[i] ?? 0, open = V.open === x;
    return `<li><button data-act="wxday" data-v="${x}" aria-expanded="${open}"><b>${dayName(x, today)}<small>${n(x.slice(8) * 1 + "." + x.slice(5, 7) * 1)}</small></b>${icon(k)}<span class="c">${NAME[k]}</span><span class="tt"><small>${n(Math.round(d.temperature_2m_min[i]) + "°")}</small> ${n(Math.round(d.temperature_2m_max[i]) + "°")}</span><span class="p${p >= 60 ? " hi" : ""}">${p >= 5 ? n(p + "%") : ""}</span></button>${open ? `<div class="wxh">${d.precipitation_sum[i] >= .3 ? `<b>${n(d.precipitation_sum[i].toFixed(1))} מ״מ ביום</b>` : ""}<small>רוח עד ${n(Math.round(d.wind_speed_10m_max[i]))} קמ״ש</small>${hours(x)}</div>` : ""}</li>`; }).join("")}</ul><p class="note">לחיצה על יום פותחת את השעות שלו, ומחשבת לפיו את הזריחה, השקיעה וההגעה. האחוז הוא הסיכוי לגשם. תחזית: <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>.</p>`;
}
// ---------- שיתוף: התמונה מוכנה מראש, כי הטלפון מרשה לשתף רק מיד בלחיצה ----------
function picture() {
  if (!V.data || V.card) return; const my = V, card = V.card = {}, d = V.data.daily, today = iso(new Date()), i0 = d.time.findIndex(x => x >= today), day = V.open || d.time[i0], H = V.data.hourly, h0 = H.time.indexOf(day + "T00:00"), sn = G.sunTimes(new Date(day + "T12:00"), ...V.at.p);
  const title = V.at.name || (V.at.mine ? `${V.at.p[1].toFixed(3)}, ${V.at.p[0].toFixed(3)}` : T()?.name || "המסלול");
  const row = (x, i) => ({ art: ART[kind(d.weather_code[i])], name: dayName(x, today), date: `${x.slice(8) * 1}.${x.slice(5, 7) * 1}`, text: NAME[kind(d.weather_code[i])], lo: Math.round(d.temperature_2m_min[i]), hi: Math.round(d.temperature_2m_max[i]), rain: d.precipitation_probability_max[i] ?? 0 });
  card.title = title; card.text = `תחזית ל${title}\nhttps://maps.google.com/?q=${V.at.p[1].toFixed(5)},${V.at.p[0].toFixed(5)}`;
  forecastCard({ title, day: `${dayName(day, today)} ${day.slice(8) * 1}.${day.slice(5, 7) * 1}`, rise: clock(sn.rise), set: clock(sn.set),
    hours: h0 < 0 ? [] : [6, 9, 12, 15, 18, 21].map(k => ({ h: `${String(k).padStart(2, "0")}:00`, art: ART[kind(H.weather_code[h0 + k], H.is_day[h0 + k])], t: Math.round(H.temperature_2m[h0 + k]) })),
    days: d.time.map((x, i) => x < today ? null : row(x, i)).filter(Boolean) }).then(f => { if (my === V && my.card === card) card.file = f; }, () => { if (my.card === card) my.card = null; });
}
function send() {
  const c = V.card; if (!c?.file) return toast("מכין את התמונה. לחצו שוב בעוד רגע");
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(c.file); a.download = c.file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast("התמונה ירדה למכשיר"); };
  if (navigator.canShare?.({ files: [c.file] })) navigator.share({ files: [c.file], text: c.text }).catch(e => { if (e.name !== "AbortError") save(); }); else save();
}
modes.day = {
  enter(d) { V = { at: place(d), date: null, open: null }; if (V.at.spot && !V.at.name) { const my = V; describe(V.at.p).then(x => { if (V !== my) return; V.at.name = x.title; my.card = null; render(); }, () => {}); } load(); },
  leave() { V = null; },
  html() {
    V ||= { at: place(), date: null, open: null };
    return { head: head(V.at.spot ? "תחזית לנקודה" : `היום בטיול${plan() ? ` <em class="pl-len">· ${hm(plan().h)} שעות הליכה</em>` : ""}`, V.at.spot ? esc(V.at.name || `${V.at.p[1].toFixed(4)}, ${V.at.p[0].toFixed(4)}`) : V.at.mine ? "לפי מרכז המפה" : "לפי תחילת המסלול", { extra: V.data ? `<button class="chip wxs" data-act="send">${ic("share")}שיתוף</button>` : "" }), body: when() + `<h3 class="wxt">התחזית</h3>` + forecast() };
  },
  bind(B) { if (!V.up) { V.up = true; requestAnimationFrame(() => S.mode === "day" && S.sheet.set("full")); } picture(); const i = B.querySelector("#off-t"); if (i) i.onchange = () => { setOff(i.value || null); render(); }; },
  acts: {
    send() { send(); },
    now() { setOff(null); render(); },
    wxday(b) { const d = b.dataset.v; V.open = V.open === d ? null : d; V.date = V.open; V.card = null; render(); },
  },
};
