import { FigureId } from "./arenas/figures";

export type Mark = "blank" | "recall" | "forge" | "predict" | "heal" | "judge";
export type Guide = { god: string; figure: FigureId; verb: string; mark: Mark };

export const GUIDES: Record<string, Guide> = {
  "warm-up":        { god: "Hermes", figure: "hermes", verb: "Make it print", mark: "blank" },
  "trace-the-loop": { god: "Artemis", figure: "artemis", verb: "Remember", mark: "recall" },
  "text-rush":      { god: "Hephaestus", figure: "hephaestus", verb: "Forge", mark: "forge" },
  "key-lookup":     { god: "Hecate", figure: "hecate", verb: "Predict", mark: "predict" },
  "array-drill":    { god: "Asclepius", figure: "asclepius", verb: "Heal", mark: "heal" },
  "cost-call":      { god: "Athena", figure: "athena", verb: "Judge", mark: "judge" },
};

const ORDER: FigureId[] = ["hermes", "artemis", "hephaestus", "hecate", "asclepius", "athena"];

export const guideFor = (slug: string, name: string, i = 0): Guide =>
  GUIDES[slug] ?? { god: name, figure: ORDER[i % ORDER.length], verb: "Play", mark: "predict" };
