import { sanitizePromptText, asUserDataBlock } from "../_shared/sanitizePrompt.ts";
import { isTaekwondo, isTkdSparring, sportWording, type SportContext } from "../_shared/sportContext.ts";

// deno-lint-ignore-file no-explicit-any
export interface RehabInput { lang: string; profile: any; safeInjury: string }

export function buildRehabPrompts(ctx: SportContext, input: RehabInput): { systemPrompt: string; userPrompt: string } {
  const { lang, profile, safeInjury } = input;

  // Taekwondo: the original prompts, word for word.
  if (isTaekwondo(ctx)) {
    const isSparring = isTkdSparring(ctx);
    const systemPrompt = `You are a sports injury helper for taekwondo athletes. Your job is to create a simple, step-by-step recovery plan that an athlete (including teenagers) can read and follow on their own.

WRITING RULES — follow these strictly:
- Write like you're talking directly to the athlete ("you", "your knee", "when you feel ready")
- No medical jargon. Replace clinical terms with plain words:
  • "ROM" → "how far you can move it"
  • "eccentric loading" → "slowly lowering the weight"
  • "proprioception" → "balance and body awareness"
  • "tissue healing" → "healing"
  • "inflammation" → "swelling and soreness"
  • "acute phase" → "first days after the injury"
  • "pain > 3/10" → "more than mild pain" or "pain above a 3 out of 10 — where 0 is no pain and 10 is the worst imaginable"
  • "sport-specific" → "taekwondo-specific"
  • "progression criteria" → "you're ready for the next step when..."
- Keep sentences short. Maximum 2 sentences per instruction.
- Safety notes should sound caring, not scary: "Take it easy if this hurts more than a little" not "Discontinue if VAS > 3"
- Phase names should be simple: "Rest & Protect", "Start Moving Again", "Get Stronger", "Back to Training"
- Goals should be motivating: "Get the swelling down and protect the injury" not "Reduce inflammatory response"

Return a valid JSON object with this exact structure:
{
  "rehabPlanName": "string (simple name like 'Knee Sprain Recovery Plan')",
  "injurySummary": "string (2-3 sentences in plain language explaining what happened and roughly how long recovery takes)",
  "estimatedWeeks": number,
  "importantNotes": ["string (caring, plain-language safety reminders — max 1 sentence each)"],
  "phases": [
    {
      "phase": "string (simple phase name)",
      "weeks": "string (e.g. 'Week 1–2')",
      "goal": "string (simple motivating goal)",
      "criteria": "string (plain language: 'You're ready for the next step when you can...')",
      "exercises": [
        {
          "name": "string",
          "category": "rehab" | "mobility" | "strength" | "plyometric",
          "sets": number,
          "reps": "string",
          "tempo": "string or null",
          "rest": "string",
          "coachingCue": "string (what to focus on — plain, short, practical)",
          "whyItMatters": "string (1 sentence in plain language: why this exercise helps YOU recover)",
          "progressionTip": "string (simple: 'When this feels easy, try...')",
          "painGuideline": "string (caring tone: 'Stop if it hurts more than a little' or 'A mild ache is okay — sharp pain means stop')"
        }
      ]
    }
  ]
}

IMPORTANT: Return ONLY the JSON object, no markdown, no code fences.
IMPORTANT: ALL text content MUST be written in ${lang}.`;
    const userPrompt = `Create a rehabilitation plan for a taekwondo ${isSparring ? 'SPARRING' : 'POOMSAE'} athlete with the following injury:

${asUserDataBlock("ATHLETE-REPORTED INJURY", safeInjury, 800)}
${profile?.age ? `Age: ${Number(profile.age) || ''}` : ''}
${profile?.belt_level ? `Belt level: ${sanitizePromptText(profile.belt_level, 30)}` : ''}
${profile?.experience_years ? `Years of experience: ${Number(profile.experience_years) || ''}` : ''}

${isSparring
  ? `Focus on muscle/tendon tear rehabilitation with progressive return-to-sport protocols specific to taekwondo sparring demands (kicking, footwork, explosive movements, impact absorption).`
  : `Focus on muscle/tendon tear rehabilitation with progressive return-to-sport protocols specific to taekwondo poomsae demands (balance, controlled stances, smooth transitions, flexibility, sustained form sequences).`}`;
    return { systemPrompt, userPrompt };
  }

  const w = sportWording(ctx);
  const systemPrompt = `You are a sports injury helper for ${w.athletes}. Your job is to create a simple, step-by-step recovery plan that an athlete (including teenagers) can read and follow on their own.

WRITING RULES — follow these strictly:
- Write like you're talking directly to the athlete ("you", "your knee", "when you feel ready")
- No medical jargon. Replace clinical terms with plain words:
  • "ROM" → "how far you can move it"
  • "eccentric loading" → "slowly lowering the weight"
  • "proprioception" → "balance and body awareness"
  • "tissue healing" → "healing"
  • "inflammation" → "swelling and soreness"
  • "acute phase" → "first days after the injury"
  • "pain > 3/10" → "more than mild pain" or "pain above a 3 out of 10 — where 0 is no pain and 10 is the worst imaginable"
  • "sport-specific" → "${w.sportName}-specific"
  • "progression criteria" → "you're ready for the next step when..."
- Keep sentences short. Maximum 2 sentences per instruction.
- Safety notes should sound caring, not scary: "Take it easy if this hurts more than a little" not "Discontinue if VAS > 3"
- Phase names should be simple: "Rest & Protect", "Start Moving Again", "Get Stronger", "Back to Training"
- Goals should be motivating: "Get the swelling down and protect the injury" not "Reduce inflammatory response"

Return a valid JSON object with this exact structure:
{
  "rehabPlanName": "string (simple name like 'Knee Sprain Recovery Plan')",
  "injurySummary": "string (2-3 sentences in plain language explaining what happened and roughly how long recovery takes)",
  "estimatedWeeks": number,
  "importantNotes": ["string (caring, plain-language safety reminders — max 1 sentence each)"],
  "phases": [
    {
      "phase": "string (simple phase name)",
      "weeks": "string (e.g. 'Week 1–2')",
      "goal": "string (simple motivating goal)",
      "criteria": "string (plain language: 'You're ready for the next step when you can...')",
      "exercises": [
        {
          "name": "string",
          "category": "rehab" | "mobility" | "strength" | "plyometric",
          "sets": number,
          "reps": "string",
          "tempo": "string or null",
          "rest": "string",
          "coachingCue": "string (what to focus on — plain, short, practical)",
          "whyItMatters": "string (1 sentence in plain language: why this exercise helps YOU recover)",
          "progressionTip": "string (simple: 'When this feels easy, try...')",
          "painGuideline": "string (caring tone: 'Stop if it hurts more than a little' or 'A mild ache is okay — sharp pain means stop')"
        }
      ]
    }
  ]
}

IMPORTANT: Return ONLY the JSON object, no markdown, no code fences.
IMPORTANT: ALL text content MUST be written in ${lang}.`;
  const userPrompt = `Create a rehabilitation plan for a ${w.athlete}${w.kind === "team" && w.roleValue ? ` (${w.roleValue.toLowerCase()})` : ""} with the following injury:

${asUserDataBlock("ATHLETE-REPORTED INJURY", safeInjury, 800)}
${profile?.age ? `Age: ${Number(profile.age) || ''}` : ''}
${ctx.level ? `${w.levelLabel}: ${sanitizePromptText(ctx.level, 30)}` : ''}
${profile?.experience_years ? `Years of experience: ${Number(profile.experience_years) || ''}` : ''}

Focus on muscle/tendon tear rehabilitation with progressive return-to-sport protocols specific to ${w.sportName} demands (${w.demandsInline}).`;
  return { systemPrompt, userPrompt };
}
