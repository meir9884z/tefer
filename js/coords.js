// קריאת נקודת ציון מכל צורה ששולחים אותה: מספרים, מעלות ודקות, רשת ישראל, UTM או קישור למפה
const D = Math.PI / 180;
function invTM(E, N, { a, f, lat0, lon0, k0, fe, fn }) {      // היטל מרקטור רוחבי הפוך (Snyder)
  const e2 = f * (2 - f), ep = e2 / (1 - e2), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2)), c = [1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256, 3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024, 15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024, 35 * e2 ** 3 / 3072];
  const m = q => a * (c[0] * q - c[1] * Math.sin(2 * q) + c[2] * Math.sin(4 * q) - c[3] * Math.sin(6 * q)), mu = (m(lat0) + (N - fn) / k0) / (a * c[0]);
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu) + 1097 * e1 ** 4 / 512 * Math.sin(8 * mu);
  const s = Math.sin(p), co = Math.cos(p), t = Math.tan(p) ** 2, C = ep * co * co, n = a / Math.sqrt(1 - e2 * s * s), r = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, d = (E - fe) / (n * k0);
  const lat = p - n * Math.tan(p) / r * (d ** 2 / 2 - (5 + 3 * t + 10 * C - 4 * C * C - 9 * ep) * d ** 4 / 24 + (61 + 90 * t + 298 * C + 45 * t * t - 252 * ep - 3 * C * C) * d ** 6 / 720);
  return [lat, lon0 + (d - (1 + 2 * t + C) * d ** 3 / 6 + (5 - 2 * C + 28 * t - 3 * C * C + 8 * ep + 24 * t * t) * d ** 5 / 120) / co];
}
const GRS = { a: 6378137, f: 1 / 298.257222101 };
const ITM = { ...GRS, lat0: 31.7343936111111 * D, lon0: 35.2045169444444 * D, k0: 1.0000067, fe: 219529.584, fn: 626907.39 };
export function itm(E, N) {                                  // הזזת הדטום לפי הפרמטרים הרשמיים של EPSG:2039
  const [la, lo] = invTM(E, N, ITM), { a, f } = GRS, e2 = f * (2 - f), v = a / Math.sqrt(1 - e2 * Math.sin(la) ** 2), x = v * Math.cos(la) * Math.cos(lo), y = v * Math.cos(la) * Math.sin(lo), z = v * (1 - e2) * Math.sin(la);
  const as = D / 3600, [rx, ry, rz] = [.3132 * as, 1.85274 * as, -1.67299 * as], k = 1 - 5.4262e-6, X = 23.772 + k * (x + rz * y - ry * z), Y = 17.49 + k * (-rz * x + y + rx * z), Z = 17.859 + k * (ry * x - rx * y + z);
  const p = Math.hypot(X, Y); let q = Math.atan2(Z, p * (1 - e2)); for (let i = 0; i < 6; i++) q = Math.atan2(Z + e2 * a / Math.sqrt(1 - e2 * Math.sin(q) ** 2) * Math.sin(q), p); return [Math.atan2(Y, X) / D, q / D];
}
// ההפך: מקו אורך ורוחב לרשת ישראל. מתקרבים לתשובה בשלושה צעדים, בדיוק של פחות ממטר
export function toItm([x, y]) { let E = 219529 + (x - 35.2045) * 94900, N = 626907 + (y - 31.7344) * 110900; for (let i = 0; i < 5; i++) { const q = itm(E, N); E += (x - q[0]) * 111320 * Math.cos(y * D); N += (y - q[1]) * 110900; } return [E, N]; }
// קווי הרשת שנראים במסך: כל ק״מ מקרוב, כל 10 ק״מ מרחוק
export function gridLines([w, s, e, n], step) {
  w = Math.max(w, 34.1); e = Math.min(e, 36); s = Math.max(s, 29.3); n = Math.min(n, 33.5); if (w >= e || s >= n) return [];
  const c = [[w, s], [e, s], [w, n], [e, n]].map(toItm), lo = k => Math.floor(Math.min(...c.map(p => p[k])) / step) * step, hi = k => Math.ceil(Math.max(...c.map(p => p[k])) / step) * step, E0 = lo(0), E1 = hi(0), N0 = lo(1), N1 = hi(1), out = [];
  const line = (v, a, b, f) => { const l = [], k = Math.max(2, Math.min(12, Math.ceil((b - a) / 5000))); for (let i = 0; i <= k; i++) l.push(f(a + (b - a) * i / k).map(z => +z.toFixed(6))); out.push({ type: "Feature", properties: { major: v % 10000 === 0, t: String(v / 1000) }, geometry: { type: "LineString", coordinates: l } }); };
  for (let v = E0; v <= E1; v += step) line(v, N0, N1, q => itm(v, q)); for (let v = N0; v <= N1; v += step) line(v, E0, E1, q => itm(q, v)); return out;
}
export function utm(zone, E, N) { const [la, lo] = invTM(E, N, { a: 6378137, f: 1 / 298.257223563, lat0: 0, lon0: (zone * 6 - 183) * D, k0: .9996, fe: 5e5, fn: 0 }); return [lo / D, la / D]; }
export function geohash(h) { let e = true, b = [[-180, 180], [-90, 90]]; for (const c of h) { const v = "0123456789bcdefghjkmnpqrstuvwxyz".indexOf(c); for (let i = 4; i >= 0; i--) { const r = b[e ? 0 : 1], m = (r[0] + r[1]) / 2; if (v >> i & 1) r[0] = m; else r[1] = m; e = !e; } } return b.map(r => (r[0] + r[1]) / 2); }   // הקישורים הקצרים של Waze הם נ״צ מקודד
const inIL = (la, lo) => la > 29 && la < 34 && lo > 34 && lo < 36.6;
const out = (la, lo, t) => isFinite(la) && isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 ? { p: [+(+lo).toFixed(6), +(+la).toFixed(6)], t } : null;
const F = "(-?\\d{1,3}\\.\\d+)";
export function parseCoords(raw) {
  let s = String(raw || "").trim(); if (!s) return null; try { s = decodeURIComponent(s); } catch {} s = s.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\+/g, " "); let m;
  if (/https?:|geo:|\w+\.\w+\/\S/i.test(s)) {
    if (m = new RegExp(`!3d${F}!4d${F}`).exec(s)) return out(m[1], m[2], "מקישור");
    if (m = /mapy\.(?:cz|com)/i.test(s) && /[?&]x=(-?[\d.]+).*?[?&]y=(-?[\d.]+)/.exec(s)) return out(m[2], m[1], "מקישור");
    if (m = new RegExp(`(?:[?&](?:q|query|ll|sll|destination|daddr|center|to|mlat)=(?:ll\\.|loc:)?|geo:|/place/|/search/|/dir/+)\\s*${F}(?:\\s*,\\s*|&mlon=)${F}`, "i").exec(s)) return out(m[1], m[2], "מקישור");
    if (m = new RegExp(`@${F},${F}`).exec(s) || new RegExp(`/\\d+(?:\\.\\d+)?/${F}/${F}`).exec(s)) return out(m[1], m[2], "מקישור");
    if (m = /waze\.com\/ul\/h([0-9b-hjkmnp-z]{6,12})/i.exec(s)) { const q = geohash(m[1].toLowerCase()); return out(q[1], q[0], "מקישור Waze"); }
    if (/goo\.gl|waze\.com\/ul\/h|maps\.apple\.com\/p\//i.test(s)) return { short: true, url: /https?:\/\/\S+/i.exec(s)?.[0], name: s.replace(/https?:\/\/\S+/gi, " ").replace(/\s+/g, " ").trim().slice(0, 60) };
  }
  // 31°30'15"N 35°24'10"E, וגם N31 30.250 E35 24.170
  const L = { N: 1, S: -1, E: 1, W: -1, "צ": 1, "ד": -1, "מ": 1 }, dms = "(\\d{1,3}(?:\\.\\d+)?)\\s*°?\\s*(?:(\\d{1,2}(?:\\.\\d+)?)\\s*['′’:]?\\s*(?:(\\d{1,2}(?:\\.\\d+)?)\\s*(?:\"|″|”|'')?\\s*)?)?", v = (d, a, b) => +d + (+a || 0) / 60 + (+b || 0) / 3600, u = s.toUpperCase();
  if (m = new RegExp(`${dms}([NSצד])[\\s,;/]*${dms}([EWמ])`).exec(u)) return out(v(m[1], m[2], m[3]) * L[m[4]], v(m[5], m[6], m[7]) * L[m[8]], "מעלות");
  if (m = new RegExp(`([NSצד])\\s*:?\\s*${dms}[\\s,;/]*([EWמ])\\s*:?\\s*${dms}`).exec(u)) return out(v(m[2], m[3], m[4]) * L[m[1]], v(m[6], m[7], m[8]) * L[m[5]], "מעלות");
  if (m = /^\D*(\d{1,2})°\s*(\d{1,2}(?:\.\d+)?)['′]\s*(?:([\d.]+)["″])?[\s,]+(\d{1,3})°\s*(\d{1,2}(?:\.\d+)?)['′]\s*(?:([\d.]+)["″])?/.exec(s)) return out(v(m[1], m[2], m[3]), v(m[4], m[5], m[6]), "מעלות");
  if (m = /(?:(\d{2})\s*[A-Z]?\s+)?\b(\d{6})(?:\.\d+)?\s*[EM]?[\s,/]+(3\d{6})(?:\.\d+)?/.exec(u)) { const q = utm(+(m[1] || 36), +m[2], +m[3]); return out(q[1], q[0], "UTM"); }
  if (m = /(?:^|\D)(\d{6})(?:\.\d+)?[\s,;/\-]*(\d{6})(?:\.\d+)?(?!\d)/.exec(s)) { let [e, n] = [+m[1], +m[2]]; if (e > 360000 && n < 300000) [e, n] = [n, e]; if (e > 120000 && e < 300000 && n > 360000 && n < 820000) { const q = itm(e, n); return out(q[1], q[0], "רשת ישראל"); } }
  if (m = new RegExp(`${F}°?\\s*[,;\\s/]\\s*${F}`).exec(s)) { let [a, b] = [+m[1], +m[2]]; if (inIL(b, a) && !inIL(a, b)) [a, b] = [b, a]; return out(a, b, "נקודת ציון"); }
  return null;
}
