/**
 * Taekwondo competition rules — language-neutral facts.
 *
 * Every number, date, weight class, poomsae list and link lives here and
 * nowhere else. The texts in ./text/*.ts only hold placeholders such as
 * {gapRound}, so a rule change is a one-line edit in this file.
 */

/** Date the summary was last checked against the official documents. */
export const RULES_LAST_CHECKED = "2026-12-30";

export const SPARRING_FACTS = {
  edition: "World Taekwondo Competition Rules & Interpretation",
  inForce: "2026-11-01",
  links: {
    wt: "https://www.taekwondobond.nl/wp-content/uploads/WT-Competition-Rules-and-Interpretation-November-1-2026.pdf",
    dtaf: "https://www.taekwondo.dk/dommer/kampdommer/",
  },
  points: {
    punchTrunk: 1,
    kickTrunk: 2,
    kickHead: 3,
    turningKickTrunk: 4,
    turningKickHead: 6,
    /** Points the opponent gets for each gam-jeom. */
    gamJeom: 1,
    /** Points the opponent gets for a passivity gam-jeom late in a round. */
    passiveGamJeom: 2,
    passiveWindowSec: 10,
  },
  match: {
    rounds: 3,
    roundSec: 120,
    restSec: 60,
    shorterRoundSec: [60, 90],
    roundsToWin: 2,
  },
  goldenRound: { sec: 60, pointsToWin: 2, gamJeomToLose: 2 },
  pointGap: { bestOfThreeRound: 15, standardMatch: 20 },
  gamJeom: { legInAirSec: 3, airKicks: 4, roundLimit: 5, matchLimit: 10 },
  knockdown: { minCount: 8, breakDays: { senior: 30, junior: 40, cadet: 50 } },
  videoReplay: { requestsPerMatch: 1, withinSec: 5 },
  ages: { cadet: [12, 14], junior: [15, 17], seniorMin: 17 },
  /**
   * Upper limits in kg. "-54" means up to and including 54.0 kg; the over
   * class ("+87") is derived from the last limit.
   */
  weightClasses: {
    seniorMen: [54, 58, 63, 68, 74, 80, 87],
    seniorWomen: [46, 49, 53, 57, 62, 67, 73],
    olympicMen: [58, 68, 80],
    olympicWomen: [49, 57, 67],
    juniorMen: [45, 48, 51, 55, 59, 63, 68, 73, 78],
    juniorWomen: [42, 44, 46, 49, 52, 55, 59, 63, 68],
    cadetBoys: [33, 37, 41, 45, 49, 53, 57, 61, 65],
    cadetGirls: [29, 33, 37, 41, 44, 47, 51, 55, 59],
  },
  alternativeSeniorClassCount: 6,
  weighIn: { randomCheckTolerancePct: 5 },
  denmark: {
    childAges: [8, 11],
    veteranMin: 35,
    aClassKupChildren: 6,
    aClassKupOthers: 4,
    coachMinAge: 15,
    /** Year-month of the edition DTaF has published. */
    dtafEdition: "2026-06",
    championshipsYear: 2026,
    amendment: "2026-11-15",
  },
} as const;

export type WeightGroup = keyof typeof SPARRING_FACTS.weightClasses;

export const WEIGHT_GROUPS: WeightGroup[] = [
  "seniorMen", "seniorWomen", "olympicMen", "olympicWomen",
  "juniorMen", "juniorWomen", "cadetBoys", "cadetGirls",
];

/** ["-54", "-58", …, "+87"] */
export function weightLabels(limits: readonly number[]): string[] {
  return [...limits.map((kg) => `-${kg}`), `+${limits[limits.length - 1]}`];
}

export type PoomsaeGroup =
  | { kind: "cadet" | "junior"; ages?: readonly [number, number] }
  | { kind: "under" | "over"; n: number; ages?: readonly [number, number] };

export const POOMSAE_FACTS = {
  edition: "World Taekwondo Poomsae Competition Rules & Interpretation",
  inForce: "2024-09-30",
  links: {
    wt: "https://www.taekwondo.dk/files/Dokumenter/Statisk/Dommer/2025/Poomsae%20Competition%20Rules%20and%20Interpretation%20(In%20force%20as%20of%20September%2030%202024).pdf",
    dtaf: "https://www.taekwondo.dk/dommer/teknikdommer/",
  },
  score: { max: 10, accuracy: 4, presentation: 6 },
  accuracyDeductions: { small: 0.1, big: 0.3, restart: 0.6, pauseSec: 3 },
  presentationParts: { speedPower: 2, rhythmTempo: 2, energy: 2 },
  otherDeductions: { time: 0.3, boundary: 0.3 },
  warningsToDisqualify: 2,
  time: { recognizedMaxSec: 90, freestyleMinSec: 90, freestyleMaxSec: 100, betweenSec: 30 },
  freestyle: { max: 10, technical: 6, kicksMax: 5, basicAndPracticality: 1, presentation: 4 },
  poomsaePerRound: 2,
  individualGroups: [
    { kind: "cadet", ages: [12, 14] },
    { kind: "junior", ages: [15, 17] },
    { kind: "under", n: 30, ages: [18, 30] },
    { kind: "under", n: 40, ages: [31, 40] },
    { kind: "under", n: 50, ages: [41, 50] },
    { kind: "under", n: 60, ages: [51, 60] },
    { kind: "under", n: 65, ages: [61, 65] },
    { kind: "over", n: 65 },
  ] as readonly PoomsaeGroup[],
  pairTeamGroups: [
    { kind: "cadet" },
    { kind: "junior" },
    { kind: "under", n: 30 },
    { kind: "under", n: 50, ages: [31, 50] },
    { kind: "under", n: 60, ages: [51, 60] },
    { kind: "over", n: 60 },
  ] as readonly PoomsaeGroup[],
  /** `list: null` means: no list printed, see the official document. */
  compulsory: [
    { group: { kind: "cadet" }, scope: "all", list: ["Taegeuk 4", "Taegeuk 5", "Taegeuk 6", "Taegeuk 7", "Taegeuk 8", "Koryo", "Keumgang", "Taebaek"] },
    { group: { kind: "junior" }, scope: "all", list: ["Taegeuk 5", "Taegeuk 6", "Taegeuk 7", "Taegeuk 8", "Koryo", "Keumgang", "Taebaek", "Pyongwon"] },
    { group: { kind: "under", n: 30 }, scope: "all", list: ["Taegeuk 7", "Taegeuk 8", "Koryo", "Keumgang", "Taebaek", "Pyongwon", "Shipjin", "Jitae"] },
    { group: { kind: "under", n: 50 }, scope: "all", list: ["Taegeuk 8", "Koryo", "Keumgang", "Taebaek", "Pyongwon", "Shipjin", "Jitae", "Chonkwon"] },
    { group: { kind: "under", n: 60 }, scope: "all", list: ["Koryo", "Keumgang", "Taebaek", "Pyongwon", "Shipjin", "Jitae", "Chonkwon", "Hansu"] },
    { group: { kind: "under", n: 40 }, scope: "individual", list: null },
    { group: { kind: "under", n: 65 }, scope: "individual", list: null },
    { group: { kind: "over", n: 65 }, scope: "individual", list: null },
    { group: { kind: "over", n: 60 }, scope: "pairTeam", list: null },
  ] as readonly { group: PoomsaeGroup; scope: "all" | "individual" | "pairTeam"; list: readonly string[] | null }[],
} as const;
