export type Bldg = {
  x0: number; x1: number; h: number;
  style: 0 | 1 | 2;
  camp: number;
  far: boolean;
  built: boolean;
};

export type City = {
  cols: number; rows: number; ground: number; maxH: number;
  colRows: number;
  bldgs: Bldg[];
  roofs: Array<{ col: number; row: number }>;
  stars: Array<[number, number]>;
  seed: number;
};

const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export const cityLayout = (cols: number, rows: number, n: number, lastOpen: number, head = 12, seed = 0): City => {
  const ground = rows - 3;
  const maxH = Math.max(8, ground - head);
  const colRows = Math.max(2, Math.min(4, Math.round(maxH * 0.14)));
  const minH = Math.max(colRows + 7, Math.round(maxH * 0.3));
  const topH = Math.max(maxH, minH + 2);
  const margin = Math.max(11, Math.round(cols * 0.1));
  const span = cols - margin * 2;
  const half = Math.max(4, Math.min(9, Math.floor(span / Math.max(1, n) / 2.3)));

  const marks: Bldg[] = [];
  for (let i = 0; i < n; i++) {
    const cx = Math.round(margin + (n === 1 ? span / 2 : (i * span) / (n - 1)));
    const h = Math.round(minH + (topH - minH) * (n === 1 ? 1 : i / (n - 1)));
    marks.push({ x0: cx - half, x1: cx + half, h, style: (i % 3) as 0 | 1 | 2, camp: i, far: false, built: i <= lastOpen });
  }
  const builtTo = lastOpen < 0 ? -1 : marks[lastOpen].x1;

  const fillers: Bldg[] = [];
  const base = seed * 1013;
  const fill = (from: number, to: number, cap: number, seed: number) => {
    let x = from, k = 0;
    while (x < to - 2) {
      const w = 3 + Math.floor(rnd(seed + k + base) * 5);
      const x1 = Math.min(to - 1, x + w);
      const h = Math.max(3, Math.round(cap * (0.3 + 0.4 * rnd(seed + k * 7 + base))));
      fillers.push({ x0: x, x1, h, style: (k % 3) as 0 | 1 | 2, camp: -1, far: false, built: x1 <= builtTo });
      x = x1 + 2; k++;
    }
  };
  fill(1, marks[0].x0 - 1, marks[0].h, 900);
  for (let i = 0; i < n - 1; i++) fill(marks[i].x1 + 2, marks[i + 1].x0 - 1, Math.min(marks[i].h, marks[i + 1].h), 100 + i * 37);
  fill(marks[n - 1].x1 + 2, cols - 1, marks[n - 1].h * 0.8, 700);

  const far: Bldg[] = [];
  for (let x = 0, k = 0; x < cols; k++) {
    const w = 5 + Math.floor(rnd(k * 13 + base) * 7);
    const h = Math.round(maxH * (0.35 + 0.5 * rnd(k * 29 + base)) * (0.6 + 0.4 * (x / cols)));
    far.push({ x0: x, x1: Math.min(cols - 1, x + w), h, style: (k % 3) as 0 | 1 | 2, camp: -1, far: true, built: x + w <= builtTo });
    x += w + 1;
  }

  const stars: Array<[number, number]> = [];
  for (let i = 0; i < Math.round(cols * 0.5); i++) stars.push([Math.floor(rnd(i * 3 + 1 + base) * cols), Math.floor(rnd(i * 5 + 2 + base) * (ground - maxH * 0.6))]);

  return {
    cols, rows, ground, maxH: topH, colRows, bldgs: [...far, ...fillers, ...marks], stars, seed,
    roofs: marks.map((m) => ({ col: (m.x0 + m.x1) / 2, row: ground - m.h })),
  };
};

const CREAM = "239,236,230";
const GOLD = "217,164,65";
const CODE = "def trial(god):for q in god.questions:if q.solved:yield q.answer;return sorted(set(xs))[::-1];while monster.hp>0:monster.hp-=hit;class Temple:def __init__(self,god):self.god=god;print(f'{x!r}');lambda k:k*2;try:ascend()except Fall:pass;";
const ORANGE = "#E2703F";

type Cell = { ch: string; c: string };

const pedRows = (b: Bldg) => Math.max(2, Math.round((b.x1 - b.x0) / 5));
const templeRows = (b: Bldg, city: City) => Math.min(b.h, pedRows(b) + 1 + city.colRows + 2);

export const paintCity = (ctx: CanvasRenderingContext2D, city: City, cw: number, ch: number,
                          rise: number, active: number, hover: number, flick: Set<number>) => {
  const { cols, rows, ground } = city;
  const grid: Array<Cell | null> = new Array(cols * rows).fill(null);
  const put = (x: number, y: number, chr: string, c: string) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return;
    grid[y * cols + x] = { ch: chr, c };
  };
  const cream = (a: number) => `rgba(${CREAM},${a})`;
  const gold = (a: number) => `rgba(${GOLD},${a})`;

  for (const [x, y] of city.stars) put(x, y, (x + y) % 3 ? "." : "·", cream(0.22));

  const risen = Math.floor(rise * city.maxH + 0.0001);
  for (const b of city.bldgs) {
    const top = ground - b.h, mid = (b.x0 + b.x1) / 2, w = Math.max(1, b.x1 - b.x0);

    if (b.camp < 0) {
      const k = b.far ? 0.5 : 1;
      for (let x = b.x0; x <= b.x1; x++) {
        const u = Math.abs(2 * (x - mid) / w);
        const hx = Math.max(1, Math.round(b.h * (b.far ? 1 - u : 1 - Math.pow(u, 1.6)) * (b.far ? 1 : 0.7)));
        const shown = b.built ? Math.min(hx, risen) : hx;
        for (let y = ground - shown; y < ground; y++) {
          const edge = y === ground - hx;
          if (!b.built) { if (edge) put(x, y, ".", cream(0.25 * k)); continue; }
          if (y === ground - shown && shown < hx) { put(x, y, "=", ORANGE); continue; }
          if (edge) put(x, y, Math.abs(x - mid) < 0.6 ? "^" : x < mid ? "/" : "\\", cream((b.far ? 0.3 : 0.55) * k));
          else if (!b.far || (x + y) % 3 === 0) put(x, y, b.far ? "." : CODE[(y * 31 + x * 7 + b.x0 + city.seed * 53) % CODE.length], cream((b.far ? 0.12 : 0.2) * k));
        }
      }
      continue;
    }

    const pick = b.camp === active || b.camp === hover;
    const k = !b.built ? 0.3 : pick ? 1.2 : 1;
    const edge = pick && b.built ? ORANGE : cream(0.7 * k);
    const P = pedRows(b), T = templeRows(b, city);
    const half = w / 2, rockTop = top + T, rockH = ground - rockTop;
    const spread = Math.min(4, Math.round(rockH * 0.35));
    const reach = (y: number) => half + 1 + (rockH > 1 ? (spread * (y - rockTop)) / (rockH - 1) : 0);
    const shown = b.built ? Math.min(b.h, risen) : b.h;
    if (shown <= 0) continue;
    const vTop = ground - shown;
    for (let y = vTop; y < ground; y++) {
      const j = y - top;
      if (y >= rockTop) {
        const L = Math.round(mid - reach(y)), R = Math.round(mid + reach(y));
        const pL = y > rockTop ? Math.round(mid - reach(y - 1)) : L, pR = y > rockTop ? Math.round(mid + reach(y - 1)) : R;
        for (let x = L; x <= R; x++) {
          if (b.built && y === vTop && shown < b.h) { put(x, y, "=", ORANGE); continue; }
          const side = x === L || x === R;
          if (y === rockTop) { put(x, y, side ? (x === L ? "/" : "\\") : "_", cream(b.built ? 0.5 * k : 0.25)); continue; }
          if (side) { put(x, y, x === L ? (L < pL ? "/" : "|") : (R > pR ? "\\" : "|"), b.built ? cream(0.5) : cream(0.25)); continue; }
          if (b.built) put(x, y, CODE[(y * 31 + x * 7 + b.x0 + city.seed * 53) % CODE.length], cream(0.17));
        }
        continue;
      }
      for (let x = b.x0; x <= b.x1; x++) {
        const id = y * cols + x;
        if (b.built && y === vTop && shown < b.h) { put(x, y, "=", ORANGE); continue; }
        if (j < P) {
          const e = half * (j + 1) / P;
          const d = Math.abs(x - mid);
          if (d > e + 0.5) continue;
          if (d > e - 0.5) put(x, y, j === 0 && d < 0.6 ? "^" : x < mid ? "/" : "\\", edge);
          else if (j === P - 1) put(x, y, "_", edge);
          else put(x, y, CODE[(y * 13 + x + city.seed * 53) % CODE.length], cream(0.18 * k));
          continue;
        }
        if (j === P) { put(x, y, "=", edge); continue; }
        if (j === T - 1) { put(x, y, "=", edge); continue; }
        if (j === T - 2) { put(x, y, x === b.x0 || x === b.x1 ? " " : "-", cream(0.5 * k)); continue; }
        if (x === b.x0 || x === b.x1) continue;
        if ((x - b.x0) % 2 === 1) { put(x, y, "|", edge); continue; }
        const lit = b.built && (((id * 2654435761) >>> 0) % 100 < 22) !== flick.has(id);
        put(x, y, lit ? "·" : " ", gold(0.9 * k));
      }
    }
    if (!b.built) put(Math.round(mid), top - 1, "?", cream(0.35));
  }

  for (let x = 0; x < cols; x++) {
    put(x, ground, "_", cream(0.4));
    if (x % 6 < 3) put(x, ground + 1, "-", cream(0.14));
  }
  const rx = 40 / cw, ry = 46 / ch, lx = 82 / cw, ly = 24 / ch;
  const air = (x: number, y: number) => {
    let k = 1;
    for (const r of city.roofs) {
      if (y >= r.row) continue;
      const g = ((x - r.col) / rx) ** 2 + ((y - (r.row - 2.6)) / ry) ** 2;
      const t = ((x - r.col) / lx) ** 2 + ((y - (r.row - 7)) / ly) ** 2;
      k = Math.min(k, g < 1 ? g * g : 1, t < 1 ? t * t : 1);
    }
    return k;
  };

  ctx.clearRect(0, 0, cols * cw, rows * ch);
  ctx.textBaseline = "top";
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = grid[y * cols + x];
      if (!cell || cell.ch === " ") continue;
      const a = air(x, y);
      if (a < 0.04) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = cell.c;
      ctx.fillText(cell.ch, x * cw, y * ch);
    }
  }
  ctx.globalAlpha = 1;
};

export const windowCells = (city: City): number[] => {
  const out: number[] = [];
  for (const b of city.bldgs) {
    if (!b.built || b.camp < 0) continue;
    const top = city.ground - b.h + pedRows(b) + 1;
    for (let y = top; y < top + city.colRows; y++) {
      for (let x = b.x0 + 2; x < b.x1; x += 2) out.push(y * city.cols + x);
    }
  }
  return out;
};
