import { DEFAULT_SPORT, SPORT_PROFILES, type SportSlug } from "../_shared/sportProfiles.ts";

const isKnown = (v: unknown): v is SportSlug =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(SPORT_PROFILES, v);

/**
 * The sport for a club created at coach signup. The request wins when it names
 * a known sport, then the choice stored with the account at signup; anything
 * else (missing, misspelt, not a string) becomes taekwondo.
 */
export function resolveSignupSport(requested: unknown, storedAtSignup?: unknown): SportSlug {
  if (isKnown(requested)) return requested;
  if (isKnown(storedAtSignup)) return storedAtSignup;
  return DEFAULT_SPORT;
}
