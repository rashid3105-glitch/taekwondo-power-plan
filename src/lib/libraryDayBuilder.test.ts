import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ active: null as any, updated: null as any, inserted: null as any, failUpdate: false }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: db.active ? [db.active] : [], error: null }) }) }) }) }),
      update: (row: any) => ({
        eq: () => ({ eq: () => ({ select: async () => {
          if (db.failUpdate) return { data: [], error: null };
          db.updated = row;
          return { data: [{ id: db.active.id }], error: null };
        } }) }),
      }),
      insert: async (row: any) => { db.inserted = row; return { error: null }; },
    }),
  },
}));

import translations, { type Locale } from "@/i18n/translations";
import { normalizeDaySessions } from "./planSessionUtils";
import {
  BUILD_DAYS, appendExercisesToDay, buildDayLabel, cleanReps, cleanSets, countExistingExercises,
  emptyWeekPlan, findDayIndex, parseBuildDay, saveDayExercises, type DayItem,
} from "./libraryDayBuilder";

const squat: DayItem = { id: "normal-squat", name: "Squat", category: "strength", sets: 3, reps: "10-15", rest: "60s", notes: "Heels down" };
const raise: DayItem = { id: "db-front-raise", name: "Front raise", category: "strength", sets: 4, reps: "8", rest: "45s" };
const names = (session: any) => (session.exercises ?? []).map((e: any) => e.name);

const plan = () => ({
  planName: "Plan",
  weeklySchedule: [
    { dayOfWeek: "Mandag", type: "tkd", label: "Taekwondo", exercises: [{ name: "Kicks" }] },
    { dayOfWeek: "Tirsdag", type: "gym", label: "Styrke", focus: "Ben", exercises: [{ name: "Back Squat" }, { name: "Hip Thrust" }] },
    { dayOfWeek: "Onsdag", type: "rest", label: "Hvile" },
    { dayOfWeek: "Torsdag", type: "gym", label: "TKD + Styrke", sessions: [
      { type: "tkd", label: "TKD", exercises: [{ name: "Sparring" }] },
      { type: "gym", label: "Styrke", exercises: [{ name: "Pull-Up" }] },
    ] },
  ],
});

beforeEach(() => Object.assign(db, { active: null, updated: null, inserted: null, failUpdate: false }));

describe("appendExercisesToDay", () => {
  it("adds the new exercises after the existing ones and removes nothing", () => {
    const before = plan();
    const after = appendExercisesToDay(before, "tue", [squat, raise], "Styrke");
    expect(names(normalizeDaySessions(after.weeklySchedule[1])[0])).toEqual(["Back Squat", "Hip Thrust", "Squat", "Front raise"]);
    expect(after.weeklySchedule[1].exercises.map((e: any) => e.name)).toEqual(["Back Squat", "Hip Thrust", "Squat", "Front raise"]);
    expect(after.weeklySchedule[1]).toMatchObject({ dayOfWeek: "Tirsdag", type: "gym", label: "Styrke", focus: "Ben" });
    expect(before.weeklySchedule[1].exercises).toHaveLength(2); // input is not mutated
    expect(after.weeklySchedule[0]).toEqual(before.weeklySchedule[0]);
  });

  it("stores the chosen sets and reps and the library notes as coaching cue", () => {
    const after = appendExercisesToDay(plan(), "tue", [{ ...squat, sets: 5, reps: "6" }], "Styrke");
    expect(after.weeklySchedule[1].exercises[2]).toMatchObject({ name: "Squat", sets: 5, reps: "6", rest: "60s", coachingCue: "Heels down", category: "strength" });
  });

  it("turns a rest day into a strength day", () => {
    const after = appendExercisesToDay(plan(), "wed", [squat], "Styrke");
    expect(after.weeklySchedule[2]).toMatchObject({ dayOfWeek: "Onsdag", type: "gym", label: "Styrke" });
    expect(names(normalizeDaySessions(after.weeklySchedule[2])[0])).toEqual(["Squat"]);
  });

  it("keeps a taekwondo session untouched and adds a strength session after it", () => {
    const after = appendExercisesToDay(plan(), "mon", [squat], "Styrke");
    const sessions = normalizeDaySessions(after.weeklySchedule[0]);
    expect(sessions.map((s) => s.type)).toEqual(["tkd", "gym"]);
    expect(names(sessions[0])).toEqual(["Kicks"]);
    expect(names(sessions[1])).toEqual(["Squat"]);
  });

  it("appends to the strength session of a day with several sessions", () => {
    const after = appendExercisesToDay(plan(), "thu", [squat], "Styrke");
    const sessions = normalizeDaySessions(after.weeklySchedule[3]);
    expect(names(sessions[0])).toEqual(["Sparring"]);
    expect(names(sessions[1])).toEqual(["Pull-Up", "Squat"]);
    expect(after.weeklySchedule[3].label).toBe("TKD + Styrke");
  });

  it("adds a missing weekday at the end so earlier days keep their position", () => {
    const after = appendExercisesToDay(plan(), "sat", [squat], "Strength");
    expect(after.weeklySchedule).toHaveLength(5);
    expect(after.weeklySchedule[4]).toMatchObject({ dayOfWeek: "Saturday", type: "gym" });
    expect(findDayIndex(after.weeklySchedule, "sat")).toBe(4);
  });

  it("builds on an empty week when there is no plan", () => {
    const after = appendExercisesToDay(emptyWeekPlan("Mit eget program"), "sun", [squat, raise], "Styrke");
    expect(after.weeklySchedule).toHaveLength(7);
    expect(countExistingExercises(after, "sun")).toBe(2);
    expect(BUILD_DAYS.filter((d) => d !== "sun").every((d) => countExistingExercises(after, d) === 0)).toBe(true);
  });
});

describe("day lookup and input cleaning", () => {
  it("finds days stored in Danish or English and counts what is already there", () => {
    expect(findDayIndex(plan().weeklySchedule, "tue")).toBe(1);
    expect(findDayIndex([{ dayOfWeek: "Monday" }, { dayOfWeek: "Tuesday" }], "tue")).toBe(1);
    expect(countExistingExercises(plan(), "tue")).toBe(2);
    expect(countExistingExercises(plan(), "thu")).toBe(2);
    expect(countExistingExercises(null, "tue")).toBe(0);
  });

  it("accepts only real weekdays from the address", () => {
    expect(parseBuildDay("tue")).toBe("tue");
    for (const bad of [null, "", "tuesday", "8"]) expect(parseBuildDay(bad)).toBeNull();
  });

  it("keeps sets between 1 and 20 and never stores empty reps", () => {
    expect([cleanSets(0), cleanSets(""), cleanSets(4.4), cleanSets(99)]).toEqual([3, 3, 4, 20]);
    expect(cleanReps("  ", "10")).toBe("10");
    expect(cleanReps("8-10", "10")).toBe("8-10");
  });

  it("names the weekday in the selected language", () => {
    expect(buildDayLabel("tue", "da")).toBe("tirsdag");
    expect(buildDayLabel("tue", "en")).toBe("Tuesday");
    expect(buildDayLabel("tue", "no")).toBe("tirsdag");
    expect(buildDayLabel("sun", "de")).toBe("Sonntag");
  });
});

describe("saveDayExercises", () => {
  const input = { userId: "u1", day: "tue" as const, items: [squat], strengthLabel: "Styrke", planName: "Mit eget program" };

  it("updates the active plan by appending", async () => {
    db.active = { id: "p1", plan_data: plan() };
    await expect(saveDayExercises(input)).resolves.toEqual({ created: false });
    expect(db.inserted).toBeNull();
    expect(db.updated.plan_data.weeklySchedule[1].exercises.map((e: any) => e.name)).toEqual(["Back Squat", "Hip Thrust", "Squat"]);
  });

  it("creates an active plan when the athlete has none", async () => {
    await expect(saveDayExercises(input)).resolves.toEqual({ created: true });
    expect(db.inserted).toMatchObject({ user_id: "u1", name: "Mit eget program", is_active: true });
    expect(countExistingExercises(db.inserted.plan_data, "tue")).toBe(1);
  });

  it("fails loudly when the plan row was not updated", async () => {
    db.active = { id: "p1", plan_data: plan() };
    db.failUpdate = true;
    await expect(saveDayExercises(input)).rejects.toThrow();
  });
});

describe("texts", () => {
  const keys = ["libDayBuildTitle", "libDayBuildHint", "libDayExisting", "libDayAdd", "libDayAdded", "libDaySelected", "libDayReview", "libDaySave", "libDaySaved", "libDaySaveFailed", "libDayAppendNote", "libDaySets", "libDayReps", "libDayMoveUp", "libDayMoveDown", "libDayOpenPlan", "libDayPlanName", "changelogLibDay", "helpLibDaySteps", "libDayCoachNote", "changelogLibDayCoach"];
  it.each<Locale>(["da", "en", "sv", "de", "ar", "no", "es"])("has every text in %s with the same placeholders as English", (locale) => {
    for (const key of keys) {
      const text = (translations as any)[locale][key] as string;
      expect(text, `${locale}.${key}`).toBeTruthy();
      const slots = (value: string) => (value.match(/\{\w+\}/g) ?? []).sort();
      expect(slots(text), `${locale}.${key}`).toEqual(slots((translations as any).en[key]));
      expect(text).not.toMatch(/\bAI\b/);
    }
  });
});

describe("who may build a day", () => {
  it("lets athletes and coaches build in their own programme, but not parents or signed-out visitors", async () => {
    const { canBuildDay } = await import("./libraryDayBuilder");
    expect(canBuildDay({ userId: "athlete", isParent: false })).toBe(true);
    expect(canBuildDay({ userId: "coach", isParent: false })).toBe(true);
    expect(canBuildDay({ userId: "parent", isParent: true })).toBe(false);
    expect(canBuildDay(null)).toBe(false);
  });
});
