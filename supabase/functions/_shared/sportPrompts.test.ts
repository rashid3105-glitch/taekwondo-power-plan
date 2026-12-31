import { describe, expect, it, vi } from "vitest";
import golden from "./__fixtures__/taekwondoPrompts.json";
import { INPUTS } from "./__fixtures__/promptInputs.ts";
import { buildSportContext, levelForSport, sportWording, type SportContext } from "./sportContext.ts";
import { getSportProfile } from "./sportProfiles.ts";
import { resolveAthleteSport, resolveAuthorizedAthleteId, resolveClubSportForCaller } from "./athleteSport.ts";
import { buildMentalPrompts } from "../generate-mental-advice/prompts.ts";
import { buildCoachMentalPrompts } from "../generate-coach-mental-advice/prompts.ts";
import { buildReflectionPrompts } from "../generate-competition-reflection/prompts.ts";
import { buildAdultSystemPrompt, buildMinorSystemPrompt, buildNutritionUserPrompt, nutritionGoalsForSport } from "../generate-nutrition-plan/prompts.ts";
import { buildCompetitionPlanPrompt, sanitizeMatchPrepPlan, usesWeightClasses } from "../generate-competition-plan/planLogic.ts";
import { buildRehabPrompts } from "../generate-rehab-plan/prompts.ts";
import { buildWeeklySummaryPrompts } from "../generate-weekly-athlete-summary/prompts.ts";
import { buildMonthlyReportPrompts } from "../generate-monthly-report/prompts.ts";
import { buildAssistantSystemPrompt } from "../ai-assistant-chat/prompts.ts";
import { buildTestBatterySystemPrompt } from "../suggest-test-battery/prompts.ts";
import { buildSystemPrompt as buildSupplementPrompt } from "../supplement-check/prompts.ts";

const I = INPUTS as any;
const G = golden as Record<string, string>;

/** Every prompt a sport context can produce, keyed like the golden file. */
function renderAll(ctx: SportContext, discipline: string): Record<string, string> {
  const profile = { ...I.profile, discipline };
  const mental = buildMentalPrompts(ctx, { lang: I.lang, profile, scores: I.scores, totalScore: I.totalScore, safeAnswersText: I.safeAnswersText });
  const coach = buildCoachMentalPrompts(ctx, { lang: I.lang, profile: I.profile, scores: I.scores, totalScore: I.totalScore, safeAnswersText: I.safeAnswersText });
  const reflection = buildReflectionPrompts(ctx, { lang: I.lang, profile, competition: I.competition, ratingsText: I.ratingsText, reflectionsText: I.reflectionsText, baselineText: I.baselineText });
  const nutrition = (isMinor: boolean) => buildNutritionUserPrompt(ctx, {
    isMinor, lang: I.lang, profile, safeBelt: I.safeBelt, safeExperience: I.safeExperience, safeInjuryBlock: I.safeInjuryBlock,
    goalsText: I.goalsText, custom_calories: I.custom_calories, wantsWeightLoss: I.wantsWeightLoss,
  });
  const rehab = buildRehabPrompts(ctx, { lang: I.lang, profile, safeInjury: I.safeInjury });
  const weekly = buildWeeklySummaryPrompts(ctx, { lang: I.lang, athlete: I.athlete, week: I.week, diaryText: I.diaryText, readinessText: I.readinessText, workoutText: I.workoutText });
  const monthly = buildMonthlyReportPrompts(ctx, { langName: I.langName, metrics: I.metrics });
  return {
    [`mental.system.${discipline}`]: mental.systemPrompt,
    [`mental.user.${discipline}`]: mental.userPrompt,
    [`reflection.system.${discipline}`]: reflection.systemPrompt,
    [`reflection.user.${discipline}`]: reflection.userPrompt,
    [`rehab.user.${discipline}`]: rehab.userPrompt,
    [`nutrition.user.${discipline}.minor`]: nutrition(true),
    [`nutrition.user.${discipline}.adult`]: nutrition(false),
    [`competitionPlan.prompt.${discipline}`]: buildCompetitionPlanPrompt(ctx, {
      prof: { ...I.prof, discipline }, comp: I.competition, currentKg: I.currentKg, targetKg: I.targetKg, daysToEvent: I.daysToEvent, langName: I.langName,
    }),
    "rehab.system": rehab.systemPrompt,
    "nutrition.system.minor": buildMinorSystemPrompt(I.lang),
    "nutrition.system.adult": buildAdultSystemPrompt(I.lang),
    "coachMental.system": coach.systemPrompt,
    "coachMental.user": coach.userPrompt,
    "weekly.system": weekly.systemPrompt,
    "weekly.user": weekly.userPrompt,
    "monthly.system": monthly.systemPrompt,
    "monthly.user": monthly.userPrompt,
    "assistant.system": buildAssistantSystemPrompt(ctx),
    "testBattery.system": buildTestBatterySystemPrompt(ctx, I.desired),
    "supplement.system.under13": buildSupplementPrompt("under13", ctx),
    "supplement.system.13_17": buildSupplementPrompt("13_17", ctx),
    "supplement.system.adult": buildSupplementPrompt("18plus", ctx),
  };
}

describe("taekwondo prompts are unchanged", () => {
  it("renders every prompt word for word as before the functions became sport-aware", () => {
    const rendered = {
      ...renderAll(buildSportContext("taekwondo", "sparring", "3rd kup"), "sparring"),
      ...renderAll(buildSportContext("taekwondo", "poomsae", "3rd kup"), "poomsae"),
    };
    expect(Object.keys(rendered).sort()).toEqual(Object.keys(G).sort());
    for (const key of Object.keys(G)) expect(rendered[key], key).toBe(G[key]);
  });

  it("treats a club without a known sport as taekwondo", () => {
    expect(renderAll(buildSportContext(null, "sparring", "3rd kup"), "sparring")["mental.system.sparring"]).toBe(G["mental.system.sparring"]);
  });
});

describe("football prompts", () => {
  const withPosition = buildSportContext("football", "midfielder", "Talent");
  // Stored defaults from the taekwondo-first database: discipline "sparring", level "white".
  const unset = buildSportContext("football", "sparring", "white");
  const FORBIDDEN = /poomsae|sparring|taekwondo|\btkd\b|\bbelt\b|\bfight|kumite|\bkata\b/i;

  it("never uses combat wording, with or without a position", () => {
    for (const ctx of [withPosition, unset]) {
      for (const [key, text] of Object.entries(renderAll(ctx, "sparring"))) {
        // Sport-neutral system prompts and the anti-doping list are shared by all sports.
        if (key.startsWith("nutrition.system.")) continue;
        expect(text, key).not.toMatch(FORBIDDEN);
      }
    }
  });

  it("uses match, opponent, teammates, position and level", () => {
    const all = renderAll(withPosition, "sparring");
    const mental = all["mental.system.sparring"] + all["mental.user.sparring"];
    for (const word of ["match", "opponents", "teammates", "position", "Position: Midfielder", "Level: Talent"]) expect(mental).toContain(word);
    expect(all["reflection.system.sparring"]).toContain("has just played a match");
    expect(all["rehab.user.sparring"]).toContain("repeated sprint ability");
    expect(all["assistant.system"]).toContain("Football training, technique, tactics, positions and match preparation");
    expect(all["supplement.system.adult"]).toContain("Fodbold er IKKE på listen");
  });

  it("treats the stored defaults as position and level not set", () => {
    expect(unset.discipline).toBeNull();
    expect(unset.level).toBeNull();
    expect(renderAll(unset, "sparring")["mental.user.sparring"]).toContain("Position: not set");
    expect(levelForSport(getSportProfile("football"), "1st dan")).toBeNull();
  });
});

describe("other sports use their own name and terms", () => {
  it.each([["karate", "sparring", "karate", "KUMITE"], ["kickboxing", "sparring", "kickboxing", "fight"], ["fitness", "sparring", "general fitness", "event"]])(
    "%s", (slug, discipline, name, term) => {
      const all = renderAll(buildSportContext(slug, discipline, null), "sparring");
      const text = all["mental.system.sparring"] + all["mental.user.sparring"];
      expect(text).toContain(name);
      expect(text).toContain(term);
      for (const [key, value] of Object.entries(all)) {
        if (key.startsWith("nutrition.system.")) continue;
        expect(value, key).not.toMatch(/taekwondo|\btkd\b|poomsae/i);
      }
    });

  it("gives karate kata athletes performance wording", () => {
    expect(sportWording(buildSportContext("karate", "poomsae")).competition).toBe("performance");
  });
});

describe("competition plan safety for sports without weight classes", () => {
  const input = { prof: I.prof, comp: I.competition, currentKg: 0, targetKg: 0, daysToEvent: 5, langName: "Danish" };

  it("only football and fitness skip weight classes", () => {
    const skip = ["taekwondo", "karate", "kickboxing", "fitness", "football"].filter((s) => !usesWeightClasses(buildSportContext(s)));
    expect(skip).toEqual(["fitness", "football"]);
  });

  it.each(["football", "fitness"])("%s prompt asks for a preparation plan, never a weight cut", (slug) => {
    const prompt = buildCompetitionPlanPrompt(buildSportContext(slug, "defender", null), input);
    expect(prompt).toContain("preparation plan");
    expect(prompt).toContain('"matchPrep"');
    for (const banned of ["weightCut", "targetKg", "dailyCalories", "calorieAdjustment", "carbCycling", "Current weight", "weight-cut plan"]) expect(prompt).not.toContain(banned);
  });

  it("strips weight-cut content even when the model returns it", () => {
    const plan = sanitizeMatchPrepPlan({
      taperSummary: "Rolig uge før kampen.",
      weeklyTaper: [{ week: 1, focus: "Friskhed", volumeChange: "-30%", intensity: "Høj", targetKg: 70 }],
      weightCut: [{ day: 1, targetKg: 69.5, calorieAdjustment: "-300 kcal", fluid: "max 1 l" }],
      nutritionAdjustments: { dailyCalories: 2200, carbCycling: "low", hydration: "2 l" },
      matchPrep: {
        trainingLoad: "Kort og skarp træning dagen før.",
        sleep: "Sov 8-9 timer.",
        hydration: "Drik som normalt.",
        food: "Spis 2400 kcal om dagen.",
        warmUp: "Tab 1,5 kg inden kampen.",
        recovery: "Let jog og udstrækning.",
        dailyCalories: 2400,
      },
      peakDayProtocol: "Spis et let måltid tre timer før kampstart.",
      meta: { currentKg: 71, targetKg: 69, cutKg: 2 },
      warnings: ["Cutting 2.0 kg"],
    });
    const text = JSON.stringify(plan);
    for (const banned of ["weightCut", "nutritionAdjustments", "dailyCalories", "targetKg", "calorieAdjustment", "fluid", "kcal", "kg", "meta", "warnings"]) expect(text).not.toContain(banned);
    expect(plan.matchPrep).toEqual({
      trainingLoad: "Kort og skarp træning dagen før.",
      sleep: "Sov 8-9 timer.",
      hydration: "Drik som normalt.",
      recovery: "Let jog og udstrækning.",
    });
    expect(plan.weeklyTaper).toEqual([{ week: 1, focus: "Friskhed", volumeChange: "-30%", intensity: "Høj" }]);
    expect(plan.peakDayProtocol).toContain("let måltid");
  });

  it("returns an empty plan for unusable model output", () => {
    expect(sanitizeMatchPrepPlan(null)).toEqual({});
    expect(sanitizeMatchPrepPlan("2400 kcal")).toEqual({});
  });

  it("keeps the weight-cut plan for karate and kickboxing under their own name", () => {
    const prompt = buildCompetitionPlanPrompt(buildSportContext("kickboxing", null, "Øvet"), { ...input, currentKg: 70, targetKg: 68 });
    expect(prompt).toContain("You are a Kickboxing performance coach. Generate a JSON peaking and weight-cut plan.");
    expect(prompt).toContain("Current weight: 70 kg. Target: 68 kg.");
    expect(prompt).not.toMatch(/TKD|belt/);
  });
});

/** Minimal stand-in for the service client: rows per table, filtered by eq(). */
function fakeAdmin(tables: Record<string, any[]>, admins: string[] = []) {
  return {
    rpc: vi.fn(async (_fn: string, args: any) => ({ data: admins.includes(args._user_id) })),
    from(table: string) {
      let rows = tables[table] ?? [];
      const q: any = {
        select: () => q,
        eq: (col: string, val: unknown) => { rows = rows.filter((r) => r[col] === val); return q; },
        order: () => q,
        limit: () => q,
        maybeSingle: async () => ({ data: rows[0] ?? null }),
      };
      return q;
    },
  };
}
const A = "11111111-1111-4111-8111-111111111111"; // athlete, football club
const C = "22222222-2222-4222-8222-222222222222"; // coach, taekwondo home club
const X = "33333333-3333-4333-8333-333333333333"; // unrelated user
const FOOT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TKD = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const tables = {
  profiles: [
    { user_id: A, club_id: FOOT, discipline: "forward", belt_level: "Elite" },
    { user_id: C, club_id: TKD, discipline: "sparring", belt_level: "black" },
    { user_id: X, club_id: TKD, discipline: "poomsae", belt_level: "red" },
  ],
  clubs: [{ id: FOOT, sport: "football" }, { id: TKD, sport: "taekwondo" }],
  coach_athletes: [{ coach_id: C, athlete_id: A }],
  parent_athletes: [],
  club_memberships: [{ user_id: C, club_id: FOOT, status: "active", role_in_club: "coach" }],
};

describe("server sport resolution", () => {
  it("uses the athlete's club, not the coach's, for a coach-triggered request", async () => {
    const admin = fakeAdmin(tables);
    const athleteId = await resolveAuthorizedAthleteId(admin, C, A);
    expect(athleteId).toBe(A);
    const ctx = await resolveAthleteSport(admin, athleteId);
    expect(ctx.sport.slug).toBe("football");
    expect(ctx.discipline?.key).toBe("forward");
    expect(ctx.level).toBe("Elite");
    expect((await resolveAthleteSport(admin, C)).sport.slug).toBe("taekwondo");
  });

  it("ignores an athlete the caller has no link to", async () => {
    const admin = fakeAdmin(tables);
    expect(await resolveAuthorizedAthleteId(admin, X, A)).toBe(X);
    expect(await resolveAuthorizedAthleteId(admin, X, "not-a-uuid")).toBe(X);
    expect(await resolveAuthorizedAthleteId(admin, X, undefined)).toBe(X);
  });

  it("uses a named club only for its members", async () => {
    const admin = fakeAdmin(tables);
    expect((await resolveClubSportForCaller(admin, C, FOOT)).sport.slug).toBe("football");
    expect((await resolveClubSportForCaller(admin, X, FOOT)).sport.slug).toBe("taekwondo");
  });

  it("falls back to taekwondo when nothing can be resolved", async () => {
    expect((await resolveAthleteSport(fakeAdmin({}), A)).sport.slug).toBe("taekwondo");
  });
});

describe("football nutrition never contains weight loss", () => {
  const football = buildSportContext("football", "midfielder", "Talent");
  const LOSS = /weight loss|lose weight|deficit|weight class|0\.5 kg per week/i;
  const prompt = (ctx: SportContext, goals: string[], custom_calories: unknown) => {
    const g = nutritionGoalsForSport(ctx, { goals, custom_calories, wantsWeightLoss: goals.some((x) => /weight loss|lose weight/i.test(x)) });
    return buildNutritionUserPrompt(ctx, {
      isMinor: false, lang: "English", profile: I.profile, safeBelt: I.safeBelt, safeExperience: I.safeExperience, safeInjuryBlock: "",
      goalsText: g.goals.join(", "), custom_calories: g.custom_calories, wantsWeightLoss: g.wantsWeightLoss,
    });
  };

  it("removes weight-loss goals, uses a performance goal and ignores the calorie target", () => {
    const g = nutritionGoalsForSport(football, {
      goals: ["Weight loss", "Competition prep (weight class)", "weightClass", "I want to lose weight fast", "recovery"],
      custom_calories: 1500, wantsWeightLoss: true,
    });
    expect(g.goals).toEqual(["Improve performance", "recovery"]);
    expect(g.custom_calories).toBeNull();
    expect(g.wantsWeightLoss).toBe(false);
  });

  it("builds an adult football prompt without any weight-loss content", () => {
    const text = prompt(football, ["Weight loss", "energy"], 1500);
    expect(text).not.toMatch(/Nutrition goals:.*weight loss/i);
    expect(text).not.toContain("The athlete wants gradual weight loss");
    expect(text).not.toContain("1500");
    expect(text).toContain("Nutrition goals: Improve performance, energy");
    expect(text).toContain("cover the full energy needs of training and matches");
    expect(text).toContain("Daily calorie target: estimate based on profile");
    expect(text.replace("Do not plan a calorie deficit or any weight loss.", "")).not.toMatch(LOSS);
  });

  it("never adds the weight-loss line for football even if a caller asks for it", () => {
    const text = buildNutritionUserPrompt(football, {
      isMinor: false, lang: "English", profile: I.profile, safeBelt: "", safeExperience: "", safeInjuryBlock: "",
      goalsText: "Improve performance", custom_calories: null, wantsWeightLoss: true,
    });
    expect(text).not.toContain("gradual weight loss");
  });

  it("keeps a calorie target and the goals of a football player who has no weight-loss goal", () => {
    const g = nutritionGoalsForSport(football, { goals: ["Build lean muscle", "energy"], custom_calories: 2800, wantsWeightLoss: false });
    expect(g).toEqual({ goals: ["Build lean muscle", "energy"], custom_calories: 2800, wantsWeightLoss: false });
  });

  it.each(["fitness", "taekwondo", "karate", "kickboxing"])("leaves %s unchanged, weight-loss line included", (slug) => {
    const ctx = buildSportContext(slug, "sparring", null);
    const input = { goals: ["Weight loss", "energy"], custom_calories: 1900, wantsWeightLoss: true };
    expect(nutritionGoalsForSport(ctx, input)).toBe(input);
    const text = prompt(ctx, input.goals, input.custom_calories);
    expect(text).toContain("The athlete wants gradual weight loss");
    expect(text).toContain("1900 kcal");
    expect(text).not.toContain("cover the full energy needs of training and matches");
  });

  it("leaves the under-18 football guide as it was", () => {
    const text = buildNutritionUserPrompt(football, {
      isMinor: true, lang: "English", profile: I.profile, safeBelt: "", safeExperience: "", safeInjuryBlock: "",
      goalsText: "Improve performance", custom_calories: 1500, wantsWeightLoss: true,
    });
    expect(text).toContain("Ignore any request for calories, macros, weight targets or rate of weight change");
    expect(text).not.toContain("1500");
    expect(text).not.toContain("gradual weight loss");
  });
});

describe("anti-doping beta-blocker wording", () => {
  it.each([["taekwondo", "Taekwondo"], ["karate", "Karate"], ["kickboxing", "Kickboxing"], ["football", "Fodbold"]])(
    "says %s is not on the P1 list",
    (slug, name) => {
      const text = buildSupplementPrompt("18plus", buildSportContext(slug));
      expect(text).toContain(`${name} er IKKE på listen.`);
      expect(text).toContain("er ikke blandt dem");
    },
  );

  it("does not claim that fitness is not on the list", () => {
    const text = buildSupplementPrompt("18plus", buildSportContext("fitness"));
    expect(text).not.toContain("IKKE på listen");
    expect(text).not.toContain("er ikke blandt dem");
    expect(text).toContain("Betablokkere er kun forbudt i specifikke sportsgrene");
    expect(text).toContain("P1 (betablokkere) er kun forbudt i specifikke sportsgrene; nævn det hvis det er relevant.");
  });
});
