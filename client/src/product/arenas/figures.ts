export type FigureId =
  | "hermes" | "artemis" | "hephaestus" | "hecate" | "asclepius" | "athena"
  | "chimera" | "medusa" | "cyclops" | "typhon" | "kronos" | "hades";

export const FIGURES: Record<FigureId, { aspect: number; eyes?: number[][] }> = {
  hermes:     { aspect: 110 / 240 },
  artemis:    { aspect: 160 / 240 },
  hephaestus: { aspect: 120 / 240 },
  hecate:     { aspect: 91 / 240 },
  asclepius:  { aspect: 107 / 240 },
  athena:     { aspect: 151 / 240 },
  chimera:    { aspect: 356 / 240, eyes: [[0.905, 0.27, 0.007]] },
  medusa:     { aspect: 185 / 240, eyes: [[0.46, 0.535, 0.016], [0.625, 0.53, 0.016]] },
  cyclops:    { aspect: 138 / 240, eyes: [[0.73, 0.105, 0.026]] },
  typhon:     { aspect: 400 / 240, eyes: [[0.42, 0.163, 0.009]] },
  kronos:     { aspect: 231 / 240, eyes: [[0.234, 0.135, 0.014], [0.326, 0.133, 0.014]] },
  hades:      { aspect: 128 / 240, eyes: [[0.46, 0.12, 0.014], [0.53, 0.12, 0.014]] },
};

type Src = { w: number; h: number; lum: Float32Array; a: Float32Array };
const srcs = new Map<FigureId, Src>();
const loading = new Map<FigureId, Promise<Src | null>>();

const figureUrl = (id: FigureId) => `${process.env.PUBLIC_URL ?? ""}/figures/${id}.png`;

export const loadFigure = (id: FigureId): Promise<Src | null> => {
  const have = srcs.get(id);
  if (have) return Promise.resolve(have);
  let p = loading.get(id);
  if (!p) {
    p = new Promise<Src | null>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const cv = document.createElement("canvas");
        cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const c = cv.getContext("2d", { willReadFrequently: true });
        if (!c) { resolve(null); return; }
        c.drawImage(img, 0, 0);
        const d = c.getImageData(0, 0, cv.width, cv.height).data;
        const n = cv.width * cv.height, lum = new Float32Array(n), a = new Float32Array(n);
        for (let i = 0; i < n; i++) { a[i] = d[i * 4 + 3] / 255; lum[i] = d[i * 4] / 255; }
        const s = { w: cv.width, h: cv.height, lum, a };
        srcs.set(id, s);
        resolve(s);
      };
      img.onerror = () => resolve(null);
      img.src = figureUrl(id);
    });
    loading.set(id, p);
  }
  return p;
};
