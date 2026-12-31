// תמונת התחזית לשיתוף: המקום, היום הנבחר לפי שעות, ועשרה ימים
const FONT = "Heebo, system-ui, sans-serif", INK = "#111827", MUT = "#6b7280";
const art = svg => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 30 30">${svg}</svg>`); });
export async function forecastCard({ title, day, rise, set, hours, days }) {
  await document.fonts?.ready; const W = 1080, top = hours.length ? 560 : 300, H = top + days.length * 96 + 120, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.direction = "rtl";
  const text = (s, X, Y, size, color = INK, weight = 500, align = "right") => { x.font = `${weight} ${size}px ${FONT}`; x.fillStyle = color; x.textAlign = align; x.fillText(s, X, Y); };
  const fit = (s, max) => { x.font = `800 60px ${FONT}`; while (s.length > 4 && x.measureText(s).width > max) s = s.slice(0, -2) + "…"; return s; };
  x.fillStyle = "#fbfaf6"; x.fillRect(0, 0, W, H); x.fillStyle = "#0f766e"; x.fillRect(0, 0, W, 16);
  text("תחזית", W - 64, 100, 34, "#0f766e", 700); text(fit(title, W - 128), W - 64, 176, 60, INK, 800); text(`${day} · זריחה ${rise} · שקיעה ${set}`, W - 64, 236, 36, MUT);
  if (hours.length) { x.fillStyle = "#eef2f1"; x.beginPath(); x.roundRect ? x.roundRect(48, 280, W - 96, 240, 28) : x.rect(48, 280, W - 96, 240); x.fill(); const step = (W - 96) / hours.length, imgs = await Promise.all(hours.map(h => art(h.art)));
    hours.forEach((h, i) => { const X = W - 48 - step * (i + .5); text(h.h, X, 328, 30, MUT, 500, "center"); x.drawImage(imgs[i], X - 44, 346, 88, 88); text(`${h.t}°`, X, 488, 42, INK, 700, "center"); }); }
  const imgs = await Promise.all(days.map(d => art(d.art)));
  days.forEach((d, i) => { const Y = top + i * 96; x.fillStyle = "rgba(17,24,39,.08)"; x.fillRect(64, Y, W - 128, 2); text(d.name, W - 64, Y + 60, 38, INK, 700); text(d.date, W - 222, Y + 60, 30, MUT); x.drawImage(imgs[i], W - 420, Y + 16, 68, 68); text(d.text, W - 440, Y + 60, 34, MUT);
    x.direction = "ltr"; text(`${d.hi}°`, 330, Y + 60, 40, INK, 700, "right"); text(`${d.lo}°`, 230, Y + 60, 34, MUT, 500, "right"); if (d.rain >= 5) text(`${d.rain}%`, 64, Y + 60, 32, d.rain >= 60 ? "#0b6bcb" : MUT, 600, "left"); x.direction = "rtl"; });
  text("תפר · meir9884z.github.io/tefer", W / 2, H - 56, 30, MUT, 500, "center"); text("תחזית: Open-Meteo", W / 2, H - 20, 22, "#9ca3af", 400, "center");
  const blob = await new Promise(r => c.toBlob(r, "image/jpeg", .9)); return new File([blob], "תחזית.jpg", { type: "image/jpeg" });
}
