import { CampId as DbCampId, DifficultyLevel } from "./database";

export type CampId = DbCampId;

export interface Camp {
  id: CampId;
  name: string;
  altitude: number;
  description: string;
  xpRequired: number;
  color: string;
}

export interface SummitState {
  altitude: number;
  currentCamp: Camp;
  nextCamp: Camp | null;
  distanceToNext: number;
  mountainProgress: number;
  campProgress: number;
  summitReached: boolean;
  totalXP: number;
}

export interface SummitMilestone {
  camp: Camp;
  reached: boolean;
  isNext: boolean;
}

export interface ExpeditionRequirement {
  camp: CampId;
  mastery?: Partial<Record<string, number>>;
  altitude?: number;
}

export interface ExpeditionStage {
  id: string;
  expeditionId: string;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  requiredDisciplines: string[];
  requiredMastery: Record<string, number>;
  xpReward: number;
  sortOrder: number;
  completed: boolean;
  completedAt: string | null;
  xpEarned: number;
}

export interface ExpeditionProgress {
  expeditionId: string;
  completed: boolean;
  completedAt: string | null;
  currentStageId: string | null;
  startedAt: string | null;
  lastActivityAt: string | null;
  xpEarned: number;
}

export interface Expedition {
  id: string;
  title: string;
  description: string;
  camp: CampId;
  requirements: ExpeditionRequirement;
  locked: boolean;
  reason: string;
  completed: boolean;
  progress: ExpeditionProgress | null;
  stages: ExpeditionStage[];
}