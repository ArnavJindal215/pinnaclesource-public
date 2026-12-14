import { supabase } from "../lib/supabase";
import { PRIVACY_POLICY_VERSION } from "../legal/policy";
import {
  ExpeditionTutorial, Lives, Mission, RecordData, RouteModules, RunResult, RunResultSet,
  RunStart, Profile, AnswerResult, BossEncounter, CodeVerdict, MechanicState, MissionStart,
  StageReveal, StageVerdict, Summit
} from "./types";
import type { MissionOffer, MissionPriority } from "./missions";

export function readableError(error: unknown): string {
  if (!error) return "Something went wrong.";
  const e = error as { message?: string; code?: string; details?: string };
  const code = e.code ?? "";

  if (code === "PGRST301" || code === "42501") return "Your session has expired. Sign in again.";
  if (code === "P0002") return "We could not find that. It may have been moved or unpublished.";
  if (code === "23505") return "That has already been recorded.";
  if (code === "PGRST205") return "Something went wrong on our side. Please try again in a few minutes.";
  if (code === "22023" || code === "55000") return e.message ?? "That is not a valid submission.";

  if (e.message?.match(/failed to fetch|networkerror|load failed/i)) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return e.message || "Something went wrong.";
}

export class ApiError extends Error {
  readonly cause: unknown;
  readonly pgCode: string;
  constructor(cause: unknown) {
    super(readableError(cause));
    this.name = "ApiError";
    this.cause = cause;
    this.pgCode = (cause as { code?: string })?.code ?? "";
  }
}

let inFlight = 0;
const listeners = new Set<(n: number) => void>();

export function onPending(fn: (n: number) => void): () => void {
  listeners.add(fn);
  fn(inFlight);
  return () => { listeners.delete(fn); };
}

const settle = (delta: number) => {
  inFlight = Math.max(0, inFlight + delta);
  for (const fn of listeners) fn(inFlight);
};

export async function tracked<T>(work: Promise<T>): Promise<T> {
  settle(1);
  try { return await work; }
  finally { settle(-1); }
}

export type { Summit };

const PROFILE_COLUMNS =
  "id,full_name,username,email,avatar_url,bio,learning_language,tutorial_seen_at,policy_version,policy_accepted_at,birth_date,guardian_status,guardian_email,created_at,updated_at" as const;

const inflight = new Map<string, Promise<unknown>>();

function shared<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = inflight.get(key) as Promise<T> | undefined;
  if (hit) return hit;
  const next = load().finally(() => inflight.delete(key));
  inflight.set(key, next);
  return next;
}

export function getProfile(userId: string): Promise<Profile | null> {
  return shared(`profile:${userId}`, async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS)
      .eq("id", userId)
      .maybeSingle();
    if (error) throw new ApiError(error);
    return (data as Profile) ?? null;
  });
}

export async function deleteOwnAccount(): Promise<void> {
  const { error } = await supabase.rpc("delete_own_account");
  if (error) throw new ApiError(error);
}

export async function updateProfile(
  fields: {
    full_name?: string | null; username?: string | null;
    bio?: string; avatar_url?: string | null;
    learning_language?: string | null;
    tutorial_seen_at?: string | null;
  }
): Promise<Profile> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new ApiError({ code: "42501", message: "Not signed in" });

  const { data, error } = await supabase
    .from("profiles").update(fields).eq("id", auth.user.id)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw new ApiError(error);
  return data as Profile;
}

export async function acceptPrivacyPolicy(): Promise<Profile> {
  const { error } = await supabase.rpc("accept_privacy_policy", { p_version: PRIVACY_POLICY_VERSION });
  if (error) throw new ApiError(error);
  return reloadOwnProfile();
}

export async function reloadOwnProfile(): Promise<Profile> {
  const { data: auth } = await supabase.auth.getUser();
  const profile = auth.user ? await getProfile(auth.user.id) : null;
  if (!profile) throw new ApiError({ code: "PGRST116", message: "Your profile could not be loaded." });
  return profile;
}

export async function setBirthDate(birth: string): Promise<Profile> {
  const { error } = await supabase.rpc("set_birth_date", { p_birth: birth });
  if (error) throw new ApiError(error);
  return reloadOwnProfile();
}

export async function requestGuardianConsent(guardianEmail: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("guardian-consent", {
    body: { guardianEmail: guardianEmail.trim() },
  });
  if (error) {
    let message = "The request could not be sent. Please try again.";
    try {
      const context = (error as { context?: Response }).context;
      const body = context ? await context.json() : null;
      if (body?.error) message = body.error;
    } catch {  }
    throw new Error(message);
  }
  if (!(data as { sent?: boolean } | null)?.sent) throw new Error("The request could not be sent. Please try again.");
}

export type GuardianRequest = {
  status: "open" | "granted" | "declined" | "expired" | "invalid";
  child?: string;
  expires_at?: string;
};

export async function getGuardianRequest(token: string): Promise<GuardianRequest> {
  const { data, error } = await supabase.rpc("get_guardian_request", { p_token: token });
  if (error) throw new ApiError(error);
  return data as GuardianRequest;
}

export async function respondGuardianRequest(token: string, decision: "granted" | "declined"): Promise<string> {
  const { data, error } = await supabase.rpc("respond_guardian_request", { p_token: token, p_decision: decision });
  if (error) throw new ApiError(error);
  return (data as { status: string }).status;
}

export async function requestBirthDateChange(birthDate: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("birth-date-change", {
    body: { birthDate },
  });
  if (error) {
    let message = "The request could not be sent. Please try again.";
    try {
      const context = (error as { context?: Response }).context;
      const body = context ? await context.json() : null;
      if (body?.error) message = body.error;
    } catch {  }
    throw new Error(message);
  }
  if (!(data as { sent?: boolean } | null)?.sent) throw new Error("The request could not be sent. Please try again.");
}

export type BirthDateRequest = {
  new_birth_date: string;
  needs_guardian: boolean;
  confirmed: boolean;
  expired: boolean;
};

export async function getBirthDateRequest(token: string): Promise<BirthDateRequest> {
  const { data, error } = await supabase.rpc("get_birth_date_request", { p_token: token });
  if (error) throw new ApiError(error);
  return data as BirthDateRequest;
}

export async function confirmBirthDateChange(
  token: string,
): Promise<{ age: number; needs_guardian: boolean }> {
  const { data, error } = await supabase.rpc("confirm_birth_date_change", { p_token: token });
  if (error) throw new ApiError(error);
  return data as { age: number; needs_guardian: boolean };
}

export async function getRecord(): Promise<RecordData> {
  const { data, error } = await supabase.rpc("get_record");
  if (error) throw new ApiError(error);
  return data as RecordData;
}

export async function startBossAttempt(bossId: string): Promise<{
  attempt_id: string; responses: Record<string, string>; started_at: string;
  time_limit_seconds: number; deadline: string; server_now: string;
  mechanic?: MechanicState | null;
}> {
  const { data, error } = await supabase.rpc("start_boss_attempt", { p_boss_id: bossId });
  if (error) throw new ApiError(error);
  return data as never;
}

export async function revealBossDraw(attemptId: string): Promise<StageReveal> {
  const { data, error } = await supabase.rpc("reveal_boss_draw", { p_attempt_id: attemptId });
  if (error) throw new ApiError(error);
  return data as StageReveal;
}

export async function chooseBossDraw(attemptId: string, drawId: string): Promise<StageReveal> {
  const { data, error } = await supabase.rpc("choose_boss_draw", { p_attempt_id: attemptId, p_draw_id: drawId });
  if (error) throw new ApiError(error);
  return data as StageReveal;
}

export async function answerBossDraw(attemptId: string, drawId: string, choice: number): Promise<StageVerdict> {
  const { data, error } = await supabase.rpc("answer_boss_draw", { p_attempt_id: attemptId, p_draw_id: drawId, p_choice: choice });
  if (error) throw new ApiError(error);
  return data as StageVerdict;
}

export async function finishBossFight(attemptId: string) {
  const { data, error } = await supabase.rpc("finish_boss_fight", { p_attempt_id: attemptId });
  if (error) throw new ApiError(error);
  return data as {
    stages_cleared: number; stages_total: number; damage: number; max_damage: number; win_damage: number;
    defeated: boolean; fell: boolean; timed_out: boolean; player_hp: number; xp: number;
    time_taken_seconds: number; cooldown_until: string;
    mechanic?: { kind: string; frozen?: number; pull?: number; best_chain?: number } | null;
  };
}

export async function openBossStages(attemptId: string, stageIds: string[]): Promise<MechanicState> {
  const { data, error } = await supabase.rpc("open_boss_stages", {
    p_attempt_id: attemptId, p_stage_ids: stageIds,
  });
  if (error) throw new ApiError(error);
  return data as MechanicState;
}

export async function saveBossDraft(attemptId: string, responses: Record<string, string>) {
  const { error } = await supabase.rpc("save_boss_draft", {
    p_attempt_id: attemptId, p_responses: responses,
  });
  if (error) throw new ApiError(error);
}

export async function listMissions(): Promise<Mission[]> {
  const { data, error } = await supabase
    .from("expedition_missions")
    .select("id,slug,name,tagline,description,game_key,discipline_id,difficulty,duration_seconds,config,display_order,rounds,seconds_per_round,engine")
    .eq("is_published", true).order("display_order");
  if (error) throw new ApiError(error);
  return (data ?? []) as unknown as Mission[];
}

export async function completeRun(
  missionId: string, score: number, maxScore: number, seconds: number,
  detail: Record<string, unknown> = {}
): Promise<RunResult> {
  const { data, error } = await supabase.rpc("complete_expedition_run", {
    p_mission_id: missionId, p_score: score, p_max_score: maxScore,
    p_seconds: seconds, p_detail: detail,
  });
  if (error) throw new ApiError(error);
  return data as RunResult;
}

export async function getBossEncounter(slug: string): Promise<BossEncounter> {
  const { data, error } = await supabase.rpc("get_boss_encounter", { p_slug: slug });
  if (error) throw new ApiError(error);
  return data as BossEncounter;
}

export async function startMission(slug: string): Promise<MissionStart> {
  const { data, error } = await supabase.rpc("start_mission", { p_slug: slug });
  if (error) throw new ApiError(error);
  return data as MissionStart;
}

export async function checkOption(
  questionId: string, optionId: string | null
): Promise<{ correct: boolean; answer: string }> {
  const { data, error } = await supabase.rpc("check_option", {
    p_question_id: questionId, p_option_id: optionId,
  });
  if (error) throw new ApiError(error);
  return data as { correct: boolean; answer: string };
}

export async function checkBlank(questionId: string, text: string): Promise<{ correct: boolean; closed: boolean }> {
  const { data, error } = await supabase.rpc("check_blank", { p_question_id: questionId, p_text: text });
  if (error) throw new ApiError(error);
  return data as { correct: boolean; closed: boolean };
}

export async function revealBlank(questionId: string): Promise<{ correct: boolean; answer: string }> {
  const { data, error } = await supabase.rpc("reveal_blank", { p_question_id: questionId });
  if (error) throw new ApiError(error);
  return data as { correct: boolean; answer: string };
}

export async function listRuns(limit = 20): Promise<Array<{
  id: string; mission_id: string; score: number; max_score: number;
  duration_seconds: number; skill_delta: number; completed_at: string;
}>> {
  const { data, error } = await supabase
    .from("expedition_runs")
    .select("id,mission_id,score,max_score,duration_seconds,skill_delta,completed_at")
    .order("completed_at", { ascending: false }).limit(limit);
  if (error) throw new ApiError(error);
  return (data ?? []) as never;
}

export function getRoute(): Promise<RouteModules> {
  return shared("route", async () => {
    const { data, error } = await supabase.rpc("get_route");
    if (error) throw new ApiError(error);
    return data as RouteModules;
  });
}

export async function getLives(): Promise<Lives> {
  const { data, error } = await supabase.rpc("get_lives");
  if (error) throw new ApiError(error);
  return data as Lives;
}

export async function startRun(moduleId: string, tier?: string): Promise<RunStart> {
  const { data, error } = await supabase.rpc("start_run", {
    p_module_id: moduleId, p_tier: tier ?? null,
  });
  if (error) throw new ApiError(error);
  return data as RunStart;
}

export async function answerInRun(
  sessionId: string, questionId: string, response: Record<string, unknown>
): Promise<AnswerResult> {
  const { data, error } = await supabase.rpc("answer_in_run", {
    p_session_id: sessionId, p_question_id: questionId, p_response: response,
  });
  if (error) throw new ApiError(error);
  return data as never;
}

export interface CheckIn {
  event: "started" | "continued" | "frozen" | "reset" | "same_day";
  current: number;
  longest: number;
  previous?: number;
}

export async function checkIn(): Promise<CheckIn> {
  const { data, error } = await supabase.rpc("check_in", {
    p_tz_offset_minutes: -new Date().getTimezoneOffset(),
  });
  if (error) throw new ApiError(error);
  return data as CheckIn;
}

export interface MissionClaim {
  state: "offered" | "active" | "won" | "lost" | "declined";
  xp: number;
  priority?: MissionPriority;
  award?: { awarded: number; total_xp?: number; level?: number; levelled_up?: boolean } | null;
}

export async function offerRunMission(sessionId: string): Promise<MissionOffer> {
  const { data, error } = await supabase.rpc("offer_run_mission", { p_session_id: sessionId });
  if (error) throw new ApiError(error);
  return data as MissionOffer;
}

export async function acceptRunMission(missionId: string): Promise<{ id: string; state: string; started_at: string }> {
  const { data, error } = await supabase.rpc("accept_run_mission", { p_mission_id: missionId });
  if (error) throw new ApiError(error);
  return data as { id: string; state: string; started_at: string };
}

export async function declineRunMission(missionId: string): Promise<void> {
  const { error } = await supabase.rpc("decline_run_mission", { p_mission_id: missionId });
  if (error) throw new ApiError(error);
}

export async function getRunMission(sessionId: string): Promise<(MissionOffer & { question_ids: string[] }) | null> {
  const { data, error } = await supabase
    .from("run_missions")
    .select("id,kind,priority,need,seconds,reward,penalty,state,started_at,question_ids")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (error) throw new ApiError(error);
  return (data ?? null) as unknown as (MissionOffer & { question_ids: string[] }) | null;
}

export async function claimMission(missionId: string): Promise<MissionClaim> {
  const { data, error } = await supabase.rpc("claim_run_mission", { p_mission_id: missionId });
  if (error) throw new ApiError(error);
  return data as MissionClaim;
}

export async function rollBreach(
  sessionId: string, questionId: string,
): Promise<{ armed: boolean; id?: string | null }> {
  const { data, error } = await supabase.rpc("roll_breach", {
    p_session_id: sessionId, p_question_id: questionId,
  });
  if (error) throw new ApiError(error);
  return data as { armed: boolean; id?: string | null };
}

export async function abandonBreach(breachId: string): Promise<void> {
  const { error } = await supabase.rpc("abandon_breach", { p_breach_id: breachId });
  if (error) throw new ApiError(error);
}

const JUDGE_URL = (process.env.REACT_APP_JUDGE_URL ?? "").replace(/\/+$/, "");

export async function submitCode(
  sessionId: string, questionId: string, code: string
): Promise<CodeVerdict> {
  if (!JUDGE_URL) {
    throw new ApiError({
      message: "Code checking is offline right now. Please try again later.",
    });
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new ApiError({ message: "You are signed out." });

  let res: Response;
  try {
    res = await fetch(`${JUDGE_URL}/grade`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ sessionId, questionId, code }),
    });
  } catch {
    throw new ApiError({ message: "The judge could not be reached." });
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError({ message: body?.error ?? "We couldn't check your code. Try again." });
  }
  return body as CodeVerdict;
}

export async function finishRun(sessionId: string): Promise<RunResultSet> {
  const { data, error } = await supabase.rpc("finish_run", { p_session_id: sessionId });
  if (error) throw new ApiError(error);
  return data as RunResultSet;
}

export async function getTutorial(moduleSlug: string): Promise<{
  id: string; name: string; tutorial: ExpeditionTutorial; accent: string;
  first_visit: boolean;
  tier_open: string | null;
}> {
  const { data, error } = await supabase.rpc("expedition_intro", { p_slug: moduleSlug });
  if (error) throw new ApiError(error);
  if (!data) throw new ApiError({ code: "P0002", message: "Expedition not found" });
  return data as never;
}
