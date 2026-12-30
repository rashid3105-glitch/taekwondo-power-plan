/**
 * Who sees the taekwondo competition rules.
 *
 * The sport profile hook falls back to taekwondo until the club is known, so
 * callers must pass `loading` and never decide while it is true.
 */
export type RulesAccess = "loading" | "allowed" | "denied";

export function rulesAccess(sportSlug: string | null | undefined, loading: boolean): RulesAccess {
  if (loading) return "loading";
  return sportSlug === "taekwondo" ? "allowed" : "denied";
}

const SEEN_KEY = "tkd_rules_seen_v1";

/** Red "new" dot: shown until the rules page has been opened once on this device. */
export function isRulesSeen(): boolean {
  try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; }
}

export function markRulesSeen(): void {
  try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ }
}
