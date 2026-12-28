// ההצעה למחוק נסיעה שנקלטה בטעות: מראים אותה על המפה, ומוחקים בלחיצה אחת
import { S, P, T, modes, setMode, closeMode, head, commit, withTrack, activate, sub, fit, asTracks, setSrc, fc, ls, mark, overlay, hideToast, n, km, M, ic } from "./core.js"; import { drives } from "./drive.js"; import { guard } from "./modes.js";
export const findDrive = t => { try { return drives(M.flat(t)); } catch (e) { console.warn(e); return null; } };
let V = null; const clear = () => { overlay.forEach(m => m.remove()); overlay.length = 0; };
// tracks = המסלולים לבדיקה. live = ההקלטה עוד פועלת: { t, d, stop, go }
export function askDrive(tracks) { for (let i = 0; i < tracks.length; i++) { const d = findDrive(tracks[i]); if (d) { hideToast(); activate(tracks[i].id); setMode("drive", { t: tracks[i], d, rest: tracks.slice(i + 1) }); return true; } } return false; }
export const askLive = o => setMode("drive", { ...o, live: true });
// כל הליכה שנשארת היא מסלול בפני עצמו. מחזיר את המזהים כשיש יותר מאחד
export function cutDrive(t, d) {
  const f = M.flat(t), keep = []; let at = 0;
  for (const c of [...d.cuts, { a: f.len, b: f.len }]) { if (c.a - at > 50) { let x = c.a < f.len ? M.removeRange(t, c.a, f.len + 1) : t; if (at > 0) x = M.removeRange(x, 0, at); if (x.clips.length) keep.push(x.clips); } at = c.b; }
  const p = keep.length > 1 ? asTracks(t, keep) : withTrack(M.setClips(t, keep[0] || [])), ids = keep.length > 1 ? [t.id, ...p.tracks.slice(1 - keep.length).map(x => x.id)] : null;
  commit(p, "מחיקת נסיעה", { ghost: d.cuts.flatMap(c => sub(f, c.a, c.b)), head: 0, msg: ids ? "" : `הנסיעה נמחקה. נשארו ${km(M.flat({ clips: keep[0] || [] }).len)}` }); return ids;
}
export const after = ids => { if (ids) return setMode("parts", { ids }); closeMode(); if (T()) fit([M.flat(T()).pts]); };
modes.drive = {
  enter(o) { V = o; try { navigator.vibrate?.(30); } catch {} fit([M.flat(V.t).pts]); }, leave() { V = null; clear(); },
  html() {
    const { d, live } = V, one = d.cuts.length === 1 && d.cuts[0], when = live ? "ההקלטה עדיין פועלת" : one?.end ? "ההקלטה נשארה פועלת אחרי המסלול" : one?.start ? "ההקלטה התחילה עוד לפני המסלול" : "חלק מההקלטה הוא נסיעה";
    return { head: head("נראה שנסעתם ברכב", when), body: `<div class="tiles t3"><div><small>${ic("walk")}המסלול</small><b>${km(d.walk)}</b></div><div><small>${ic("car")}נסיעה</small><b>${km(d.cut)}</b></div><div><small>מהירות שיא</small><b>${n(Math.round(d.top))} <i>קמ״ש</i></b></div></div>
      <p class="note">הקטע המיותר מקווקו על המפה.</p><button class="primary" data-act="cut">${ic(live ? "check" : "del")}${live ? "לסיים ולשמור בלי הנסיעה" : "למחוק את הנסיעה"}</button><button class="btn wide" data-act="stay">${live ? "להמשיך להקליט" : "להשאיר הכול"}</button>` };
  },
  draw() { clear(); const f = M.flat(V.t); setSrc("alts", fc(V.d.cuts.flatMap(c => sub(f, c.a, c.b)).map(l => ls(l, { c: "#b91c1c", on: true, dash: true })))); for (const c of V.d.cuts) { const p = f.pts[c.end || !c.start ? c.i : c.j], el = document.createElement("div"); el.className = "carm"; el.innerHTML = ic("car"); mark(p, el); } },
  acts: {
    cut() { const { t, d, live, stop, rest } = V; if (live) return stop(); guard(d.cuts.flatMap(c => M.locksIn(t, P().waypoints, c.a, c.b)), () => { const ids = cutDrive(t, d); if (rest?.length && askDrive(rest)) return; after(ids); }); },
    stay() { const { live, go, rest } = V; go?.(); if (!live && rest?.length && askDrive(rest)) return; closeMode(); },
  },
};
