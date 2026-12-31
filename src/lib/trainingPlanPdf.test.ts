import { describe, expect, it } from "vitest";
import translations, { type Locale } from "@/i18n/translations";
import { createTrainingPlanPdf, trainingPdfContent } from "./trainingPlanPdf";
import { getExerciseById } from "@/data/exercises";

const plan = {
  name: "Min plan",
  created_at: "2026-12-31T10:00:00Z",
  plan_data: { weeklySchedule: [
    { dayOfWeek: "Monday", sessions: [
      { type: "gym", label: "Gym Session", focus: "Saved focus", exercises: [
        { name: "Trap Bar Deadlift", sets: 3, reps: 5, rest: "60s", tempo: "3010", coachingCue: "Saved cue", whyItMatters: "Saved reason", alternatives: [{ name: "Trap Bar Deadlift", reason: "Saved alternative" }] },
      ] },
      { type: "tkd", label: "Technique", exercises: [] },
    ] },
  ] },
};
const locales: Locale[] = ["en", "da", "sv", "de", "ar", "no", "es"];
const options = (locale: Locale, sportSlug = "taekwondo") => ({ locale, sportSlug, t: (key: string) => translations[locale][key] });

describe("training-plan PDF localization", () => {
  it.each(locales)("has all PDF and help texts in %s, with no raw keys", locale => {
    for (const key of ["planPdfCreated", "planPdfExercise", "planPdfSetsReps", "planPdfWhy", "planPdfAlternatives", "planPdfFailed", "changelog_2026_12_31", "changelogPlanPdf", "helpPlanPdfSteps", "planSessionFocus", "planRestLabel", "planTempoLabel", "planCueLabel"]) {
      expect(translations[locale][key], key).toBeTruthy();
      expect(translations[locale][key]).not.toBe(key);
    }
    const content = trainingPdfContent(plan, options(locale));
    expect(JSON.stringify(content)).not.toMatch(/\{[a-zA-Z]\w*\}|undefined/);
    if (locale !== "en") expect(content.days[0].title).not.toBe("Monday");
    expect(content.days[0].sessions[0].title).toBe(translations[locale].sessionTypeGym);
    expect(content.columns[1]).toBe(translations[locale].planPdfExercise);
  });
  it("uses Danish days, exercise names, headings and alternatives without changing saved notes", () => {
    const content = trainingPdfContent(plan, options("da"));
    expect(content.columns).toEqual(["#", "Øvelse", "Sæt × Gentagelser", "Pause", "Tempo"]);
    expect(content.days[0].title).toBe("Mandag");
    expect(content.created).toContain("Oprettet");
    const ex = content.days[0].sessions[0].exercises[0];
    expect(ex.cells).toEqual(["01", "Trap Bar Dødløft", "3 × 5", "60s", "3010"]);
    expect(ex.cue).toContain("Saved cue");
    expect(ex.why).toBe("Hvorfor det er vigtigt: Saved reason");
    expect(ex.alternatives[1]).toBe("• Trap Bar Dødløft — Saved alternative");
    expect(getExerciseById("trap-bar-deadlift")?.name).toBe("Trap Bar Dødløft");
  });
  it("preserves custom titles and handles legacy single-session plans", () => {
    const content = trainingPdfContent({ ...plan, plan_data: { weeklySchedule: [{ dayOfWeek: "Friday", label: "Coach's custom title", type: "rest" }] } }, options("da"));
    expect(content.days[0].title).toBe("Fredag");
    expect(content.days[0].sessions[0].title).toBe("Coach's custom title");
    expect(content.days[0].sessions[0].type).toBe(translations.da.sessionTypeRest);
  });
  it("keeps recovery distinct from a rest day", () => {
    const content = trainingPdfContent({ ...plan, plan_data: { weeklySchedule: [{ dayOfWeek: "Tuesday", label: "Recovery", type: "recovery" }] } }, options("en"));
    expect(content.days[0].sessions[0].title).toBe("Recovery");
    expect(content.days[0].sessions[0].type).not.toBe("Rest");
  });
  it("uses the club sport in empty session instructions", () => {
    const session = trainingPdfContent(plan, options("da", "football")).days[0].sessions[1];
    expect(session.type).toBe("Fodbold");
    expect(session.empty).toContain("fodbold");
    expect(session.empty).not.toMatch(/dojang|taekwondo|\{sport\}/i);
  });
  it("renders multi-page PDFs with localized content and no lost exercises", async () => {
    const long = { ...plan, plan_data: { weeklySchedule: Array.from({ length: 8 }, () => plan.plan_data.weeklySchedule[0]) } };
    const doc = await createTrainingPlanPdf(long, options("da"));
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const output = doc.output();
    expect(output.match(/Trap Bar Dødløft/g)?.length).toBe(16);
    expect(output).not.toContain("Monday");
    expect(output).not.toContain("Gym Session");
  });
});