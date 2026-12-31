// ״איפה מטיילים״: ישראל כברירת מחדל, ובחו״ל בוחרים מדינה ואזור. שום דבר לא יורד עד שמסתכלים עליו
import { S, $, modes, head, render, closeMode, toast, esc, fit } from "./core.js"; import { ic } from "./icons.js"; import { applyLayers } from "./mapbase.js";
import { IL, COUNTRIES, region, abroad, saveRegion, hitIcon } from "./countries.js";
let V = null;
function choose(r) {
  saveRegion(r); applyLayers(); closeMode(); const [w, s, e, n] = r.box; fit([[[w, s], [e, n]]]);
  toast(r.cc === "il" ? "חזרתם למפת ישראל" : `${esc(r.rname || r.name)}: השבילים המסומנים מוצגים מעל המפה`, { ms: 4500 });
}
async function find(q) {
  V.q = q; V.busy = true; V.hits = null; render(); const my = V;
  try {
    const r = await (await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&accept-language=he&limit=8`, { signal: AbortSignal.timeout?.(9000) })).json();
    my.hits = r.filter(x => x.boundingbox).map(x => { const [s, n, w, e] = x.boundingbox.map(Number), pad = Math.max(0, .08 - (e - w)) / 2; return { cc: x.address?.country_code || "xx", name: x.address?.country || x.display_name.split(",")[0], rname: x.display_name.split(",")[0], sub: x.display_name.split(",").slice(1, 3).join(",").trim(), type: `${x.type} ${x.category}`, box: [w - pad, s - pad, e + pad, n + pad] }; });
  } catch { toast("החיפוש לא זמין כרגע. צריך קליטה", { err: true }); }
  if (V === my) { V.busy = false; render(); }
}
const row = (act, v, icon, name, sub = "", on = false) => `<li><button data-act="${act}" data-v="${v}" aria-pressed="${on}"><span class="ri">${icon}</span><span class="rn">${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>${ic("left")}</button></li>`;
modes.region = {
  enter() { V = { q: "", cc: null }; }, leave() { V = null; },
  html() {
    const R = region(), c = COUNTRIES.find(x => x.cc === V.cc);
    const form = `<form id="rgf"><input class="inp" type="search" id="rgq" placeholder="מדינה, אזור או עיר בעולם" value="${esc(V.q)}" autocomplete="off" enterkeyhint="search"><button class="btn" >חיפוש</button></form>`;
    if (c) return { head: head(`${c.flag} ${c.name}`, "בוחרים אזור"), body: `<ul class="rgl">${row("all", c.cc, c.flag, "כל המדינה")}${c.regions.map((r, i) => row("sub", i, ic("layers"), r[0], "", R.rname === r[0])).join("")}</ul><button class="btn" style="width:100%" data-act="back">${ic("right")}לכל המדינות</button>` };
    const hits = V.busy ? '<p class="wxt"><span class="spin"></span> מחפש…</p>' : V.hits ? V.hits.length ? `<ul class="rgl">${V.hits.map((h, i) => row("hit", i, ic(hitIcon(h.type)), h.rname, h.sub)).join("")}</ul>` : '<p class="wxt">לא נמצא. נסו שם אחר</p>' : "";
    return { head: head("איפה מטיילים?", abroad() ? `עכשיו: ${esc(R.rname || R.name)}` : "עכשיו: ישראל"), body: `${form}${hits}<ul class="rgl">${row("il", "il", IL.flag, "ישראל", "שבילים מסומנים, שמורות, מצוקים ומעיינות", !abroad())}${COUNTRIES.map(x => row("country", x.cc, x.flag, x.name, x.regions.slice(0, 3).map(r => r[0]).join(" · "), R.cc === x.cc)).join("")}</ul><p class="faint">בחו״ל: מפה, שבילים מסומנים מ־Waymarked Trails, ציור, ניווט, גבהים ותחזית. נתוני המצוקים, שטחי האש והשמורות קיימים רק לישראל.</p>` };
  },
  bind(B) { if (!V.up) { V.up = true; requestAnimationFrame(() => S.mode === "region" && S.sheet.set("full")); } const f = B.querySelector("#rgf"); if (f) f.onsubmit = e => { e.preventDefault(); const q = f.querySelector("#rgq").value.trim(); if (q.length > 1) { f.querySelector("#rgq").blur(); find(q); } }; },
  acts: {
    il() { choose(IL); }, country(b) { V.cc = b.dataset.v; render(); }, back() { V.cc = null; render(); },
    all(b) { const c = COUNTRIES.find(x => x.cc === b.dataset.v); choose({ cc: c.cc, name: c.name, box: c.box }); },
    sub(b) { const c = COUNTRIES.find(x => x.cc === V.cc), r = c.regions[+b.dataset.v]; choose({ cc: c.cc, name: c.name, rname: r[0], box: r[1] }); },
    hit(b) { const h = V.hits[+b.dataset.v]; choose({ cc: h.cc, name: h.name, rname: h.rname, box: h.box }); },
  },
};
