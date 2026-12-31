// חזרה מהירה: זוכרים איפה הייתם על המפה ואיך זה נראה. בפתיחה הבאה התמונה מוצגת מיד, והמפה החיה מחליפה אותה
const VIEW = "tf_view", SNAP = "tf_snap";
export const lastView = () => { try { const v = JSON.parse(localStorage.getItem(VIEW)); return v && Math.abs(v.c[0]) <= 180 && Math.abs(v.c[1]) <= 85 && v.z > 0 ? v : null; } catch { return null; } };
export function keepView(map) {
  const snap = document.getElementById("snap"), gone = () => { if (!snap?.isConnected) return; snap.classList.add("bye"); setTimeout(() => snap.remove(), 300); };
  let drawn = false; addEventListener("tf-trails", () => { drawn = true; map.once("idle", gone); map.triggerRepaint(); }, { once: true }); setTimeout(gone, 7000); map.once("dragstart", gone); map.once("zoomstart", gone);
  let t = 0, done = "";
  const save = () => { const c = map.getCenter(); try { localStorage.setItem(VIEW, JSON.stringify({ c: [+c.lng.toFixed(5), +c.lat.toFixed(5)], z: +map.getZoom().toFixed(2) })); } catch {} };
  const shoot = () => map.once("render", () => {          // בתוך הציור עצמו, אחרת הקנבס כבר ריק
    try { const src = map.getCanvas(), w = Math.min(420, src.clientWidth), h = Math.round(w * src.clientHeight / src.clientWidth), c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(src, 0, 0, w, h); localStorage.setItem(SNAP, c.toDataURL("image/jpeg", .6)); } catch { try { localStorage.removeItem(SNAP); } catch {} }
  }) && map.triggerRepaint();
  map.on("moveend", save);
  map.on("idle", () => { const k = map.getCenter().toString() + map.getZoom().toFixed(2) + map.getBearing().toFixed(0); if (k === done) return; clearTimeout(t); if (drawn) t = setTimeout(() => { done = k; shoot(); }, 1200); });
}
