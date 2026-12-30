import { describe, expect, it } from "vitest";
import translations, { type Locale } from "@/i18n/translations";
import {
  POOMSAE_FACTS, RULES_LAST_CHECKED, RULES_TEXT, SPARRING_FACTS, rulesParams, rulesText, weightLabels,
  type RulesKey,
} from "./index";

const LOCALES: Locale[] = ["da", "en", "sv", "de", "ar", "no", "es"];
const KEYS = Object.keys(RULES_TEXT.en) as RulesKey[];

describe("taekwondo rules texts", () => {
  it.each(LOCALES)("%s has every key, non-empty, and no extra keys", (locale) => {
    const text = RULES_TEXT[locale];
    expect(Object.keys(text).sort()).toEqual([...KEYS].sort());
    for (const k of KEYS) expect(text[k].trim(), `${locale}.${k}`).not.toBe("");
  });

  it.each(LOCALES)("%s uses the same placeholders as English and resolves all of them", (locale) => {
    const names = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const k of KEYS) {
      expect(names(RULES_TEXT[locale][k]), `${locale}.${k}`).toEqual(names(RULES_TEXT.en[k]));
      expect(rulesText(locale, k, { date: "x", n: 1 }), `${locale}.${k}`).not.toMatch(/\{\w+\}/);
    }
  });

  it.each(LOCALES)("%s never says AI", (locale) => {
    for (const k of KEYS) expect(RULES_TEXT[locale][k]).not.toMatch(/\bAI\b/);
  });

  it.each(LOCALES)("%s has the menu, help and changelog texts", (locale) => {
    const t = translations[locale] as Record<string, string>;
    for (const k of ["libRulesLabel", "libRulesDesc", "compSeeRules", "helpRulesTitle", "helpRulesSteps", "changelog_2026_12_30", "changelogRules"]) {
      expect(t[k], `${locale}.${k}`).toBeTruthy();
      expect(t[k]).not.toMatch(/\bAI\b/);
    }
  });

  it("keeps numbers out of the texts: a changed fact changes the sentence", () => {
    expect(rulesText("en", "gapBo3")).toContain("15 points ahead");
    expect(rulesText("en", "gapStd")).toContain("20 points ahead");
    expect(rulesText("en", "gjLimitRound")).toMatch(/^5 gam-jeom/);
    expect(rulesText("en", "gjLimitMatch")).toMatch(/^10 gam-jeom/);
    expect(rulesText("en", "ps1")).toBe("The highest score is 10.0: accuracy 4.0 + presentation 6.0.");
    expect(rulesText("da", "ps1")).toContain("præcision 4,0 + præsentation 6,0");
    expect(rulesText("en", "lastChecked")).toBe("Last checked 30 December 2026");
    expect(rulesParams("en").spInForce).toBe("1 November 2026");
    expect(rulesParams("en").pmInForce).toBe("30 September 2024");
  });

  it("keeps numbers left-to-right inside Arabic sentences", () => {
    expect(rulesText("ar", "ag2")).toContain("\u206612–14\u2069");
    expect(rulesParams("ar").lastChecked).toMatch(/^30 .+ 2026$/);
  });
});

describe("sparring facts", () => {
  const s = SPARRING_FACTS;
  it("points are 1 / 2 / 3 / 4 / 6", () => {
    expect([s.points.punchTrunk, s.points.kickTrunk, s.points.kickHead, s.points.turningKickTrunk, s.points.turningKickHead])
      .toEqual([1, 2, 3, 4, 6]);
    expect(s.points.gamJeom).toBe(1);
    expect(s.points.passiveGamJeom).toBe(2);
    expect(s.points.passiveWindowSec).toBe(10);
  });
  it("gam-jeom limits are 5 per round and 10 per match", () => {
    expect(s.gamJeom.roundLimit).toBe(5);
    expect(s.gamJeom.matchLimit).toBe(10);
  });
  it("point gap is 15 in a round and 20 in a match", () => {
    expect(s.pointGap.bestOfThreeRound).toBe(15);
    expect(s.pointGap.standardMatch).toBe(20);
  });
  it("match, golden round, knockdown and replay numbers", () => {
    expect(s.match).toMatchObject({ rounds: 3, roundSec: 120, restSec: 60, roundsToWin: 2 });
    expect(s.goldenRound).toEqual({ sec: 60, pointsToWin: 2, gamJeomToLose: 2 });
    expect(s.knockdown).toEqual({ minCount: 8, breakDays: { senior: 30, junior: 40, cadet: 50 } });
    expect(s.videoReplay).toEqual({ requestsPerMatch: 1, withinSec: 5 });
    expect(s.weighIn.randomCheckTolerancePct).toBe(5);
  });
  it.each([
    ["seniorMen", "-54,-58,-63,-68,-74,-80,-87,+87"],
    ["seniorWomen", "-46,-49,-53,-57,-62,-67,-73,+73"],
    ["olympicMen", "-58,-68,-80,+80"],
    ["olympicWomen", "-49,-57,-67,+67"],
    ["juniorMen", "-45,-48,-51,-55,-59,-63,-68,-73,-78,+78"],
    ["juniorWomen", "-42,-44,-46,-49,-52,-55,-59,-63,-68,+68"],
    ["cadetBoys", "-33,-37,-41,-45,-49,-53,-57,-61,-65,+65"],
    ["cadetGirls", "-29,-33,-37,-41,-44,-47,-51,-55,-59,+59"],
  ] as const)("weight classes %s", (group, expected) => {
    expect(weightLabels(s.weightClasses[group]).join(",")).toBe(expected);
  });
  it("dates", () => {
    expect(s.inForce).toBe("2026-11-01");
    expect(RULES_LAST_CHECKED).toBe("2026-12-30");
  });
});

describe("poomsae facts", () => {
  const p = POOMSAE_FACTS;
  it("score is 4.0 + 6.0 = 10.0", () => {
    expect(p.score).toEqual({ max: 10, accuracy: 4, presentation: 6 });
    expect(p.score.accuracy + p.score.presentation).toBe(p.score.max);
    const parts = p.presentationParts;
    expect(parts.speedPower + parts.rhythmTempo + parts.energy).toBe(p.score.presentation);
  });
  it("freestyle is 6.0 + 4.0 = 10.0", () => {
    expect(p.freestyle.technical + p.freestyle.presentation).toBe(p.freestyle.max);
    expect(p.freestyle.kicksMax + p.freestyle.basicAndPracticality).toBe(p.freestyle.technical);
  });
  it("deductions and times", () => {
    expect(p.accuracyDeductions).toEqual({ small: 0.1, big: 0.3, restart: 0.6, pauseSec: 3 });
    expect(p.otherDeductions).toEqual({ time: 0.3, boundary: 0.3 });
    expect(p.time).toEqual({ recognizedMaxSec: 90, freestyleMinSec: 90, freestyleMaxSec: 100, betweenSec: 30 });
    expect(p.warningsToDisqualify).toBe(2);
  });
  it("compulsory lists", () => {
    const lists = p.compulsory.filter((c) => c.list).map((c) => c.list!.join(","));
    expect(lists).toEqual([
      "Taegeuk 4,Taegeuk 5,Taegeuk 6,Taegeuk 7,Taegeuk 8,Koryo,Keumgang,Taebaek",
      "Taegeuk 5,Taegeuk 6,Taegeuk 7,Taegeuk 8,Koryo,Keumgang,Taebaek,Pyongwon",
      "Taegeuk 7,Taegeuk 8,Koryo,Keumgang,Taebaek,Pyongwon,Shipjin,Jitae",
      "Taegeuk 8,Koryo,Keumgang,Taebaek,Pyongwon,Shipjin,Jitae,Chonkwon",
      "Koryo,Keumgang,Taebaek,Pyongwon,Shipjin,Jitae,Chonkwon,Hansu",
    ]);
    expect(p.compulsory.filter((c) => !c.list)).toHaveLength(4);
  });
});
