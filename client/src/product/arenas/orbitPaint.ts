import { FigureId } from "./figures";

export type ThreatEl = "fire" | "ice" | "storm" | "stone" | "void" | "code";

export const FIGURE_OF: Record<ThreatEl, FigureId> = {
  fire: "chimera", ice: "medusa", storm: "cyclops", stone: "typhon", void: "kronos", code: "hades",
};
