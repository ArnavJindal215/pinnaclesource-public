import React from "react";
import { MissionStart } from "../types";
import { GameProps } from "./kit";
import { Hermes } from "./hermes";
import { Hecate } from "./hecate";
import { Athena } from "./athena";
import { Artemis } from "./artemis";
import { Asclepius, Hephaestus } from "./forge";
import "./arenas.css";

export type { GameProps, GameResult } from "./kit";

const BY_SLUG: Record<string, [string, React.FC<GameProps>]> = {
  "warm-up": ["blank", Hermes],
  "trace-the-loop": ["recall", Artemis],
  "text-rush": ["fix", Hephaestus],
  "key-lookup": ["rapid", Hecate],
  "array-drill": ["fix", Asclepius],
  "cost-call": ["rapid", Athena],
};

const BY_ENGINE: Record<string, React.FC<GameProps>> = {
  blank: Hermes,
  recall: Artemis,
  rapid: Hecate,
  fix: Hephaestus,
};

export const arenaFor = (m: Pick<MissionStart, "slug" | "engine">): React.FC<GameProps> | undefined => {
  const own = BY_SLUG[m.slug];
  return own && own[0] === m.engine ? own[1] : BY_ENGINE[m.engine];
};
