// צביטה מעל חלונית או כפתור שצפים על המפה: מגדילה את המפה, גם כשאצבע אחת או שתיהן לא עליה
const OVER = "#fade, #tracks, .top, .nav-btn, .rec-btn, .hint, .maplibregl-control-container";

export function overPinch(map) {
  let from = null, held = null;   // from: איך התחילה הצביטה. held: מחוון שהאצבע הראשונה נחתה עליו
  const canvas = t => t.target === map.getCanvas() || !!t.target.closest?.(".maplibregl-marker");
  const ours = list => list.length === 2 && [...list].every(t => canvas(t) || t.target.closest?.(OVER)) && ![...list].every(canvas);
  const read = ([a, b]) => { const r = map.getCanvas().getBoundingClientRect(); return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, mid: [(a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top] }; };
  const putBack = () => { if (held && held.el.value !== held.v) { held.el.value = held.v; held.el.dispatchEvent(new Event("input", { bubbles: true })); } };
  const begin = e => {
    if (e.touches.length === 1) { const el = e.target.closest?.("input[type=range]"); held = el ? { el, v: el.value } : null; return; }
    if (from || !ours(e.touches)) return;
    const now = read(e.touches); map.stop(); map.dragPan.disable();
    from = { d: now.d, zoom: map.getZoom(), at: map.unproject(now.mid) };
  };
  const move = e => {
    if (!from || e.touches.length < 2) return; e.preventDefault(); putBack();
    const now = read(e.touches), box = map.getCanvas();
    // הנקודה שהייתה בין האצבעות נשארת ביניהן. כשהאמצע נופל על החלונית, מגדילים סביבו ולא מזיזים אליו
    map.jumpTo({ center: map.getCenter(), zoom: from.zoom + Math.log2(now.d / from.d) });
    const p = map.project(from.at), c = [box.clientWidth / 2 + p.x - now.mid[0], box.clientHeight / 2 + p.y - now.mid[1]];
    map.jumpTo({ center: map.unproject(c) });
  };
  const end = e => { if (from && e.touches.length < 2) { from = null; map.dragPan.enable(); putBack(); } if (!e.touches.length) held = null; };
  document.addEventListener("touchstart", begin, { passive: true, capture: true });
  document.addEventListener("touchmove", move, { passive: false, capture: true });
  for (const n of ["touchend", "touchcancel"]) document.addEventListener(n, end, { passive: true, capture: true });
}
