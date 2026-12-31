// כפתור המיקום: לחיצה ראשונה מוצאת אתכם (צפון למעלה), שנייה מסובבת את המפה לפי הכיוון שאליו אתם פונים, ושלישית מחזירה צפון למעלה.
// בשני המצבים קרן קטנה ליד הנקודה מראה לאן הטלפון פונה
// ההודעות עוברות דרך אירוע, כדי שהמפה לא תיתלה בממשק
const toast = m => dispatchEvent(new CustomEvent("tf-say", { detail: m }));
export function compass(map, geo) {
  let turn = false, hd = null, at = null, last = 0, on = false;
  const btn = () => map.getContainer().querySelector(".maplibregl-ctrl-geolocate"), dot = () => map.getContainer().querySelector(".maplibregl-user-location-dot");
  const locked = () => { const b = btn(); return !!b && b.classList.contains("maplibregl-ctrl-geolocate-active"); };
  const cone = () => { const d = dot(); if (!d || hd == null) return; let c = d.querySelector(".cone"); if (!c) { c = document.createElement("i"); c.className = "cone"; d.append(c); } c.style.transform = `rotate(${(hd - map.getBearing()).toFixed(0)}deg)`; };
  const face = snap => {
    if (!turn || hd == null || map.isZooming() || document.hidden) return; const gap = Math.abs((hd - map.getBearing() + 540) % 360 - 180); if (!snap && gap < 3) return;
    map.easeTo({ bearing: hd, ...(at ? { center: at } : {}), duration: snap ? 500 : 160, easing: x => x }, { geolocateSource: true });      // בלי הסימון הזה הכפתור היה חושב שהזזתם את המפה
  };
  const sense = e => { let h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null) return; h = (h + (screen.orientation?.angle || 0)) % 360; const now = Date.now(); if (now - last < 120) return; last = now; hd = h; cone(); face(); };
  const listen = () => {      // באייפון ההרשאה למצפן ניתנת רק מתוך לחיצה
    if (on) return; on = true; const O = window.DeviceOrientationEvent;
    if (O?.requestPermission) O.requestPermission().then(r => { if (r === "granted") addEventListener("deviceorientation", sense); else { on = false; toast("בלי הרשאה למצפן אי אפשר לדעת לאן אתם פונים"); } }).catch(() => { on = false; });
    else addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", sense);
  };
  const stop = north => { if (!turn) return; turn = false; btn()?.classList.remove("turning"); if (north) map.easeTo({ bearing: 0, duration: 400 }, { geolocateSource: true }); };
  map.getContainer().addEventListener("click", e => {
    if (!e.target.closest(".maplibregl-ctrl-geolocate")) return; listen();
    if (turn) { e.stopPropagation(); stop(true); return; }                                  // שלישית: חוזרים לצפון, ונשארים עליכם
    if (locked()) { e.stopPropagation(); turn = true; btn().classList.add("turning"); face(true); toast(hd == null ? "מחכה למצפן…" : "המפה מסתובבת איתכם. לחיצה נוספת: צפון למעלה"); }
  }, true);
  geo.on("geolocate", p => { at = [p.coords.longitude, p.coords.latitude]; requestAnimationFrame(cone); });
  geo.on("trackuserlocationend", () => stop(false));                                        // גררתם את המפה, או כיביתם
  map.on("rotate", cone);
}
