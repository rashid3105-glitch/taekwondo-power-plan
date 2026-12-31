import { describe, it, expect } from "vitest";
import { buildSystemPrompt, WADA_LIST_YEAR, type AgeBand } from "./prompts.ts";
import { buildSportContext } from "../_shared/sportContext.ts";

const SPORTS = ["taekwondo", "karate", "kickboxing", "football", "fitness"] as const;
const BANDS: AgeBand[] = ["under13", "13_17", "18plus"];
const all = SPORTS.flatMap((slug) => BANDS.map((band) => ({ slug, band, text: buildSystemPrompt(band, buildSportContext(slug)) })));

/** The category object as the prompt carries it. */
function categories(text: string): Record<string, { status: string; examples: string[]; note?: string; exempt?: string[] }> {
  const start = text.indexOf("AUTHORITATIVE REFERENCE");
  const json = text.slice(text.indexOf("{", start), text.indexOf("\n\nASSESSMENT RULES"));
  return JSON.parse(json);
}
const cat = categories(buildSystemPrompt("18plus", buildSportContext("taekwondo")));
const list = (code: string) => `${cat[code].examples.join(" | ")} | ${cat[code].note ?? ""}`;

describe("anti-doping check uses the WADA 2027 list", () => {
  it("names the 2027 list for every sport and age band, and no longer 2026", () => {
    expect(WADA_LIST_YEAR).toBe(2027);
    for (const { text } of all) {
      expect(text).toContain("WADA 2027 Prohibited List (valid from 1 January 2027)");
      expect(text).not.toMatch(/2026|note_2026|tilføjet/);
    }
  });

  it("keeps the substances that were marked as added in 2026", () => {
    expect(list("S4")).toContain("alfa-naftoflavon (7,8-benzoflavon)");
    expect(list("S4")).toContain("BAM15");
    expect(list("S6")).toContain("flmodafinil");
    expect(list("S6")).toContain("fladrafinil");
    expect(list("S1")).toContain("estere");
    expect(list("M1")).toContain("kulilte (CO)");
    expect(list("M3")).toContain("cellekomponenter");
    expect(list("S2")).toContain("pegmolesatide");
  });

  it("S0 names peptides and flags unnamed, unapproved peptides", () => {
    expect(list("S0")).toContain("BPC-157");
    expect(list("S0")).toContain("ikke er nævnt ved navn, kan stadig være forbudt");
    for (const { text } of all) {
      expect(text).toContain('Flag every unapproved or unclear peptide at minimum as "yellow"');
      expect(text).toContain('as "red" when it is clearly identified as a non-approved peptide');
    }
  });

  it("S3 has the 2027 inhalation limits", () => {
    expect(cat.S3.examples).toContain("formoterol (inhaleret, max 54 µg/24t, max 36 µg/12t)");
    expect(cat.S3.examples).toContain("vilanterol (inhaleret, max 25 µg/24t)");
    expect(cat.S3.examples).toContain("salbutamol (inhaleret, max 1600 µg/24t, max 600 µg/8t)");
    expect(cat.S3.examples).toContain("salmeterol (inhaleret, max 200 µg/24t, max 100 µg/8t)");
  });

  it("S4 and S5 have the new substances", () => {
    for (const name of ["imlunestrant", "seladelpar", "SLU-PP-332", "SLU-PP-915", "meldonium", "tamoxifen"]) expect(list("S4")).toContain(name);
    for (const name of ["eplerenon", "finerenon", "furosemid", "spironolakton"]) expect(list("S5")).toContain(name);
  });

  it("S8 covers THC-like substances and never clears CBD products", () => {
    for (const name of ["delta-9-tetrahydrocannabinol", "delta-8-THC", "delta-10-THC", "HHC", "syntetiske cannabinoider"]) expect(list("S8")).toContain(name);
    expect(cat.S8.exempt).toBeUndefined();
    expect(list("S8")).not.toContain("er undtaget");
    expect(list("S8")).toContain("kan indeholde THC");
    for (const { text } of all) expect(text).toContain('Flag CBD products as "yellow", never "green"');
  });

  it("S9 is prohibited in competition only, with vaginal use permitted", () => {
    expect(cat.S9.status).toBe("prohibited_in_competition_specific_routes");
    expect(cat.S9.note).toBe("Kun forbudt i konkurrence, ved injektion, oral (inkl. bukkal og sublingual) og rektal indgift. Vaginal indgift er tilladt.");
    for (const { text } of all) {
      expect(text).toContain('"forbudt altid" (S0–S5, M1–M3)');
      expect(text).toContain('"kun forbudt i konkurrence" (S6, S7, S8, S9)');
      const always = text.slice(text.indexOf('"forbudt altid" ('), text.indexOf('and "kun forbudt i konkurrence"'));
      expect(always).not.toContain("S9");
      expect(text).toContain("vaginal indgift er tilladt");
    }
  });

  it("classifies each class as always or in competition", () => {
    for (const code of ["S0", "S1", "S2", "S4", "S5", "M1", "M2", "M3"]) expect(cat[code].status).toBe("prohibited_always");
    for (const code of ["S6", "S7", "S8"]) expect(cat[code].status).toBe("prohibited_in_competition");
  });

  it("keeps the P1 wording", () => {
    expect(cat.P1.note).toBe("Forbudt i specifikke sportsgrene (bueskydning, skydning, golf m.fl.). Taekwondo er IKKE på listen.");
    expect(categories(buildSystemPrompt("18plus", buildSportContext("fitness"))).P1.note).toBe(
      "Betablokkere er kun forbudt i specifikke sportsgrene (bueskydning, skydning, golf m.fl.).",
    );
  });

  it("keeps every safety rule", () => {
    for (const { text } of all) {
      expect(text).toContain("Be CONSERVATIVE");
      expect(text).toContain('→ "yellow" (never "green")');
      expect(text).toContain("The list is NOT exhaustive");
      expect(text).toContain("vejledende screening, ikke en garanti");
      expect(text).toContain("strict liability");
      expect(text).toContain("Anti Doping Danmark (antidoping.dk)");
      expect(text).toContain("Global DRO (globaldro.com)");
      expect(text).toContain("Overall flag = most severe across substances (red > yellow > green)");
      expect(text).toContain('NEVER use the words "AI"');
    }
  });
});
