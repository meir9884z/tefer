// "היום בטיול": מתי מגיעים, זריחה ושקיעה, ותחזית לפי ימים ושעות
import { S, P, M, G, T, modes, head, stats, hm, n, esc, render, selR, clock, setOff, arrival } from "./core.js"; import { ic } from "./icons.js";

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
function place() { const t = T(); if (t && !t.hidden && M.flat(t).pts.length) return { p: M.flat(t).pts[0], mine: false }; const c = S.map.getCenter(); return { p: [c.lng, c.lat], mine: true }; }
async function load() {
  const [x, y] = V.at.p, key = `tf_wx_${y.toFixed(2)},${x.toFixed(2)}`; let hit = null; try { hit = JSON.parse(localStorage.getItem(key)); } catch {}
  if (hit && Date.now() - hit.t < 3600e3) return put(hit.j, false);
  try {
    const r = await fetch(`${OM}?latitude=${y.toFixed(3)}&longitude=${x.toFixed(3)}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&hourly=weather_code,temperature_2m,precipitation,is_day&timezone=auto&forecast_days=10`, { signal: AbortSignal.timeout?.(10000) }); if (!r.ok) throw 0; const j = await r.json();
    try { for (const k of Object.keys(localStorage).filter(k => k.startsWith("tf_wx_") && k !== key).slice(0, -3)) localStorage.removeItem(k); localStorage.setItem(key, JSON.stringify({ t: Date.now(), j })); } catch {}
    put(j, false);
  } catch { if (hit && Date.now() - hit.t < 48 * 3600e3) return put(hit.j, hit.t); if (V) { V.err = true; if (S.mode === "day") render(); } }
}
const put = (j, stale) => { if (!V) return; V.data = j; V.stale = stale; if (S.mode === "day") render(); };

function plan() {
  const t = T(); if (!t || t.hidden) return null; const f = M.flat(t), [a, b] = selR(); if (b - a < 10) return null; return stats(f, a, b);
}
function when() {
  const s = plan(), date = new Date((V.date || iso(new Date())) + "T12:00"), [x, y] = V.at.p, sn = G.sunTimes(date, x, y), today = !V.date || V.date === iso(new Date());
  const rows = `<div class="sunr"><span>${icon("sun")}<small>זריחה</small><b>${clock(sn.rise)}</b></span><span>${icon("moon")}<small>שקיעה</small><b>${clock(sn.set)}</b></span><span>${ic("clock")}<small>שעות אור</small><b>${hm((sn.set - sn.rise) / 36e5)}</b></span></div>`;
  if (!s) return `<p class="note">פתחו מסלול כדי לראות מתי תגיעו.</p>${rows}`;
  const go = new Date(date); const off = S.off || (today ? null : clock(new Date(sn.rise.getTime() + 36e5))); if (off) go.setHours(+off.slice(0, 2), +off.slice(3), 0, 0); else go.setTime(Date.now());
  const end = new Date(go.getTime() + s.h * 36e5), span = Math.max(sn.set, end) - Math.min(sn.rise, go), t0 = Math.min(sn.rise, go), pos = d => ((d - t0) / span * 100).toFixed(1);
  const last = new Date(sn.set.getTime() - s.h * 36e5), warn = end > sn.set ? `<div class="warn">תגיעו אחרי השקיעה.${last > sn.rise ? ` כדי לסיים באור צריך לצאת עד ${clock(last)}.` : " המסלול ארוך משעות האור."}</div>` : go < sn.rise ? `<div class="warn">היציאה לפני הזריחה. קחו פנס.</div>` : end > sn.set - 36e5 ? `<div class="tip"><span>תסיימו פחות משעה לפני השקיעה.</span></div>` : "";
  return `<div class="eta"><label><small>יוצאים</small><input type="time" class="inp" id="off-t" value="${off || clock(go)}">${S.off ? `<button class="chip" data-act="now" style="margin-top:6px">${today ? "עכשיו" : "איפוס"}</button>` : ""}</label><span class="arr" aria-hidden="true">${ic("left")}</span><div><small>מגיעים</small><b>${clock(end)}</b><em>אחרי ${hm(s.h)} שעות</em></div></div>
  <div class="dayline" role="img" aria-label="ההליכה על ציר שעות האור"><i class="light" style="right:${pos(sn.rise)}%;width:${(pos(sn.set) - pos(sn.rise)).toFixed(1)}%"></i><i class="walk${end > sn.set ? " late" : ""}" style="right:${pos(go)}%;width:${(pos(end) - pos(go)).toFixed(1)}%"></i></div>${warn}${rows}`;
}
function hours(date) {
  const H = V.data.hourly, i0 = H.time.indexOf(date + "T00:00"); if (i0 < 0) return "";
  const R = H.precipitation.slice(i0, i0 + 24).map(v => v || 0), wet = R.some(v => v >= .1), top = Math.max(3, ...Array.from({ length: 8 }, (_, s) => R[s * 3] + R[s * 3 + 1] + R[s * 3 + 2]));
  return `<div class="hrs">${Array.from({ length: 8 }, (_, s) => { const a = i0 + s * 3, three = R.slice(s * 3, s * 3 + 3), mm = three.reduce((q, v) => q + v, 0), pk = Math.max(...three), k = pk >= .1 ? a + three.indexOf(pk) : a + 1, t = Math.round((H.temperature_2m[a] + H.temperature_2m[a + 1] + H.temperature_2m[a + 2]) / 3);
    return `<div><span>${String(s * 3).padStart(2, "0")}</span>${icon(kind(H.weather_code[k], H.is_day[k]))}<b>${n(t + "°")}</b>${wet ? `<span class="bar">${mm >= .1 ? `<i style="height:${Math.max(3, Math.round(24 * mm / top))}px;background:${RAIN.find(v => pk >= v[0])[1]}"></i>` : ""}</span><small>${mm >= .1 ? n(mm.toFixed(1)) : ""}</small>` : ""}</div>`; }).join("")}</div>${wet ? '<p class="note">הפסים: מ״מ גשם בכל שלוש שעות.</p>' : ""}`;
}
function forecast() {
  if (V.err && !V.data) return `<div class="empty">אין קליטה ואין תחזית שמורה למקום הזה.</div>`;
  if (!V.data) return `<div class="empty"><span class="spin"></span> טוען תחזית…</div>`;
  const d = V.data.daily, today = iso(new Date());
  return `${V.stale ? `<div class="warn">אין קליטה. זו תחזית שמורה מ־${new Date(V.stale).toLocaleString("he-IL", { weekday: "short", hour: "2-digit", minute: "2-digit" })}.</div>` : ""}<ul class="wxd">${d.time.map((x, i) => { if (x < today) return ""; const k = kind(d.weather_code[i]), p = d.precipitation_probability_max[i] ?? 0, open = V.open === x;
    return `<li><button data-act="wxday" data-v="${x}" aria-expanded="${open}"><b>${dayName(x, today)}<small>${n(x.slice(8) * 1 + "." + x.slice(5, 7) * 1)}</small></b>${icon(k)}<span class="c">${NAME[k]}</span><span class="tt"><small>${n(Math.round(d.temperature_2m_min[i]) + "°")}</small> ${n(Math.round(d.temperature_2m_max[i]) + "°")}</span><span class="p${p >= 60 ? " hi" : ""}">${p >= 5 ? n(p + "%") : ""}</span></button>${open ? `<div class="wxh">${d.precipitation_sum[i] >= .3 ? `<b>${n(d.precipitation_sum[i].toFixed(1))} מ״מ ביום</b>` : ""}<small>רוח עד ${n(Math.round(d.wind_speed_10m_max[i]))} קמ״ש</small>${hours(x)}</div>` : ""}</li>`; }).join("")}</ul><p class="note">לחיצה על יום פותחת את השעות שלו, ומחשבת לפיו את הזריחה, השקיעה וההגעה. האחוז הוא הסיכוי לגשם. תחזית: <a href="https://open-meteo.com" target="_blank" rel="noopener">Open-Meteo</a>.</p>`;
}
modes.day = {
  enter() { V = { at: place(), date: null, open: null }; S.sheet.set("full"); load(); },
  leave() { V = null; },
  html() {
    V ||= { at: place(), date: null, open: null };
    return { head: head("היום בטיול", V.at.mine ? "לפי מרכז המפה" : "לפי תחילת המסלול"), body: when() + `<h3 class="wxt">התחזית</h3>` + forecast() };
  },
  bind(B) { const i = B.querySelector("#off-t"); if (i) i.onchange = () => { setOff(i.value || null); render(); }; },
  acts: {
    now() { setOff(null); render(); },
    wxday(b) { const d = b.dataset.v; V.open = V.open === d ? null : d; V.date = V.open; render(); },
  },
};
