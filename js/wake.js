// מסך דלוק כל עוד מישהו צריך אותו (ניווט, הקלטה)
const who = new Set(); let lock = null; export let dim = false;
async function get() { if (lock || !who.size || document.hidden) return; try { const l = await navigator.wakeLock.request("screen"); dim = false; if (!who.size) return l.release(); lock = l; l.addEventListener("release", () => { if (lock === l) lock = null; }); } catch { dim = true; } }
export const hold = k => { who.add(k); return get(); }; export const free = k => { who.delete(k); if (!who.size) { lock?.release().catch(() => {}); lock = null; } };
document.addEventListener("visibilitychange", () => { if (!document.hidden) get(); });
// מצב כיס: מסך שחור ונעול, והמיקום ממשיך כי המסך לא באמת נכבה
export function pocket(text) {
  if (document.getElementById("pocket")) return; const e = document.createElement("div"); e.id = "pocket"; e.innerHTML = '<div></div><p>מסך נעול. לחיצה ארוכה פותחת</p>'; document.body.append(e); document.body.classList.add("inpocket"); hold("pocket");
  document.documentElement.requestFullscreen?.().catch(() => {}); let t = 0; const up = () => { const d = e.firstChild; d.innerHTML = text() || ""; d.style.transform = `translate(${Math.round(Math.random() * 16 - 8)}px,${Math.round(Math.random() * 40 - 20)}px)`; }, iv = setInterval(up, 4000); up();
  const off = () => { clearInterval(iv); e.remove(); document.body.classList.remove("inpocket"); free("pocket"); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  e.onpointerdown = () => { e.classList.add("hold"); t = setTimeout(off, 1000); }; for (const k of ["pointerup", "pointercancel"]) e.addEventListener(k, () => { clearTimeout(t); e.classList.remove("hold"); }); e.oncontextmenu = x => x.preventDefault();
}
