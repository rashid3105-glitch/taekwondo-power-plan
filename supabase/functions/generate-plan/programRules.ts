import type { SportProfile } from "../_shared/sportProfiles.ts";

/** Positions inform football context, not the choice of programming rules. */
export function buildProgramRules(sport: SportProfile, activeDiscipline: SportProfile["disciplines"][number] | null): string {
  const isFighter = sport.slug !== "football" && activeDiscipline?.key === "sparring";
  const isForms = sport.slug !== "football" && activeDiscipline?.key === "poomsae";
  return isFighter
      ? `- Minimize risk of becoming slow or heavy
- Focus on neural drive over hypertrophy (low reps, explosive intent)
- Include injury prevention work (hamstrings, hip flexors, adductors)
- Include mobility work for the sport's kicking and striking range`
      : isForms
      ? `- Focus on balance and stability exercises
- Include proprioception and body control drills
- Emphasize slow, controlled tempos for strength
- Include extensive flexibility and mobility work
- Build muscular endurance for sustained form performance`
      : `- Match the physical demands listed above
- Balance strength, power, conditioning and mobility across the week
- Keep progression realistic for the athlete's stated level and goals
- Include injury prevention work for the joints this sport loads most`;
}
