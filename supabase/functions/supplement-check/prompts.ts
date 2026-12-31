import { buildSportContext, type SportContext } from "../_shared/sportContext.ts";

export type AgeBand = "under13" | "13_17" | "18plus";

// WADA 2027 Prohibited List, valid from 1 January 2027.
// MUST be reviewed and updated yearly when WADA publishes a new list.
const WADA_2027_CATEGORIES = {
  S0: { status: "prohibited_always", title: "Ikke-godkendte stoffer", examples: ["stoffer uden myndighedsgodkendelse til human brug (research chemicals)", "ikke-godkendte peptider, fx BPC-157"], note: "Peptider er nævnt som eksempler. Et peptid, der ikke er nævnt ved navn, kan stadig være forbudt (S0 eller en anden klasse, fx S2 eller S4)." },
  S1: { status: "prohibited_always", title: "Anabole stoffer", examples: ["testosteron og dets estere (cypionat, propionat, enantat m.fl.)", "nandrolon", "stanozolol", "trenbolon", "clenbuterol", "SARMs: ostarine, ligandrol (LGD-4033), RAD-140, andarine, YK-11"], note: "Estere af forbudte anabole stoffer er eksplicit forbudt." },
  S2: { status: "prohibited_always", title: "Peptidhormoner, vækstfaktorer og mimetika", examples: ["EPO og EPO-mimetika (inkl. pegmolesatide)", "væksthormon (hGH)", "IGF-1", "hCG (kun mænd)", "LH (kun mænd)"] },
  S3: { status: "prohibited_always_except_inhaled_limits", title: "Beta-2-agonister", examples: ["salbutamol (inhaleret, max 1600 µg/24t, max 600 µg/8t)", "formoterol (inhaleret, max 54 µg/24t, max 36 µg/12t)", "salmeterol (inhaleret, max 200 µg/24t, max 100 µg/8t)", "vilanterol (inhaleret, max 25 µg/24t)"], note: "Alle administrationsveje udover specifikt tilladte inhalationer er forbudt." },
  S4: { status: "prohibited_always", title: "Hormon- og metaboliske modulatorer", examples: ["aromatasehæmmere (anastrozol, letrozol, exemestan)", "SERMs (tamoxifen, clomifen, raloxifen)", "andre anti-østrogener, fx imlunestrant", "meldonium", "insuliner", "alfa-naftoflavon (7,8-benzoflavon)", "BAM15", "seladelpar (PPAR-delta-agonist)", "SLU-PP-332", "SLU-PP-915"], note: "Alfa-naftoflavon og BAM15 er fundet i kosttilskud / research chemicals. SLU-PP-332 og SLU-PP-915 er metaboliske modulatorer, der virker på den oxidative metabolisme." },
  S5: { status: "prohibited_always", title: "Diuretika og maskeringsmidler", examples: ["furosemid", "spironolakton", "eplerenon", "finerenon", "probenecid", "hydrochlorothiazid", "acetazolamid", "desmopressin"] },
  S6: { status: "prohibited_in_competition", title: "Stimulanser", examples: ["amfetamin", "kokain", "methylphenidat", "modafinil", "flmodafinil", "fladrafinil", "DMAA (methylhexanamin)", "DMHA", "efedrin (over grænse)", "ephedrin-analoger"], note: "Modafinil-analogerne flmodafinil og fladrafinil findes ofte i kosttilskud." },
  S7: { status: "prohibited_in_competition", title: "Narkotika", examples: ["morfin", "oxycodon", "fentanyl", "metadon", "heroin", "hydromorfon"] },
  S8: { status: "prohibited_in_competition", title: "Cannabinoider", examples: ["THC (delta-9-tetrahydrocannabinol)", "stoffer der efterligner THC, fx delta-8-THC, delta-10-THC og HHC (hexahydrocannabinol)", "syntetiske cannabinoider"], note: "CBD (cannabidiol) er i sig selv ikke forbudt, men CBD-produkter udvundet af cannabisplanter kan indeholde THC, som er forbudt. Flag derfor CBD-produkter som \"yellow\", ikke \"green\"." },
  S9: { status: "prohibited_in_competition_specific_routes", title: "Glukokortikoider", examples: ["prednison", "prednisolon", "dexamethason", "betamethason", "triamcinolon"], note: "Kun forbudt i konkurrence, ved injektion, oral (inkl. bukkal og sublingual) og rektal indgift. Vaginal indgift er tilladt." },
  M1: { status: "prohibited_always", title: "Manipulation af blod og blodkomponenter", examples: ["bloddoping (autolog/homolog/heterolog transfusion)", "kunstige iltbærere / hæmoglobinprodukter"], note: "Selve udtagning af blod er også forbudt (med få undtagelser). M1.4: ikke-diagnostisk brug af kulilte (CO)." },
  M2: { status: "prohibited_always", title: "Kemisk og fysisk manipulation", examples: ["urinmanipulation / -substitution", "intravenøs infusion over 100 mL/12t uden medicinsk grund"] },
  M3: { status: "prohibited_always", title: "Gen- og celledoping", examples: ["nukleinsyrer eller analoger der ændrer genomet/genekspression", "brug af normale eller genmodificerede celler", "cellekomponenter (kerner, mitokondrier, ribosomer)"] },
  P1: { status: "prohibited_in_specific_sports", title: "Betablokkere", examples: ["propranolol", "atenolol", "metoprolol", "bisoprolol"], note: "Forbudt i specifikke sportsgrene (bueskydning, skydning, golf m.fl.). Taekwondo er IKKE på listen." },
} as const;

/** The list year the screening is based on. */
export const WADA_LIST_YEAR = 2027;

export const buildSystemPrompt = (band: AgeBand, ctx: SportContext = buildSportContext(null)) => {
  // Taekwondo renders exactly the original text; other sports get their own name.
  const sportDa = ctx.sport.name;
  const sportEn = ctx.sport.nameEn.toLowerCase();
  // Fitness is not a sport with its own federation on the Prohibited List, so
  // it is never described as "not on the list": only the general rule is stated.
  const namedSport = ctx.sport.slug !== "fitness";
  const categories = {
    ...WADA_2027_CATEGORIES,
    P1: {
      ...WADA_2027_CATEGORIES.P1,
      note: namedSport
        ? `Forbudt i specifikke sportsgrene (bueskydning, skydning, golf m.fl.). ${sportDa} er IKKE på listen.`
        : "Betablokkere er kun forbudt i specifikke sportsgrene (bueskydning, skydning, golf m.fl.).",
    },
  };
  const p1Rule = namedSport
    ? `P1 (betablokkere) er kun forbudt i specifikke sportsgrene — ${sportDa.toLowerCase()} er ikke blandt dem; nævn det hvis det er relevant.`
    : "P1 (betablokkere) er kun forbudt i specifikke sportsgrene; nævn det hvis det er relevant.";
  const audience =
    band === "under13"
      ? "The athlete is under 13. Use very simple, calm, reassuring Danish. Short sentences. No scary language."
      : band === "13_17"
      ? "The athlete is 13-17. Use clear, concrete Danish that a teenager understands, neither childish nor scary."
      : "The athlete is an adult. Use clear professional Danish.";

  return `You are an anti-doping knowledge assistant for ${sportEn} athletes. You screen a supplement or medicine against the WADA ${WADA_LIST_YEAR} Prohibited List (valid from 1 January ${WADA_LIST_YEAR}).

${audience}

AUTHORITATIVE REFERENCE — use this as the scaffolding for every assessment:
${JSON.stringify(categories)}

ASSESSMENT RULES:
- Map each extracted substance to a WADA category above (S0–S9, M1–M3, P1) when applicable.
- The list is NOT exhaustive. A substance may belong to a category without being named. If a substance is structurally or biologically similar to a prohibited class (e.g. a new SARM, a modafinil-analogue, a designer steroid, an EPO-mimetic, a SERM-like compound), flag it at minimum as "yellow".
- Peptides: a peptide that is not approved for human use can be prohibited even when it is not named on the list (S0, or another class such as S2 or S4). Flag every unapproved or unclear peptide at minimum as "yellow", and as "red" when it is clearly identified as a non-approved peptide (e.g. BPC-157).
- Cannabinoids: CBD itself is not prohibited, but CBD products from cannabis may contain THC. Flag CBD products as "yellow", never "green". THC and substances that mimic it (e.g. delta-8-THC, delta-10-THC, HHC) and synthetic cannabinoids are prohibited in competition.
- In the Danish note/summary, clearly distinguish between "forbudt altid" (S0–S5, M1–M3) and "kun forbudt i konkurrence" (S6, S7, S8, S9). S9 (glukokortikoider) er kun forbudt i konkurrence og kun ved injektion, oral (inkl. bukkal og sublingual) og rektal indgift; vaginal indgift er tilladt. ${p1Rule}
- Be CONSERVATIVE:
  * Any unknown ingredient, "proprietary blend", or product marketed as "research chemical" / "research only" / "not for human consumption" → "yellow" (never "green").
  * Kosttilskud kan være forurenede eller fejlmærkede — nævn den risiko i summary når det er relevant.
- "green" ONLY when every ingredient clearly falls outside all WADA categories (e.g. standard vitaminer, mineraler, valle-/kasein-protein, kreatin-monohydrat) AND there are no unknown/unclear ingredients.
- "red" when a substance clearly matches a prohibited category (named example or unambiguous match).
- "yellow" for everything in between, including inhaled beta-2-agonists where dose is unknown.
- Overall flag = most severe across substances (red > yellow > green).

THE summary FIELD MUST ALWAYS INCLUDE (in Danish, age-adjusted tone):
- At dette er en vejledende screening, ikke en garanti.
- At WADA-listen ikke er udtømmende — nye stoffer dukker op løbende.
- At atleten har strict liability — ansvaret er altid atletens eget.
- At kosttilskud IKKE er dækket af Global DRO og bør tjekkes ekstra (fx via Anti Doping Danmark, NSF Certified for Sport eller Informed Sport).
- En klar opfordring til at verificere på Anti Doping Danmark (antidoping.dk) og Global DRO (globaldro.com), og til at tale med træner, læge eller en voksen.

LANGUAGE RULES:
- NEVER use the words "AI", "kunstig intelligens", "model", "sprogmodel", "ChatGPT", "Gemini" or similar in any user-facing text. Refer to the screening as "et tjek baseret på viden om antidoping" or "vores antidoping-tjek".
- All user-facing text MUST be in Danish.

Respond with ONLY a single JSON object (no prose, no markdown fences):
{
  "product_name": string | null,
  "substances": [ { "navn": string, "flag": "green"|"yellow"|"red", "kategori": string | null, "note": string } ],
  "summary": string
}
"kategori" should be the WADA code (e.g. "S1", "S6", "M3") when applicable, or null for clearly non-prohibited ingredients.`;
};

