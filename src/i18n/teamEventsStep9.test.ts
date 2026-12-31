import { describe, expect, it } from "vitest";
import translations from "./translations";
import { TEAM_EVENT_TEXTS } from "./teamEvents";
import { FOOTBALL_TERM_KEYS, sportT } from "@/lib/sportTerms";
const T = translations as unknown as Record<string, Record<string, string>>;
const locales = ["en", "da", "sv", "de", "ar", "no", "es"];
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
const help = ["helpAttendanceFootballSteps", "helpMyTeamEventsTitle", "helpMyTeamEventsSteps", "changelogTeamEventsPlayer"];
const teams = Object.values(FOOTBALL_TERM_KEYS).filter((k) => k.startsWith("footballTeam"));
describe("step 9 texts", () => {
  it.each(locales)("%s has the teams labels, help and changelog", (l) => {
    for (const k of [...help, ...teams]) {
      expect(T[l][k]?.trim(), `${l}:${k}`).toBeTruthy();
      expect(placeholders(T[l][k])).toBe(placeholders(T.en[k]));
    }
    expect(T[l].helpTeamCalendarSteps).not.toMatch(/cannot see|can endnu ikke|können.*noch nicht|todavía no pueden/);
  });
  it.each(locales)("%s says teams, not groups, in football and keeps the old labels in other sports", (l) => {
    const t = (k: string) => T[l][k];
    for (const k of ["clubTeamsTitle", "athleteTeamsLabel", "allTeamsFilter", "clubTeamsHowTo3"]) {
      expect(sportT("football", t)(k)).toBe(T[l][FOOTBALL_TERM_KEYS[k]]);
      for (const sport of ["taekwondo", "karate", "kickboxing", "fitness"]) expect(sportT(sport, t)(k)).toBe(t(k));
    }
    expect(sportT("football", t)("helpAttendanceSteps")).toBe(T[l].helpAttendanceFootballSteps);
  });
  it.each(locales.filter((l) => l !== "en"))("%s has translated player texts and help", (l) => {
    for (const k of help) expect(T[l][k]).not.toBe(T.en[k]);
    for (const k of Object.keys(TEAM_EVENT_TEXTS.en).filter((k) => k.startsWith("my"))) expect(TEAM_EVENT_TEXTS[l][k]).not.toBe(TEAM_EVENT_TEXTS.en[k]);
  });
});
