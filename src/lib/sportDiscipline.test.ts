import { describe, expect, it } from "vitest";
import { SPORT_ORDER, SPORT_PROFILES } from "@/config/sportProfiles";
import { gradeToSave } from "@/lib/sportGrade";
import { getSportProfile as serverProfile, isValidDiscipline as serverValid } from "../../supabase/functions/_shared/sportProfiles";
import {
  defaultDiscipline,
  disciplineAllowsUnset,
  disciplineFieldLabel,
  disciplineLabel,
  disciplineOptions,
  disciplineToSave,
  hasDisciplinePicker,
  isKnownDiscipline,
  normalizeDiscipline,
} from "./sportDiscipline";

const t = (key: string) => `t:${key}`;
const positions = ["goalkeeper", "defender", "midfielder", "forward"];

describe("sport discipline helper", () => {
  it("offers sparring and poomsae for taekwondo, as before", () => {
    expect(disciplineOptions("taekwondo").map((o) => o.value)).toEqual(["sparring", "poomsae"]);
    expect(disciplineLabel("taekwondo", "sparring", t)).toBe("t:sparring");
    expect(disciplineLabel("taekwondo", "poomsae", t)).toBe("t:poomsae");
    expect(disciplineAllowsUnset("taekwondo")).toBe(false);
    expect(defaultDiscipline("taekwondo")).toBe("sparring");
    expect(disciplineFieldLabel("taekwondo", t)).toBe("t:discipline");
  });

  it("stores the same two values for karate but shows Kumite and Kata", () => {
    expect(disciplineOptions("karate").map((o) => o.value)).toEqual(["sparring", "poomsae"]);
    expect(disciplineLabel("karate", "sparring", t)).toBe("t:disciplineKumite");
    expect(disciplineLabel("karate", "poomsae", t)).toBe("t:disciplineKata");
  });

  it("offers the four football positions with an unset state", () => {
    expect(disciplineOptions("football").map((o) => o.value)).toEqual(positions);
    expect(disciplineAllowsUnset("football")).toBe(true);
    expect(defaultDiscipline("football")).toBeNull();
    expect(disciplineFieldLabel("football", t)).toBe("t:playerPosition");
    expect(disciplineLabel("football", "goalkeeper", t)).toBe("t:positionGoalkeeper");
  });

  it("treats stored sparring on a football player as position not set", () => {
    expect(normalizeDiscipline("football", "sparring")).toBeNull();
    expect(disciplineLabel("football", "sparring", t)).toBeNull();
    expect(disciplineLabel("football", "poomsae", t)).toBeNull();
    expect(disciplineToSave("football", "sparring")).toBeUndefined();
    expect(disciplineToSave("football", "sparring", "sparring")).toBeUndefined();
    expect(disciplineToSave("football", null, "sparring")).toBeUndefined();
  });

  it("has no picker and no label for kickboxing and fitness", () => {
    for (const sport of ["kickboxing", "fitness"]) {
      expect(hasDisciplinePicker(sport)).toBe(false);
      expect(disciplineLabel(sport, "sparring", t)).toBeNull();
      expect(disciplineLabel(sport, "poomsae", t)).toBeNull();
      expect(disciplineLabel(sport, "goalkeeper", t)).toBeNull();
      expect(disciplineToSave(sport, "sparring", "sparring")).toBeUndefined();
    }
  });

  it("never shows a football position for a combat sport", () => {
    expect(disciplineLabel("taekwondo", "goalkeeper", t)).toBeNull();
    expect(disciplineLabel("karate", "forward", t)).toBeNull();
  });

  it("saves a valid choice and keeps position optional", () => {
    expect(disciplineToSave("taekwondo", "poomsae", "sparring")).toBe("poomsae");
    expect(disciplineToSave("karate", "sparring")).toBe("sparring");
    expect(disciplineToSave("football", "midfielder", "sparring")).toBe("midfielder");
    // Clearing a saved position returns the column to its "not set" default.
    expect(disciplineToSave("football", null, "defender")).toBe("sparring");
    expect(normalizeDiscipline("football", "sparring")).toBeNull();
  });

  it("keeps the legacy admin value only for combat sports and only on request", () => {
    expect(disciplineOptions("taekwondo", { includeLegacy: true }).map((o) => o.value)).toEqual(["sparring", "poomsae", "both"]);
    expect(disciplineOptions("football", { includeLegacy: true }).map((o) => o.value)).toEqual(positions);
    expect(disciplineToSave("taekwondo", "both", "sparring")).toBeUndefined();
    expect(disciplineToSave("taekwondo", "both", "sparring", { includeLegacy: true })).toBe("both");
    expect(disciplineLabel("football", "both", t)).toBeNull();
  });

  it("recognises values of any sport for drafts and pre-filled profiles", () => {
    for (const value of ["sparring", "poomsae", ...positions]) expect(isKnownDiscipline(value)).toBe(true);
    for (const value of ["both", "", null, undefined, 3]) expect(isKnownDiscipline(value)).toBe(false);
  });

  it("matches the server's accepted values for every sport", () => {
    const candidates = ["sparring", "poomsae", "both", "", ...positions];
    for (const sport of SPORT_ORDER) {
      for (const value of candidates) {
        expect(serverValid(serverProfile(sport), value)).toBe(normalizeDiscipline(sport, value) !== null);
      }
    }
    expect(serverValid(serverProfile("football"), null)).toBe(false);
  });
});

describe("grade to save", () => {
  it("leaves taekwondo untouched", () => {
    expect(gradeToSave("taekwondo", "white")).toBe("white");
    expect(gradeToSave("taekwondo", "3rd kup")).toBe("3rd kup");
    expect(gradeToSave("taekwondo", "")).toBe("white");
  });

  it("never saves the taekwondo default for another sport", () => {
    expect(gradeToSave("football", "white")).toBe("Begynder");
    expect(gradeToSave("football", "")).toBe("Begynder");
    expect(gradeToSave("football", "1st dan")).toBe("Begynder");
    expect(gradeToSave("football", "Talent")).toBe("Talent");
    expect(gradeToSave("karate", "white")).toBe(SPORT_PROFILES.karate.grades[0]);
    expect(gradeToSave("fitness", "white")).toBe("Nybegynder");
  });
});

describe("weight classes", () => {
  it("exist for combat sports only", () => {
    expect(SPORT_ORDER.filter((slug) => SPORT_PROFILES[slug].hasWeightClasses)).toEqual(["taekwondo", "karate", "kickboxing"]);
  });
});
