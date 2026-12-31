// בסיס המפה של מכ״ם טיולים: אותם אריחים, צבעים, קווי גובה, שבילים, שמורות ונקודות עניין
import { abroad } from "./countries.js"; import { compass } from "./compass.js"; import { gridLines } from "./coords.js";
let map, vectorLayerIds = [], lookOn = null; const lookOrig = {};
const emptyFC = () => ({ type: "FeatureCollection", features: [] });
const RASTERS = {
  ihm: { tiles: ["https://israelhiking.osm.org.il/Hebrew/Tiles/{z}/{x}/{y}.png"], maxzoom: 16, attribution: '<a href="https://israelhiking.osm.org.il">Israel Hiking Map</a>' },
  otm: { tiles: ["https://a.tile.opentopomap.org/{z}/{x}/{y}.png", "https://b.tile.opentopomap.org/{z}/{x}/{y}.png"], maxzoom: 17, attribution: '© <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' },
  sat: { tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"], maxzoom: 18, attribution: "תצלום לוויין: Esri, Maxar, Earthstar Geographics" },
};
export const POI = {
  spring:     { he: "מעיין",        color: "#1769d1", draw: g => { g.moveTo(0, -5); g.bezierCurveTo(3.6, 0, 3.6, 4.6, 0, 4.6); g.bezierCurveTo(-3.6, 4.6, -3.6, 0, 0, -5); g.fill(); } },
  waterfall:  { he: "מפל",          color: "#1769d1", draw: g => { for (const x of [-2.6, 0, 2.6]) { g.moveTo(x, -4.5); g.lineTo(x, 4.5); } g.stroke(); } },
  pool:       { he: "גב / בריכה",   color: "#1769d1", draw: g => { g.moveTo(-4.5, -1); g.quadraticCurveTo(-2.2, -3, 0, -1); g.quadraticCurveTo(2.2, 1, 4.5, -1); g.moveTo(-4.5, 2.5); g.quadraticCurveTo(-2.2, .5, 0, 2.5); g.quadraticCurveTo(2.2, 4.5, 4.5, 2.5); g.stroke(); } },
  viewpoint:  { he: "תצפית",        color: "#2f8f3a", draw: g => { g.moveTo(-5, 0); g.quadraticCurveTo(0, -5, 5, 0); g.quadraticCurveTo(0, 5, -5, 0); g.stroke(); g.beginPath(); g.arc(0, 0, 1.7, 0, 7); g.fill(); } },
  peak:       { he: "פסגה",         color: "#78350f", draw: g => { g.moveTo(0, -4.5); g.lineTo(4.8, 4); g.lineTo(-4.8, 4); g.closePath(); g.fill(); } },
  cave:       { he: "מערה",         color: "#57534e", draw: g => { g.moveTo(-5, 4.5); g.lineTo(-5, 0); g.arc(0, 0, 5, Math.PI, 0); g.lineTo(5, 4.5); g.closePath(); g.fill(); g.fillStyle = POI.cave.color; g.beginPath(); g.moveTo(-2, 4.5); g.lineTo(-2, 1.5); g.arc(0, 1.5, 2, Math.PI, 0); g.lineTo(2, 4.5); g.fill(); } },
  ruins:      { he: "עתיקות",       color: "#8b2f1f", draw: g => { g.fillRect(-5, 3, 10, 1.6); g.fillRect(-4, -2.5, 1.8, 5.5); g.fillRect(-.9, -4.5, 1.8, 7.5); g.fillRect(2.2, -1, 1.8, 4); } },
  camp:       { he: "חניון לילה",   color: "#1f5fc2", draw: g => { g.moveTo(0, -4.5); g.lineTo(5, 4.5); g.lineTo(-5, 4.5); g.closePath(); g.fill(); g.fillStyle = POI.camp.color; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.8, 4.5); g.lineTo(-1.8, 4.5); g.fill(); } },
  picnic:     { he: "חניון יום",     color: "#2f8f3a", draw: g => { g.fillRect(-5, -2, 10, 1.6); g.moveTo(-3, -.5); g.lineTo(-4.5, 4.5); g.moveTo(3, -.5); g.lineTo(4.5, 4.5); g.stroke(); } },
  water:      { he: "מי שתייה",     color: "#0e7490", draw: g => { g.moveTo(-4, -3); g.lineTo(2, -3); g.lineTo(2, -.5); g.moveTo(2, 1); g.lineTo(2, 4.5); g.stroke(); } },
  attraction: { he: "אתר",          color: "#b3261e", draw: g => { for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5, b = a + Math.PI / 5; g.lineTo(Math.cos(a) * 5, Math.sin(a) * 5); g.lineTo(Math.cos(b) * 2.1, Math.sin(b) * 2.1); } g.closePath(); g.fill(); } },
};
function addPoiIcons() {
  const R = 2, S = 22;
  for (const [k, c] of Object.entries(POI)) {
    const cv = document.createElement("canvas"); cv.width = cv.height = S * R;
    const g = cv.getContext("2d"); g.scale(R, R);
    if (k === "peak") {   // like a printed map: just a black triangle
      g.beginPath(); g.moveTo(S / 2, 6); g.lineTo(S / 2 + 5.5, 15); g.lineTo(S / 2 - 5.5, 15); g.closePath(); g.fillStyle = "#1b1b1b"; g.lineWidth = 1.6; g.strokeStyle = "#fff"; g.stroke(); g.fill();
      map.addImage("poi-" + k, g.getImageData(0, 0, S * R, S * R), { pixelRatio: R }); continue;
    }
    g.beginPath(); g.roundRect(2.5, 2.5, S - 5, S - 5, 4); g.fillStyle = c.color; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#fff"; g.stroke();
    g.translate(S / 2, S / 2); g.scale(0.95, 0.95); g.fillStyle = "#fff"; g.strokeStyle = "#fff"; g.lineWidth = 1.4; g.lineCap = "round"; g.beginPath(); c.draw(g);
    map.addImage("poi-" + k, g.getImageData(0, 0, S * R, S * R), { pixelRatio: R });
  }
}


const ex = (a, b, c) => ["interpolate", ["exponential", 1.2], ["zoom"], 5, 0, 7, a, 12, b, 20, c];
const ROAD_COLORS = [
  ["road_motorway", "line-color", "#4fb35a"], ["road_motorway_casing", "line-color", "#2c7a35"], ["bridge_motorway", "line-color", "#4fb35a"],
  ["bridge_motorway_casing", "line-color", "#2c7a35"], ["tunnel_motorway", "line-color", "#a5d8ab"],
  ["road_motorway_link", "line-color", "#4fb35a"], ["road_motorway_link_casing", "line-color", "#2c7a35"],
  ["road_trunk_primary", "line-color", "#f5a33f"], ["road_trunk_primary_casing", "line-color", "#bd6a17"], ["bridge_trunk_primary", "line-color", "#f5a33f"],
  ["bridge_trunk_primary_casing", "line-color", "#bd6a17"],
  ["road_secondary_tertiary", "line-color", "#ffe066"], ["road_secondary_tertiary_casing", "line-color", "#c5a12b"], ["bridge_secondary_tertiary", "line-color", "#ffe066"],
  ["road_link", "line-color", "#ffe066"], ["road_link_casing", "line-color", "#c5a12b"],
  ["road_minor", "line-color", "#ffffff"], ["road_minor_casing", "line-color", "#b7ab92"], ["bridge_street_casing", "line-color", "#b7ab92"],
  ["road_service_track_casing", "line-color", "#c2b8a1"],
  ["water", "fill-color", "#9fcbee"], ["waterway_river", "line-color", "#6fb1e6"],
  ["building", "fill-color", "#dccaa6"], ["building", "fill-outline-color", "#c9b48c"],
  ["boundary_2", "line-color", "#8a7aa0"],
];
// "טיולים": a clean tourist-map look (in the spirit of the Czech hiking maps): pale cream ground, light-green
// forests, soft grey relief, brown contours, yellow-orange roads with darker edges, white streets, grey towns
const LOOK = [...ROAD_COLORS,
  ["background", "background-color", "#f6f4ec"],
  ["park", "fill-color", "#d9ebc0"], ["park", "fill-opacity", 0.35], ["park_outline", "line-opacity", 0],
  ["landcover_wood", "fill-color", "#c3df9c"], ["landcover_wood", "fill-opacity", 0.8],
  ["landcover_grass", "fill-color", "#e4efcc"], ["landcover_grass", "fill-opacity", 0.45], ["landcover_sand", "fill-opacity", 0],
  ["landuse_residential", "fill-color", "#e9e5dc"], ["landuse_residential", "fill-opacity", 0.9],
  ["building", "fill-color", "#d6cfc2"], ["building", "fill-outline-color", "#bdb3a2"],
  ["water", "fill-color", "#a8d4f2"], ["waterway_river", "line-color", "#5ea5e0"], ["waterway_other", "line-color", "#7db7e6"],
  ["road_motorway", "line-color", "#f29d38"], ["road_motorway_casing", "line-color", "#c46b12"], ["bridge_motorway", "line-color", "#f29d38"],
  ["bridge_motorway_casing", "line-color", "#c46b12"], ["road_motorway_link", "line-color", "#f29d38"], ["road_motorway_link_casing", "line-color", "#c46b12"],
  ["road_trunk_primary", "line-color", "#f6b957"], ["road_trunk_primary_casing", "line-color", "#cf8a2b"],
  ["bridge_trunk_primary", "line-color", "#f6b957"], ["bridge_trunk_primary_casing", "line-color", "#cf8a2b"],
  ["road_secondary_tertiary", "line-color", ["match", ["get", "class"], "secondary", "#fbd77e", "#ffffff"]],
  ["road_secondary_tertiary_casing", "line-color", ["match", ["get", "class"], "secondary", "#d2a94e", "#bfb6a4"]],
  ["bridge_secondary_tertiary", "line-color", "#fbd77e"], ["road_link", "line-color", "#fbd77e"], ["road_link_casing", "line-color", "#d2a94e"],
  ["road_minor", "line-color", "#ffffff"], ["road_minor_casing", "line-color", "#c7c0b0"],
  // relief shading: the plain map's own (stronger, warm) shading, which reads the terrain best
  ["contours", "line-color", "rgba(168,128,74,.55)"],
  ["streams-line", "line-color", "#4f9be0"],
  ["trails-casing", "line-opacity", 0.6],
];
// "מפה לבנה": in the spirit of the 1:25,000 topographic sheets shown on the government map site — white paper,
// dense brown contours (10 m, every 50 m bold and numbered), blue dashed streams, green-dotted woods, red-brown main
// roads edged in black, black double-line roads and dashed tracks. Our own drawing on open data (their sheets are copyrighted).
const WHITE_LOOK = [
  ["background", "background-color", "#ffffff"],
  ["park", "fill-opacity", 0], ["park_outline", "line-opacity", 0],
  // forests: pale green with tree outlines
  ["landcover_wood", "fill-color", "#e2eedb"], ["landcover_wood", "fill-opacity", 1], ["landcover_wood", "fill-pattern", "veg-trees"],
  ["landcover_grass", "fill-opacity", 0], ["landcover_sand", "fill-opacity", 0],
  // towns: white paper, grey-brown buildings
  ["landuse_residential", "fill-opacity", 0],
  ["building", "fill-color", "#8a7d74"], ["building", "fill-outline-color", "#7a6c62"],
  ["water", "fill-color", "#bfe0f6"], ["waterway_river", "line-color", "#2f8fd8"], ["waterway_other", "line-color", "#3f9ade"],
  ["waterway_river", "line-dasharray", [4, 2]], ["waterway_other", "line-dasharray", [3, 2]],
  // highways: red-brown with black edges; regional roads: green; local roads & streets: yellow; all with black casing
  ...["road_motorway", "bridge_motorway", "road_motorway_link", "road_trunk_primary", "bridge_trunk_primary"].map(id => [id, "line-color", "#c8613f"]),
  ...["road_motorway_casing", "bridge_motorway_casing", "road_motorway_link_casing", "road_trunk_primary_casing", "bridge_trunk_primary_casing"].map(id => [id, "line-color", "#1a1a1a"]),
  ["tunnel_motorway", "line-color", "#e9b39c"],
  ["road_secondary_tertiary", "line-color", ["match", ["get", "class"], "secondary", "#7fbf7a", "#f6ec8c"]], ["bridge_secondary_tertiary", "line-color", "#f6ec8c"],
  ...["road_link", "road_minor"].map(id => [id, "line-color", "#f6ec8c"]),
  ...["road_secondary_tertiary_casing", "road_link_casing", "road_minor_casing", "bridge_street_casing"].map(id => [id, "line-color", "#1a1a1a"]),
  ["road_service_track_casing", "line-color", "#1a1a1a"],
  ["boundary_2", "line-color", "#7a3d8c"],
  ["hillshade", "hillshade-exaggeration", 0],
  // dirt roads: a double dashed black line; footpaths: single black dashes
  ["paths-track", "line-color", "#1a1a1a"], ["paths-track", "line-opacity", 0.95], ["paths-track", "line-dasharray", [3, 1.6]],
  ["paths-track", "line-width", ["interpolate", ["linear"], ["zoom"], 11, 0.5, 14, 0.8, 16, 1.1]],
  ["paths-track", "line-gap-width", ["interpolate", ["linear"], ["zoom"], 11, 1, 14, 2.4, 16, 4]],
  ["paths-foot", "line-color", "#1a1a1a"], ["paths-foot", "line-opacity", 0.9], ["paths-foot", "line-dasharray", [2.4, 1.8]],
  ["paths-foot", "line-width", ["interpolate", ["linear"], ["zoom"], 12, 0.7, 16, 1.2]],
  ...["label_city_capital", "label_city", "label_town", "label_village", "label_other"].map(id => [id, "text-color", "#111111"]),
  // our streams: blue dashes and blue names, like the printed sheets
  ["streams-line", "line-color", "#2a8bd6"], ["streams-line", "line-opacity", 1], ["streams-line", "line-dasharray", [3, 1.6]],
  ["streams-line", "line-width", ["interpolate", ["linear"], ["zoom"], 7, 0.6, 11, 1.1, 15, 1.7]],
  ["streams-label", "text-color", "#1f86d8"], ["streams-label", "text-halo-color", "#ffffff"],
  ["trails-casing", "line-opacity", 0.5],
  // firing zones: pink paper; reserves: edge + dot band (zones-band / zones-edge)
  ["zones-fill", "fill-color", ["match", ["get", "k"], "mil", "#f3d3ea", "#ffffff"]], ["zones-fill", "fill-opacity", ["match", ["get", "k"], "mil", 0.6, 0]],
  ["zones-line", "line-opacity", 0],
  ["zones-label", "text-color", ["match", ["get", "k"], "mil", "#b0367f", "#c0268a"]],
  // the Israeli kilometre grid: thin black lines
  ["grid-lines", "line-color", "#1a1a1a"], ["grid-lines", "line-opacity", ["case", ["get", "major"], 0.85, 0.7]], ["grid-lines", "line-width", ["case", ["get", "major"], 1.1, 0.8]],
  ["grid-labels", "text-color", "#1a1a1a"],
];
// "כבישים": a clear road & town map — wider roads, solid beige towns, soft relief
const ROADS_LOOK = [...ROAD_COLORS,
  ["background", "background-color", "#f6f2e6"],
  ["landuse_residential", "fill-color", "#ead6ad"], ["landuse_residential", "fill-opacity", 0.9],
  ["landcover_wood", "fill-color", "#c4e0a8"], ["landcover_wood", "fill-opacity", 0.55], ["landcover_sand", "fill-opacity", 0],
  ["park", "fill-color", "#d3e8bd"], ["park", "fill-opacity", 0.45],
  ["road_motorway", "line-width", ex(1.8, 4.4, 20)], ["road_trunk_primary", "line-width", ex(1.5, 3.8, 18)],
  ["road_secondary_tertiary", "line-width", ex(0.8, 2.8, 14)],
  ["hillshade", "hillshade-exaggeration", 0.28], ["contours", "line-color", "rgba(150,120,80,.28)"],
];
const ALWAYS_HIDE = ["waterway_line_label"];   // stream names come from our own streams layer
const OUT_HIDE = ["road_path_pedestrian", "road_service_track", "road_service_track_casing", "tunnel_path_pedestrian", "bridge_path_pedestrian", "bridge_path_pedestrian_casing", "highway-name-path"];

// צבעי סימון השבילים. rg: כשאדום וירוק נראים דומים, by: כשכחול וירוק או צהוב נראים דומים. הערכים נבחרו לפי הדמיה של עיוורון צבעים מלא
const TC = { "אדום": ["#e0201b", "#e8651c", "#c8102e"], "כחול": ["#1d3fd6", "#1450c8", "#1a2fc4"], "ירוק": ["#1f9a2e", "#055749", "#0aa04a"], "שחור": ["#2a1f33", "#111111", "#111111"], "סגול": ["#8e2fc4", "#8e2fc4", "#8e2fc4"], "כתום": ["#f07a12", "#f5a11a", "#f07a12"], "צהוב": ["#e8b80c", "#f2d21a", "#e8b80c"], "חום": ["#8a4a16", "#6b3a12", "#8a4a16"] };
export const cv = () => { const v = localStorage.getItem("tf_cv"); return v === "rg" || v === "by" ? v : ""; }, cvNames = () => { const v = localStorage.getItem("tf_names"); return v ? v === "1" : !!cv(); };
const ci = () => ({ rg: 1, by: 2 })[cv()] || 0; export const trailHex = n => TC[n][ci()], trailCol = () => ["match", ["get", "cn"], ...Object.keys(TC).flatMap(k => [k, trailHex(k)]), ["get", "col"]];
const SWAP = { "#15803d": "#055749", "#b91c1c": "#d9480f", "#dc2626": "#d9480f" }; export const cvc = c => cv() === "rg" && SWAP[c] || c;
export const layerState = { base: "outdoor", trails: true, paths: true, zones: true, streams: true, pois: true, grid: true, km: true, contours: true, hillshade: true, relief: false, ...JSON.parse(localStorage.getItem("tf_layers") || "{}") };
const setVis = (id, on) => { if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", on ? "visible" : "none"); };
function applyLook(name) {
  if (name === lookOn || !map.getLayer("hillshade")) return; lookOn = name;
  const want = new Map((name === "outdoor" ? LOOK : name === "white" ? WHITE_LOOK : []).map(([id, prop, v]) => [id + "|" + prop, v]));
  for (const [id, prop] of [...LOOK, ...WHITE_LOOK]) {
    if (!map.getLayer(id)) continue; const k = id + "|" + prop;
    if (!(k in lookOrig)) lookOrig[k] = map.getPaintProperty(id, prop);
    map.setPaintProperty(id, prop, want.has(k) ? want.get(k) : lookOrig[k]);
  }
}
// אותו לבוש על מפה אחרת (תמונות קטנות, השוואה), בלי לגעת בבחירה השמורה
export function dressMap(m, base) { const keep = [map, lookOn, layerState.base]; map = m; lookOn = null; layerState.base = base; try { applyLayers(true); } finally { [map, lookOn, layerState.base] = keep; } }
export function applyLayers(other) {
  const L = layerState, vec = L.base === "outdoor" || L.base === "white", topo = L.base === "white", heat = L.relief && vec;
  applyLook(L.base);
  for (const id of vectorLayerIds) setVis(id, (vec && !OUT_HIDE.includes(id) && !ALWAYS_HIDE.includes(id)) || (L.base === "sat" && /^label_/.test(id)));
  for (const k of Object.keys(RASTERS)) setVis("r-" + k, L.base === k);
  setVis("hillshade", vec && L.hillshade); setVis("relief", heat);
  setVis("contours", vec && !topo && L.contours); setVis("contour-labels", vec && !topo && L.contours); setVis("c25", topo && L.contours); setVis("c25-labels", topo && L.contours);
  for (const id of ["streams-line", "streams-label"]) setVis(id, L.streams);
  for (const id of ["paths-track", "paths-foot"]) setVis(id, vec && L.paths && !heat);
  for (const id of ["trails-casing", "trails-line", "trails-int", "trails-label"]) setVis(id, L.trails && !heat); setVis("trails-names", L.trails && !heat && cvNames());
  for (const id of ["zones-fill", "zones-line", "zones-label"]) setVis(id, L.zones); for (const id of ["zones-band", "zones-band2", "zones-edge"]) setVis(id, L.zones && topo);
  setVis("pois", L.pois); setVis("km", L.km); for (const id of ["grid-lines", "grid-labels"]) setVis(id, L.grid); if (map.getLayer("grid-lines") && L.base === "sat") map.setPaintProperty("grid-lines", "line-color", "#ffffff"); else if (map.getLayer("grid-lines")) map.setPaintProperty("grid-lines", "line-color", "#1f2937");
  // בחו״ל: שכבת השבילים המסומנים של Waymarked Trails, רק כשנבחרה מדינה אחרת
  if (abroad() && !map.getSource("wmt")) { map.addSource("wmt", { type: "raster", tiles: ["https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 17, attribution: "שבילים: © waymarkedtrails.org (CC BY-SA)" }); map.addLayer({ id: "wmt", type: "raster", source: "wmt" }, map.getLayer("trails-casing") ? "trails-casing" : undefined); }
  if (map.getLayer("wmt")) setVis("wmt", abroad() && L.trails);
  if (other !== true) localStorage.setItem("tf_layers", JSON.stringify(L));
}
export function streamKm(fc) {
  const r = Math.PI / 180;
  for (const f of fc.features) {
    if (f.properties.km != null) continue;
    const lines = f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [];
    let km = 0;
    for (const l of lines) for (let i = 1; i < l.length; i++) km += 6371 * Math.hypot((l[i][0] - l[i - 1][0]) * r * Math.cos(l[i][1] * r), (l[i][1] - l[i - 1][1]) * r);
    f.properties.km = Math.round(km * 10) / 10;
  }
  return fc;
}

const files = {};
export const loadData = n => files[n] ||= (async () => { for (let i = 0; ; i++) try { const r = await fetch(`data/${n}.json`); if (!r.ok) throw 0; return await r.json(); } catch (e) { if (i > 2) { delete files[n]; throw e; } await new Promise(r => setTimeout(r, 1500 * (i + 1))); } })();
export function createMap(center, zoom, onReady) {
  const demSource = new mlcontour.DemSource({ url: "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", encoding: "terrarium", maxzoom: 13, worker: true });
  demSource.setupMaplibre(maplibregl);
  maplibregl.setRTLTextPlugin(new URL("vendor/rtl-text.js", document.baseURI).href, true);
  map = new maplibregl.Map({ container: "map", style: "https://tiles.openfreemap.org/styles/liberty", center, zoom, attributionControl: false, pitchWithRotate: false, maxPitch: 60 });
  if (matchMedia("(pointer: coarse)").matches) map.doubleClickZoom.disable();
  map.addControl(new maplibregl.NavigationControl(), "bottom-right");
  const geo = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }); map.addControl(geo, "bottom-right"); compass(map, geo);
  map.addControl({ onAdd() { const d = document.createElement("div"); d.className = "maplibregl-ctrl maplibregl-ctrl-group"; d.innerHTML = '<button type="button" id="fade-btn" aria-label="נראות המסלולים על המפה" title="נראות המסלולים על המפה" aria-expanded="false" aria-controls="fade"><svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.8"/><path d="M12 3.2a8.8 8.8 0 0 0 0 17.6Z" fill="currentColor" stroke="none"/></svg></button>'; this.d = d; return d; }, onRemove() { this.d.remove(); } }, "bottom-right");
  map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
  map.on("style.load", () => {

  const layers = map.getStyle().layers;
  vectorLayerIds = layers.map(l => l.id);
  for (const l of layers) if (l.type === "symbol" && /name/.test(JSON.stringify(l.layout?.["text-field"] || ""))) map.setLayoutProperty(l.id, "text-field", ["coalesce", ["get", "name:he"], ["get", "name"]]);
  map.setPaintProperty("background", "background-color", "#f5f1dc");
  if (map.getLayer("landcover_sand")) { map.setPaintProperty("landcover_sand", "fill-color", "#e9dfb4"); map.setPaintProperty("landcover_sand", "fill-opacity", 0.25); }
  const firstRoad = layers.find(l => /road|highway|tunnel|bridge/.test(l.id))?.id;
  const firstSymbol = layers.find(l => l.type === "symbol")?.id;
  // place names: a clear hierarchy, bold cities and towns, crisp white halo
  const lab = (id, font, size) => { if (!map.getLayer(id)) return; map.setLayoutProperty(id, "text-font", [font]); map.setLayoutProperty(id, "text-size", size);
    map.setPaintProperty(id, "text-halo-width", 1.8); map.setPaintProperty(id, "text-halo-blur", 0); map.setPaintProperty(id, "text-color", "#1b1b1b"); };
  lab("label_city_capital", "Noto Sans Bold", ["interpolate", ["linear"], ["zoom"], 6, 14, 9, 18, 12, 24]);
  lab("label_city", "Noto Sans Bold", ["interpolate", ["linear"], ["zoom"], 6, 12, 9, 16, 12, 21]);
  lab("label_town", "Noto Sans Bold", ["interpolate", ["linear"], ["zoom"], 7, 11, 10, 13.5, 13, 17]);
  lab("label_village", "Noto Sans Regular", ["interpolate", ["linear"], ["zoom"], 9, 10.5, 12, 12.5, 15, 15]);
  // cities and towns: Hebrew name, and the English name in smaller letters underneath (as tourist maps do)
  const he = ["coalesce", ["get", "name:he"], ["get", "name"]];
  for (const id of ["label_city_capital", "label_city", "label_town"]) if (map.getLayer(id))
    map.setLayoutProperty(id, "text-field", ["case", ["all", ["has", "name:en"], ["!=", ["get", "name:en"], he]],
      ["format", he, {}, "\n", {}, ["get", "name:en"], { "font-scale": 0.72 }], ["format", he, {}]]);
  // small unnamed gullies from the base map only up close
  for (const [id, z] of [["waterway_other", 12], ["waterway_line_label", 13], ["waterway_tunnel", 13]]) if (map.getLayer(id)) map.setLayerZoomRange(id, z, 24);
  // named streams are drawn (and labelled) by our own "streams" layer: drop them from the base map so they are not drawn twice
  for (const id of ["waterway_river", "waterway_other", "waterway_tunnel"]) if (map.getLayer(id))
    map.setFilter(id, ["all", map.getFilter(id) || true, ["==", ["coalesce", ["get", "name"], ""], ""]]);

  for (const [k, r] of Object.entries(RASTERS)) {
    map.addSource("r-" + k, { type: "raster", tiles: r.tiles, tileSize: 256, maxzoom: r.maxzoom, attribution: r.attribution });
    // right above the background: the topo/hiking rasters are a base map, so streams, trails, basins and icons stay on top
    const firstAboveBg = map.getStyle().layers.find(l => l.type !== "background")?.id;
    map.addLayer({ id: "r-" + k, type: "raster", source: "r-" + k, layout: { visibility: "none" } }, firstAboveBg);
  }
  map.addSource("dem", { type: "raster-dem", encoding: "terrarium", tiles: [demSource.sharedDemProtocolUrl], tileSize: 256, maxzoom: 13 });
  map.addLayer({ id: "hillshade", type: "hillshade", source: "dem", paint: { "hillshade-exaggeration": 0.5, "hillshade-shadow-color": "#5a5242", "hillshade-highlight-color": "#fffbe8", "hillshade-accent-color": "#5a5242" } }, firstRoad);
  // elevation as colours (a switch in the layers panel). Hidden by reliefSync() while a rain layer is on the map
  try { map.addLayer({ id: "relief", type: "color-relief", source: "dem", layout: { visibility: "none" }, paint: { "color-relief-opacity": 0.62, "color-relief-color": ["interpolate", ["linear"], ["elevation"], -430, "#3b2a8c", -250, "#2f5fc4", -50, "#2a9d8f", 0, "#4caf6a", 150, "#a3cf62", 350, "#f1e36b", 600, "#f2a93b", 900, "#dd5b2c", 1300, "#9c2f2f", 2000, "#f3ede6"] } }, firstRoad); } catch (e) { console.warn("relief", e); }
  map.addSource("contour-src", { type: "vector", maxzoom: 15, tiles: [demSource.contourProtocolUrl({ multiplier: 1,
    thresholds: { 10: [100, 500], 11: [50, 250], 12: [20, 100], 13: [10, 100], 14: [10, 100], 15: [10, 50] }, elevationKey: "ele", levelKey: "level", contourLayer: "contours" })] });
  map.addLayer({ id: "contours", type: "line", source: "contour-src", "source-layer": "contours", paint: { "line-color": "rgba(110,100,80,.45)", "line-width": ["match", ["get", "level"], 1, 0.9, 0.45] } }, firstSymbol);
  // dense brown contours of the 1:25,000 look ("מפה לבנה"): 10 m, every 50 m bold and numbered
  map.addSource("c25-src", { type: "vector", maxzoom: 15, tiles: [demSource.contourProtocolUrl({ multiplier: 1,
    thresholds: { 10: [100, 500], 11: [50, 250], 12: [20, 100], 13: [20, 100], 14: [10, 50], 15: [10, 50] }, elevationKey: "ele", levelKey: "level", contourLayer: "contours" })] });
  map.addLayer({ id: "c25", type: "line", source: "c25-src", "source-layer": "contours", layout: { visibility: "none" },
    paint: { "line-color": "#9b4f22", "line-opacity": 0.9, "line-width": ["interpolate", ["linear"], ["zoom"], 11, ["match", ["get", "level"], 1, 0.8, 0.3], 15, ["match", ["get", "level"], 1, 1.4, 0.7]] } }, firstSymbol);
  map.addLayer({ id: "c25-labels", type: "symbol", source: "c25-src", "source-layer": "contours", filter: [">", ["get", "level"], 0], layout: { visibility: "none",
    "symbol-placement": "line", "text-size": 11, "text-field": ["number-format", ["get", "ele"], {}], "text-font": ["Noto Sans Regular"], "symbol-spacing": 300 },
    paint: { "text-color": "#8a4520", "text-halo-color": "#ffffff", "text-halo-width": 1.6 } }, firstSymbol);
  map.addLayer({ id: "contour-labels", type: "symbol", source: "contour-src", "source-layer": "contours", filter: [">", ["get", "level"], 0],
    layout: { "symbol-placement": "line", "text-size": 10.5, "text-field": ["number-format", ["get", "ele"], {}], "text-font": ["Noto Sans Italic"], "symbol-spacing": 350 },
    paint: { "text-color": "#9a7444", "text-halo-color": "#f6f4ec", "text-halo-width": 1.5 } }, firstSymbol);

  // streams
  map.addSource("streams", { type: "geojson", data: emptyFC(), attribution: "נחלים ונקודות: OpenStreetMap" });
  // big streams are visible from far away; smaller ones appear as you zoom in (km = length of the named stream)
  const STREAM_ZOOM = ["step", ["zoom"], [">=", ["get", "km"], 30], 9, [">=", ["get", "km"], 15], 10, [">=", ["get", "km"], 7], 11, [">=", ["get", "km"], 3], 12, true];
  // a dark bed under each stream, shown only together with the elevation colours: the same lines, just cut deeper into the picture
  map.addLayer({ id: "streams-deep", type: "line", source: "streams", filter: STREAM_ZOOM, layout: { "line-cap": "round", "line-join": "round", visibility: "none" },
    paint: { "line-color": "#06224f", "line-opacity": 0.9,
             "line-width": ["interpolate", ["linear"], ["zoom"], 7, ["case", [">=", ["get", "km"], 40], 3.4, 1.7], 11, ["case", [">=", ["get", "km"], 20], 5, 3.1], 15, ["case", [">=", ["get", "km"], 20], 7.4, 5.2]] } }, firstSymbol);
  map.addLayer({ id: "streams-line", type: "line", source: "streams", filter: STREAM_ZOOM, layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#3b8fd9", "line-opacity": 0.85,
             "line-width": ["interpolate", ["linear"], ["zoom"], 7, ["case", [">=", ["get", "km"], 40], 1.4, 0.5], 11, ["case", [">=", ["get", "km"], 20], 2, 1], 15, ["case", [">=", ["get", "km"], 20], 3.2, 2]] } }, firstSymbol);
  map.addLayer({ id: "stream-hl-glow", type: "line", source: "streams", filter: ["==", ["get", "name"], "__none__"], layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 6, 14, 10], "line-opacity": 0.9 } }, firstSymbol);
  map.addLayer({ id: "stream-hl", type: "line", source: "streams", filter: ["==", ["get", "name"], "__none__"], layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#0b6bcb", "line-width": ["interpolate", ["linear"], ["zoom"], 8, 3, 14, 5] } }, firstSymbol);
  map.addLayer({ id: "streams-label", type: "symbol", source: "streams", minzoom: 9, filter: ["step", ["zoom"], [">=", ["get", "km"], 25], 10.5, [">=", ["get", "km"], 10], 12, [">=", ["get", "km"], 3], 13, true],
    layout: { "symbol-placement": "line", "symbol-sort-key": ["-", 0, ["get", "km"]], "text-field": ["get", "name"], "text-font": ["Noto Sans Italic"], "text-size": ["interpolate", ["linear"], ["zoom"], 10, 11, 14, 13], "symbol-spacing": 400, "text-max-angle": 30 },
    paint: { "text-color": "#2a6fb8", "text-halo-color": "rgba(255,255,255,.9)", "text-halo-width": 1.6 } });

  // unmarked paths, like a printed hiking map: jeep tracks = long grey-brown dashes, footpaths = short dark-grey dashes
  map.addLayer({ id: "paths-track", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 11, filter: ["==", ["get", "class"], "track"],
    layout: { "line-join": "round" },
    paint: { "line-color": "#8f8370", "line-opacity": 0.9, "line-width": ["interpolate", ["linear"], ["zoom"], 11, 0.7, 14, 1.3, 16, 2.2], "line-dasharray": [5, 2] } }, firstRoad);
  map.addLayer({ id: "paths-foot", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 12, filter: ["==", ["get", "class"], "path"],
    layout: { "line-join": "round", "line-cap": "round" },
    paint: { "line-color": "#5e5a52", "line-opacity": 0.85, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.8, 16, 1.5], "line-dasharray": [2.2, 2] } }, firstRoad);

  // protected areas & firing zones (OSM, unofficial)
  map.addSource("zones", { type: "geojson", data: emptyFC(), attribution: "שמורות ושטחי אש: OpenStreetMap (לא רשמי)" });
  const zc = ["match", ["get", "k"], "mil", "#dc2626", "#16a34a"];
  map.addLayer({ id: "zones-fill", type: "fill", source: "zones", paint: { "fill-color": zc, "fill-opacity": ["match", ["get", "k"], "mil", 0.07, 0.05] } }, firstSymbol);
  map.addLayer({ id: "zones-line", type: "line", source: "zones", paint: { "line-color": zc, "line-opacity": 0.6, "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.8, 13, 1.6], "line-dasharray": [3, 2] } }, firstSymbol);
  // white map: nature reserves get a green edge with a band of green dots, as on the 1:25,000 sheets
  map.addLayer({ id: "zones-band", type: "line", source: "zones", filter: ["!=", ["get", "k"], "mil"],
    layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#4ea35a", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1.4, 14, 2.6], "line-dasharray": [0, 2],
             "line-offset": ["interpolate", ["linear"], ["zoom"], 10, 2, 14, 4] } }, firstSymbol);
  map.addLayer({ id: "zones-band2", type: "line", source: "zones", filter: ["!=", ["get", "k"], "mil"], minzoom: 12,
    layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#4ea35a", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.6, 14, 2.6], "line-dasharray": [0, 2],
             "line-offset": ["interpolate", ["linear"], ["zoom"], 12, 4.5, 14, 8] } }, firstSymbol);
  map.addLayer({ id: "zones-edge", type: "line", source: "zones", filter: ["!=", ["get", "k"], "mil"], layout: { visibility: "none" },
    paint: { "line-color": "#2f9a62", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 14, 1.4] } }, firstSymbol);
  map.addLayer({ id: "zones-label", type: "symbol", source: "zones", minzoom: 11,
    layout: { "symbol-placement": "line", "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 10.5, "symbol-spacing": 500 },
    paint: { "text-color": zc, "text-halo-color": "rgba(255,255,255,.9)", "text-halo-width": 1.5 } });

  // marked hiking trails (OSM route relations, coloured by their trail marking)
  map.addSource("trails", { type: "geojson", data: emptyFC(), promoteId: "id", attribution: "שבילים: OpenStreetMap" });
  const tw = (a, b) => ["interpolate", ["linear"], ["zoom"], 9, a, 15, b];
  // a marked trail is a thin coloured line with a thin white edge (like the paint mark on a rock); it stays under the roads
  map.addLayer({ id: "trails-casing", type: "line", source: "trails", minzoom: 9, layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#fff", "line-opacity": 0.85, "line-width": tw(1.8, 4.4) } }, firstRoad);
  map.addLayer({ id: "trails-line", type: "line", source: "trails", minzoom: 9, layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": trailCol(), "line-width": tw(1.3, 3), "line-opacity": ["case", ["boolean", ["feature-state", "sel"], false], 1, 0.95] } }, firstRoad);
  map.addLayer({ id: "trails-int", type: "line", source: "trails", minzoom: 9, filter: ["==", ["get", "int"], 1],
    paint: { "line-color": "#f97316", "line-width": tw(1, 2.4), "line-dasharray": [2, 2] } }, firstRoad);
  map.addLayer({ id: "trails-label", type: "symbol", source: "trails", minzoom: 12.5,
    layout: { "symbol-placement": "line", "text-field": ["coalesce", ["get", "name"], ["get", "ref"]], "text-font": ["Noto Sans Regular"], "text-size": 11, "symbol-spacing": 450, "text-max-angle": 30 },
    paint: { "text-color": trailCol(), "text-halo-color": "rgba(255,255,255,.95)", "text-halo-width": 1.6 } });
  // שם הצבע כתוב על השביל: מי שלא מבדיל בין אדום לירוק יודע איזה סימון לחפש בשטח
  map.addLayer({ id: "trails-names", type: "symbol", source: "trails", minzoom: 11.5, layout: { visibility: "none", "symbol-placement": "line", "text-field": ["coalesce", ["get", "cn"], ""], "text-font": ["Noto Sans Bold"], "text-size": 12.5, "symbol-spacing": 120, "text-max-angle": 40, "text-padding": 4 },
    paint: { "text-color": "#111827", "text-halo-color": "#fff", "text-halo-width": 2.4 } });


  { const R = 2, T = 22, cv2 = document.createElement("canvas"); cv2.width = cv2.height = T * R;
    const t = cv2.getContext("2d"); t.scale(R, R); t.fillStyle = "#e2eedb"; t.fillRect(0, 0, T, T);
    t.strokeStyle = "#6aa877"; t.lineWidth = 0.8;
    for (const [x, y] of [[5.5, 6], [16.5, 17]]) { t.beginPath(); t.ellipse(x, y - 1.2, 2.1, 2.6, 0, 0, 7); t.stroke(); t.beginPath(); t.moveTo(x, y + 1.4); t.lineTo(x, y + 3.4); t.stroke(); }
    map.addImage("veg-trees", t.getImageData(0, 0, T * R, T * R), { pixelRatio: R }); }
  // רשת ישראל: ריבועים של ק״מ על ק״מ, ומרחוק של 10 על 10
  map.addSource("grid", { type: "geojson", data: emptyFC() });
  map.addLayer({ id: "grid-lines", type: "line", source: "grid", minzoom: 8.5, paint: { "line-color": "#1f2937", "line-opacity": ["case", ["get", "major"], 0.7, 0.45], "line-width": ["case", ["get", "major"], 1.4, 0.9] } }, firstSymbol);
  map.addLayer({ id: "grid-labels", type: "symbol", source: "grid", minzoom: 8.5, layout: { "symbol-placement": "line", "text-field": ["get", "t"], "text-font": ["Noto Sans Regular"], "text-size": 10, "symbol-spacing": 420, "text-padding": 12 }, paint: { "text-color": "#374151", "text-halo-color": "rgba(255,255,255,.9)", "text-halo-width": 1.5 } });
  const grid = () => { const z = map.getZoom(), b = map.getBounds(), on = z >= 8.5, px = (b.getEast() - b.getWest()) * .15, py = (b.getNorth() - b.getSouth()) * .15; map.getSource("grid")?.setData({ type: "FeatureCollection", features: on ? gridLines([b.getWest() - px, b.getSouth() - py, b.getEast() + px, b.getNorth() + py], z >= 11.7 ? 1000 : 10000) : [] }); };
  map.on("moveend", grid); grid();
  addPoiIcons();
  map.addSource("pois", { type: "geojson", data: emptyFC() });
  // far away: only named waterfalls, springs, viewpoints and peaks; then every named place; all of them up close
  map.addLayer({ id: "pois", type: "symbol", source: "pois", minzoom: 10,
    filter: ["step", ["zoom"],
      ["all", ["==", ["%", ["get", "rank"], 10], 0], ["in", ["get", "c"], ["literal", ["waterfall"]]]],
      11.5, ["all", ["==", ["%", ["get", "rank"], 10], 0], ["in", ["get", "c"], ["literal", ["waterfall", "spring", "viewpoint", "peak"]]], ["any", ["!=", ["get", "c"], "peak"], [">=", ["coalesce", ["get", "ele"], 0], 600]]],
      12.5, ["all", ["==", ["%", ["get", "rank"], 10], 0], ["in", ["get", "c"], ["literal", ["waterfall", "spring", "viewpoint", "peak", "camp"]]]],
      13.5, ["==", ["%", ["get", "rank"], 10], 0], 14.5, true],
    layout: { "icon-image": ["concat", "poi-", ["get", "c"]], "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.75, 14, 1],
              "symbol-sort-key": ["get", "rank"], "icon-allow-overlap": false,
              "text-field": ["step", ["zoom"], "", 12.5, ["case", ["all", ["==", ["get", "c"], "peak"], ["has", "ele"]],
                ["format", ["coalesce", ["get", "name"], ""], {}, "\n", {}, ["to-string", ["round", ["get", "ele"]]], { "text-font": ["literal", ["Noto Sans Italic"]], "font-scale": 0.95 }],
                ["coalesce", ["get", "name"], ""]]], "text-font": ["Noto Sans Regular"], "text-size": 11.5,
              "text-anchor": "top", "text-offset": [0, 1.1], "text-optional": true, "text-max-width": 8 },
    paint: { "text-color": "#22201c", "text-halo-color": "rgba(255,255,255,.95)", "text-halo-width": 1.6 } });
  for (const id of ["label_village", "label_town", "label_city", "label_city_capital"]) if (map.getLayer(id)) map.moveLayer(id);

  for (const id of ["label_village", "label_town", "label_city", "label_city_capital"]) if (map.getLayer(id)) map.moveLayer(id);
  onReady(map); applyLayers();
  setTimeout(() => {                          // המסלול של המשתמש מצויר קודם, השכבות הכבדות אחריו
  const put = n => (n === "trails" ? loadData("trails-map").catch(() => loadData(n)) : loadData(n)).then(fc => { map.getSource(n).setData(n === "streams" ? streamKm(fc) : fc); if (n === "trails") dispatchEvent(new Event("tf-trails")); }, () => {});
  Promise.all(["pois", "trails", "zones"].map(put)).then(() => put("streams"));
  }, 350);
  });
  return map;
}
