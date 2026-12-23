// מפענח קטן לאריחי Mapbox Vector Tile. מחזיר רק את השכבות המבוקשות, בקואורדינטות lon/lat
export function decodeTile(buf, z, x, y, want) {
  const b = new Uint8Array(buf), dv = new DataView(buf), td = new TextDecoder(), out = {};
  let o = 0;
  const vi = () => { let r = 0, m = 1, c; do { c = b[o++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; };
  const skip = t => { if (t === 0) vi(); else if (t === 1) o += 8; else if (t === 2) { const n = vi(); o += n; } else if (t === 5) o += 4; else throw new Error("mvt"); };
  const str = () => { const n = vi(), s = td.decode(b.subarray(o, o + n)); o += n; return s; };
  const value = end => { let v = null; while (o < end) { const k = vi(), f = k >> 3; if (f === 1) v = str(); else if (f === 2) { v = dv.getFloat32(o, true); o += 4; } else if (f === 3) { v = dv.getFloat64(o, true); o += 8; } else if (f === 4 || f === 5) v = vi(); else if (f === 6) { const n = vi(); v = n % 2 ? -(n + 1) / 2 : n / 2; } else if (f === 7) v = !!vi(); else skip(k & 7); } return v; };
  const N = 2 ** z;
  while (o < b.length) {
    const k = vi(); if (k >> 3 !== 3) { skip(k & 7); continue; }
    const end = vi() + o, keys = [], vals = [], feats = []; let name = "", ext = 4096; const at = o;
    while (o < end) {
      const q = vi(), f = q >> 3;
      if (f === 1) { name = str(); if (!want.includes(name)) { o = end; break; } }
      else if (f === 2) { const n = vi(); feats.push([o, o + n]); o += n; }
      else if (f === 3) keys.push(str()); else if (f === 4) { const n = vi(); vals.push(value(o + n)); }
      else if (f === 5) ext = vi(); else skip(q & 7);
    }
    if (!want.includes(name)) { o = end; continue; }
    const L = out[name] ||= [], ll = (px, py) => [(x + px / ext) / N * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py / ext) / N))) * 180 / Math.PI];
    for (const [s, e] of feats) {
      o = s; let type = 0, tags = [], g = null;
      while (o < e) { const q = vi(), f = q >> 3; if (f === 2) { const n = vi() + o; while (o < n) tags.push(vi()); } else if (f === 3) type = vi(); else if (f === 4) { const n = vi() + o; g = [o, n]; o = n; } else skip(q & 7); }
      if (!g || type < 2) continue;
      const props = {}; for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
      const lines = []; let cur = null, cx = 0, cy = 0; o = g[0];
      while (o < g[1]) {
        const c = vi(), id = c & 7; let n = c >> 3;
        if (id === 7) { if (cur) cur.push(cur[0]); continue; }
        while (n--) { const dx = vi(), dy = vi(); cx += dx >> 1 ^ -(dx & 1); cy += dy >> 1 ^ -(dy & 1); if (id === 1) lines.push(cur = []); cur.push(ll(cx, cy)); }
      }
      L.push({ type, props, lines });
    }
    o = Math.max(end, at);
  }
  return out;
}
