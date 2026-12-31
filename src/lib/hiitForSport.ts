/**
 * The interval library as a club in a given sport sees it.
 *
 * The workouts are written for taekwondo. Football hides every workout built
 * on kicks and shows the remaining rounds workout as match play, with football
 * wording and without the Korean terms. Every other sport gets the library
 * unchanged.
 */
import { HIIT_WORKOUTS, type HiitInterval, type HiitWorkout } from "@/data/hiitWorkouts";
import { getSportProfile } from "@/config/sportProfiles";

type T = (key: string) => string;
export type HiitCategory = HiitWorkout["category"];

const ALL_CATEGORIES: HiitCategory[] = ["kicks", "conditioning", "footwork", "sparring"];

function isFootball(sportSlug: string | null | undefined): boolean {
  return getSportProfile(sportSlug).slug === "football";
}

function footballRounds(base: HiitWorkout, t: T): HiitWorkout {
  let round = 0;
  const intervals: HiitInterval[] = base.intervals.map((iv, i) => {
    if (iv.type === "WORK") {
      round += 1;
      return { name: t("hiitFbRound").replace("{n}", String(round)), type: "WORK", duration: iv.duration, description: t(`hiitFbRound${Math.min(round, 3)}`) };
    }
    const last = i === base.intervals.length - 1;
    return {
      name: t(last ? "hiitFbCoolDown" : "hiitFbActiveRest"),
      type: "REST",
      duration: iv.duration,
      description: t(last ? "hiitFbCoolDownDesc" : "hiitFbActiveRestDesc"),
    };
  });
  return { id: base.id, category: base.category, level: base.level, name: t("hiitFbRoundsName"), description: t("hiitFbRoundsDesc"), intervals };
}

/** Workouts offered to the sport. */
export function hiitWorkoutsForSport(sportSlug: string | null | undefined, t: T): HiitWorkout[] {
  if (!isFootball(sportSlug)) return HIIT_WORKOUTS;
  return HIIT_WORKOUTS.filter((w) => w.category !== "kicks" && !w.usesKicks).map((w) =>
    w.category === "sparring" ? footballRounds(w, t) : w,
  );
}

/** Categories that have at least one workout for the sport, in display order. */
export function hiitCategoriesForSport(sportSlug: string | null | undefined, t: T): HiitCategory[] {
  const present = new Set(hiitWorkoutsForSport(sportSlug, t).map((w) => w.category));
  return ALL_CATEGORIES.filter((c) => present.has(c));
}

/** Category label: football reads "match play" where the stored category is "sparring". */
export function hiitCategoryLabel(sportSlug: string | null | undefined, category: HiitCategory, t: T): string {
  if (category === "sparring" && isFootball(sportSlug)) return t("footballMatchPlay");
  return t(`hiitCat_${category}`);
}
