import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
globalThis.document ??= { baseURI: "http://x/", documentElement: { style: {} } }; globalThis.window ??= globalThis; globalThis.location ??= { hostname: "x", href: "http://x/" }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const P = await import("../js/places.js"), R = await import("../js/route.js"), G = await import("../js/geo.js");
P.setPlaces(JSON.parse(fs.readFileSync(new URL("../data/places.json", import.meta.url))));
test("חיפוש: היישוב והנחל לפני כל השאר, ובלי תלות בגרשיים", () => {
  assert.equal(P.find("ערד")[0].n, "ערד"); assert.equal(P.find("נחל צאלים")[0].t, "נחל"); assert.ok(P.find("קיבוץ שלא קיים כלל").length === 0); assert.equal(P.norm("מכ״ם־טיולים"), "מכם טיולים");
});
test("טקסט לשיתוף מיקום: קישורים עם קו רוחב לפני קו אורך", () => { const t = P.shareText([35.1, 31.5], "בדיקה"); assert.match(t, /waze\.com\/ul\?ll=31\.50000,35\.10000/); assert.match(t, /maps\?q=31\.50000,35\.10000/); });
test("הלוך וחזור מיותר נמחק, ומה שהיה בקו המקורי נשאר", () => {
  const a = [35, 31], b = [35.01, 31], c = [35.01, 31.005], d = [35.02, 31], l = [a, b, c, b, d]; assert.ok(G.lineLen(R.unspur(l, [a, d])) < 1950); assert.equal(R.unspur(l, l).length, 5);
});
