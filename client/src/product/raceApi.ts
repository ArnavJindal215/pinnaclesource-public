import { supabase } from "../lib/supabase";
import { ApiError } from "./api";

export interface RaceQuestion {
  id: string; title: string; prompt: string; context: string;
  expected_response: {
    starter?: string; language?: string; timeoutMs?: number;
    runtime?: { async?: boolean; packages?: string[] }; entryPoint?: string;
  };
  example_test: string | null;
  boss_script?: string | null;
}

export interface Race {
  race_id: string; attempt_id: string; state: "racing" | "won" | "lost";
  question: RaceQuestion;
  boss_seconds: number; frozen_seconds: number;
  freeze_state: "idle" | "active";
  frozen_at: string | null; freeze_started_at: string | null;
  spins?: number; freezes?: number; next_spin_at?: string;
  started_at: string; server_now: string; boss_done_at: string;
}

export interface RaceFinish {
  stages_cleared: number; stages_total: number; damage: number; max_damage: number;
  defeated: boolean; win_damage: number; xp: number; timed_out: boolean;
  time_taken_seconds: number; cooldown_until: string;
  award?: { level?: number; levelled_up?: boolean } | null;
}

export type RaceTier = "easy" | "medium" | "hard" | "expert" | "master";

export const RACE_TIERS: Array<{ key: RaceTier; label: string; seconds: number; xp: number }> = [
  { key: "easy", label: "Easy", seconds: 360, xp: 200 },
  { key: "medium", label: "Medium", seconds: 420, xp: 260 },
  { key: "hard", label: "Hard", seconds: 540, xp: 330 },
  { key: "expert", label: "Expert", seconds: 450, xp: 410 },
  { key: "master", label: "Master", seconds: 390, xp: 500 },
];

export async function startBossRace(attemptId: string, tier: RaceTier): Promise<Race> {
  const { data, error } = await supabase.rpc("start_boss_race", { p_attempt_id: attemptId, p_tier: tier });
  if (error) throw new ApiError(error);
  return data as Race;
}

export interface Spin {
  landed: boolean; question: RaceQuestion | null;
  seconds: number; started_at: string; server_now: string; next_spin_at: string;
}

export async function spinRaceRoulette(attemptId: string): Promise<Spin> {
  const { data, error } = await supabase.rpc("spin_race_roulette", { p_attempt_id: attemptId });
  if (error) throw new ApiError(error);
  return data as Spin;
}

export async function finishBossRace(attemptId: string): Promise<RaceFinish> {
  const { data, error } = await supabase.rpc("finish_boss_race", { p_attempt_id: attemptId });
  if (error) throw new ApiError(error);
  return data as RaceFinish;
}
