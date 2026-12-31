/**
 * "Build a training day" from the exercise library: the athlete picks a weekday,
 * collects exercises and appends them to that day in their own active plan.
 * Existing exercises are never removed or reordered, so workout logs (keyed by
 * day/session/exercise index) keep pointing at the same exercise.
 */
import { supabase } from "@/integrations/supabase/client";
import { buildDayWithSessions, countDayExercises, dayOfWeekMatches, normalizeDaySessions } from "./planSessionUtils";

export const BUILD_DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type BuildDay = (typeof BUILD_DAYS)[number];

const EN_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const INTL_LOCALE: Record<string, string> = { no: "nb" };

export const MAX_SETS = 20;
export const MAX_REPS_LENGTH = 30;

/** Who may build a day: anyone signed in with a programme of their own — athletes and coaches, never parents. */
export function canBuildDay(viewer: { userId?: string | null; isParent?: boolean } | null | undefined): boolean {
  return Boolean(viewer?.userId) && !viewer?.isParent;
}

export function parseBuildDay(value: string | null | undefined): BuildDay | null {
  return (BUILD_DAYS as readonly string[]).includes(value ?? "") ? (value as BuildDay) : null;
}

/** Weekday name in the user's language, e.g. "tirsdag" (long) or "tir." (short). */
export function buildDayLabel(day: BuildDay, locale: string, width: "long" | "short" = "long"): string {
  const date = new Date(Date.UTC(2024, 0, 1 + BUILD_DAYS.indexOf(day))); // 1 Jan 2024 is a Monday
  return new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? locale, { weekday: width, timeZone: "UTC" }).format(date);
}

export function capitalize(text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text;
}

/** An exercise picked in the library, with the sets and reps the athlete chose. */
export interface DayItem {
  id: string;
  name: string;
  category: string;
  muscleGroups?: string[];
  sets: number;
  reps: string;
  tempo?: string;
  rest?: string;
  notes?: string;
  whyItMatters?: string;
  alternatives?: { name: string; reason: string }[];
}

export function cleanSets(value: unknown, fallback = 3): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, MAX_SETS);
}

export function cleanReps(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim().slice(0, MAX_REPS_LENGTH);
  return text || fallback;
}

/** The exercise shape the plan views already read (same as the in-plan exercise picker). */
export function toPlanExercise(item: DayItem) {
  return {
    name: item.name,
    category: item.category,
    muscleGroups: item.muscleGroups ?? [],
    sets: cleanSets(item.sets),
    reps: cleanReps(item.reps, "10"),
    tempo: item.tempo,
    rest: item.rest ?? "",
    coachingCue: item.notes ?? "",
    whyItMatters: item.whyItMatters ?? "",
    alternatives: item.alternatives ?? [],
  };
}

/** Index of the weekday in a stored weeklySchedule, or -1 when the plan has no such day. */
export function findDayIndex(schedule: any[], day: BuildDay): number {
  if (!Array.isArray(schedule)) return -1;
  const mon0 = BUILD_DAYS.indexOf(day);
  const numeric = schedule.findIndex((d) => typeof d?.day_of_week === "number" && d.day_of_week === mon0);
  if (numeric !== -1) return numeric;
  const hasNamed = schedule.some((d) => typeof d?.dayOfWeek === "string" && d.dayOfWeek.trim());
  if (hasNamed) return schedule.findIndex((d) => dayOfWeekMatches(d?.dayOfWeek, (mon0 + 1) % 7));
  return mon0 < schedule.length ? mon0 : -1; // legacy plans: Monday-first order
}

/** How many exercises the day already holds across all its sessions. */
export function countExistingExercises(planData: any, day: BuildDay): number {
  const schedule = planData?.weeklySchedule;
  const index = findDayIndex(schedule, day);
  return index === -1 ? 0 : countDayExercises(schedule[index]);
}

/** A week of rest days, used when the athlete has no active plan yet. */
export function emptyWeekPlan(planName: string) {
  return {
    planName,
    weeklySchedule: EN_DAYS.map((dayOfWeek) => ({ dayOfWeek, type: "rest", label: dayOfWeek, exercises: [] })),
  };
}

/**
 * Returns a copy of the plan with the exercises appended to the day's strength
 * session. A rest day becomes a strength day; a day with only other training
 * gets an extra strength session after the existing ones.
 */
export function appendExercisesToDay(planData: any, day: BuildDay, items: DayItem[], strengthLabel: string): any {
  const data = JSON.parse(JSON.stringify(planData ?? {}));
  if (!Array.isArray(data.weeklySchedule)) data.weeklySchedule = [];
  if (items.length === 0) return data;
  const schedule: any[] = data.weeklySchedule;
  const mon0 = BUILD_DAYS.indexOf(day);

  let index = findDayIndex(schedule, day);
  if (index === -1) {
    const named = schedule.length === 0 || schedule.some((d) => typeof d?.dayOfWeek === "string" && d.dayOfWeek.trim());
    if (named) {
      schedule.push({ dayOfWeek: EN_DAYS[mon0], type: "rest", label: EN_DAYS[mon0], exercises: [] });
      index = schedule.length - 1;
    } else {
      while (schedule.length <= mon0) schedule.push({ type: "rest", label: EN_DAYS[schedule.length], exercises: [] });
      index = mon0;
    }
  }

  const original = schedule[index];
  const sessions = normalizeDaySessions(original).map((s) => ({ ...s }));
  const additions = items.map(toPlanExercise);
  let target = sessions.findIndex((s) => s.type === "gym");
  let restructured = false;
  if (target === -1) {
    restructured = true;
    const rest = sessions.findIndex((s) => s.type === "rest");
    if (rest !== -1) {
      sessions[rest] = { type: "gym", label: strengthLabel, exercises: [] };
      target = rest;
    } else {
      sessions.push({ type: "gym", label: strengthLabel, exercises: [] });
      target = sessions.length - 1;
    }
  }
  sessions[target] = { ...sessions[target], exercises: [...(sessions[target].exercises ?? []), ...additions] };

  if (restructured) {
    const rebuilt = buildDayWithSessions(original.dayOfWeek, sessions);
    if (original.dayOfWeek === undefined) delete rebuilt.dayOfWeek;
    schedule[index] = { ...original, ...rebuilt };
  } else {
    schedule[index] = {
      ...original,
      sessions,
      exercises: sessions.length === 1 ? sessions[0].exercises : original.exercises,
    };
  }
  return data;
}

/**
 * Appends the exercises to the day in the athlete's own active plan, read fresh
 * right before the write. Creates a plan when the athlete has none.
 */
export async function saveDayExercises(input: {
  userId: string;
  day: BuildDay;
  items: DayItem[];
  strengthLabel: string;
  planName: string;
}): Promise<{ created: boolean }> {
  const { userId, day, items, strengthLabel, planName } = input;
  const { data: plans, error } = await supabase
    .from("training_plans")
    .select("id, plan_data")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw error;

  const active = plans?.[0];
  if (active) {
    const { data: updated, error: updateError } = await supabase
      .from("training_plans")
      .update({ plan_data: appendExercisesToDay(active.plan_data, day, items, strengthLabel) })
      .eq("id", active.id)
      .eq("user_id", userId)
      .select("id");
    if (updateError) throw updateError;
    if (!updated?.length) throw new Error("Plan was not updated");
    return { created: false };
  }

  const { error: insertError } = await supabase.from("training_plans").insert({
    user_id: userId,
    name: planName,
    plan_data: appendExercisesToDay(emptyWeekPlan(planName), day, items, strengthLabel),
    is_active: true,
  });
  if (insertError) throw insertError;
  return { created: true };
}
