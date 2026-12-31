import { describe, expect, it } from "vitest";
import translations, { type Locale } from "@/i18n/translations";
import { SPORT_PROFILES } from "@/config/sportProfiles";
import {
  FOOTBALL_TERM_KEYS, clubSessionHint, clubSessionLabel, clubSessionName, drillsLabel, experienceLabel,
  hasCombatTechniqueChoices, sessionTypeLabel, sessionsPerWeekLabel, sportName, sportT, startDateLabel,
  tagLabel, weeklyScheduleHintFor,
} from "@/lib/sportTerms";
import { LEVEL_LABEL_KEYS, formatGrade, gradeLabelFor, gradeOptionLabel, gradeOptions } from "@/lib/sportGrade";
import { disciplineFieldLabel, disciplineLabel, disciplineOptions } from "@/lib/sportDiscipline";

const LOCALES: Locale[] = ["en", "da", "sv", "de", "ar", "no", "es"];
const T = translations as unknown as Record<Locale, Record<string, string>>;
const tFor = (locale: Locale) => (key: string) => T[locale][key] ?? `MISSING:${key}`;

/** Every text a football club is shown that was written for football. */
const FOOTBALL_KEYS = [
  "sportFootball", "playerPosition", "positionNotSet",
  "positionGoalkeeper", "positionDefender", "positionMidfielder", "positionForward",
  "levelBeginner", "levelRecreational", "levelIntermediate", "levelTalent", "levelElite", "gradeFieldLevel",
  "footballSession", "footballMatchPlay", "footballMatch", "footballMatchesTitle", "footballMatchAdd",
  "footballMatchNew", "footballMatchCreated", "footballMatchDeleteConfirm", "footballMatchesNone",
  "footballMatchReflectHint", "footballMatchesPast",
  "weeklyScheduleHintSport", "sportExperience", "dayClubSessionHint",
  "scheduleSelfShort", "scheduleRestWarning", "scheduleTapHint", "scheduleRemoveSession", "scheduleAddSession",
  "compPlanTitlePrep", "compPlanPrepSection", "compPrepTrainingLoad", "compPrepSleep", "compPrepHydration",
  "compPrepFood", "compPrepWarmUp", "compPrepRecovery",
  "wpNoLossForSport", "onbClubCreateRefused",
  "helpFootballTitle", "helpFootballSteps", "changelogFootball",
];

/**
 * Texts that are correctly the same word as in English in some languages.
 * Everything else must differ from English, or it was left untranslated.
 */
const SAME_AS_ENGLISH: Record<string, Locale[]> = {
  levelTalent: ["da", "de", "no"],
  levelElite: ["da", "de", "no"],
  footballMatch: ["sv"],
};

const FORBIDDEN = /tkd|taekwondo|sparring|poomsae|kyorugi|تايكوندو|تكواندو|MISSING:/i;

/** Every label a football club gets through the shared helpers. */
function footballLabels(locale: Locale): Record<string, string> {
  const t = tFor(locale);
  const st = sportT("football", t);
  const out: Record<string, string> = {
    clubSessionLabel: clubSessionLabel("football", t),
    clubSessionName: clubSessionName("football", t, locale),
    clubSessionHint: clubSessionHint("football", t, locale),
    weeklyScheduleHint: weeklyScheduleHintFor("football", t),
    experienceLabel: experienceLabel("football", t, locale),
    sportName: sportName("football", locale, t),
    sessionsPerWeek: sessionsPerWeekLabel("football", t, locale),
    startDate: startDateLabel("football", t, locale),
    drills: drillsLabel("football", t, locale),
    diaryTag: tagLabel("football", "sparring", t),
    gradeField: gradeLabelFor("football", t, locale),
    positionField: disciplineFieldLabel("football", t),
  };
  for (const type of ["tkd", "gym", "styrke", "stævne", "selftraining", "rest"]) out[`session:${type}`] = sessionTypeLabel(type, "football", t);
  for (const key of Object.keys(FOOTBALL_TERM_KEYS)) out[`term:${key}`] = st(key);
  for (const g of gradeOptions("football")) {
    out[`grade:${g}`] = formatGrade("football", g, t);
    out[`gradeOption:${g}`] = gradeOptionLabel("football", g, t);
  }
  for (const o of disciplineOptions("football")) out[`position:${o.value}`] = disciplineLabel("football", o.value, t) ?? "";
  // The stored defaults of a taekwondo athlete never show on a football player.
  out.defaultDiscipline = disciplineLabel("football", "sparring", t) ?? "";
  return out;
}

describe("football texts in all 7 locales", () => {
  it.each(LOCALES)("%s has every football text", (locale) => {
    const missing = FOOTBALL_KEYS.filter((k) => !T[locale][k] || !T[locale][k].trim());
    expect(missing).toEqual([]);
  });

  it.each(LOCALES.filter((l) => l !== "en"))("%s does not fall back to the English text", (locale) => {
    const untranslated = FOOTBALL_KEYS.filter(
      (k) => T[locale][k] === T.en[k] && !(SAME_AS_ENGLISH[k] ?? []).includes(locale),
    );
    expect(untranslated).toEqual([]);
  });

  it.each(LOCALES)("%s shows no taekwondo wording to a football club through the shared helpers", (locale) => {
    const labels = footballLabels(locale);
    const offending = Object.entries(labels).filter(([, v]) => FORBIDDEN.test(v));
    expect(offending).toEqual([]);
    const empty = Object.entries(labels).filter(([k, v]) => !v && k !== "defaultDiscipline");
    expect(empty).toEqual([]);
  });

  it.each(LOCALES)("%s football texts never use the word AI", (locale) => {
    expect(FOOTBALL_KEYS.filter((k) => /\bAI\b/.test(T[locale][k] ?? ""))).toEqual([]);
  });

  it("uses the football name for the stored session type and match wording", () => {
    const names = { en: "Football", da: "Fodbold", sv: "Fotboll", de: "Fußball", ar: "كرة القدم", no: "Fotball", es: "Fútbol" };
    for (const locale of LOCALES) {
      expect(clubSessionLabel("football", tFor(locale))).toBe(names[locale]);
      expect(sessionTypeLabel("tkd", "football", tFor(locale))).toBe(names[locale]);
    }
    expect(sessionTypeLabel("stævne", "football", tFor("da"))).toBe("Kamp");
    expect(sessionTypeLabel("stævne", "football", tFor("en"))).toBe("Match");
    expect(sportT("football", tFor("da"))("phaseFocusSparring")).toBe("Kampspil");
    expect(sportT("football", tFor("en"))("drillCatSparring")).toBe("Match play");
    expect(sportT("football", tFor("en"))("competitionsTitle")).toBe("Matches");
    expect(hasCombatTechniqueChoices("football")).toBe(false);
  });
});

describe("levels are translated for display, stored values unchanged", () => {
  it("keeps the stored football, kickboxing and fitness values", () => {
    expect(SPORT_PROFILES.football.grades).toEqual(["Begynder", "Bredde", "Øvet", "Talent", "Elite"]);
    for (const slug of ["football", "kickboxing", "fitness"] as const) {
      expect(Object.keys(LEVEL_LABEL_KEYS[slug]!)).toEqual(SPORT_PROFILES[slug].grades);
      // Danish display is exactly the stored value.
      for (const g of SPORT_PROFILES[slug].grades) expect(formatGrade(slug, g, tFor("da"))).toBe(g);
    }
  });

  it("shows the football levels in each language", () => {
    const expected: Record<Locale, string[]> = {
      en: ["Beginner", "Recreational", "Intermediate", "Talent", "Elite"],
      da: ["Begynder", "Bredde", "Øvet", "Talent", "Elite"],
      sv: ["Nybörjare", "Bredd", "Erfaren", "Talang", "Elit"],
      de: ["Anfänger", "Breitensport", "Fortgeschritten", "Talent", "Elite"],
      ar: ["مبتدئ", "هواة", "متوسط", "موهبة", "نخبة"],
      no: ["Nybegynner", "Bredde", "Øvet", "Talent", "Elite"],
      es: ["Principiante", "Recreativo", "Intermedio", "Talento", "Élite"],
    };
    for (const locale of LOCALES) {
      const t = tFor(locale);
      expect(gradeOptions("football").map((g) => formatGrade("football", g, t))).toEqual(expected[locale]);
      expect(gradeOptions("football").map((g) => gradeOptionLabel("football", g, t))).toEqual(expected[locale]);
      // The help text names the same translated levels.
      for (const name of expected[locale]) expect(T[locale].helpFootballSteps).toContain(name);
    }
  });

  it.each(["kickboxing", "fitness"] as const)("translates every %s level outside Danish", (slug) => {
    for (const locale of LOCALES) {
      const labels = gradeOptions(slug).map((g) => formatGrade(slug, g, tFor(locale)));
      expect(labels.some((l) => l.startsWith("MISSING:"))).toBe(false);
      if (locale === "en" || locale === "de" || locale === "ar" || locale === "es") {
        // None of the Danish-only words is shown as stored.
        expect(labels.filter((l) => /øvet|Nybegynder|Avanceret|Landshold|Klubkonkurrence|Nationalt/i.test(l))).toEqual([]);
      }
    }
  });

  it("leaves karate kyu/dan values as stored", () => {
    for (const g of gradeOptions("karate")) expect(formatGrade("karate", g, tFor("en"))).toBe(g);
  });

  it("returns a translated field label in all 7 locales", () => {
    expect(LOCALES.map((l) => gradeLabelFor("football", tFor(l), l))).toEqual(["Level", "Niveau", "Nivå", "Niveau", "المستوى", "Nivå", "Nivel"]);
    expect(gradeLabelFor("fitness", tFor("es"), "es")).toBe("Nivel de entrenamiento");
    expect(gradeLabelFor("karate", tFor("da"), "da")).toBe("Bælte");
    expect(gradeLabelFor("karate", tFor("en"), "en")).toBe("Belt");
  });
});

describe("taekwondo is unchanged in Danish and English", () => {
  it.each(["da", "en"] as const)("%s keeps the taekwondo labels", (locale) => {
    const t = tFor(locale);
    expect(clubSessionLabel("taekwondo", t)).toBe("TKD");
    expect(sessionTypeLabel("tkd", "taekwondo", t)).toBe("TKD");
    expect(weeklyScheduleHintFor("taekwondo", t)).toBe(T[locale].weeklyScheduleHint);
    expect(experienceLabel("taekwondo", t, locale)).toBe(T[locale].onbExperience);
    expect(gradeLabelFor("taekwondo", t, locale)).toBe(T[locale].beltLevel);
    expect(tagLabel("taekwondo", "sparring", t)).toBe("sparring");
    expect(hasCombatTechniqueChoices("taekwondo")).toBe(true);
    const st = sportT("taekwondo", t);
    for (const key of Object.keys(FOOTBALL_TERM_KEYS)) expect(st(key)).toBe(T[locale][key]);
    expect(clubSessionName("taekwondo", t, locale)).toBe(locale === "da" ? "Taekwondo-træning" : "Taekwondo session");
  });

  it("keeps the English day sentence for taekwondo", () => {
    expect(clubSessionHint("taekwondo", tFor("en"), "en")).toBe(
      "Follow your club's programming. Gym work is scheduled around your taekwondo sessions.",
    );
  });
});

describe("other corrections", () => {
  it("has the weekday abbreviations of the week schedule in all 7 locales", () => {
    const days = ["monShort", "tueShort", "wedShort", "thuShort", "friShort", "satShort", "sunShort"];
    for (const locale of LOCALES) expect(days.filter((k) => !T[locale][k])).toEqual([]);
    // Arabic and Spanish no longer fall back to the English abbreviations.
    for (const locale of ["ar", "es"] as const) expect(days.filter((k) => T[locale][k] === T.en[k])).toEqual([]);
  });

  it("calls the Norwegian goalkeeper Keeper, in the help text too", () => {
    expect(T.no.positionGoalkeeper).toBe("Keeper");
    expect(T.no.helpFootballSteps).toContain("Keeper");
    expect(T.no.helpFootballSteps).not.toContain("Målvakt");
  });

  it("keeps the Danish invite texts word for word", () => {
    expect(T.da.invIntro).toBe("Tager to minutter. Din træner kan se din træningslog og dine testresultater — din dagbog er din egen, medmindre du deler den.");
    expect(T.da.invGuardianText).toBe("Du er under 18, så en forælder eller værge skal godkende, at klubben må bruge dine helbredsdata. Vi holder helbredsfunktionerne lukkede, indtil din værge har sagt ja.");
    expect(`${T.da.invConsentText} ${T.da.invTerms} ${T.da.invAnd} ${T.da.invPrivacy}.`).toBe(
      "Din klub og din træner kan se din træning, dine test og dine aftaler. Din dagbog og dine private noter deles ikke. Jeg accepterer vilkårene og privatlivspolitikken.",
    );
  });

  it("has every invite and coach-onboarding text in all 7 locales", () => {
    const keys = Object.keys(T.da).filter((k) => /^inv[A-Z]/.test(k) || /^onbClub[A-Z]/.test(k));
    expect(keys.length).toBeGreaterThan(40);
    for (const locale of LOCALES) expect(keys.filter((k) => !T[locale][k])).toEqual([]);
  });
});
