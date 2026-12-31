"""מושך את השבילים המסומנים מ-OpenStreetMap ובונה את data/trails.json ואת data/trails-map.json (העתק קל לציור).
אם המשיכה נכשלה או שהתוצאה נראית חלקית, לא כותבים כלום והקבצים הקיימים נשארים.
שימוש: python3 tools/build_trails.py [קובץ Overpass שכבר ירד]"""
import json, math, sys, time, urllib.parse, urllib.request

QUERY = '[out:json][timeout:300];relation["route"~"^(hiking|foot)$"](29.4,34.2,33.35,35.95);out geom;'
COLORS = {"red": ("#dc2626", "אדום"), "blue": ("#2563eb", "כחול"), "green": ("#16a34a", "ירוק"), "black": ("#111827", "שחור"),
          "purple": ("#9333ea", "סגול"), "orange": ("#f97316", "כתום"), "yellow": ("#ca8a04", "צהוב"), "brown": ("#92400e", "חום"),
          "white": ("#6b7280", "לבן"), "gray": ("#6b7280", "אפור"), "grey": ("#6b7280", "אפור")}


def download():
    body = urllib.parse.urlencode({"data": QUERY}).encode()
    for attempt in range(4):
        try:
            req = urllib.request.Request("https://overpass-api.de/api/interpreter", body, {"User-Agent": "trail-data-builder/1.0"})
            with urllib.request.urlopen(req, timeout=400) as r:
                d = json.load(r)
            if d.get("remark"):
                raise RuntimeError(d["remark"])
            return d
        except Exception as e:
            print("download failed:", e)
            time.sleep(60 * (attempt + 1))
    sys.exit("OpenStreetMap download failed, keeping the current files")


def km(a, b):
    return math.hypot((b[0] - a[0]) * 111.32 * math.cos(math.radians((a[1] + b[1]) / 2)), (b[1] - a[1]) * 110.57)


def join(lines):
    """מחבר קטעים שחולקים קצה לקווים ארוכים."""
    lines = [l[:] for l in lines if len(l) > 1]
    out = []
    while lines:
        cur = lines.pop()
        changed = True
        while changed:
            changed = False
            for i, l in enumerate(lines):
                if l[0] == cur[-1]: cur += l[1:]
                elif l[-1] == cur[-1]: cur += l[::-1][1:]
                elif l[-1] == cur[0]: cur = l + cur[1:]
                elif l[0] == cur[0]: cur = l[::-1] + cur[1:]
                else: continue
                lines.pop(i); changed = True; break
        out.append(cur)
    return out


def dp(p, tol):
    """פישוט קו לציור: סטייה של עד tol מטרים."""
    if len(p) < 3:
        return p
    k = math.cos(math.radians(p[0][1]))
    q = [(x * 111320 * k, y * 110540) for x, y in p]
    keep = [False] * len(p); keep[0] = keep[-1] = True; stack = [(0, len(p) - 1)]
    while stack:
        a, b = stack.pop(); ax, ay = q[a]; dx, dy = q[b][0] - ax, q[b][1] - ay; L = dx * dx + dy * dy
        best, i = 0, None
        for j in range(a + 1, b):
            x, y = q[j][0] - ax, q[j][1] - ay
            t = max(0, min(1, (x * dx + y * dy) / L)) if L else 0
            e = math.hypot(x - t * dx, y - t * dy)
            if e > best:
                best, i = e, j
        if best > tol:
            keep[i] = True; stack += [(a, i), (i, b)]
    return [v for v, on in zip(p, keep) if on]


def features(data):
    out = []
    for e in data["elements"]:
        if e["type"] != "relation":
            continue
        t = e.get("tags", {})
        name = t.get("name:he") or t.get("name") or ""
        en = t.get("name:en") or ""
        sym = (t.get("osmc:symbol") or "").split(":")[0].strip().lower()
        col = (t.get("colour") or "").strip().lower()
        key = sym if sym in COLORS else col if col in COLORS else ""
        is_int = "שביל ישראל" in name or "israel national trail" in en.lower() or "israel national trail" in t.get("name", "").lower()
        if is_int:
            key = "blue"
        pieces = [[(p["lon"], p["lat"]) for p in m["geometry"] if p] for m in e.get("members", []) if m["type"] == "way" and m.get("geometry")]
        if not pieces:
            continue
        length = sum(km(a, b) for l in pieces for a, b in zip(l, l[1:]))
        lines = [[[round(x, 5), round(y, 5)] for x, y in l] for l in join(pieces)]
        lines = [l for l in lines if len(l) > 1]
        if not lines:
            continue
        hexc, cn = COLORS.get(key, ("#7c2d12", ""))
        p = {"id": 0, "col": hexc, "km": round(length, 1)}
        if name: p["name"] = name
        if en and en != name: p["en"] = en
        if cn: p["cn"] = cn
        if t.get("ref"): p["ref"] = t["ref"]
        if is_int: p["int"] = 1
        out.append((p, lines))
    out.sort(key=lambda f: f[0]["km"])          # שבילים ארוכים מצוירים אחרונים, מעל האחרים
    for i, (p, _) in enumerate(out, 1):
        p["id"] = i
    return out


def collection(feats, tol=None):
    def geom(lines):
        if tol:
            lines = [dp(l, tol) for l in lines]
        return {"type": "MultiLineString", "coordinates": lines} if len(lines) > 1 else {"type": "LineString", "coordinates": lines[0]}
    return json.dumps({"type": "FeatureCollection", "features": [{"type": "Feature", "properties": p, "geometry": geom(l)} for p, l in feats]},
                      ensure_ascii=False, separators=(",", ":"))


def main():
    data = json.load(open(sys.argv[1], encoding="utf-8")) if len(sys.argv) > 1 else download()
    feats = features(data)
    old = json.load(open("data/trails.json", encoding="utf-8"))["features"]
    n, total = len(feats), sum(p["km"] for p, _ in feats)
    n0, total0 = len(old), sum(f["properties"]["km"] for f in old)
    print(f"trails {n0} -> {n}, km {total0:.0f} -> {total:.0f}")
    # ירידה חדה היא כנראה משיכה חלקית או מחיקה בטעות ב-OpenStreetMap: עוצרים, ומישהו יבדוק
    if n < n0 * .9 or total < total0 * .9 or not any(p.get("int") for p, _ in feats):
        sys.exit("result looks partial, keeping the current files")
    for path, tol in (("data/trails.json", None), ("data/trails-map.json", 3)):
        with open(path, "w", encoding="utf-8") as f:
            f.write(collection(feats, tol))


if __name__ == "__main__":
    main()
