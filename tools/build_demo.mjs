// שני מסלולים לדוגמה על שבילי OSM במכתש רמון, עם רעש GPS מדומה, קפיצה אחת ומנוחה אחת, כדי שיהיה מה לערוך
import fs from "node:fs"; import { dec6 } from "../js/route.js"; import { densify, hav } from "../js/geo.js"; import { toGpx } from "../js/formats.js";
const get = async pts => { const r = await fetch("https://valhalla1.openstreetmap.de/route", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locations: pts.map(p => ({ lon: p[0], lat: p[1] })), costing: "pedestrian", costing_options: { pedestrian: { max_hiking_difficulty: 6 } }, directions_type: "none" }) }); if (!r.ok) throw new Error(await r.text()); const j = await r.json(); return j.trip.legs.flatMap(l => dec6(l.shape)); };
const elev = async pts => { const o = []; for (let i = 0; i < pts.length; i += 100) { const r = await fetch("https://valhalla1.openstreetmap.de/height", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ shape: pts.slice(i, i + 100).map(p => ({ lon: p[0], lat: p[1] })) }) }); o.push(...(await r.json()).height); } return o; };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
async function make(file, name, via, t0, wps, bad) {
  const P = densify(await get(via), 12).filter((p, i, a) => !i || hav(a[i - 1], p) > 4), E = await elev(P); let t = Date.parse(t0), nx = 0, ny = 0; const out = [];
  P.forEach((p, i) => { nx = nx * .9 + rnd() * 1.6; ny = ny * .9 + rnd() * 1.6; if (i) t += hav(P[i - 1], p) / 1.05 * 1000; const q = [+(p[0] + nx / 95000).toFixed(6), +(p[1] + ny / 111320).toFixed(6), E[i], Math.round(t)];
    if (bad && i === Math.round(P.length * .3)) { q[0] += .0021; q[1] += .0012; q[0] = +q[0].toFixed(6); q[1] = +q[1].toFixed(6); } out.push(q);
    if (bad && i === Math.round(P.length * .62)) for (let k = 0; k < 40; k++) { t += 15000; out.push([+(p[0] + rnd() * 16 / 95000).toFixed(6), +(p[1] + rnd() * 16 / 111320).toFixed(6), E[i], Math.round(t)]); } });
  fs.writeFileSync(file, toGpx({ name, desc: "מסלול לדוגמה: שבילים אמיתיים מ־OpenStreetMap, הקלטה מדומה", tracks: [{ name, segs: [out] }], waypoints: wps })); console.log(name, out.length, "pts", Math.round(out.reduce((s, p, i) => i ? s + hav(out[i - 1], p) : 0, 0)), "m", out[0], out.at(-1));
}
await make("data/demo-a.gpx", "שן רמון וקיר האמוניטים", [[34.80552, 30.60861], [34.85442, 30.57215], [34.87733, 30.57581]], "2026-03-13T05:30:00Z", [{ p: [34.85442, 30.57215, null], name: "שן רמון" }, { p: [34.87733, 30.57581, null], name: "קיר האמוניטים" }], true);
await make("data/demo-b.gpx", "הר גוונים", [[34.88876, 30.58489], [34.87899, 30.58685], [34.87358, 30.59106], [34.86009, 30.60444]], "2026-03-20T06:10:00Z", [{ p: [34.87966, 30.58654, null], name: "הר גוונים" }], false);
