// הקלטת ההליכה. נשמרת במכשיר כל כמה שניות, וממשיכה גם אחרי רענון או סגירה בטעות
import { S, P, $, modes, setMode, closeMode, head, toast, commit, addTrack, fit, fc, ls, setSrc, n, km, M, ic, DB, render } from "./core.js"; import { Recorder } from "./recorder.js"; import { hold, free, pocket, dim } from "./wake.js"; import { askDrive, askLive, findDrive, cutDrive, after } from "./driveui.js";
let R = null, w = null, tick = 0, sv = 0, sure = 0, hid = 0; const KEY = "tf_rec";
const keep = () => { try { if (R) localStorage.setItem(KEY, JSON.stringify({ segs: R.segs, dist: R.dist, ms: R.ms, t0: R.t0, paused: R.paused, nav: R.nav, noDrive: R.noDrive, at: Date.now() })); sv = Date.now(); } catch { if (!keep.told) { keep.told = 1; toast("אין מקום לשמור את ההקלטה במכשיר. סיימו ושמרו אותה עכשיו", { err: true }); } } };
const hms = ms => { const m = Math.floor(ms / 6e4); return n(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`); };
export const recording = () => !!R; export const recNav = () => !!R?.nav;
function watch() { navigator.geolocation.clearWatch(w); w = navigator.geolocation.watchPosition(({ coords: c, timestamp: t }) => { if (!R) return; R.fix = true; if (R.add([c.longitude, c.latitude], c.accuracy, t)) { line(); if (Date.now() - sv > 6000) keep(); } ui(); }, e => { if (e.code === 1 && R) { if (!R.segs.length) drop(); toast("אין הרשאה למיקום. אפשר לאשר אותה בהגדרות הדפדפן לאתר הזה", { err: true }); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 60000 }); }
function line() {
  if (!S.map || !S.ready) return; if (!S.map.getSource("rec")) { S.map.addSource("rec", { type: "geojson", data: fc([]) }); S.map.addLayer({ id: "rec", type: "line", source: "rec", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#dc2626", "line-width": 3.4 } }, S.map.getStyle().layers.find(l => /^(trk|orig|alts)/.test(l.id))?.id); }
  setSrc("rec", fc((R?.tracks || []).map(s => ls(s))));
}
export function startRec({ nav = false, old } = {}) {
  if (R) return true; if (!navigator.geolocation) { toast("אין במכשיר הזה שירות מיקום", { err: true }); return false; }
  R = new Recorder(old || { nav }); hold("rec"); watch(); clearInterval(tick); tick = setInterval(ui, 5000); keep(); ui(); line(); return true;
}
function drop() { navigator.geolocation.clearWatch(w); clearInterval(tick); free("rec"); R = null; try { localStorage.removeItem(KEY); } catch {} line(); ui(); if (S.mode === "rec") closeMode(); }
export function finishRec({ active = true } = {}) {
  if (!R) return null; const r = R, segs = r.tracks; if (r.dist < 20 || !segs.length) { drop(); return null; }
  const name = `הליכה ${new Date(r.t0).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" })} ${new Date(r.t0).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}`, sid = M.uid(), was = P().active;
  const q = addTrack(name, segs.map(s => M.mkClip("rec", s)), P(), { srcs: [sid] }), p = { ...q.p, active: active ? q.t.id : was, sources: { ...q.p.sources, [sid]: { name, file: "", format: "GPS", segs } } };
  commit(p, "הקלטה", active ? { head: 0 } : {}); DB.addVersion(p, "הקלטה: " + name).catch(() => {}); drop(); return { name, t: q.t, dist: r.dist, holes: r.holes, pts: segs.flat() };
}
// עלו לרכב ושכחו לכבות: שואלים פעם אחת בהקלטה, רק כשהמסך פנוי
let chk = 0; function driving() {
  if (!R || R.paused || R.noDrive || document.hidden || !["edit", "rec"].includes(S.mode) || Date.now() - chk < 15000) return; chk = Date.now();
  const t = { name: "", clips: R.tracks.map(s => M.mkClip("rec", s.slice())) }; if (!t.clips.length) return; const d = findDrive(t); if (!d?.cuts.at(-1).end) return;
  askLive({ t, d, go() { if (R) { R.noDrive = true; keep(); } }, stop() { const r = finishRec(); if (S.mode !== "edit") closeMode(); if (!r) return; const x = findDrive(r.t); x ? after(cutDrive(r.t, x)) : fit([M.flat(r.t).pts]); } });
}
export function ui() {
  const b = $("rec-btn"); if (!b) return; const vis = R ? S.mode !== "rec" : S.mode === "edit"; b.hidden = !vis; b.classList.toggle("on", !!R); b.classList.toggle("ps", !!R?.paused);
  const h = R ? `<i></i><span>${km(R.dist)}</span><small>${R.paused ? "בהפסקה" : R.fix ? hms(Date.now() - R.t0) : "מחפש מיקום"}</small>` : "<i></i>הקלטה"; if (b._h !== h) b.innerHTML = b._h = h; b.setAttribute("aria-label", R ? "ההקלטה פועלת, פתיחה" : "הקלטת הליכה"); if (S.mode === "rec" && R) paint(); driving();
}
const paint = () => { const s = (i, h) => { const e = $(i); if (e && e._h !== h) e.innerHTML = e._h = h; }; s("rc-d", km(R.dist)); s("rc-t", hms(Date.now() - R.t0)); s("rc-m", hms(R.ms)); s("rc-n", [R.fix ? "" : '<span class="spin"></span> מחפש מיקום, צאו לשמיים פתוחים', R.holes ? "המיקום נקטע באמצע. זה יופיע כפער שאפשר לחבר." : "", dim ? "הדפדפן לא מאפשר להשאיר את המסך דלוק. האריכו את זמן הכיבוי בהגדרות הטלפון." : ""].filter(Boolean).join("<br>")); };
modes.rec = {
  enter() { sure = 0; if (!R) startRec(); },
  html() { return { head: head(R?.paused ? "ההקלטה בהפסקה" : "מקליט", "אפשר לסגור את החלונית, ההקלטה ממשיכה"), body: `<div class="tiles"><div><small>מרחק</small><b id="rc-d"></b></div><div><small>זמן כולל</small><b id="rc-t"></b></div><div><small>בתנועה</small><b id="rc-m"></b></div></div><p class="note" id="rc-n"></p><button class="primary" data-act="fin">${ic("check")}סיום ושמירה</button><div class="btns"><button class="btn" data-act="ps">${R?.paused ? "להמשיך להקליט" : "הפסקה"}</button><button class="btn" data-act="pk">${ic("pad")}מצב כיס</button><button class="btn red" data-act="rm">${sure ? "ללחוץ שוב למחיקה" : "מחיקה"}</button></div><p class="note">כשהמסך נכבה הדפדפן עוצר את המיקום. במצב כיס המסך שחור ונעול, וההקלטה ממשיכה.</p>` }; },
  draw() { if (R) paint(); },
  acts: {
    ps() { R.pause(!R.paused); keep(); render(); }, pk() { recPocket(); }, rm() { if (!sure) { sure = 1; render(); return setTimeout(() => { sure = 0; if (S.mode === "rec") render(); }, 3500); } drop(); toast("ההקלטה נמחקה"); },
    fin() { const r = finishRec(); if (!r) { toast("לא נקלטה הליכה, ולכן לא נשמר מסלול"); return; } if (S.mode !== "edit") closeMode(); if (askDrive([r.t])) return; fit([r.pts]); toast(`ההליכה נשמרה · ${km(r.dist)}${r.holes ? r.holes === 1 ? ", עם פער אחד" : `, עם ${n(r.holes)} פערים` : ""}`, { ms: 7000 }); },
  },
};
export const recPocket = () => pocket(() => R ? `<b>${km(R.dist)}</b><span>${hms(Date.now() - R.t0)}</span>` : "");
// המסך נכבה או שעברו לאפליקציה אחרת: שומרים מיד, ובחזרה מעירים את המיקום
document.addEventListener("visibilitychange", () => { if (!R) return; if (document.hidden) { hid = Date.now(); keep(); } else { watch(); if (hid && Date.now() - hid > 9e4 && !R.paused) toast(`המסך היה כבוי ${n(Math.round((Date.now() - hid) / 6e4))} דק׳, והקטע הזה לא הוקלט. מצב כיס מונע את זה`, { ms: 9000 }); hid = 0; } });
addEventListener("pagehide", keep);
export function resumeRec() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (!s) return; if (!s.segs?.length && Date.now() - s.at > 6e5) return localStorage.removeItem(KEY); const old = Date.now() - s.at > 3 * 36e5; if (old) s.paused = true; startRec({ old: s }); if (S.mode === "drive") return; toast(old ? "נמצאה הקלטה שלא הסתיימה" : "ההקלטה ממשיכה", { act: "לפתוח", fn: () => setMode("rec"), ms: 9000 }); } catch {} }
