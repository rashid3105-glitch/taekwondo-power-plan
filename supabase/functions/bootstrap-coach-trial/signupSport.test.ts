import { describe, expect, it } from "vitest";
import { resolveSignupSport } from "./signupSport.ts";

describe("sport chosen at coach signup", () => {
  it.each(["taekwondo", "karate", "kickboxing", "fitness", "football"])("accepts the known sport %s", (slug) => {
    expect(resolveSignupSport(slug)).toBe(slug);
  });

  it.each([undefined, null, "", "Football", "soccer", "football; drop table clubs", 5, {}, ["football"], "constructor", "__proto__", "toString"])(
    "falls back to taekwondo for %j",
    (value) => {
      expect(resolveSignupSport(value)).toBe("taekwondo");
    },
  );

  it("uses the choice kept with the account when the request names none", () => {
    expect(resolveSignupSport(undefined, "football")).toBe("football");
    expect(resolveSignupSport("soccer", "football")).toBe("football");
    expect(resolveSignupSport("karate", "football")).toBe("karate");
    expect(resolveSignupSport(undefined, "soccer")).toBe("taekwondo");
  });
});
