import test from "node:test"; import assert from "node:assert/strict";
import { IL, COUNTRIES, region, abroad, hitIcon } from "../js/countries.js";
import { inIL } from "../js/geo.js";
test("ברירת המחדל היא ישראל", () => { assert.equal(region(), IL); assert.equal(abroad(), false); });
test("כל תיבה תקינה, והאזורים בתוך המדינה", () => { for (const c of [IL, ...COUNTRIES]) for (const [name, [w, s, e, n]] of [[c.name, c.box], ...(c.regions || [])]) { assert.ok(w < e && s < n, name); if (name !== "טנריף" && name !== "קורסיקה") assert.ok(w >= c.box[0] - .6 && e <= c.box[2] + .6 && s >= c.box[1] - .6 && n <= c.box[3] + .6, name); } });
test("בדיקת ״בתוך ישראל״", () => { assert.ok(inIL([34.8, 30.6])); assert.ok(!inIL([7.9, 46.5])); });
test("איקון לפי סוג תוצאה", () => { assert.equal(hitIcon("peak natural"), "peak"); assert.equal(hitIcon("spring natural"), "drop"); assert.equal(hitIcon("city place"), "pin"); });
