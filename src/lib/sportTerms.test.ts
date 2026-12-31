import { describe, expect, it } from "vitest";
import translations, { type Locale } from "@/i18n/translations";
import { SPORT_ORDER, SPORT_PROFILES, getSportProfile } from "@/config/sportProfiles";
import { sportName, sessionsPerWeekLabel, startDateLabel, drillsLabel } from "./sportTerms";
import { getActiveDiscipline, SPORT_PROFILES as serverProfiles } from "../../supabase/functions/_shared/sportProfiles";
import { buildProgramRules } from "../../supabase/functions/generate-plan/programRules";

const locales: Locale[] = ["da", "en", "sv", "de", "ar", "no", "es"];
const footballNames = ["Fodbold", "Football", "Fotboll", "Fußball", "كرة القدم", "Fotball", "Fútbol"];
const positionKeys = ["goalkeeper", "defender", "midfielder", "forward"];

describe("football profile", () => {
  it("adds football fifth without changing the default or match-analysis eligibility", () => {
    expect(SPORT_ORDER).toEqual(["taekwondo", "karate", "kickboxing", "fitness", "football"]);
    expect(getSportProfile(null).slug).toBe("taekwondo");
    expect(getSportProfile("unknown").slug).toBe("taekwondo");
    expect(SPORT_ORDER.filter((slug) => SPORT_PROFILES[slug].hasMatchAnalysis)).toEqual(["taekwondo"]);
    expect(SPORT_ORDER.filter((slug) => SPORT_PROFILES[slug].positions)).toEqual(["football"]);
  });
  it("uses the requested football levels, skills, formats and tests", () => {
    const football = SPORT_PROFILES.football;
    expect(football.grades).toEqual(["Begynder", "Bredde", "Øvet", "Talent", "Elite"]);
    expect(football.skillGroups).toEqual([
      { group: "Teknik", skills: ["Førsteberøring", "Pasning", "Dribling", "Afslutning", "Hovedspil"] },
      { group: "Taktik", skills: ["Positionering", "Presspil", "Omstilling", "Spilopbygning"] },
      { group: "Forsvar", skills: ["1v1 forsvar", "Tackling", "Opdækning"] },
      { group: "Målmand", skills: ["Greb", "Udspil", "Feltarbejde", "1v1 redninger"] },
    ]);
    expect(football.competitionFormats).toEqual(["11-mands", "8-mands", "5-mands"]);
    expect(football.testBattery).toEqual(["sprint_10m", "sprint_20m", "cmj", "yoyo", "agility_t_test"]);
    expect(football.positions?.map((p) => p.key)).toEqual(positionKeys);
  });
  it("keeps both football profiles in sync outside the English skill taxonomy", () => {
    for (const key of ["slug", "name", "nameEn", "gradeLabel", "gradeLabelEn", "grades", "skillLabel", "skillLabelEn", "competitionFormats", "testBattery", "sessionLabel", "sessionLabelEn", "hasMatchAnalysis", "positions"] as const) {
      expect(serverProfiles.football[key]).toEqual(SPORT_PROFILES.football[key]);
    }
    expect(serverProfiles.football.demands).toEqual(["repeated sprint ability", "aerobic capacity for a full match", "acceleration/deceleration and change of direction", "hamstring/groin/knee/ankle robustness"]);
  });
});

describe("football position context", () => {
  it.each([undefined, null, "", "sparring", "poomsae", "unknown"])("does not default position %s to goalkeeper", (key) => {
    expect(getActiveDiscipline(serverProfiles.football, key)).toBeNull();
  });
  it.each(positionKeys)("keeps %s as context and uses general programming rules", (key) => {
    const active = getActiveDiscipline(serverProfiles.football, key);
    expect(active?.key).toBe(key);
    expect(active?.focus).toBeTruthy();
    expect(buildProgramRules(serverProfiles.football, active)).toContain("Balance strength, power, conditioning and mobility");
    expect(buildProgramRules(serverProfiles.football, active)).not.toContain("kicking and striking");
  });
  it("uses general rules when football has no position", () => {
    expect(buildProgramRules(serverProfiles.football, null)).toContain("Match the physical demands listed above");
  });
  it.each(["taekwondo", "karate"] as const)("preserves %s combat discipline fallback and rules", (slug) => {
    const sport = serverProfiles[slug];
    expect(getActiveDiscipline(sport, "unknown")?.key).toBe("sparring");
    expect(getActiveDiscipline(sport, undefined)?.key).toBe("sparring");
    expect(buildProgramRules(sport, getActiveDiscipline(sport, "sparring"))).toContain("Focus on neural drive over hypertrophy");
    expect(buildProgramRules(sport, getActiveDiscipline(sport, "poomsae"))).toContain("Build muscular endurance for sustained form performance");
  });
  it.each(["kickboxing", "fitness"] as const)("keeps %s without a discipline", (slug) => {
    expect(getActiveDiscipline(serverProfiles[slug], "sparring")).toBeNull();
    expect(buildProgramRules(serverProfiles[slug], null)).toContain("Match the physical demands listed above");
  });
});

describe("localized football terminology", () => {
  it.each(locales)("localizes football and weekly labels in %s", (locale) => {
    const t = (key: string) => translations[locale][key as keyof typeof translations.en];
    const name = footballNames[locales.indexOf(locale)];
    expect(sportName("football", locale, t)).toBe(name);
    expect(sessionsPerWeekLabel("football", t, locale)).toBe(`${name}/${t("perWeekSuffix")}`);
    expect(startDateLabel("football", t, locale)).toBe(`${t("sportStartedPrefix")} ${name}`);
    expect(drillsLabel("football", t, locale)).toBe(`${name}-${t("drillsGeneric").toLowerCase()}`);
    expect(sportName("football", locale)).toBe(locale === "da" ? "Fodbold" : "Football");
    for (const key of ["positionGoalkeeper", "positionDefender", "positionMidfielder", "positionForward", "playerPosition", "positionNotSet"] as const) expect(t(key)).toBeTruthy();
  });
  it("preserves existing translated labels for taekwondo and fitness", () => {
    const t = (key: string) => translations.da[key as keyof typeof translations.en];
    expect(sessionsPerWeekLabel("taekwondo", t, "da")).toBe(t("tkdPerWeek"));
    expect(sessionsPerWeekLabel("fitness", t, "da")).toBe(t("sessionsPerWeekGeneric"));
    expect(sportName("karate", "en", t)).toBe("Karate");
    expect(sportName("kickboxing", "en", t)).toBe("Kickboxing");
  });
});
