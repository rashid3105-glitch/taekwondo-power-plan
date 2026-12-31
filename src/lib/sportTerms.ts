/**
 * Sport-driven terminology helpers (phase 5).
 *
 * Taekwondo clubs keep the existing, fully translated strings. Other sports get
 * generic labels built from the sport's own name, so no screen says "Taekwondo"
 * to a karate, kickboxing or fitness club.
 */

import { getSportProfile } from "@/config/sportProfiles";
import type { Locale } from "@/i18n/translations";

type T = (key: string) => string;

/** Use translated football names when available; preserve existing sport labels. */
export function sportName(sportSlug: string | null | undefined, locale?: Locale, t?: T): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "football") return t ? t("sportFootball") : locale === "da" ? p.name : p.nameEn;
  if (p.slug === "fitness") {
    return locale === "en" ? p.nameEn : p.name;
  }
  return p.name;
}

/** "Started taekwondo" → "Started karate" / "Start date" for fitness. */
export function startDateLabel(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("tkdStartDate");
  if (p.slug === "fitness") return t("sportStartDateGeneric");
  return `${t("sportStartedPrefix")} ${sportName(p.slug, locale, t)}`;
}

/** Short badge label: "TKD/week" → "Karate/week" / "Sessions/week". */
export function sessionsPerWeekLabel(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("tkdPerWeek");
  if (p.slug === "fitness") return t("sessionsPerWeekGeneric");
  return `${sportName(p.slug, locale, t)}/${t("perWeekSuffix")}`;
}

/** Library drills label: "Taekwondo Drills" → "Karate Drills" / "Drills". */
export function drillsLabel(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("libDrillsLabel");
  if (p.slug === "fitness") return t("drillsGeneric");
  return `${sportName(p.slug, locale, t)}-${t("drillsGeneric").toLowerCase()}`;
}

/** Hint under the discipline picker. */
export function disciplineHintFor(sportSlug: string | null | undefined, t: T): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("disciplineHint");
  return t("disciplineHintGeneric");
}

/* ------------------------------------------------------------------ */
/* Club session ("tkd" is the stored type for a session in the club's  */
/* own sport) and football wording.                                    */
/* ------------------------------------------------------------------ */

const SPORT_NAME_KEY: Record<string, string> = {
  karate: "sportKarate",
  kickboxing: "sportKickboxing",
  fitness: "sportFitness",
  football: "sportFootball",
};

/**
 * Short label for the stored session type "tkd": "TKD" for taekwondo, the
 * short sport name for every other sport (football: Fodbold / Football / …).
 */
export function clubSessionLabel(sportSlug: string | null | undefined, t: T): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("sessionTypeTkd");
  return t(SPORT_NAME_KEY[p.slug]);
}

/** Sport name as it reads inside a sentence (German keeps its capital). */
function sportInSentence(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  const p = getSportProfile(sportSlug);
  const name = p.slug === "taekwondo" ? p.name : t(SPORT_NAME_KEY[p.slug]);
  return locale === "de" ? name : name.toLowerCase();
}

/** Long badge label for a club session, e.g. "Football session". */
export function clubSessionName(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "football") return t("footballSession");
  const isNordic = locale === "da" || locale === "no" || locale === "sv";
  return isNordic ? p.sessionLabel : p.sessionLabelEn;
}

/** Sentence shown on a club-session day without exercises. */
export function clubSessionHint(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  return t("dayClubSessionHint").replace("{sport}", sportInSentence(sportSlug, t, locale));
}

/** Hint above the week schedule picker. */
export function weeklyScheduleHintFor(sportSlug: string | null | undefined, t: T): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("weeklyScheduleHint");
  return t("weeklyScheduleHintSport").replace("{sport}", clubSessionLabel(p.slug, t));
}

/** "TKD experience" → "Football experience". */
export function experienceLabel(sportSlug: string | null | undefined, t: T, locale?: Locale): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return t("onbExperience");
  const name = locale === "en" || locale === "de" ? clubSessionLabel(p.slug, t) : sportInSentence(p.slug, t, locale);
  return t("sportExperience").replace("{sport}", name);
}

/**
 * Texts that read differently for a football club: "match" instead of
 * "competition/stævne", "match play" where the stored value is "sparring",
 * and the sport name where the stored session type is "tkd". Stored values
 * never change; only the label does.
 */
export const FOOTBALL_TERM_KEYS: Record<string, string> = {
  sessionTypeTkd: "sportFootball",
  clubTeamsTitle: "footballTeamsTitle",
  athleteTeamsLabel: "footballTeamsTitle",
  allTeamsFilter: "footballTeamsAll",
  clubTeamsSubtitle: "footballTeamsSubtitle",
  clubTeamsEmpty: "footballTeamsEmpty",
  clubTeamsLoadError: "footballTeamsLoadError",
  clubTeamNew: "footballTeamNew",
  clubTeamNamePlaceholder: "footballTeamNamePlaceholder",
  clubTeamCreate: "footballTeamCreate",
  clubTeamCreated: "footballTeamCreated",
  clubTeamSaved: "footballTeamSaved",
  clubTeamSaveError: "footballTeamSaveError",
  clubTeamDuplicate: "footballTeamDuplicate",
  clubTeamManageMembers: "footballTeamPlayers",
  clubTeamMembersLabel: "footballTeamPlayersLabel",
  clubTeamSearchAthletes: "footballTeamSearchPlayers",
  clubTeamNoAthletes: "footballTeamNoPlayers",
  clubTeamsCoachOnly: "footballTeamsCoachOnly",
  clubTeamDeleted: "footballTeamDeleted",
  clubTeamDeleteError: "footballTeamDeleteError",
  clubTeamDeleteNotEmpty: "footballTeamDeleteNotEmpty",
  clubTeamDeleteConfirmTitle: "footballTeamDeleteConfirmTitle",
  clubTeamDeleteConfirmBody: "footballTeamDeleteConfirmBody",
  clubTeamsHowToTitle: "footballTeamsHowToTitle",
  clubTeamsHowTo1: "footballTeamsHowTo1",
  clubTeamsHowTo2: "footballTeamsHowTo2",
  clubTeamsHowTo3: "footballTeamsHowTo3",
  clubTeamsHowTo4: "footballTeamsHowTo4",
  helpAttendanceSteps: "helpAttendanceFootballSteps",

  sessionTypeStaevne: "footballMatch",
  phaseFocusSparring: "footballMatchPlay",
  drillCatSparring: "footballMatchPlay",
  competitionsTitle: "footballMatchesTitle",
  competitionsAdd: "footballMatchAdd",
  competitionsNew: "footballMatchNew",
  competitionsCreated: "footballMatchCreated",
  competitionsDeleteConfirm: "footballMatchDeleteConfirm",
  competitionsNoneTitle: "footballMatchesNone",
  competitionsReflectHint: "footballMatchReflectHint",
  reflectionPastTitle: "footballMatchesPast",
};

/** The key to translate for this sport: the football variant when one exists. */
export function sportTermKey(sportSlug: string | null | undefined, key: string): string {
  if (getSportProfile(sportSlug).slug !== "football") return key;
  return FOOTBALL_TERM_KEYS[key] ?? key;
}

/** A `t` that applies the sport's wording. */
export function sportT(sportSlug: string | null | undefined, t: T): T {
  return (key: string) => t(sportTermKey(sportSlug, key));
}

const SESSION_TYPE_KEY: Record<string, string> = {
  tkd: "sessionTypeTkd",
  gym: "sessionTypeGym",
  styrke: "sessionTypeStyrke",
  "stævne": "sessionTypeStaevne",
  selftraining: "sessionTypeSelftraining",
  rest: "sessionTypeRest",
};

/** Label for a stored session type in the club's own wording. */
export function sessionTypeLabel(type: string | null | undefined, sportSlug: string | null | undefined, t: T): string {
  if (type === "tkd") return clubSessionLabel(sportSlug, t);
  return t(sportTermKey(sportSlug, SESSION_TYPE_KEY[type ?? "rest"] ?? "sessionTypeRest"));
}

/** Stored diary tags that have a translated label; any other tag is free text. */
export const DIARY_PRESET_TAGS = ["competition", "recovery", "technique", "sparring", "strength", "cardio", "flexibility", "mindset"] as const;

/**
 * Label for a stored diary tag. The stored value never changes. Football reads
 * "match play" for "sparring" and "match" for "competition".
 */
export function tagLabel(sportSlug: string | null | undefined, tag: string, t: T): string {
  if (!(DIARY_PRESET_TAGS as readonly string[]).includes(tag)) return tag;
  if (getSportProfile(sportSlug).slug === "football") {
    if (tag === "sparring") return t("footballMatchPlay").toLowerCase();
    if (tag === "competition") return t("footballMatch").toLowerCase();
  }
  return t(`diaryTag_${tag}`);
}

/**
 * The season calendar help steps in the club's wording: the sport's own
 * session label instead of "TKD", and for football matches instead of
 * competitions. Taekwondo gets the text unchanged.
 */
export function seasonCalendarHelpSteps(sportSlug: string | null | undefined, text: string, t: T): string {
  const p = getSportProfile(sportSlug);
  if (p.slug === "taekwondo") return text;
  const label = clubSessionLabel(p.slug, t);
  const lines = text.split("\n").map((line) => {
    if (p.slug === "football" && line.startsWith("4.")) return t("helpSeasonCalFootball4");
    if (p.slug === "football" && line.startsWith("6.")) return t("helpSeasonCalFootball6");
    return line;
  });
  return lines.join("\n").replace(/TKD/g, label);
}

/** Text under the day-dot legend on the Help page. */
export function dayDotsHelpText(sportSlug: string | null | undefined, t: T): string {
  return t("helpDayDotsDesc").replace("{sport}", clubSessionLabel(sportSlug, t));
}

/** Heading of the athlete's first onboarding step. */
export function onboardingStep1TitleKey(sportSlug: string | null | undefined): string {
  return getSportProfile(sportSlug).slug === "football" ? "onbFootballStep1Title" : "onbAthleteStep1Title";
}

/**
 * Weight from a form field. Sports without weight classes may leave it empty.
 * `value` is undefined when nothing valid was entered, so no 0 or NaN is saved.
 */
export function parseOptionalWeight(
  sportSlug: string | null | undefined,
  raw: string | null | undefined,
): { ok: boolean; value?: number } {
  const text = String(raw ?? "").trim().replace(",", ".");
  const required = getSportProfile(sportSlug).hasWeightClasses !== false;
  if (!text) return { ok: !required };
  const n = Number(text);
  if (!Number.isFinite(n) || n <= 0) return { ok: false };
  return { ok: true, value: n };
}

/** Football has no poomsae/kyorugi split and no poomsae technique category. */
export function hasCombatTechniqueChoices(sportSlug: string | null | undefined): boolean {
  return getSportProfile(sportSlug).slug !== "football";
}
