import { Camp, SummitState, SummitMilestone, Expedition, ExpeditionRequirement } from "../types/summit";

export const CAMPS: Camp[] = [
  {
    id: "base-camp",
    name: "The Foothills",
    altitude: 0,
    description: "Where every climb up Olympus begins.",
    xpRequired: 0,
    color: "#22C55E",
  },
  {
    id: "forest-line",
    name: "The Sacred Grove",
    altitude: 900,
    description: "Olive trees and laurel, and the path starts getting steep.",
    xpRequired: 400,
    color: "#4ADE80",
  },
  {
    id: "alpine-ridge",
    name: "Titans' Ridge",
    altitude: 1800,
    description: "Bare rock where the Titans fell. The summit comes into view.",
    xpRequired: 1400,
    color: "#5E6CFF",
  },
  {
    id: "snow-peak",
    name: "The Cloud Gates",
    altitude: 2900,
    description: "The gates of the gods, up in the clouds. You're nearly at the top.",
    xpRequired: 3200,
    color: "#60A5FA",
  },
  {
    id: "the-summit",
    name: "Hall of the Gods",
    altitude: 4100,
    description: "The top of Olympus. You made it.",
    xpRequired: 7000,
    color: "#F8C146",
  },
];

export const SUMMIT_ALTITUDE = 4100;

export type { Camp, SummitState, SummitMilestone, Expedition, ExpeditionRequirement };