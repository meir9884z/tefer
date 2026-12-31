// "גרסה חדשה זמינה": קופץ כשגרסה שלמה כבר ירדה. לא מרעננים לבד, רק בלחיצה.
// העדכון מחליף רק את קבצי האתר. מסלולים, הגדרות ומפות שנשמרו לא נוגעים בהם
import { VER } from "./modes.js";

// שואלים את הגרסה שירדה איזה מספר היא. אם לא ענתה, מניחים שהיא אותה גרסה
const versionOf = w => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(+String(e.data).replace(/\D/g, "")); w.postMessage("ver", [c.port2]); setTimeout(() => ok(0), 1500); });

export function watchUpdates(busy) {
  const sw = navigator.serviceWorker; let reg = null, box = null, later = 0, going = false, asking = false;
  const show = async () => {
    const w = reg?.waiting || sw.controller; if (box || going || asking || !w || !sw.controller || busy()) return;   // באמצע ניווט או הקלטה לא מפריעים
    asking = true; const next = await versionOf(w); asking = false; if (next <= VER || next === later || box) return;
    box = document.createElement("div"); box.className = "upd"; box.setAttribute("role", "alertdialog"); box.setAttribute("aria-labelledby", "upd-t");
    box.innerHTML = `<b id="upd-t">גרסה חדשה זמינה</b><p>עדכנו כדי לקבל את השיפורים האחרונים. המסלולים, ההגדרות והמפות השמורות נשארים.</p><div><button class="go" type="button">עדכן עכשיו</button><button class="no" type="button">אחר כך</button></div><small>גרסה ${next} · אצלכם ${VER}</small>`;
    box.querySelector(".no").onclick = () => { later = next; box.remove(); box = null; };
    box.querySelector(".go").onclick = e => { going = true; e.target.disabled = true; e.target.textContent = "מעדכן…"; if (!reg.waiting) return location.reload(); sw.addEventListener("controllerchange", () => location.reload(), { once: true }); reg.waiting.postMessage("go"); setTimeout(() => location.reload(), 2500); };
    document.body.append(box);
  };
  const watch = w => w?.addEventListener("statechange", () => { if (w.state === "installed" || w.state === "activated") show(); });
  sw.register("sw.js", { updateViaCache: "none" }).then(r => {
    reg = r; watch(r.installing); r.addEventListener("updatefound", () => watch(r.installing)); show();
    // באייפון ובאנדרואיד האתר נשאר פתוח ברקע ימים: בודקים בכל חזרה אליו, ופעם ברבע שעה
    const check = () => { if (document.hidden) return; r.update().catch(() => {}); show(); };
    document.addEventListener("visibilitychange", () => { later = 0; check(); }); addEventListener("pageshow", check); addEventListener("online", check); setInterval(check, 9e5);
  }).catch(() => {});
}
