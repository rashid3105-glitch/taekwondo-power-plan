import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CompetitionPlanDialog, isMatchPrepPlan, matchPrepItems } from "./CompetitionPlanDialog";
import { videoSearchSport } from "./ExerciseCard";
import { getSportProfile } from "@/config/sportProfiles";

vi.mock("@/i18n/LanguageContext", () => {
  const language = { locale: "en", t: (key: string) => key };
  return { useLanguage: () => language };
});
vi.mock("@/components/AssistantDisclosure", () => ({ AssistantDisclosure: () => null }));
vi.mock("@capacitor/filesystem", () => ({ Filesystem: {}, Directory: {} }));
vi.mock("@capacitor/share", () => ({ Share: {} }));

const prepPlan = {
  taperSummary: "Easy week before the match.",
  weeklyTaper: [{ week: 1, focus: "Freshness", volumeChange: "-30%", intensity: "High" }],
  matchPrep: { trainingLoad: "Short and sharp.", sleep: "Sleep well.", hydration: "Drink as normal.", food: "", recovery: "Light jog." },
  peakDayProtocol: "Light meal three hours before kick-off.",
  warnings: [],
  meta: { planType: "match_prep", daysToEvent: 5 },
  // A stale weight section must never be shown on a preparation plan.
  weightCut: [{ day: 1, targetKg: 69, calorieAdjustment: "-300 kcal", fluid: "1 l" }],
  nutritionAdjustments: { dailyCalories: 2200 },
};

describe("competition plan dialog", () => {
  it("shows a preparation plan without weight sections or the weight-cut title", () => {
    render(<CompetitionPlanDialog open onOpenChange={() => {}} competitionName="Cup final" plan={prepPlan} />);
    expect(screen.getByText("Cup final — compPlanTitlePrep")).toBeInTheDocument();
    expect(screen.queryByText(/compPlanTitle$/)).toBeNull();
    for (const key of ["compPlanWeightCutSchedule", "compPlanNutrition", "compPlanCurrent", "compPlanTargetBadge", "compPlanCut", "compPlanDailyCalories"]) {
      expect(screen.queryByText(new RegExp(key))).toBeNull();
    }
    expect(document.body.textContent).not.toMatch(/kcal|\bkg\b/);
    expect(screen.getByText("Short and sharp.")).toBeInTheDocument();
    expect(screen.getByText("Drink as normal.")).toBeInTheDocument();
    // Empty lines are left out instead of rendering an empty label.
    expect(screen.queryByText("compPrepFood")).toBeNull();
    expect(screen.queryByText("compPrepWarmUp")).toBeNull();
  });

  it("keeps the weight-cut plan as before for sports with weight classes", () => {
    const plan = { taperSummary: "Taper.", weightCut: [{ day: 1, targetKg: 63, calorieAdjustment: "-200", fluid: "normal" }], meta: { currentKg: 65, targetKg: 63, cutKg: 2, daysToEvent: 10 } };
    render(<CompetitionPlanDialog open onOpenChange={() => {}} competitionName="Nordic Open" plan={plan} />);
    expect(screen.getByText("Nordic Open — compPlanTitle")).toBeInTheDocument();
    expect(screen.getByText(/compPlanWeightCutSchedule/)).toBeInTheDocument();
    expect(isMatchPrepPlan(plan)).toBe(false);
    expect(matchPrepItems(plan)).toEqual([]);
  });
});

describe("exercise video search", () => {
  it("uses the athlete's sport name", () => {
    expect(videoSearchSport(getSportProfile("taekwondo"))).toBe("taekwondo");
    expect(videoSearchSport(getSportProfile("football"))).toBe("football");
    expect(videoSearchSport(getSportProfile("karate"))).toBe("karate");
    expect(videoSearchSport(getSportProfile("kickboxing"))).toBe("kickboxing");
    expect(videoSearchSport(getSportProfile("fitness"))).toBe("exercise");
  });
});
