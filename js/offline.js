// מפות בלי קליטה: אזורים שמורידים בלחיצה, תצוגה נוכחית, או לאורך מסלול. כל הורדה נשמרת בנפרד ולא נמחקת לבד
import { S, $, modes, head, toast, render, n, esc, ic } from "./core.js";
const OFM = "https://tiles.openfreemap.org", DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium", META = "tf_off", BASE = "tefer-base", spin = '<span class="spin"></span>';
export const REG = [["north", "צפון", [34.9, 32.4, 35.9, 33.35], 105], ["mid", "מרכז וירושלים", [34.6, 31.6, 35.6, 32.4], 150], ["judea", "מדבר יהודה וים המלח", [34.95, 31, 35.6, 31.9], 56], ["negev", "נגב ודרום", [34.2, 30.4, 35.5, 31.6], 88], ["arava", "ערבה ואילת", [34.5, 29.45, 35.5, 30.75], 58]];
export const tkey = u => u.replace(/(openfreemap\.org\/planet)\/[^/]+\/(\d+\/\d+\/\d+\.pbf)/, "$1/x/$2");   // הגרסה בכתובת מתחלפת כל שבוע, ולכן היא לא חלק מהמפתח
export const meta = () => { try { return JSON.parse(localStorage.getItem(META)) || {}; } catch { return {}; } }; const setMeta = f => { const m = meta(); f(m); try { localStorage.setItem(META, JSON.stringify(m)); } catch {} };
const X = (lo, z) => (lo + 180) / 360 * 2 ** z, Y = (la, z) => { const s = Math.sin(la * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z; };
export function boxTiles([w, s, e, no]) { const o = []; for (let z = 0; z <= 14; z++) for (let x = Math.floor(X(w, z)); x <= Math.floor(X(e, z)); x++) for (let y = Math.floor(Y(no, z)); y <= Math.floor(Y(s, z)); y++) o.push([z, x, y]); return o; }
export function lineTiles(pts) { const o = new Map(); for (const p of pts) for (let z = 0; z <= 14; z++) for (const a of z < 12 ? [-.35, .35] : [-.9, 0, .9]) for (const b of z < 12 ? [-.35, .35] : [-.9, 0, .9]) { const t = [z, Math.floor(X(p[0], z) + a), Math.floor(Y(p[1], z) + b)]; o.set(t.join("/"), t); } return [...o.values()]; }
const ok = () => "caches" in window && !!navigator.serviceWorker; const planet = async () => (await (await fetch(OFM + "/planet")).json()).tiles[0];
// מה שהאפליקציה צריכה כדי להיפתח ולצייר מפה: סגנון, אותיות, סמלים, גופן והנתונים שלנו
let bp = null; export const basics = force => bp ||= (async () => {
  const c = await caches.open(BASE), get = async (u, soft) => { const h = !force && await c.match(u); if (h) return h; const r = await fetch(u, { cache: "force-cache" }); if (!r.ok) { if (soft) return null; throw new Error(u); } await c.put(u, r.clone()); return r; };
  const st = await (await get(OFM + "/styles/liberty")).json(); await get(OFM + "/planet"); const L = ["", "@2x"].flatMap(x => [st.sprite + x + ".json", st.sprite + x + ".png"]);
  for (const f of ["Noto Sans Regular", "Noto Sans Bold", "Noto Sans Italic"]) for (const r of ["0-255", "256-511", "1280-1535", "1536-1791", "8192-8447", "64256-64511", "65024-65279"]) L.push(st.glyphs.replace("{fontstack}", encodeURIComponent(f)).replace("{range}", r));
  const css = document.querySelector('link[href*="fonts.googleapis.com/css2"]')?.href; if (css) { const t = await (await get(css)).clone().text(); L.push(...[...t.matchAll(/\/\* (hebrew|latin) \*\/[^}]*?url\(([^)]+)\)/g)].map(m => m[2])); }
  L.push(...["trails", "trails-map", "streams", "zones", "pois", "cliffs", "parking"].map(k => new URL(`data/${k}.json`, document.baseURI).href)); await Promise.all([...new Set(L)].map(u => get(u, true))); setMeta(m => m.base = Date.now()); return true;
})().catch(e => { bp = null; throw e; });
const jobs = {};
export async function download(id, tiles, { on, upd } = {}) {          // מחזיר {ok, mb, bad}. אפשר לעצור עם cancel(id) ולהמשיך אחר כך מאותו מקום
  if (jobs[id]) return; const j = jobs[id] = { i: 0, n: 0, bytes: 0, bad: 0, stop: false }; try {
    await basics(); const tpl = await planet(), c = await caches.open("tefer-map-" + id), L = tiles.flatMap(([z, x, y]) => [tpl.replace("{z}", z).replace("{x}", x).replace("{y}", y), ...(z < 14 ? [`${DEM}/${z}/${x}/${y}.png`] : [])]); j.n = L.length; const O = { ignoreVary: true };
    await Promise.all(Array.from({ length: 8 }, async () => { while (j.i < L.length && !j.stop) {
      const u = L[j.i++], k = tkey(u); try {
        let r = upd ? null : await c.match(k, O); const had = !!r; r ||= upd ? null : await caches.match(k, O); if (!r) for (let a = 0; ; a++) try { r = await fetch(u, { cache: "no-store" }); if (r.status >= 500 || r.status === 429) throw 0; break; } catch (e) { if (a > 1 || j.stop) throw e; await new Promise(q => setTimeout(q, 700 * (a + 1))); }
        if (r.ok) { const b = await r.blob(); j.bytes += b.size; if (!had) await c.put(k, new Response(b, { headers: { "content-type": b.type } })); } else if (r.status !== 404 && r.status !== 403) j.bad++;
      } catch (e) { if (e?.name === "QuotaExceededError") { j.full = j.stop = true; } else if (++j.bad > 60 && j.bad > j.i * .4) j.net = j.stop = true; }
      if (j.i % 24 === 0) on?.(j);
    } }));
    const res = { ok: !j.stop && j.bad <= L.length * .01, mb: j.bytes / 1e6, bad: j.bad, full: j.full, net: j.net, stop: j.stop }; if (res.ok || j.bytes) setMeta(m => m[id] = { ...m[id], mb: Math.round(j.bytes / 1e5) / 10, at: Date.now(), part: res.ok ? 0 : Math.max(1, Math.min(99, Math.round((j.i - j.bad) / L.length * 100))) }); return res;
  } catch { return { ok: false, net: true, bad: 1 }; } finally { delete jobs[id]; on?.(null); }
}
export const nameMap = (id, name) => setMeta(m => { if (m[id]) m[id].name = name; });
export const cancel = id => { if (jobs[id]) jobs[id].stop = true; };
export async function removeMap(id) { cancel(id); await caches.delete("tefer-map-" + id); setMeta(m => { delete m[id]; }); }
const mb = v => v >= 1000 ? `${n((v / 1000).toFixed(1))} ג״ב` : `${n(Math.max(1, Math.round(v)))} מ״ב`, web = () => navigator.standalone === false;   // ספארי באייפון, לא ממסך הבית
let U = null; const est = async () => { try { const e = await navigator.storage.estimate(); if (U) { U.free = (e.quota - e.usage) / 1e6; U.keep = await navigator.storage.persisted?.(); } } catch {} };
const prog = id => j => { const e = $("of-" + id); if (e && j) e.innerHTML = `${spin} ${n(Math.round(j.i / (j.n || 1) * 100) + "%")} · ${mb(j.bytes / 1e6)}`; if (!j && S.mode === "off") render(); };
async function run(id, tiles, name, o = {}) {
  if (navigator.onLine === false) return toast("אין קליטה עכשיו. ההורדה צריכה אינטרנט", { err: true }); if (Object.keys(jobs).length) return toast("הורדה אחת בכל פעם. חכו שהנוכחית תסתיים"); navigator.storage?.persist?.().catch(() => {});
  setMeta(m => m[id] = { ...m[id], name }); const p = download(id, tiles, { on: prog(id), upd: o.upd }); render(); const r = await p; await est(); if (S.mode === "off") render(); if (!r) return;
  toast(r.ok ? `${esc(name)}: המפה שמורה במכשיר, גם בלי קליטה` : r.full ? "אין מספיק מקום בטלפון. מה שירד נשמר" : r.stop && !r.net ? "ההורדה נעצרה. אפשר להמשיך מאותו מקום" : "ההורדה נקטעה. אפשר להמשיך מאותו מקום כשתהיה קליטה", { err: !r.ok && !(r.stop && !r.net && !r.full), ms: 7000 });
}
const view = () => { const b = S.map.getBounds(); return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; };
modes.off = {
  enter() { U = {}; est().then(() => S.mode === "off" && render()); if (navigator.onLine !== false && ok()) basics().then(() => S.mode === "off" && render()).catch(() => {}); }, leave() { U = null; },
  html() {
    if (!ok()) return { head: head("מפות בלי קליטה"), body: '<div class="warn">הדפדפן הזה לא מאפשר לשמור מפות. נסו בלי גלישה פרטית.</div>' }; const m = meta(), v = S.map ? boxTiles(view()) : [], own = Object.entries(m).filter(([k, x]) => k !== "base" && x.mb != null && !REG.some(r => r[0] === k)), tot = Object.values(m).reduce((q, x) => q + (x.mb || 0), 0);
    const row = (id, name, size) => { const x = m[id], b = jobs[id]; return `<li class="ofr"><div><b>${name}</b><small id="of-${id}">${b ? spin + " מתחיל…" : x?.mb != null ? x.part ? `ירד חלק: ${n(x.part + "%")} · ${mb(x.mb)}` : `<span class="okk">${ic("check")}שמור</span> · ${mb(x.mb)} · ${n(new Date(x.at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" }))}` : `כ־${mb(size)}`}</small></div>${b ? `<button class="btn" data-act="stop" data-v="${id}">עצירה</button>` : `${x?.mb != null && !x.part ? "" : REG.some(r => r[0] === id) ? `<button class="btn" data-act="get" data-v="${id}">${ic("down")}${x?.part ? "להמשיך" : "הורדה"}</button>` : ""}${x?.mb != null ? `<button class="rb" data-act="rm" data-v="${id}" aria-label="מחיקת ${name}">${ic("del")}</button>` : ""}`}</li>`; };
    return { head: head("מפות בלי קליטה", tot ? `שמורים במכשיר ${mb(tot)}` : "מורידים פעם אחת, ועובד גם בלי אינטרנט"), body: `${web() ? '<div class="warn">באייפון: קודם הוסיפו את האתר למסך הבית (שיתוף, ואז ״הוספה למסך הבית״), ופתחו משם. בספארי עצמו המפות עלולות להימחק אחרי שבוע בלי שימוש.</div>' : ""}<div class="tip"><span>${m.base ? `${ic("check")}האתר עצמו נפתח גם בלי קליטה` : `${spin} מכין את האתר לפתיחה בלי קליטה`}</span></div><ul class="list ofl">${REG.map(r => row(r[0], r[1], r[3])).join("")}${own.map(([k, x]) => row(k, esc(x.name || "אזור"), 0)).join("")}</ul><button class="btn" style="width:100%;margin-top:6px" data-act="view" ${v.length > 9000 ? "disabled" : ""}>${ic("down")}${v.length > 9000 ? "התקרבו במפה כדי להוריד את מה שרואים" : `הורדת מה שרואים עכשיו במפה · כ־${mb(v.length * .02 + 1)}`}</button><p class="note">יורדים: מפת הטיולים, השבילים, קווי הגובה וגבהי השטח. לוויין ומפות Israel Hiking וטופו עובדים רק ברשת. חיפוש דרך והצמדה לשבילים עובדים גם בלי קליטה, באזורים ששמרתם.${U?.free ? ` מקום פנוי לאתר: כ־${mb(U.free)}.` : ""}</p>` };
  },
  acts: {
    get(b) { const r = REG.find(r => r[0] === b.dataset.v); run(r[0], boxTiles(r[2]), r[1]); }, stop(b) { cancel(b.dataset.v); b.disabled = true; },
    view() { const b = view(), c = S.map.getCenter(); run("v" + Math.round(c.lng * 1e3) + "_" + Math.round(c.lat * 1e3), boxTiles(b), `אזור סביב ${c.lat.toFixed(2)}, ${c.lng.toFixed(2)}`); },
    async rm(b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.style.background = "#fdecec"; b.style.color = "#b42318"; toast("לחיצה נוספת תמחק את המפה מהמכשיר", { ms: 3000 }); return setTimeout(() => { delete b.dataset.sure; b.style = ""; }, 3000); } await removeMap(b.dataset.v); await est(); render(); toast("המפה נמחקה מהמכשיר"); },
  },
};
