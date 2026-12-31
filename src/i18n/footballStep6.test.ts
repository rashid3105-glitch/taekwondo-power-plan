import { describe, it, expect } from "vitest";
import translations from "@/i18n/translations";
import {
  DIARY_PRESET_TAGS, tagLabel, seasonCalendarHelpSteps, dayDotsHelpText, sessionTypeLabel,
  onboardingStep1TitleKey, parseOptionalWeight,
} from "@/lib/sportTerms";
import { hiitWorkoutsForSport, hiitCategoriesForSport, hiitCategoryLabel } from "@/lib/hiitForSport";
import { HIIT_WORKOUTS } from "@/data/hiitWorkouts";
import { strengthTemplateAvailable } from "@/lib/strengthTemplate";
import { generateDefaultPhases, phaseWordingFor, DEFAULT_PHASE_WORDING } from "@/lib/seasonPlan";
import { MONTH_KEYS, WEEKDAY_SHORT_KEYS, capitalizeFirst } from "@/lib/calendarLabels";

const LOCALES = ["da", "en", "sv", "de", "ar", "no", "es"] as const;
const T = translations as unknown as Record<string, Record<string, string>>;
const tFor = (locale: string) => (key: string) => T[locale][key] ?? key;
const TKD_WORDS = /tkd|taekwondo|sparring|poomsae|kick|spark|ركل|weight|vægt/i;

const NEW_KEYS = [
  "helpDayDotsTitle", "helpDayDotsDesc", "helpSeasonCalFootball4", "helpSeasonCalFootball6",
  "hiitFbRoundsName", "hiitFbRoundsDesc", "hiitFbRound", "hiitFbRound1", "hiitFbRound2", "hiitFbRound3",
  "hiitFbActiveRest", "hiitFbActiveRestDesc", "hiitFbCoolDown", "hiitFbCoolDownDesc",
  "seasonFbDescBase", "seasonFbDescGeneral", "seasonFbDescSpecific", "seasonFbDescSharpen", "seasonFbDescPeak",
  "seasonFbDescDeload", "seasonFbDescOffSeason", "seasonFbDescMaintain", "seasonFbDescReflect",
  "onbFootballStep1Title", "onbWeightKgOptional", "dayRestHint", "planBadgeTechnique",
  "planTagGym", "planTagRecovery", "planTagRest", "gymSession", "sessionTypeRecovery", "sessionTypeSelftraining",
  ...DIARY_PRESET_TAGS.map((tag) => `diaryTag_${tag}`),
  ...MONTH_KEYS, ...WEEKDAY_SHORT_KEYS,
];
// Texts that must not simply repeat the English wording in another language.
const MUST_DIFFER = [
  "helpDayDotsDesc", "helpSeasonCalFootball4", "helpSeasonCalFootball6", "hiitFbRoundsDesc", "hiitFbRound1",
  "seasonFbDescSpecific", "seasonFbDescSharpen", "onbFootballStep1Title", "onbWeightKgOptional", "dayRestHint",
  "diaryTag_competition", "diaryTag_strength", "gymSession", "planTagRest",
];

describe("step 6 texts exist in all 7 locales", () => {
  it.each(LOCALES)("%s has every key", (locale) => {
    expect(NEW_KEYS.filter((k) => !T[locale][k])).toEqual([]);
  });
  it.each(LOCALES.filter((l) => l !== "en"))("%s does not repeat the English text", (locale) => {
    expect(MUST_DIFFER.filter((k) => T[locale][k] === T.en[k])).toEqual([]);
  });
  it("never uses the word AI in the new texts", () => {
    for (const locale of LOCALES) for (const k of NEW_KEYS) expect(T[locale][k]).not.toMatch(/\bAI\b/);
  });
});

describe("season calendar help", () => {
  it.each(LOCALES)("%s: football sees no TKD and reads matches", (locale) => {
    const t = tFor(locale);
    const text = seasonCalendarHelpSteps("football", T[locale].helpSeasonCalendarSteps, t);
    expect(text).not.toMatch(/tkd|taekwondo|stævne|stevne/i);
    expect(text.split("\n")).toHaveLength(7);
    expect(text).toContain(T[locale].helpSeasonCalFootball4);
    expect(text).toContain(T[locale].helpSeasonCalFootball6);
    expect(dayDotsHelpText("football", t)).toContain(T[locale].sportFootball);
    expect(dayDotsHelpText("football", t)).not.toMatch(/tkd|\{sport\}/i);
    expect(sessionTypeLabel("tkd", "football", t)).toBe(T[locale].sportFootball);
    expect(sessionTypeLabel("stævne", "football", t)).toBe(T[locale].footballMatch);
  });
  it("leaves the taekwondo text unchanged", () => {
    for (const locale of LOCALES) {
      expect(seasonCalendarHelpSteps("taekwondo", T[locale].helpSeasonCalendarSteps, tFor(locale))).toBe(T[locale].helpSeasonCalendarSteps);
    }
    expect(dayDotsHelpText("taekwondo", tFor("da"))).toBe(
      "Hver dag viser farvede prikker for den planlagte session. Dage med flere sessioner (fx både TKD og styrke) viser flere prikker side om side.",
    );
  });
  it("uses the sport name for karate without changing the competition line", () => {
    const text = seasonCalendarHelpSteps("karate", T.en.helpSeasonCalendarSteps, tFor("en"));
    expect(text).not.toContain("TKD");
    expect(text).toContain("Karate");
    expect(text).toContain("6. Competitions");
  });
});

describe("interval library", () => {
  it("is unchanged for taekwondo, karate, kickboxing and fitness", () => {
    for (const sport of ["taekwondo", "karate", "kickboxing", "fitness", null]) {
      expect(hiitWorkoutsForSport(sport, tFor("en"))).toBe(HIIT_WORKOUTS);
      expect(hiitCategoriesForSport(sport, tFor("en"))).toEqual(["kicks", "conditioning", "footwork", "sparring"]);
    }
    expect(hiitCategoryLabel("taekwondo", "sparring", tFor("en"))).toBe("Sparring");
    expect(hiitCategoryLabel("taekwondo", "kicks", tFor("da"))).toBe("Spark");
  });
  it.each(LOCALES)("%s: football gets no kick workouts and no taekwondo wording", (locale) => {
    const t = tFor(locale);
    const workouts = hiitWorkoutsForSport("football", t);
    expect(workouts.length).toBeGreaterThan(0);
    expect(workouts.some((w) => w.category === "kicks" || w.usesKicks)).toBe(false);
    expect(hiitCategoriesForSport("football", t)).not.toContain("kicks");
    for (const cat of hiitCategoriesForSport("football", t)) expect(hiitCategoryLabel("football", cat, t)).not.toMatch(TKD_WORDS);
    expect(hiitCategoryLabel("football", "sparring", t)).toBe(T[locale].footballMatchPlay);
    for (const w of workouts) {
      const texts = [w.name, w.description, ...Object.values(w.nameLocales ?? {}), ...Object.values(w.descLocales ?? {})];
      for (const iv of w.intervals) {
        expect(iv.korean).toBeUndefined();
        texts.push(iv.name, iv.description ?? "", ...Object.values(iv.nameLocales ?? {}), ...Object.values(iv.descLocales ?? {}));
      }
      for (const text of texts) expect(text).not.toMatch(TKD_WORDS);
      expect(w.intervals.map((iv) => iv.duration)).toEqual(HIIT_WORKOUTS.find((b) => b.id === w.id)!.intervals.map((iv) => iv.duration));
    }
  });
  it("marks every workout that mentions a kick as kick-based", () => {
    for (const w of HIIT_WORKOUTS) {
      const mentionsKick = /kick/i.test([w.name, w.description, ...w.intervals.map((iv) => `${iv.name} ${iv.description}`)].join(" "));
      if (mentionsKick) expect(w.category === "kicks" || w.usesKicks === true).toBe(true);
    }
  });
});

describe("strength template", () => {
  it("is hidden from football clubs only", () => {
    expect(strengthTemplateAvailable("football")).toBe(false);
    for (const sport of ["taekwondo", "karate", "kickboxing", "fitness", null, undefined]) expect(strengthTemplateAvailable(sport)).toBe(true);
  });
});

describe("automatic season plan", () => {
  const events = [{ date: "2027-06-19", label: "Cup" }];
  const describeAll = (wording?: Parameters<typeof generateDefaultPhases>[3]) =>
    generateDefaultPhases("2027-01-01", "2027-12-31", events, wording).map((p) => p.focus);

  it("keeps the original descriptions for taekwondo", () => {
    expect(phaseWordingFor("taekwondo", tFor("da"))).toBe(DEFAULT_PHASE_WORDING);
    expect(phaseWordingFor(null, tFor("da"))).toBe(DEFAULT_PHASE_WORDING);
    const focus = describeAll();
    expect(focus).toContain("Sport-specific intensity, sparring volume, and competition-pace drills.");
    expect(focus).toContain("Sharpen for Cup: combinations, scenarios, weight management.");
    expect(describeAll(phaseWordingFor("karate", tFor("en")))).toEqual(focus);
  });
  it.each(LOCALES)("%s: football phases have no sparring or weight management", (locale) => {
    const focus = describeAll(phaseWordingFor("football", tFor(locale)));
    expect(focus.length).toBe(describeAll().length);
    for (const text of focus) {
      expect(text).not.toMatch(TKD_WORDS);
      expect(text).not.toMatch(/\{event\}|^seasonFb/);
    }
    expect(focus.some((text) => text.includes("Cup"))).toBe(true);
    if (locale !== "en") expect(focus).not.toContain("Maintain match readiness.");
  });
});

describe("onboarding first step", () => {
  it("reads position and level for football and discipline for the others", () => {
    expect(onboardingStep1TitleKey("football")).toBe("onbFootballStep1Title");
    for (const sport of ["taekwondo", "karate", "kickboxing", "fitness", null]) expect(onboardingStep1TitleKey(sport)).toBe("onbAthleteStep1Title");
    expect(T.en.onbFootballStep1Title).toBe("Your position and level");
    for (const locale of LOCALES) expect(T[locale].onbFootballStep1Title).not.toMatch(/disc|disz|disip|تخصص/i);
  });
  it("lets football and fitness leave the weight empty and never yields 0 or NaN", () => {
    for (const sport of ["football", "fitness"]) {
      for (const raw of ["", "   ", null, undefined]) expect(parseOptionalWeight(sport, raw)).toEqual({ ok: true });
      for (const raw of ["0", "-3", "abc", "NaN"]) {
        const r = parseOptionalWeight(sport, raw);
        expect(r.ok).toBe(false);
        expect(r.value).toBeUndefined();
      }
      expect(parseOptionalWeight(sport, "72.5")).toEqual({ ok: true, value: 72.5 });
      expect(parseOptionalWeight(sport, "72,5")).toEqual({ ok: true, value: 72.5 });
    }
  });
  it("still requires the weight for sports with weight classes", () => {
    for (const sport of ["taekwondo", "karate", "kickboxing", null]) {
      expect(parseOptionalWeight(sport, "").ok).toBe(false);
      expect(parseOptionalWeight(sport, "63")).toEqual({ ok: true, value: 63 });
    }
  });
});

describe("diary tags and calendar headers", () => {
  it.each(LOCALES)("%s: preset tags are translated and football has no sparring", (locale) => {
    const t = tFor(locale);
    for (const tag of DIARY_PRESET_TAGS) {
      expect(tagLabel("taekwondo", tag, t)).toBe(T[locale][`diaryTag_${tag}`]);
      expect(tagLabel("football", tag, t)).not.toMatch(/sparring|قتال/i);
    }
    expect(tagLabel("football", "competition", t)).toBe(T[locale].footballMatch.toLowerCase());
    expect(tagLabel("football", "my own tag", t)).toBe("my own tag");
  });
  it("keeps the English tags as stored", () => {
    for (const tag of DIARY_PRESET_TAGS) expect(tagLabel("taekwondo", tag, tFor("en"))).toBe(tag);
  });
  it("has 12 months and 7 weekdays that follow the language", () => {
    expect(MONTH_KEYS).toHaveLength(12);
    expect(WEEKDAY_SHORT_KEYS).toHaveLength(7);
    expect(capitalizeFirst(T.da.monthMarch)).toBe("Marts");
    expect(capitalizeFirst(T.en.monthMarch)).toBe("March");
    expect(T.ar.monthMarch).not.toBe(T.en.monthMarch);
    expect(T.es.monShort).toBe("LUN");
    expect(capitalizeFirst("")).toBe("");
  });
});
