// הלוגיקה של ההקלטה, בלי ממשק: מסננת רעש, ומשאירה פער אמיתי כשלא היה מיקום
import { hav } from "./geo.js";
// ״0:42״, ״12:05״, ומעל שעה ״1:02:05״: כדי שרואים שהשעון רץ מהרגע הראשון
export const clockTime = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), two = v => String(v).padStart(2, "0"); return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`; };
export class Recorder {
  constructor(s) { Object.assign(this, { segs: [], dist: 0, ms: 0, t0: Date.now(), paused: false, nav: false, brk: true }, s); this.brk = true; }
  add(p, acc, t) {                               // p = [lon, lat]
    if (this.paused || acc > 45) return false; const s = this.segs[this.segs.length - 1], a = !this.brk && s?.[s.length - 1];
    if (!a) { this.segs.push([[+p[0].toFixed(6), +p[1].toFixed(6), null, t]]); this.brk = false; return true; }
    const d = hav(a, p), dt = (t - a[3]) / 1000; if (dt <= 0 || d < Math.max(4, Math.min(12, acc * .35))) return false; if (d / dt > 60) return false;
    if (dt > 90 && d > 120) { this.brk = true; return this.add(p, acc, t); }
    s.push([+p[0].toFixed(6), +p[1].toFixed(6), null, t]); this.dist += d; this.ms += Math.min(dt, 120) * 1000; return true;
  }
  pause(v) { this.paused = v; if (!v) this.brk = true; }
  get tracks() { return this.segs.filter(s => s.length > 1); }
  get holes() { return Math.max(0, this.tracks.length - 1); }
}
