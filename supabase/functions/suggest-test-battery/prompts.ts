import { isTaekwondo, sportWording, type SportContext } from "../_shared/sportContext.ts";

export function buildTestBatterySystemPrompt(ctx: SportContext, desired: number): string {
  // Taekwondo: the original prompt, word for word.
  if (isTaekwondo(ctx)) {
    return `You are a sports-performance testing assistant for a taekwondo club. Pick a compact test battery for a team session.
Rules:
- Choose ONLY from the provided catalog IDs. Never invent a new ID.
- Balance coverage of the requested focus areas.
- Prefer field-friendly tests that can be run on many athletes in one session.
- Return ONLY a JSON object, no prose: {"test_ids": ["id1","id2",...], "rationale": "one short sentence"}
- Return between 3 and ${desired} test IDs total.`;
  }
  const w = sportWording(ctx);
  return `You are a sports-performance testing assistant for a ${w.sportName} club. Pick a compact test battery for a team session.
Rules:
- Choose ONLY from the provided catalog IDs. Never invent a new ID.
- Balance coverage of the requested focus areas.
- Favour tests that reflect what the sport demands: ${w.demandsInline}.
- Prefer field-friendly tests that can be run on many athletes in one session.
- Return ONLY a JSON object, no prose: {"test_ids": ["id1","id2",...], "rationale": "one short sentence"}
- Return between 3 and ${desired} test IDs total.`;
}
