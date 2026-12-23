import test from "node:test"; import assert from "node:assert/strict"; import zlib from "node:zlib";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom"; import * as F from "../js/formats.js";
class P extends DOMParser { constructor() { super({ onError: l => { if (l !== "warning") throw new Error("xml"); } }); } }
const env = { DOMParser: P, XMLSerializer }, ab = s => { const b = typeof s === "string" ? new TextEncoder().encode(s) : s; return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); }, parse = (s, n) => F.parseFile(ab(s), n, env);
const G = `<?xml version="1.0"?><gpx version="1.1" creator="x" xmlns="http://www.topografix.com/GPX/1/1" xmlns:g="http://garmin/x"><wpt lat="31.5" lon="35.1"><ele>5</ele><name>עין &amp; גדי</name></wpt><trk><name>נחל דוד</name><trkseg><trkpt lat="31.4600123" lon="35.3890456"><ele>-120.5</ele><time>2026-03-01T06:00:00Z</time><extensions><g:hr>120</g:hr></extensions></trkpt><trkpt lat="31.4601" lon="35.3891"><ele>-119</ele><time>2026-03-01T06:00:09Z</time></trkpt></trkseg><trkseg><trkpt lat="31.47" lon="35.39"/><trkpt lat="31.471" lon="35.391"/></trkseg></trk></gpx>`;
test("GPX: סיבוב מלא שומר קואורדינטות, גבהים, זמנים ותוספים", async () => {
  const r = await parse(G, "נחל.gpx"); assert.equal(r.tracks[0].name, "נחל דוד"); assert.equal(r.tracks[0].segs.length, 2); assert.equal(r.waypoints[0].name, "עין & גדי");
  const one = [{ name: "א<ב", segs: [r.tracks[0].segs[0]] }], x = F.toGpx({ name: "ש", tracks: one, waypoints: r.waypoints }); assert.match(x, /lat="31.4600123" lon="35.3890456"/); assert.match(x, /120<\/g:hr>/);
  const b = await parse(x, "a.gpx"); assert.deepEqual(b.tracks[0].segs[0].map(p => p.slice(0, 4)), one[0].segs[0].map(p => p.slice(0, 4))); assert.equal(b.tracks[0].name, "א<ב");
});
test("זמנים שלא עולים ברצף לא נכתבים", async () => { const s = (await parse(G)).tracks[0].segs[0].slice().reverse(); assert.ok(!/<trkpt[^>]*>.*<time>/.test(F.toGpx({ name: "a", tracks: [{ name: "a", segs: [s] }] }))); });
test("סיומת שגויה מוואטסאפ: מזהים לפי תוכן", async () => { assert.equal((await parse(G, "DOC-20260301-WA0001.bin")).format, "GPX"); assert.equal((await parse("\uFEFF" + G, "x.txt")).format, "GPX"); });
test("route ולא track", async () => { assert.equal((await parse(`<gpx><rte><name>r</name><rtept lat="31" lon="35"/><rtept lat="31.1" lon="35"/></rte></gpx>`)).tracks[0].segs[0].length, 2); });
const KML = `<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><Placemark><name>קו</name><LineString><coordinates>35.1,31.1,0 35.2,31.2,0</coordinates></LineString></Placemark><Placemark><name>p</name><Point><coordinates>35,31</coordinates></Point></Placemark><Placemark><gx:Track><when>2026-01-01T00:00:00Z</when><when>2026-01-01T00:01:00Z</when><gx:coord>35 31 10</gx:coord><gx:coord>35.01 31 12</gx:coord></gx:Track></Placemark></Document></kml>`;
test("KML ו־KMZ", async () => {
  const r = await parse(KML, "a.kml"); assert.equal(r.tracks.length, 2); assert.equal(r.tracks[0].segs[0][0][2], null); assert.equal(r.tracks[1].segs[0][1][2], 12); assert.equal(r.waypoints.length, 1);
  const c = zlib.deflateRawSync(Buffer.from(KML)), n = Buffer.from("doc.kml"), L = Buffer.alloc(30), C = Buffer.alloc(46), E = Buffer.alloc(22);
  L.writeUInt32LE(0x04034b50, 0); L.writeUInt16LE(8, 8); L.writeUInt32LE(c.length, 18); L.writeUInt16LE(n.length, 26); C.writeUInt32LE(0x02014b50, 0); C.writeUInt16LE(8, 10); C.writeUInt32LE(c.length, 20); C.writeUInt32LE(KML.length, 24); C.writeUInt16LE(n.length, 28);
  E.writeUInt32LE(0x06054b50, 0); E.writeUInt16LE(1, 10); E.writeUInt32LE(30 + n.length + c.length, 16); assert.equal((await parse(Buffer.concat([L, n, c, C, n, E]), "a.kmz")).tracks.length, 2);
});
test("TCX ו־GeoJSON", async () => {
  assert.equal((await parse(`<TrainingCenterDatabase><Activities><Activity><Lap><Track><Trackpoint><Time>2026-01-01T00:00:00Z</Time><Position><LatitudeDegrees>31</LatitudeDegrees><LongitudeDegrees>35</LongitudeDegrees></Position><AltitudeMeters>7</AltitudeMeters></Trackpoint><Trackpoint/><Trackpoint><Position><LatitudeDegrees>31.1</LatitudeDegrees><LongitudeDegrees>35</LongitudeDegrees></Position></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>`)).tracks[0].segs[0].length, 2);
  const g = F.toGeoJson({ name: "a", tracks: [{ name: "q", segs: [[[35, 31, 5], [35.1, 31, null]]] }] }); assert.equal((await parse(g)).tracks[0].name, "q");
});
test("FIT", async () => {
  const d = []; d.push(0x40, 0, 0, 20, 0, 4, 253, 4, 0x86, 0, 4, 0x85, 1, 4, 0x85, 2, 2, 0x84);
  for (let i = 0; i < 3; i++) { const b = Buffer.alloc(15); b[0] = 0; b.writeUInt32LE(1000000000 + i, 1); b.writeInt32LE(Math.round((31.5 + i * .001) * 2 ** 31 / 180), 5); b.writeInt32LE(Math.round(35.2 * 2 ** 31 / 180), 9); b.writeUInt16LE((100 + 500) * 5, 13); d.push(...b); }
  const h = Buffer.alloc(14); h[0] = 14; h.writeUInt32LE(d.length, 4); h.write(".FIT", 8); const r = await parse(Buffer.concat([h, Buffer.from(d), Buffer.alloc(2)]), "a.fit"); assert.equal(r.format, "FIT"); const p = r.tracks[0].segs[0][1]; assert.ok(Math.abs(p[1] - 31.501) < 1e-6); assert.equal(p[2], 100);
});
test("שגיאות ברורות", async () => { for (const [s, re] of [["", /ריק/], ["<html><body>", /דף אינטרנט/], ["hello", /לא מוכר/], [G.slice(0, 300), /פגום/], [`<gpx><wpt lat="1" lon="1"/></gpx>`, /רק נקודות/]]) await assert.rejects(parse(s), e => e instanceof F.FormatError && re.test(e.message)); });
test("KML יוצא נקרא בחזרה", async () => assert.equal((await parse(F.toKml({ name: "a", tracks: [{ name: "q", segs: [[[35, 31, 5], [35.1, 31, 6]]] }] }))).tracks[0].segs[0][1][2], 6));

// דפדפן דוחה כתובת xmlns לא חוקית. כאן מדמים את הקפדנות הזו, כמו שקורה עם קבצים של עמוד ענן
class Strict extends P { parseFromString(t, m) { if (/xmlns="[^"]* [^"]*"/.test(t)) throw new Error("bad ns"); return super.parseFromString(t, m); } }
const AA = `<?xml version="1.0"?><gpx xmlns="Amud Anan http://amudanan.co.il/" version="1.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="a b"><trk><name>Amud Anan</name><trkseg><trkpt lon="35.36" lat="31.38"/><trkpt lon="35.37" lat="31.39"/><trkpt lon="35.38" lat="31.39"/></trkseg></trk></gpx>`;
test("עמוד ענן: שורת פתיחה לא תקנית נפתחת, והשם מגיע מהקובץ", async () => { const r = await F.parseFile(ab(AA), "טיול במדבר.gpx", { ...env, DOMParser: Strict }); assert.equal(r.tracks[0].segs[0].length, 3); assert.equal(r.tracks[0].name, "טיול במדבר"); assert.ok(!r.note); });
test("סימן & לא תקני וקידומת לא מוצהרת", async () => { const r = await parse(AA.replace("Amud Anan</name>", "דוד & ערוגות</name>").replace("<trkseg>", "<trkseg><zz:a zz:b='1'/>"), "a.gpx"); assert.equal(r.tracks[0].name, "דוד & ערוגות"); assert.equal(r.tracks[0].segs[0].length, 3); });
test("קובץ שנקטע: נפתח מה שיש, עם הודעה", async () => { const r = await parse(AA.slice(0, AA.indexOf('lon="35.38"') + 8), "a.gpx"); assert.equal(r.tracks[0].segs[0].length, 2); assert.match(r.note, /פגום בחלקו/); });
