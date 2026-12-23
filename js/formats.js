// קריאה וכתיבה של קובצי מסלול. הזיהוי לפי התוכן ולא לפי הסיומת: וואטסאפ ואייפון משנים לפעמים שמות וסיומות.
import { hav } from "./geo.js";
const kids = (n, name) => { const o = []; for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (!name || c.localName === name)) o.push(c); return o; };
const all = (n, name) => { const o = [], w = x => { for (const c of kids(x)) { if (c.localName === name) o.push(c); w(c); } }; w(n); return o; };
const txt = (n, name) => { const c = kids(n, name)[0]; return c ? (c.textContent || "").trim() : ""; };
const num = s => { if (s == null || s === "") return null; const v = +s; return isFinite(v) ? v : null; };
const time = s => { const t = s ? Date.parse(s) : NaN; return isFinite(t) ? t : null; };
const okPt = p => p[0] != null && p[1] != null && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
export class FormatError extends Error {}

function tryXml(text, P) { let doc; try { doc = new P().parseFromString(text, "application/xml"); } catch { return null; } const r = doc?.documentElement; return !r || r.localName === "parsererror" || all(r, "parsererror").length ? null : r; }
// תוכנות כותבות לפעמים XML לא תקני (עמוד ענן, למשל, כותב כתובת לא חוקית בשורה הראשונה). מתקנים את המעטפת, לא את הנקודות
function mend(t) {
  t = t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&(?!#\d+;|#x[\da-f]+;|(?:amp|lt|gt|quot|apos);)/gi, "&amp;").replace(/\sxmlns\s*=\s*("[^"]*"|'[^']*')/g, "").replace(/\sxmlns:([\w.-]+)\s*=\s*("[^"]*"|'[^']*')/g, "").replace(/\sxsi:schemaLocation\s*=\s*("[^"]*"|'[^']*')/g, "");
  const px = new Set([...t.matchAll(/<\/?([\w.-]+):[\w.-]+/g), ...t.matchAll(/\s([\w.-]+):[\w.-]+\s*=\s*["']/g)].map(m => m[1])); px.delete("xml"); return t.replace(/<([A-Za-z][\w.:-]*)/, m => m + [...px].map(p => ` xmlns:${p}="urn:${p}"`).join(""));
}
function parseXml(text, P) { const clean = text.replace(/^\uFEFF/, "").replace(/^[^<]+/, ""); return tryXml(clean, P) || tryXml(mend(clean), P); }
// מוצא אחרון: קובץ שנקטע באמצע. אוספים את כל הנקודות השלמות שיש בו
function salvage(t) {
  const tracks = [], waypoints = [], V = (b, k) => new RegExp(`<${k}>\\s*(?:<!\\[CDATA\\[)?([^<\\]]*)`, "i").exec(b)?.[1].trim() || "", A = (b, k) => num(new RegExp(`\\b${k}\\s*=\\s*["']([^"']+)`, "i").exec(b)?.[1]); let segs = [], cur = [], name = "";
  const flush = () => { if (cur.length > 1) segs.push(cur); cur = []; }, done = () => { flush(); if (segs.length) tracks.push({ name, segs }); segs = []; name = ""; };
  for (const m of t.matchAll(/<(trkpt|rtept|wpt)\b([^>]*?)(?:\/>|>([\s\S]*?)<\/\1>|>(?=[\s\S]{0,400}$))|<(trk|rte|trkseg)\b[^>]*>(?:\s*<name>([^<]*))?/gi)) {
    if (m[4]) { if (/^trkseg$/i.test(m[4])) flush(); else { done(); name = (m[5] || "").trim(); } continue; } const b = m[3] || "", p = [A(m[2], "lon"), A(m[2], "lat"), num(V(b, "ele")), time(V(b, "time"))]; if (!okPt(p)) continue; if (/^wpt$/i.test(m[1])) waypoints.push({ p: p.slice(0, 3), name: V(b, "name") || "נקודה", desc: V(b, "desc") }); else cur.push(p);
  }
  done(); return { tracks, waypoints };
}
function readGpx(root, env) {
  const tracks = [], waypoints = [], ser = env.XMLSerializer ? new env.XMLSerializer() : null;
  const pt = n => {
    const p = [num(n.getAttribute("lon")), num(n.getAttribute("lat")), num(txt(n, "ele")), time(txt(n, "time"))];
    const x = kids(n, "extensions")[0]; if (x && ser) p.push(ser.serializeToString(x));
    return p;
  };
  for (const w of kids(root, "wpt")) { const p = pt(w); if (okPt(p)) waypoints.push({ p: p.slice(0, 3), name: txt(w, "name") || "נקודה", desc: txt(w, "desc") || txt(w, "cmt"), sym: txt(w, "sym") }); }
  for (const t of kids(root, "trk")) {
    const segs = kids(t, "trkseg").map(s => kids(s, "trkpt").map(pt).filter(okPt)).filter(s => s.length > 1);
    if (segs.length) tracks.push({ name: txt(t, "name"), segs });
  }
  for (const r of kids(root, "rte")) { const s = kids(r, "rtept").map(pt).filter(okPt); if (s.length > 1) tracks.push({ name: txt(r, "name"), segs: [s] }); }
  return { tracks, waypoints, name: txt(kids(root, "metadata")[0] || root, "name") };
}
function readKml(root) {
  const tracks = [], waypoints = [];
  const coords = s => (s || "").trim().split(/\s+/).map(c => { const [a, b, e] = c.split(","); return [num(a), num(b), num(e), null]; }).filter(okPt);
  for (const pm of all(root, "Placemark")) {
    const name = txt(pm, "name"), segs = [];
    for (const l of all(pm, "LineString")) { const c = coords(txt(l, "coordinates")); if (c.length > 1) { if (c.every(p => !p[2])) c.forEach(p => p[2] = null); segs.push(c); } }
    for (const t of all(pm, "Track")) {
      const w = kids(t, "when").map(x => time((x.textContent || "").trim()));
      const c = kids(t, "coord").map((x, i) => { const [a, b, e] = (x.textContent || "").trim().split(/\s+/); return [num(a), num(b), num(e), w[i] ?? null]; }).filter(okPt);
      if (c.length > 1) segs.push(c);
    }
    if (segs.length) tracks.push({ name, segs });
    for (const q of all(pm, "Point")) { const c = coords(txt(q, "coordinates"))[0]; if (c) waypoints.push({ p: c.slice(0, 3), name: name || "נקודה", desc: txt(pm, "description").replace(/<[^>]+>/g, " ").trim() }); }
  }
  return { tracks, waypoints, name: txt(kids(root, "Document")[0] || root, "name") };
}
function readTcx(root) {
  const tracks = [], pt = n => { const q = kids(n, "Position")[0]; return q ? [num(txt(q, "LongitudeDegrees")), num(txt(q, "LatitudeDegrees")), num(txt(n, "AltitudeMeters")), time(txt(n, "Time"))] : [null, null]; };
  for (const a of [...all(root, "Activity"), ...all(root, "Course")]) {
    const segs = all(a, "Track").map(t => kids(t, "Trackpoint").map(pt).filter(okPt)).filter(s => s.length > 1);
    if (segs.length) tracks.push({ name: txt(a, "Name") || txt(a, "Notes"), segs });
  }
  return { tracks, waypoints: [] };
}
function readGeoJson(j) {
  const tracks = [], waypoints = [], P = c => [num(c[0]), num(c[1]), num(c[2]), null];
  const geom = (g, pr = {}) => {
    if (!g) return;
    const name = String(pr.name || pr.title || "");
    if (g.type === "GeometryCollection") return g.geometries.forEach(x => geom(x, pr));
    if (g.type === "Point") { const p = P(g.coordinates); if (okPt(p)) waypoints.push({ p: p.slice(0, 3), name: name || "נקודה", desc: String(pr.desc || pr.description || "") }); return; }
    const ls = g.type === "LineString" ? [g.coordinates] : g.type === "MultiLineString" ? g.coordinates : g.type === "Polygon" ? [g.coordinates[0]] : [];
    const tms = pr.coordTimes || pr.coordinateProperties?.times;
    const segs = ls.map((l, k) => { const tt = g.type === "LineString" ? tms : tms?.[k]; return l.map((c, i) => { const p = P(c); if (tt?.[i]) p[3] = time(tt[i]); return p; }).filter(okPt); }).filter(s => s.length > 1);
    if (segs.length) tracks.push({ name, segs });
  };
  if (j.type === "FeatureCollection") (j.features || []).forEach(f => geom(f.geometry, f.properties || {})); else if (j.type === "Feature") geom(j.geometry, j.properties || {}); else geom(j);
  return { tracks, waypoints, name: j.name };
}
// FIT (גרמין ושעונים): קורא רק הודעות record — מיקום, גובה וזמן
function readFit(buf) {
  const v = new DataView(buf), hs = v.getUint8(0), end = Math.min(buf.byteLength, hs + v.getUint32(4, true));
  let o = hs, last = 0; const defs = {}, pts = [], SC = 180 / 2 ** 31;
  const rd = (off, t, le, size) => {
    if (size < ({ 0x83: 2, 0x84: 2, 0x85: 4, 0x86: 4, 0x8c: 4 }[t] || 1)) return null;
    if (t === 0x85) { const x = v.getInt32(off, le); return x === 0x7fffffff ? null : x; }
    if (t === 0x86 || t === 0x8c) { const x = v.getUint32(off, le); return x === 0xffffffff ? null : x; }
    if (t === 0x84) { const x = v.getUint16(off, le); return x === 0xffff ? null : x; }
    return null;
  };
  try {
    while (o < end) {
      const h = v.getUint8(o++); let local = h & 15, ts = null;
      if (h & 128) { local = (h >> 5) & 3; const off = h & 31; ts = last = last + ((off - (last & 31)) & 31); }
      else if (h & 64) {
        const le = v.getUint8(o + 1) === 0, g = v.getUint16(o + 2, le), n = v.getUint8(o + 4), f = []; o += 5;
        for (let i = 0; i < n; i++, o += 3) f.push([v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2)]);
        let dev = 0; if (h & 32) { const m = v.getUint8(o++); for (let i = 0; i < m; i++, o += 3) dev += v.getUint8(o + 1); }
        defs[local] = { le, g, f, dev }; continue;
      }
      const d = defs[local]; if (!d) throw 0;
      const r = {};
      for (const [id, size, t] of d.f) { r[id] = rd(o, t, d.le, size); o += size; }
      o += d.dev;
      if (r[253] != null) ts = last = r[253];
      if (d.g === 20 && r[0] != null && r[1] != null) { const alt = r[78] ?? r[2]; pts.push([+(r[1] * SC).toFixed(7), +(r[0] * SC).toFixed(7), alt == null ? null : +(alt / 5 - 500).toFixed(1), ts == null ? null : (ts + 631065600) * 1000]); }
    }
  } catch { if (pts.length < 2) throw new FormatError("קובץ ה־FIT פגום"); }
  return { tracks: pts.length > 1 ? [{ name: "", segs: [pts.filter(okPt)] }] : [], waypoints: [] };
}
export async function unzip(buf) {
  const v = new DataView(buf), out = []; let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new FormatError("קובץ ה־ZIP פגום");
  let o = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    const m = v.getUint16(o + 10, true), cs = v.getUint32(o + 20, true), us = v.getUint32(o + 24, true), nl = v.getUint16(o + 28, true), lo = v.getUint32(o + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, o + 46, nl));
    o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    if (us > 80e6 || !/\.(gpx|kml|tcx|fit|geojson|json)$/i.test(name) || /^__MACOSX/.test(name)) continue;
    const st = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = buf.slice(st, st + cs);
    out.push({ name, buf: m === 0 ? raw : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer() });
  }
  return out;
}
function decode(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(buf);
  const head = new TextDecoder("latin1").decode(b.slice(0, 200)), enc = /encoding=["']([\w-]+)["']/i.exec(head)?.[1];
  try { return new TextDecoder(enc || "utf-8").decode(buf); } catch { return new TextDecoder().decode(buf); }
}
// מחזיר { tracks: [{ name, segs }], waypoints, format }
export async function parseFile(buf, fname = "", env = globalThis) {
  if (!buf.byteLength) throw new FormatError("הקובץ ריק. אם הוא הגיע מוואטסאפ, הורידו אותו שם קודם ואז בחרו שוב");
  const b = new Uint8Array(buf), base = fname.replace(/\.[a-z0-9]{2,8}$/i, "").trim();
  let r, format;
  if (b[0] === 0x50 && b[1] === 0x4b) {
    r = { tracks: [], waypoints: [] }; format = "ZIP";
    for (const f of await unzip(buf)) { const q = await parseFile(f.buf, f.name.split("/").pop(), env); r.tracks.push(...q.tracks); r.waypoints.push(...q.waypoints); }
  } else if (b.length > 12 && b[8] === 0x2e && b[9] === 0x46 && b[10] === 0x49 && b[11] === 0x54) { r = readFit(buf); format = "FIT"; }
  else {
    const t = decode(buf), s = t.replace(/^\uFEFF/, "").trimStart();
    if (s[0] === "{" || s[0] === "[") { let j; try { j = JSON.parse(s); } catch { throw new FormatError("קובץ ה־GeoJSON פגום"); } r = readGeoJson(j); format = "GeoJSON"; }
    else if (s.includes("<")) {
      if (/<html/i.test(s.slice(0, 600))) throw new FormatError("זה דף אינטרנט ולא קובץ מסלול. נסו להוריד שוב את הקובץ עצמו");
      const root = parseXml(t, env.DOMParser), k = root?.localName;
      if (!root) { r = salvage(t); format = "GPX"; if (!r.tracks.length) throw new FormatError("הקובץ פגום, ולא נמצאו בו נקודות של מסלול"); r.note = `הקובץ פגום בחלקו. נפתחו ${r.tracks.reduce((a, t) => a + t.segs.reduce((b, s) => b + s.length, 0), 0)} הנקודות שנמצאו בו. בדקו שהסוף לא חסר`; }
      if (k === "gpx") [r, format] = [readGpx(root, env), "GPX"]; else if (k === "kml") [r, format] = [readKml(root), "KML"]; else if (k === "TrainingCenterDatabase") [r, format] = [readTcx(root), "TCX"];
    }
  }
  if (!r) throw new FormatError("הפורמט לא מוכר. אפשר לפתוח GPX, KML, KMZ, TCX, FIT ו־GeoJSON");
  if (!r.tracks.length) throw new FormatError(r.waypoints.length ? "בקובץ יש רק נקודות ואין בו קו מסלול" : "לא נמצא מסלול בקובץ");
  if (base) r.tracks.forEach(t => { if (/^(amud ?anan|עמוד ענן|track ?\d*|untitled|unnamed|new track|.)$/i.test(t.name)) t.name = ""; });   // שם כללי של התוכנה פחות מועיל משם הקובץ
  r.tracks.forEach((t, i) => t.name = t.name || (r.tracks.length > 1 ? `${base || "מסלול"} ${i + 1}` : base || r.name || "מסלול"));
  return { ...r, format };
}

const esc = t => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
export function timesOk(segs) {               // זמנים תקינים רק אם הם עולים לכל אורך המסלול
  let last = -Infinity;
  for (const s of segs) for (const p of s) { if (p[3] == null) return false; if (p[3] < last) return false; last = p[3]; }
  return true;
}
// tracks: [{ name, segs }]. times: "auto" שומר זמנים רק כשהם רציפים; false מסיר
export function toGpx({ name, tracks, waypoints = [], times = "auto", desc = "" }) {
  const one = (tag, p, tm) => `<${tag} lat="${p[1]}" lon="${p[0]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ""}${tm && p[3] != null ? `<time>${new Date(p[3]).toISOString()}</time>` : ""}${p[4] || ""}</${tag}>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tefer" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">\n<metadata><name>${esc(name)}</name>${desc ? `<desc>${esc(desc)}</desc>` : ""}<time>${new Date().toISOString()}</time></metadata>\n` +
    waypoints.map(w => `<wpt lat="${w.p[1]}" lon="${w.p[0]}">${w.p[2] != null ? `<ele>${w.p[2]}</ele>` : ""}<name>${esc(w.name)}</name>${w.desc ? `<desc>${esc(w.desc)}</desc>` : ""}${w.sym ? `<sym>${esc(w.sym)}</sym>` : ""}</wpt>\n`).join("") +
    tracks.map(t => { const tm = times && timesOk(t.segs); return `<trk><name>${esc(t.name)}</name>\n${t.segs.map(s => `<trkseg>\n${s.map(p => one("trkpt", p, tm)).join("\n")}\n</trkseg>`).join("\n")}\n</trk>\n`; }).join("") + "</gpx>\n";
}
export function toKml({ name, tracks, waypoints = [] }) {
  const c = p => `${p[0]},${p[1]}${p[2] != null ? "," + p[2] : ""}`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${esc(name)}</name>\n` +
    tracks.map(t => `<Placemark><name>${esc(t.name)}</name><Style><LineStyle><color>ff5a19b3</color><width>4</width></LineStyle></Style><MultiGeometry>${t.segs.map(s => `<LineString><tessellate>1</tessellate><coordinates>${s.map(c).join(" ")}</coordinates></LineString>`).join("")}</MultiGeometry></Placemark>\n`).join("") +
    waypoints.map(w => `<Placemark><name>${esc(w.name)}</name>${w.desc ? `<description>${esc(w.desc)}</description>` : ""}<Point><coordinates>${c(w.p)}</coordinates></Point></Placemark>\n`).join("") + "</Document></kml>\n";
}
export function toGeoJson({ name, tracks, waypoints = [] }) {
  const c = p => p[2] != null ? [p[0], p[1], p[2]] : [p[0], p[1]];
  return JSON.stringify({ type: "FeatureCollection", name, features: [
    ...tracks.map(t => ({ type: "Feature", properties: { name: t.name }, geometry: t.segs.length === 1 ? { type: "LineString", coordinates: t.segs[0].map(c) } : { type: "MultiLineString", coordinates: t.segs.map(s => s.map(c)) } })),
    ...waypoints.map(w => ({ type: "Feature", properties: { name: w.name, ...(w.desc ? { desc: w.desc } : {}) }, geometry: { type: "Point", coordinates: c(w.p) } }))] });
}
