// בונה data/cliffs.json מתשובות Overpass. שימוש: node tools/build_cliffs.mjs <dir>
// gaps = אזורים [מערב, דרום, מזרח, צפון] שהנתונים שלהם לא ירדו. האפליקציה מזהירה שם שאין מידע על מצוקים
import fs from "node:fs"; import { simplify } from "../js/geo.js";
const dir = process.argv[2], seen = new Set(), c = [], W = 34.2, E = 35.95, has = n => fs.existsSync(`${dir}/band${n}.json`);
const NEED = { 0: [W, 29.4, E, 30.2], 1: [W, 30.2, E, 30.8], 2: [W, 30.8, E, 31.4], 30: [W, 31.4, E, 31.5], 31: [W, 31.5, E, 31.6], 32: [35.1, 31.6, 35.6, 31.8], 33: [35.1, 31.8, 35.6, 32], 34: [W, 31.6, 35.1, 32], 4: [W, 32, E, 32.7], 5: [W, 32.7, E, 33.4] };
for (const f of fs.readdirSync(dir).filter(f => /^band\d+\.json$/.test(f))) for (const w of JSON.parse(fs.readFileSync(`${dir}/${f}`)).elements) {
  if (w.type !== "way" || !w.geometry || seen.has(w.id)) continue; seen.add(w.id);
  c.push({ l: simplify(w.geometry.map(g => [+g.lon.toFixed(5), +g.lat.toFixed(5)]), 3) });
}
const gaps = Object.entries(NEED).filter(([n]) => !has(n)).map(([, b]) => b);
fs.writeFileSync("data/cliffs.json", JSON.stringify({ gaps, c })); console.log(c.length, "cliffs, missing:", JSON.stringify(gaps));
