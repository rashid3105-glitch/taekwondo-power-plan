/**
 * Sport-driven discipline / position helpers.
 *
 * profiles.discipline is one column shared by every sport:
 *  - taekwondo: sparring / poomsae
 *  - karate: the same two stored values, shown as Kumite / Kata
 *  - football: goalkeeper / defender / midfielder / forward (optional)
 *  - kickboxing, fitness: nothing to pick
 *
 * The column is NOT NULL with the default "sparring", so on a football player
 * "sparring" simply means "position not set". Nothing here ever shows a value
 * that does not belong to the athlete's sport.
 */

import { getSportProfile, SPORT_ORDER } from "@/config/sportProfiles";

type T = (key: string) => string;

export interface DisciplineOption {
  /** Value stored in profiles.discipline */
  value: string;
  /** Full label, e.g. "Sparring (Fighter)" */
  labelKey: string;
  /** Compact label for chips and tiles, e.g. "Sparring" */
  shortLabelKey: string;
}

interface Options {
  /** Also accept the legacy admin-only "both" value on combat sports. */
  includeLegacy?: boolean;
}

/** What an unset football position looks like in the database. */
export const DISCIPLINE_DB_DEFAULT = "sparring";

const LEGACY_BOTH: DisciplineOption = { value: "both", labelKey: "disciplineBoth", shortLabelKey: "disciplineBoth" };

export function disciplineOptions(sportSlug: string | null | undefined, opts: Options = {}): DisciplineOption[] {
  const profile = getSportProfile(sportSlug);
  let base: DisciplineOption[] = [];
  if (profile.slug === "taekwondo") {
    base = [
      { value: "sparring", labelKey: "sparring", shortLabelKey: "onbDisciplineSparring" },
      { value: "poomsae", labelKey: "poomsae", shortLabelKey: "onbDisciplinePoomsae" },
    ];
  } else if (profile.slug === "karate") {
    base = [
      { value: "sparring", labelKey: "disciplineKumite", shortLabelKey: "disciplineKumite" },
      { value: "poomsae", labelKey: "disciplineKata", shortLabelKey: "disciplineKata" },
    ];
  } else if (profile.positions?.length) {
    return profile.positions.map((p) => ({ value: p.key, labelKey: p.labelKey, shortLabelKey: p.labelKey }));
  }
  return base.length && opts.includeLegacy ? [...base, LEGACY_BOTH] : base;
}

/** False for kickboxing and fitness: no picker at all. */
export function hasDisciplinePicker(sportSlug: string | null | undefined): boolean {
  return disciplineOptions(sportSlug).length > 0;
}

/** True when the choice is optional (football positions). */
export function disciplineAllowsUnset(sportSlug: string | null | undefined): boolean {
  return !!getSportProfile(sportSlug).positions?.length;
}

export function isValidDiscipline(
  sportSlug: string | null | undefined,
  value: string | null | undefined,
  opts: Options = {},
): boolean {
  return !!value && disciplineOptions(sportSlug, opts).some((o) => o.value === value);
}

/** The stored value when it belongs to the sport, otherwise null. */
export function normalizeDiscipline(
  sportSlug: string | null | undefined,
  value: string | null | undefined,
  opts: Options = {},
): string | null {
  return isValidDiscipline(sportSlug, value, opts) ? (value as string) : null;
}

/** Display label for a stored value; null when it does not belong to the sport. */
export function disciplineLabel(
  sportSlug: string | null | undefined,
  value: string | null | undefined,
  t: T,
): string | null {
  const option = disciplineOptions(sportSlug, { includeLegacy: true }).find((o) => o.value === value);
  return option ? t(option.labelKey) : null;
}

/** Field label: "Player position" for football, "Discipline" otherwise. */
export function disciplineFieldLabel(sportSlug: string | null | undefined, t: T, fallbackKey = "discipline"): string {
  return disciplineAllowsUnset(sportSlug) ? t("playerPosition") : t(fallbackKey);
}

/** Initial choice in a form: "sparring" for taekwondo and karate, nothing otherwise. */
export function defaultDiscipline(sportSlug: string | null | undefined): string | null {
  return isValidDiscipline(sportSlug, DISCIPLINE_DB_DEFAULT) ? DISCIPLINE_DB_DEFAULT : null;
}

/**
 * Value to write to profiles.discipline, or undefined to leave the column alone.
 *
 * - A valid choice is written as is.
 * - No valid choice: nothing is sent, so football, kickboxing and fitness never
 *   get "sparring" written by a form.
 * - Only exception: a football player who clears a previously saved position.
 *   The column cannot be null, so it goes back to the database default, which
 *   is the "position not set" state.
 */
export function disciplineToSave(
  sportSlug: string | null | undefined,
  chosen: string | null | undefined,
  stored?: string | null,
  opts: Options = {},
): string | undefined {
  if (isValidDiscipline(sportSlug, chosen, opts)) return chosen as string;
  if (disciplineAllowsUnset(sportSlug) && isValidDiscipline(sportSlug, stored)) return DISCIPLINE_DB_DEFAULT;
  return undefined;
}

/** True when the value is a discipline or position of any supported sport. */
export function isKnownDiscipline(value: unknown): value is string {
  return typeof value === "string" && SPORT_ORDER.some((slug) => isValidDiscipline(slug, value));
}
