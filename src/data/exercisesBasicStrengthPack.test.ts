import { afterEach, describe, expect, it } from "vitest";
import { getAllExercises, getExerciseById, setExerciseLocale } from "./exercises";
import { exercisesBasicStrengthPack } from "./exercisesBasicStrengthPack";
import type { Locale } from "@/i18n/translations";

afterEach(() => setExerciseLocale("en"));

describe("basic strength library exercises", () => {
  it.each(["normal-squat", "db-lateral-raise", "db-front-raise"])("registers %s exactly once", (id) => {
    expect(getAllExercises().filter(exercise => exercise.id === id)).toHaveLength(1);
    expect(getExerciseById(id)?.category).toBe("strength");
  });

  it.each<Locale>(["da", "en", "sv", "de", "ar", "no", "es"])("resolves all three exercises in %s", (locale) => {
    setExerciseLocale(locale);
    for (const entry of Object.values(exercisesBasicStrengthPack)) {
      const exercise = getExerciseById(entry.id)!;
      expect(exercise.name).toBe(entry[locale].name);
      expect(exercise.notes).toBe(entry[locale].notes);
      expect(exercise.whyItMatters).toBe(entry[locale].whyItMatters);
      expect(exercise.notes.length).toBeGreaterThan(20);
    }
  });
});