
export type SubmissionStatus = "draft" | "submitted" | "under_review" | "completed";

export interface BossPhase extends StructuredField {
  phase: string;
}

export interface StructuredField {
  key: string;
  label: string;
  help?: string;
  hint?: string;
  placeholder?: string;
  minWords?: number;
}
export interface ExpectedResponse {
  entryPoint?: string;
  starter?: string;
  language?: string;
  timeoutMs?: number;
  minWords?: number;
  guidance?: string[];
  fields?: StructuredField[];
  phases?: BossPhase[];
}

export interface SummitRequirementCheck {
  have: number;
  need: number;
}
export interface SummitEligibility {
  met: boolean;
  questions: SummitRequirementCheck;
  modules: SummitRequirementCheck;
  disciplines: SummitRequirementCheck;
}

export interface SummitDeliverable {
  key: string;
  label: string;
  hint?: string;
  minWords?: number;
}
export interface SummitBrief {
  objective?: string;
  rules?: string[];
  deliverables?: SummitDeliverable[];
}

export interface SummitSubmission {
  id: string;
  user_id: string;
  summit_id: string;
  content: Record<string, string>;
  status: SubmissionStatus;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Summit {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  brief: SummitBrief;
  requirements: Record<string, number>;
  display_order: number;
  eligibility: SummitEligibility;
  submission: SummitSubmission | null;
}

export interface Profile {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string;
  avatar_url: string | null;
  bio: string;
  learning_language: string | null;
  tutorial_seen_at: string | null;
  policy_version: string | null;
  policy_accepted_at: string | null;
  birth_date: string | null;
  guardian_status: "not_required" | "pending" | "granted" | "declined" | null;
  guardian_email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Page<T> {
  rows: T[];
  total: number;
}

export interface Camp {
  slug: string; name: string; subtitle: string;
  altitude: number; required_challenges: number;
  challenges_remaining?: number;
}

export interface Altitude {
  challenges_completed: number;
  altitude: number;
  camp: Camp | null;
  next_camp: (Camp & { challenges_remaining: number }) | null;
  summit_altitude: number;
}

export interface Skill {
  id: string; name: string; slug: string;
  accent: string;
  mastery: number;
  xp: number; level: number;
  runs: number;
  challenges_completed: number;
}

export interface DayPoint { day: string; challenges: number; expeditions: number; bosses?: number }
export interface SkillPoint { day: string; gain: number; cumulative: number }

export interface RecordEntry {
  kind: "run" | "challenge" | "expedition" | "boss";
  tier?: string; accuracy?: number; passed?: boolean;
  at: string; title: string; slug: string;
  discipline: string | null; accent: string | null; module: string | null;
  is_correct?: boolean | null;
  seconds?: number | null;
  score?: number; max_score?: number; skill_delta?: number;
  damage?: number; max_damage?: number; defeated?: boolean;
}

export interface RecordData {
  altitude: Altitude;
  camps: Camp[];
  skills: Skill[];
  activity_series: DayPoint[];
  skill_series: SkillPoint[];
  recent: RecordEntry[];
  streak?: { current: number; longest: number; day: string | null };
  week?: { runs_passed: number; questions_right: number; bosses_fought: number };
}

export interface BossPhaseDef {
  key: string; phase: string; label: string; hint?: string; minWords?: number;
}

export interface Mission {
  id: string; slug: string; name: string; tagline: string; description: string;
  game_key: string;
  discipline_id: string;
  difficulty: string;
  duration_seconds: number;
  config: MissionConfig;
  display_order: number;
  rounds?: number | null;
  seconds_per_round?: number | null;
  engine?: string | null;
}

export interface MissionConfig {
  rounds?: Array<Record<string, unknown>>;
}

export interface RunResult {
  run_id: string;
  score: number; max_score: number; duration_seconds: number;
  accuracy: number;
  skill_delta: number;
  xp?: number;
  xp_full?: number;
  avg_seconds?: number;
  discipline: { id: string; name: string; mastery_before: number; mastery_after: number };
}

export interface ModuleChallenge {
  id: string; slug: string; title: string;
  difficulty: string; type: string; minutes: number | null;
  attempts: number;
  open: number;
}

export interface Expedition {
  id: string; slug: string; name: string;
  premise: string; skill: string; order: number;
  questions_total: number;
  required: number;
  completions: number;
  tiers_passed: string[];
  tier_open: string;
  state: "unexplored" | "available" | "current" | "completed" | "locked";
  unlocked: boolean;
  blocked_by: string | null;
  challenges: ModuleChallenge[];
}

export interface ModuleGame {
  id: string; slug: string; name: string; tagline: string;
  duration_seconds: number; difficulty: string;
  runs: number;
  best?: number;
  tier?: string;
  tier_label?: string;
  unlocked: boolean;
}

export interface ModuleBoss {
  id: string; slug: string; name: string; tagline: string;
  description: string;
  difficulty: string; minutes: number | null;
  estimated_minutes: number | null;
  cooldown_hours: number;
  phases: BossPhaseDef[];
  stages?: number;
  skills_tested: string[];
  times_completed: number;
  times_defeated?: number;
  in_progress?: boolean;
  expired?: boolean;
  unlocked: boolean;
  cooldown_seconds_left: number;
  state: "locked" | "available" | "cooldown" | "completed";
}

export interface RouteModule {
  id: string; slug: string; name: string; accent: string;
  order: number; description: string;
  expeditions: Expedition[];
  expeditions_total: number; expeditions_done: number;
  reps_total: number; reps_done: number;
  open_tier: string;
  open_tier_rank: number;
  tier_cleared: number;
  half_complete: boolean; complete: boolean;
  unlocked?: boolean;
  blocked_by_module?: string | null;
  game: ModuleGame | null;
  boss: ModuleBoss | null;
}

export interface RouteModules {
  altitude: Altitude;
  challenges_completed: number;
  lives: Lives;
  level: LevelState | null;
  qc_unlocked?: boolean;
  modules: RouteModule[];
  summit: {
    name: string; subtitle: string; altitude: number;
    required_challenges: number; reached: boolean; challenges_remaining: number;
  };
}

export interface Lives {
  lives: number; max: number;
  locked: boolean;
  locked_until: string | null;
  seconds_left: number;
  next_in?: number;
  regen_minutes?: number;
  full_at?: string | null;
}

export interface RunQuestion {
  id: string; slug: string; title: string; prompt: string; context: string;
  question_type: string; question_type_label: string;
  difficulty: string; estimated_minutes: number | null;
  expected_response: ExpectedResponse & {
    language?: string; starter?: string; goal?: string; minChars?: number;
    entryPoint?: string; timeoutMs?: number; bugType?: string; symptoms?: string;
    runtime?: { packages?: string[]; async?: boolean };
  };
  example_test?: string | null;
  options: Array<{ id: string; label: string }>;
}

export interface RunStart {
  session_id: string;
  tier: string;
  total: number;
  pass_accuracy: number;
  kind?: "code" | "mcq";
  seconds_per_question?: number | null;
  answers: Record<string, {
    correct?: boolean | null;
    attempts?: number;
    first_correct?: boolean | null;
    response?: unknown;
  }>;
  lives: Lives;
  questions: RunQuestion[];
}

export type Artefact =
  | { type: "note"; label: string; body: string }
  | { type: "log"; label: string; lines: string[] }
  | { type: "code"; label: string; lines: string[] }
  | { type: "timeline"; label: string; rows: Array<{ at: string; who: string; what: string }> }
  | { type: "table"; label: string; head: string[]; rows: string[][] };

export interface BossStage {
  id: string;
  order: number;
  kind: "pick" | "fix" | "order" | "write";
  title: string;
  brief: string;
  artefacts: Artefact[];
  options: string[];
  hp: number;
  min_words: number | null;
  frozen_until?: string | null;
  question: {
    id: string; title: string; prompt: string; spec: string | null;
    starter: string | null; exampleTest: string | null;
    runtime?: { packages?: string[]; async?: boolean };
    kind?: string | null;
  } | null;
}

export type MechanicKind = "none" | "flare" | "freeze" | "chain" | "fall" | "pull" | "race";

export interface MechanicState {
  kind: MechanicKind;
  opened?: Record<string, string>;
  frozen?: string[];
  pull?: number;
  limits?: Record<string, number>;
  deadline?: string | null;
  server_now?: string;
  froze?: string | null;
  late?: boolean;
  player_hp?: number;
  hit?: number;
  dealt?: number;
  current?: string | null;
  due?: Record<string, string>;
  chosen?: Record<string, string>;
  wave?: number | null;
  freeze_next?: boolean;
  answered?: number;
}

export interface Fragment { id: string; kind: BossStage["kind"]; hp: number; chosen: boolean; title?: string }

export interface BossStageStub { id: string; order: number; hp: number; hidden?: boolean }

export interface StageReveal {
  stage: BossStage | null;
  wave?: Fragment[] | null;
  open?: boolean;
  index: number | null;
  total: number;
  player_hp: number;
  dealt: number;
  max: number;
  fell: boolean;
  won: boolean;
  mechanic: MechanicState;
  server_now: string;
}

export interface BossEncounter {
  id: string; slug: string; name: string; tagline: string; description: string;
  difficulty: string; minutes: number | null; cooldown_hours: number;
  skills_tested: string[];
  attempt_id: string | null;
  responses: Record<string, { response: unknown; cleared: boolean; correct?: boolean; late?: boolean; at?: string; first_correct?: boolean | null }>;
  endless?: boolean;
  pool_size?: number;
  mechanic?: MechanicState | null;
  total_hp: number;
  win_damage?: number;
  stages: BossStageStub[];
  time_limit_seconds: number;
  started_at: string | null;
  deadline: string | null;
  server_now: string;
}

export interface StageVerdict {
  cleared: boolean;
  hp: number;
  graded: boolean;
  answer: string | null;
  solution?: string | null;
  final?: boolean;
  late?: boolean;
  mechanic?: MechanicState | null;
}

export interface MissionRound {
  id: string;
  runtime?: { packages?: string[]; async?: boolean };
  title: string;
  prompt: string;
  context?: string | null;
  options?: Array<{ id: string; label: string }> | null;
  spec?: string | null;
  starter?: string | null;
  entryPoint?: string | null;
  bugType?: string | null;
  exampleTest?: string | null;
  kind?: string | null;
  name?: string;
  value?: string;
  left?: string;
  right?: string;
  goal?: string;
}

export interface MissionStart {
  id: string; slug: string; name: string; tagline: string;
  description: string; difficulty: string;
  engine: "rapid" | "recall" | "fix" | "blank";
  goal: string;
  duration_seconds: number;
  seconds_per_round: number | null;
  discipline_id: string;
  draw_id?: string;
  rounds: MissionRound[];
}

export interface LevelState {
  level: number;
  total_xp: number;
  into_level: number;
  level_span: number;
}

export interface Review {
  correct_label?: string | null;
  solution?: string | null;
  rationale?: string | null;
  breach?: {
    state: "contained" | "armed"; xp: number;
    award?: { awarded: number; level?: number; levelled_up?: boolean } | null;
  } | null;
}

export interface AnswerResult {
  recorded: boolean;
  correct: boolean | null;
  attempts?: number;
  first_correct?: boolean | null;
  review?: Review | null;
  lives?: Lives;
}

export interface CodeVerdict {
  correct: boolean;
  passed: number;
  total: number;
  timedOut: boolean;
  crashed: boolean;
  failures: string[];
  attempts?: number;
  first_correct?: boolean | null;
  review?: Review | null;
  lives?: Lives;
  mechanic?: MechanicState | null;
}

export interface RunUnlock {
  kind: "game" | "boss";
  name: string;
  slug: string;
}

export interface RunResultSet {
  passed: boolean;
  accuracy: number;
  correct: number;
  scored: number;
  recovered?: number;
  total: number;
  pass_accuracy: number;
  tier: string;
  lives: Lives;

  expedition: string;
  completions: number;
  required: number;
  expedition_complete: boolean;
  module_complete: boolean;
  module_name: string;
  module_expeditions_done: number;
  module_expeditions_total: number;
  unlocked: RunUnlock[];
  xp?: { awarded: number; total_xp?: number; level?: number; levelled_up?: boolean };
  mission?: { state: string; xp: number; priority?: string } | null;
  next: { slug: string; name: string; skill: string } | null;
}

export interface TutorialStep { heading: string; body: string; example?: string }
export interface ExpeditionTutorial {
  intro?: string; steps?: TutorialStep[];
}
