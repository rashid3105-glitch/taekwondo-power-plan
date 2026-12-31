import { sanitizePromptText } from "../_shared/sanitizePrompt.ts";
import { containsCalorieOrWeightFigure } from "../_shared/minorNutritionGuard.ts";
import { isTaekwondo, sportWording, type SportContext } from "../_shared/sportContext.ts";

// deno-lint-ignore-file no-explicit-any

/** Football and fitness have no weight classes: no weight-cut plan is ever made for them. */
export function usesWeightClasses(ctx: SportContext): boolean {
  return ctx.sport.hasWeightClasses !== false;
}

export interface CompetitionPlanInput {
  prof: any;
  comp: any;
  currentKg: number;
  targetKg: number;
  daysToEvent: number;
  langName: string;
}

export function buildCompetitionPlanPrompt(ctx: SportContext, input: CompetitionPlanInput): string {
  const { prof, comp, currentKg, targetKg, daysToEvent, langName } = input;

  // Taekwondo: the original prompt, word for word.
  if (isTaekwondo(ctx)) {
    return `You are a TKD performance coach. Generate a JSON peaking and weight-cut plan.
Athlete: age ${prof?.age ? Number(prof.age) : "?"}, ${sanitizePromptText(prof?.belt_level ?? "?", 30)} belt, discipline ${sanitizePromptText(prof?.discipline ?? "sparring", 30)}.
Current weight: ${currentKg} kg. Target: ${targetKg} kg. Days to event: ${daysToEvent}. Priority: ${sanitizePromptText(comp.priority, 20)}.
IMPORTANT: All human-readable strings (taperSummary, focus, volumeChange, intensity, calorieAdjustment, fluid, carbCycling, hydration, peakDayProtocol) MUST be written in ${langName}. JSON keys stay in English.
Return strict JSON: { "taperSummary": string (2-3 sentences), "weeklyTaper": [{"week": number, "focus": string, "volumeChange": string, "intensity": string}], "weightCut": [{"day": number, "targetKg": number, "calorieAdjustment": string, "fluid": string}], "nutritionAdjustments": { "dailyCalories": number, "carbCycling": string, "hydration": string }, "peakDayProtocol": string }.
Keep it concise. No markdown, only JSON.`;
  }

  const w = sportWording(ctx);
  const athleteLine = `Athlete: age ${prof?.age ? Number(prof.age) : "?"}, ${w.levelLabel.toLowerCase()} ${sanitizePromptText(ctx.level ?? "?", 30)}${w.roleLabel ? `, ${w.roleLabel.toLowerCase()} ${w.roleValue ?? "not set"}` : ""}.`;

  if (usesWeightClasses(ctx)) {
    return `You are a ${w.sportTitle} performance coach. Generate a JSON peaking and weight-cut plan.
${athleteLine}
Current weight: ${currentKg} kg. Target: ${targetKg} kg. Days to event: ${daysToEvent}. Priority: ${sanitizePromptText(comp.priority, 20)}.
IMPORTANT: All human-readable strings (taperSummary, focus, volumeChange, intensity, calorieAdjustment, fluid, carbCycling, hydration, peakDayProtocol) MUST be written in ${langName}. JSON keys stay in English.
Return strict JSON: { "taperSummary": string (2-3 sentences), "weeklyTaper": [{"week": number, "focus": string, "volumeChange": string, "intensity": string}], "weightCut": [{"day": number, "targetKg": number, "calorieAdjustment": string, "fluid": string}], "nutritionAdjustments": { "dailyCalories": number, "carbCycling": string, "hydration": string }, "peakDayProtocol": string }.
Keep it concise. No markdown, only JSON.`;
  }

  // No weight classes: a preparation plan with no weight, calorie or fluid targets.
  return `You are a ${w.sportName} performance coach. Generate a JSON ${w.competition} preparation plan for a ${w.athlete}.
${athleteLine}
Days to the ${w.competition}: ${daysToEvent}. Priority: ${sanitizePromptText(comp.priority, 20)}.
What the sport demands: ${w.demandsInline}.
SAFETY RULES — this sport has no weight classes:
- Do NOT include any body weight, target weight, weight loss, calorie figure, macro amount or fluid restriction. Never suggest eating or drinking less.
- Hydration means drinking normally through the day. Food guidance is qualitative only (meal timing and types of food) with no numbers.
IMPORTANT: All human-readable strings (taperSummary, focus, volumeChange, intensity, trainingLoad, sleep, hydration, food, warmUp, recovery, peakDayProtocol) MUST be written in ${langName}. JSON keys stay in English.
Return strict JSON: { "taperSummary": string (2-3 sentences), "weeklyTaper": [{"week": number, "focus": string, "volumeChange": string, "intensity": string}], "matchPrep": { "trainingLoad": string (training load in the days before), "sleep": string, "hydration": string, "food": string, "warmUp": string, "recovery": string }, "peakDayProtocol": string }.
Keep it concise. No markdown, only JSON.`;
}

const FORBIDDEN_KEYS = new Set([
  "weightCut", "nutritionAdjustments", "dailyCalories", "calorieAdjustment", "carbCycling",
  "fluid", "fluidRestriction", "targetKg", "currentKg", "cutKg", "targetWeight", "weightTarget",
]);

function clean(value: any): any {
  if (typeof value === "string") return containsCalorieOrWeightFigure(value) ? undefined : value;
  if (Array.isArray(value)) return value.map(clean).filter((v) => v !== undefined);
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [key, v] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      const cleaned = clean(v);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }
  return value;
}

/**
 * Enforcement for sports without weight classes. Whatever the model returned,
 * the stored plan has no weight-cut schedule, no target weight, no calorie
 * figure and no fluid target; any text holding such a figure is dropped.
 */
export function sanitizeMatchPrepPlan(plan: any): Record<string, any> {
  const cleaned = clean(plan && typeof plan === "object" && !Array.isArray(plan) ? plan : {});
  delete cleaned.meta;
  delete cleaned.warnings;
  return cleaned;
}
