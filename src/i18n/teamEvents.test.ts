import { describe, expect, it } from "vitest";
import translations, { type Locale } from "@/i18n/translations";
import { TEAM_EVENT_TEXTS, teamEventsDateLocale, teamEventsText } from "@/i18n/teamEvents";
import { TEAM_EVENT_STATUSES, TEAM_EVENT_KINDS, TEAM_EVENT_HOME_AWAY } from "@/lib/teamEventsApi";
import { ANSWER_GROUPS } from "@/lib/teamEventsUi";

const LOCALES: Locale[] = ["en", "da", "sv", "de", "ar", "no", "es"];
const T = translations as unknown as Record<Locale, Record<string, string>>;
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(",");

/** Texts that are correctly the same word as in English. */
const SAME_AS_ENGLISH: Record<string, Locale[]> = {
  fStart: ["da", "sv", "no"], fKind: ["da", "no"], kind_training: ["de"], kind_match: ["sv"], ans_no: ["es"],
  fTeam: ["da", "no"],
};

describe("team event texts", () => {
  const keys = Object.keys(TEAM_EVENT_TEXTS.en);

  it("covers exactly the 7 languages", () => {
    expect(Object.keys(TEAM_EVENT_TEXTS).sort()).toEqual([...LOCALES].sort());
  });

  it.each(LOCALES)("%s has every text, with the same placeholders", (locale) => {
    const dict = TEAM_EVENT_TEXTS[locale];
    expect(keys.filter((k) => !dict[k]?.trim())).toEqual([]);
    expect(Object.keys(dict).filter((k) => !(k in TEAM_EVENT_TEXTS.en))).toEqual([]);
    expect(keys.filter((k) => placeholders(dict[k]) !== placeholders(TEAM_EVENT_TEXTS.en[k]))).toEqual([]);
  });

  it.each(LOCALES.filter((l) => l !== "en"))("%s is translated, not left in English", (locale) => {
    const same = keys.filter((k) => TEAM_EVENT_TEXTS[locale][k] === TEAM_EVENT_TEXTS.en[k] && !(SAME_AS_ENGLISH[k] ?? []).includes(locale));
    expect(same).toEqual([]);
  });

  it.each(LOCALES)("%s has a label for every stored value", (locale) => {
    const tt = teamEventsText(locale);
    const wanted = [
      ...TEAM_EVENT_STATUSES.map((s) => `st_${s}`), ...TEAM_EVENT_KINDS.map((k) => `kind_${k}`),
      ...TEAM_EVENT_HOME_AWAY.map((h) => `ha_${h}`), ...ANSWER_GROUPS.map((a) => `ans_${a}`),
      "tabAnswers", "tabSquad", "tabAttendance", "tabAfter",
    ];
    expect(wanted.filter((k) => tt(k) === k)).toEqual([]);
  });

  it.each(LOCALES)("%s never says AI, taekwondo or a risk label", (locale) => {
    const all = Object.values(TEAM_EVENT_TEXTS[locale]).join("\n");
    expect(all).not.toMatch(/\bAI\b|\bKI\b|\bIA\b|ذكاء اصطناعي|taekwondo|tkd|sparring|risk|risiko|riesgo|خطر/i);
  });

  it("fills placeholders and falls back to English for an unknown language", () => {
    expect(teamEventsText("da")("seriesCount", { n: 12 })).toBe("Opretter 12 begivenheder");
    expect(teamEventsText("xx")("upcoming")).toBe("Upcoming");
    expect(teamEventsDateLocale("ar")).toBe("ar-u-nu-latn");
  });

  it.each(LOCALES)("%s has the help and changelog texts", (locale) => {
    for (const key of ["helpTeamCalendarTitle", "helpTeamCalendarSteps", "changelogTeamCalendar"]) {
      expect(T[locale][key]?.trim()).toBeTruthy();
      if (locale !== "en") expect(T[locale][key]).not.toBe(T.en[key]);
      expect(T[locale][key]).not.toMatch(/\bAI\b/);
    }
  });
});
