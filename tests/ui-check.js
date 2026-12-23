// בדיקת ממשק מקצה לקצה. מריצים בקונסולת הדפדפן כשהאפליקציה פתוחה: (await import("/tests/ui-check.js")).run()
const W = ms => new Promise(r => setTimeout(r, ms)), pn = document.getElementById("panel");
export const A = (a, i = 0) => { const b = pn.querySelectorAll(`[data-act="${a}"]`)[i]; if (!b) throw new Error("אין כפתור " + a); b.click(); };
export const txt = (n = 420) => pn.innerText.replace(/\n+/g, " | ").slice(0, n);
export const snap = () => { const { S, T, M } = TEFER, f = T() && M.flat(T()); return f ? [S.mode, Math.round(f.len), T().clips.map(c => c.kind).join(), "gaps " + f.gaps.length].join(" / ") : S.mode; };
export const until = async (fn, ms = 25000) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) return false; await W(150); } return true; };
export async function steps(list) { const o = {}; for (const [k, f] of list) try { o[k] = await f(); } catch (e) { o[k] = "ERR " + e.message; } return o; }
export { W };
