const MARK = "M3 29 H29 V16.5 L3 23.5 Z M6 19.5 L29 13 V3 L6 10 Z";
const INK = "#F2F1EE";
const SOFT = "rgba(242, 241, 238, 0.56)";
const FAINT = "rgba(242, 241, 238, 0.3)";
const GOLD = "#D9A441";
const SANS = "'Commissioner', system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";

export interface PassData {
  name: string;
  handle: string | null;
  level: number | null;
  altitude: number;
  camp: string | null;
  since: string | null;
  id: string;
}

const ready = async () => {
  try {
    await Promise.all([
      document.fonts.load(`500 80px ${SANS}`),
      document.fonts.load(`500 24px ${MONO}`),
    ]);
  } catch { }
};

const sheet = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

const mark = (g: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) => {
  g.save();
  g.translate(x, y);
  g.scale(size / 32, size / 32);
  g.fillStyle = color;
  g.fill(new Path2D(MARK));
  g.restore();
};

const ground = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "#0C0C0E";
  g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.2, h * 0.05, 0, w * 0.2, h * 0.05, h * 0.9);
  glow.addColorStop(0, "rgba(255, 255, 255, 0.07)");
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let y = 26; y < h; y += 26) for (let x = 26; x < w; x += 26) g.fillRect(x, y, 2, 2);
};

const meander = (g: CanvasRenderingContext2D, x: number, y: number, w: number, s: number, color: string) => {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = Math.max(2, s * 0.16);
  g.lineCap = "square";
  g.beginPath();
  for (let i = x; i + s * 2 <= x + w; i += s * 2) {
    g.moveTo(i, y + s);
    g.lineTo(i, y);
    g.lineTo(i + s * 1.5, y);
    g.lineTo(i + s * 1.5, y + s * 0.66);
    g.lineTo(i + s * 0.75, y + s * 0.66);
    g.lineTo(i + s * 0.75, y + s * 0.33);
    g.moveTo(i, y + s);
    g.lineTo(i + s * 2, y + s);
  }
  g.stroke();
  g.restore();
};

const fit = (g: CanvasRenderingContext2D, text: string, max: number, size: number, weight = 500, family = SANS) => {
  let s = size;
  g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > max && s > 20) {
    s -= 2;
    g.font = `${weight} ${s}px ${family}`;
  }
  return s;
};

const tracked = (g: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) => {
  let at = x;
  for (const ch of text) {
    g.fillText(ch, at, y);
    at += g.measureText(ch).width + spacing;
  }
};

export const drawFront = async (d: PassData) => {
  await ready();
  const w = 1024, h = 1440, pad = 92;
  const c = sheet(w, h);
  const g = c.getContext("2d");
  if (!g) return "";
  ground(g, w, h);
  g.textBaseline = "alphabetic";

  mark(g, pad, 190, 64, INK);
  g.fillStyle = INK;
  g.font = `500 40px ${SANS}`;
  tracked(g, "PINNACLE", pad + 92, 240, 9);
  g.fillStyle = FAINT;
  g.font = `500 22px ${MONO}`;
  g.textAlign = "right";
  g.fillText("CLIMBER PASS", w - pad, 238);
  g.textAlign = "left";
  meander(g, pad, 300, w - pad * 2, 26, "rgba(217, 164, 65, 0.55)");

  const words = d.name.trim() || "Climber";
  const parts = words.split(/\s+/);
  const first = parts[0];
  const rest = parts.slice(1).join(" ");
  g.fillStyle = INK;
  const s1 = fit(g, first, w - pad * 2, 132);
  g.fillText(first, pad - 4, 520);
  let y = 520;
  if (rest) {
    fit(g, rest, w - pad * 2, s1);
    y += s1 * 1.02;
    g.fillText(rest, pad - 4, y);
  }
  if (d.handle) {
    g.fillStyle = SOFT;
    g.font = `500 32px ${MONO}`;
    g.fillText(`@${d.handle}`, pad, y + 74);
  }

  const rows: [string, string][] = [
    ["LEVEL", d.level != null ? String(d.level) : "–"],
    ["ALTITUDE", `${d.altitude.toLocaleString()} m`],
    ["CAMP", d.camp ?? "Base"],
  ];
  let ry = 930;
  rows.forEach(([k, v]) => {
    g.fillStyle = "rgba(255, 255, 255, 0.09)";
    g.fillRect(pad, ry - 64, w - pad * 2, 2);
    g.fillStyle = FAINT;
    g.font = `500 22px ${MONO}`;
    tracked(g, k, pad, ry, 4);
    g.fillStyle = INK;
    g.textAlign = "right";
    fit(g, v, w * 0.55, 46);
    g.fillText(v, w - pad, ry + 4);
    g.textAlign = "left";
    ry += 112;
  });

  g.fillStyle = GOLD;
  g.font = `500 22px ${MONO}`;
  tracked(g, d.since ? `SINCE ${d.since.toUpperCase()}` : "PINNACLE", pad, h - 110, 4);
  g.fillStyle = FAINT;
  g.textAlign = "right";
  g.fillText(`№ ${d.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`, w - pad, h - 110);
  g.textAlign = "left";
  return c.toDataURL("image/png");
};

export const drawBack = async () => {
  await ready();
  const w = 1024, h = 1440;
  const c = sheet(w, h);
  const g = c.getContext("2d");
  if (!g) return "";
  ground(g, w, h);
  mark(g, w / 2 - 150, h / 2 - 230, 300, INK);
  g.fillStyle = INK;
  g.font = `500 54px ${SANS}`;
  g.textAlign = "center";
  g.fillText("Pinnacle", w / 2, h / 2 + 170);
  g.fillStyle = SOFT;
  g.font = `400 30px ${SANS}`;
  g.fillText("What if Python was alive?", w / 2, h / 2 + 228);
  meander(g, 120, h - 230, w - 240, 24, "rgba(217, 164, 65, 0.45)");
  g.fillStyle = FAINT;
  g.font = `500 24px ${MONO}`;
  g.fillText("CLIMBPINNACLE.ORG", w / 2, h - 120);
  return c.toDataURL("image/png");
};

export const drawStrap = async () => {
  await ready();
  const w = 1600, h = 160;
  const c = sheet(w, h);
  const g = c.getContext("2d");
  if (!g) return "";
  g.fillStyle = "#101012";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(217, 164, 65, 0.5)";
  g.fillRect(0, 14, w, 3);
  g.fillRect(0, h - 17, w, 3);
  const step = w / 4;
  for (let i = 0; i < 4; i++) {
    const x = i * step;
    mark(g, x + 40, h / 2 - 22, 44, "rgba(242, 241, 238, 0.85)");
    g.fillStyle = "rgba(242, 241, 238, 0.85)";
    g.font = `500 44px ${SANS}`;
    g.textBaseline = "middle";
    tracked(g, "PINNACLE", x + 104, h / 2 + 2, 8);
    g.fillStyle = GOLD;
    g.beginPath();
    g.arc(x + step - 24, h / 2, 5, 0, Math.PI * 2);
    g.fill();
  }
  return c.toDataURL("image/png");
};
