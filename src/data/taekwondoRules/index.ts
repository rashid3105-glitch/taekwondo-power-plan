import type { Locale } from "@/i18n/translations";
import { POOMSAE_FACTS, RULES_LAST_CHECKED, SPARRING_FACTS } from "./facts";
import { en, type RulesKey, type RulesText } from "./text/en";
import { da } from "./text/da";
import { sv } from "./text/sv";
import { de } from "./text/de";
import { ar } from "./text/ar";
import { no } from "./text/no";
import { es } from "./text/es";

export * from "./facts";
export type { RulesKey, RulesText };

/** Typed per locale: a missing or extra key in any locale is a compile error. */
export const RULES_TEXT: Record<Locale, RulesText> = { en, da, sv, de, ar, no, es };

const INTL_TAG: Record<Locale, string> = {
  en: "en-GB", da: "da-DK", sv: "sv-SE", de: "de-DE", ar: "ar-u-nu-latn", no: "nb-NO", es: "es-ES",
};

const isRtl = (locale: Locale) => locale === "ar";

export function formatRulesDate(iso: string, locale: Locale): string {
  const monthOnly = iso.length === 7;
  const d = new Date(`${monthOnly ? `${iso}-01` : iso}T00:00:00Z`);
  return new Intl.DateTimeFormat(INTL_TAG[locale], {
    ...(monthOnly ? {} : { day: "numeric" as const }),
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(d);
}

/** 4 → "4.0" / "4,0" depending on locale. */
export function formatScore(n: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_TAG[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
}

const range = (r: readonly number[]) => `${r[0]}–${r[1]}`;
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** Every placeholder used by the texts, built from the facts. */
export function rulesParams(locale: Locale): Record<string, string> {
  const s = SPARRING_FACTS;
  const p = POOMSAE_FACTS;
  const score = (n: number) => formatScore(n, locale);
  const raw: Record<string, string | number> = {
    lastChecked: formatRulesDate(RULES_LAST_CHECKED, locale),
    spInForce: formatRulesDate(s.inForce, locale),
    pmInForce: formatRulesDate(p.inForce, locale),
    gamJeom: s.points.gamJeom,
    passivePts: s.points.passiveGamJeom,
    passiveSec: s.points.passiveWindowSec,
    rounds: s.match.rounds,
    roundMin: s.match.roundSec / 60,
    restMin: s.match.restSec / 60,
    shortA: clock(s.match.shorterRoundSec[0]),
    shortB: clock(s.match.shorterRoundSec[1]),
    roundsToWin: s.match.roundsToWin,
    goldenMin: s.goldenRound.sec / 60,
    goldenPts: s.goldenRound.pointsToWin,
    goldenGj: s.goldenRound.gamJeomToLose,
    gapRound: s.pointGap.bestOfThreeRound,
    gapMatch: s.pointGap.standardMatch,
    legAirSec: s.gamJeom.legInAirSec,
    airKicks: s.gamJeom.airKicks,
    gjRound: s.gamJeom.roundLimit,
    gjMatch: s.gamJeom.matchLimit,
    kdCount: s.knockdown.minCount,
    brSenior: s.knockdown.breakDays.senior,
    brJunior: s.knockdown.breakDays.junior,
    brCadet: s.knockdown.breakDays.cadet,
    vrCount: s.videoReplay.requestsPerMatch,
    vrSec: s.videoReplay.withinSec,
    cadetAges: range(s.ages.cadet),
    juniorAges: range(s.ages.junior),
    seniorMin: s.ages.seniorMin,
    wtExLabel: `-${s.weightClasses.seniorMen[0]}`,
    wtExKg: score(s.weightClasses.seniorMen[0]),
    altClasses: s.alternativeSeniorClassCount,
    wiPct: s.weighIn.randomCheckTolerancePct,
    childAges: range(s.denmark.childAges),
    vetMin: s.denmark.veteranMin,
    kupChild: s.denmark.aClassKupChildren,
    kupOther: s.denmark.aClassKupOthers,
    coachMin: s.denmark.coachMinAge,
    dtafEdition: formatRulesDate(s.denmark.dtafEdition, locale),
    dmYear: s.denmark.championshipsYear,
    amendDate: formatRulesDate(s.denmark.amendment, locale),
    pmMax: score(p.score.max),
    pmAcc: score(p.score.accuracy),
    pmPres: score(p.score.presentation),
    pauseSec: p.accuracyDeductions.pauseSec,
    warnDq: p.warningsToDisqualify,
    recMax: p.time.recognizedMaxSec,
    fsMin: p.time.freestyleMinSec,
    fsMax: p.time.freestyleMaxSec,
    betweenSec: p.time.betweenSec,
    fsMaxScore: score(p.freestyle.max),
    fsTech: score(p.freestyle.technical),
    fsPres: score(p.freestyle.presentation),
    fsKicks: score(p.freestyle.kicksMax),
    fsBasic: score(p.freestyle.basicAndPracticality),
    perRound: p.poomsaePerRound,
  };
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)]));
}

/**
 * Resolve one text. Unknown placeholders are left visible so a typo shows up
 * in tests. In Arabic every inserted value is wrapped in a left-to-right
 * isolate so numbers, ranges and dates keep their order inside RTL sentences.
 */
export function rulesText(locale: Locale, key: RulesKey, extra?: Record<string, string | number>): string {
  const params = { ...rulesParams(locale), ...(extra ?? {}) } as Record<string, string | number>;
  // Values with Arabic letters (dates) already read right-to-left.
  const wrap = (v: string) => (isRtl(locale) && !/[\u0600-\u06FF]/.test(v) ? `\u2066${v}\u2069` : v);
  return RULES_TEXT[locale][key].replace(/\{(\w+)\}/g, (m, name) =>
    name in params ? wrap(String(params[name])) : m,
  );
}
