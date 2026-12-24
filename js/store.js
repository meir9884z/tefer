// שמירה אוטומטית במכשיר (IndexedDB). שום קובץ לא נשלח לשרת
let db = null;
const open = () => db ||= new Promise((ok, no) => { const r = indexedDB.open("tefer", 1); r.onupgradeneeded = () => { r.result.createObjectStore("projects", { keyPath: "id" }); r.result.createObjectStore("versions", { keyPath: "id" }).createIndex("pid", "pid"); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const run = async (st, mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(st, mode), q = fn(t.objectStore(st)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || q?.error); }); };
export const saveProject = (p, hist) => run("projects", "readwrite", s => s.put({ id: p.id, name: p.name, updated: Date.now(), n: p.tracks.length, p, hist }));
export const loadProject = id => run("projects", "readonly", s => s.get(id));
export const listProjects = async () => { const d = await open(); return new Promise((ok, no) => { const out = [], r = d.transaction("projects").objectStore("projects").openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(out.sort((a, b) => b.updated - a.updated)); const { id, name, updated, n } = c.value; out.push({ id, name, updated, n }); c.continue(); }; r.onerror = () => no(r.error); }); };
export const deleteProject = async id => { await run("projects", "readwrite", s => s.delete(id)); for (const v of await listVersions(id)) await run("versions", "readwrite", s => s.delete(v.id)); };
export const listVersions = async pid => (await run("versions", "readonly", s => s.index("pid").getAll(pid))).sort((a, b) => b.t - a.t);
export const dropVersions = async l => { for (const v of l) await run("versions", "readwrite", s => s.delete(v.id)); };
export const putVersions = async l => { for (const v of l) await run("versions", "readwrite", s => s.put(v)); };
export async function addVersion(p, label, auto = true) {
  await run("versions", "readwrite", s => s.put({ id: p.id + ":" + Date.now(), pid: p.id, t: Date.now(), label, auto, p }));
  for (const v of (await listVersions(p.id)).filter(v => v.auto).slice(30)) await run("versions", "readwrite", s => s.delete(v.id));
}
