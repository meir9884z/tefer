// חיפוש מקומות מתוך רשימה קטנה ששמורה במכשיר, ותיאור במילים של נקודה על המפה
import { hav, bbox, inPoly, nearestOn, cumLen } from "./geo.js"; import { loadData } from "./mapbase.js";
export const norm = s => s.toLowerCase().replace(/\u05be/g, " ").replace(/[\u0591-\u05c7]/g, "").replace(/[״"׳'`’.,()]/g, "").replace(/[-־–/]/g, " ").replace(/\s+/g, " ").trim();
const key = s => norm(s).replace(/יי/g, "י").replace(/וו/g, "ו");
let ix = null; const build = L => L.map(([n, t, x, y, w]) => { const k = key(n); return { n, t, p: [x, y], w, k, s: " " + k }; });
export const ready = () => ix;
export const loadPlaces = () => loadData("places").then(L => ix ||= build(L));
export const setPlaces = L => ix = build(L);
export function find(q, near, max = 8) {
  const s = key(q), W = s.split(" ").filter(Boolean); if (!ix || !W.length) return []; const out = [];
  for (const x of ix) { let miss = false, start = 0; for (const w of W) { const i = x.k.indexOf(w); if (i < 0) { miss = true; break; } if (x.s.includes(" " + w)) start++; } if (miss || !start && s.length < 3) continue;
    const r = (x.k === s ? 0 : x.k.startsWith(s) ? 4 : x.s.includes(" " + s) ? 5 : 8) + (W.length - start) * 4 + x.w + Math.min(4, (x.k.length - s.length) / 6) + (near ? Math.min(3, hav(near, x.p) / 6e4) : 0); out.push([r, x]); }
  out.sort((a, b) => a[0] - b[0]); const seen = [], res = []; for (const [, x] of out) { if (seen.some(y => y.k === x.k && hav(y.p, x.p) < 4000)) continue; seen.push(x); res.push(x); if (res.length >= max) break; } return res;
}
const m = d => d < 950 ? `${Math.max(50, Math.round(d / 50) * 50)} מ׳` : `${(d / 1000).toFixed(1)} ק״מ`;
// "ליד נחל צאלים, כ־300 מ׳ מחניון..." לפי מה שממופה בסביבה. אזור כללי רק כשאין משהו קרוב
export async function describe(p) {
  await loadPlaces().catch(() => {}); const [st, z] = await Promise.all([loadData("streams").catch(() => null), loadData("zones").catch(() => null)]); let s = null;
  for (const f of st?.features || []) { if (!f.properties.name) continue; for (const l of f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates) { if (l.length < 2) continue; const b = l.bb ||= bbox(l, 700); if (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue; const q = nearestOn(p, l, l.cu ||= cumLen(l)); if (q.dist < 500 && (!s || q.dist < s.d)) s = { n: f.properties.name, d: q.dist }; } }
  const near = (ix || []).filter(x => Math.abs(x.p[1] - p[1]) < .14 && x.t !== "נחל" && x.t !== "שביל" && x.t !== "שמורה" && x.t !== "חניה").map(x => ({ n: x.n, t: x.t, d: hav(p, x.p) })).sort((a, b) => a.d - b.d);
  const spot = near.find(x => x.d < 1500 && x.t !== "מים"), town = near.find(x => (x.t === "יישוב" || x.t === "עיר") && x.d < 15000), nr = z?.features.find(f => f.properties.k === "nr" && f.properties.name && (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates).some(q => inPoly(p, q)))?.properties.name;
  const A = []; if (spot && spot.d < 200) A.push(spot.n); if (s) A.push(s.d < 60 ? s.n : `ליד ${s.n}`); if (spot && spot.d >= 200) A.push(`כ־${m(spot.d)} מ${spot.n}`); if (A.length < 2 && nr) A.push(nr); if (A.length < 2 && town && town !== spot) A.push(town.d < 900 ? town.n : `כ־${m(town.d)} מ${town.n}`);
  return { title: A[0] || "נקודה על המפה", full: A.slice(0, 3).join(", ") };
}
export const coordText = p => `${p[1].toFixed(5)}, ${p[0].toFixed(5)}`;
export const shareText = (p, name) => { const c = `${p[1].toFixed(5)},${p[0].toFixed(5)}`; return `📍 ${name || "המיקום"}\n\nנ״צ: ${coordText(p)}\n\nGoogle Maps:\nhttps://www.google.com/maps?q=${c}\n\nWaze:\nhttps://waze.com/ul?ll=${c}&navigate=yes`; };
