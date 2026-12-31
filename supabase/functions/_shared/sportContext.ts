// Pure sport context + wording used by every function that writes text to
// athletes and coaches. No network or Deno imports, so it is unit-testable.

import { getActiveDiscipline, getSportProfile, type SportProfile } from "./sportProfiles.ts";

export interface SportContext {
  sport: SportProfile;
  /** Active discipline or football position; null when the sport has none or it is not set. */
  discipline: SportProfile["disciplines"][number] | null;
  /** Stored grade/level when it belongs to the sport, otherwise null. */
  level: string | null;
  clubId: string | null;
}

const TKD_LEVEL = /^(white|yellow|green|blue|red|black|\d+(st|nd|rd|th) (kup|dan))$/i;

/** A level stored on the profile only counts when it belongs to the sport. */
export function levelForSport(sport: SportProfile, stored?: string | null): string | null {
  const value = (stored ?? "").trim();
  if (!value) return null;
  if (sport.slug === "taekwondo") return value;
  if (TKD_LEVEL.test(value)) return null;
  if (sport.grades && !sport.grades.includes(value)) return null;
  return value;
}

export function buildSportContext(
  sportSlug?: string | null,
  storedDiscipline?: string | null,
  storedLevel?: string | null,
  clubId: string | null = null,
): SportContext {
  const sport = getSportProfile(sportSlug);
  return {
    sport,
    discipline: getActiveDiscipline(sport, storedDiscipline),
    level: levelForSport(sport, storedLevel),
    clubId,
  };
}

/** Taekwondo keeps its original prompts; this is how they picked the branch. */
export function isTaekwondo(ctx: SportContext): boolean {
  return ctx.sport.slug === "taekwondo";
}
export function isTkdSparring(ctx: SportContext): boolean {
  return ctx.discipline?.key !== "poomsae";
}

type Kind = "team" | "fighter" | "forms" | "general";

export interface SportWording {
  kind: Kind;
  /** "football", "karate", "kickboxing", "general fitness" */
  sportName: string;
  /** Capitalised: "Football" */
  sportTitle: string;
  /** "football player", "karate kumite athlete" */
  athlete: string;
  /** "football players" */
  athletes: string;
  /** What the athlete competes in: "match", "fight", "performance", "event" */
  competition: string;
  /** Heading word for the event: "Match", "Competition", "Event" */
  eventTitle: string;
  event: string;
  preCompetition: string;
  setback: string;
  unexpected: string;
  venue: string;
  atSideline: string;
  pause: string;
  /** "Level", "Belt", "Training level" */
  levelLabel: string;
  /** "Position" for football, "Discipline" for sports with disciplines, null otherwise */
  roleLabel: string | null;
  /** "Midfielder", "KUMITE (fighter)" or null when not set */
  roleValue: string | null;
  /** Bullet list of what the sport (and position/discipline) demands physically. */
  demandsList: string;
  /** Same demands on one line. */
  demandsInline: string;
  /** Bullet list of mental themes for the sport. */
  mentalFocus: string;
}

const MENTAL: Record<Kind, string> = {
  team: `- Staying composed after a mistake during a match and resetting quickly
- Decision making under pressure with opponents and teammates around you
- Communication with teammates and trust in the team's plan
- Handling selection, time on the bench and the role of your position
- Pre-match preparation and managing nerves before kick-off`,
  fighter: `- Focus on combat mindset: managing aggression, reading opponents, handling pain/impact
- Pre-fight mental preparation and adrenaline management
- Dealing with direct confrontation and physical contact
- Split-second decision making under pressure`,
  forms: `- Focus on performance mindset: precision under scrutiny, perfectionism management
- Pre-performance visualization of form sequences
- Managing pressure of being judged/scored
- Flow state and movement meditation
- Consistency and repetition mindset`,
  general: `- Consistency and motivation across weeks and months of training
- Staying with discomfort in hard sessions without losing technique
- Realistic goal setting and patience when progress is slow
- Helpful self-talk before and during demanding sessions`,
};

export function sportWording(ctx: SportContext): SportWording {
  const { sport, discipline } = ctx;
  const sportName = sport.nameEn.toLowerCase();
  const kind: Kind = sport.slug === "football" ? "team"
    : sport.slug === "fitness" ? "general"
    : discipline?.key === "poomsae" ? "forms" : "fighter";
  const roleValue = discipline?.label ?? null;
  const demands = [
    ...sport.demands.map((d) => `- ${d}`),
    ...(discipline ? discipline.focus.split("\n").map((l) => l.trim()).filter(Boolean) : []),
  ];
  const base = {
    kind,
    sportName,
    sportTitle: sport.nameEn,
    levelLabel: sport.gradeLabelEn,
    roleLabel: sport.slug === "football" ? "Position" : sport.disciplines.length ? "Discipline" : null,
    roleValue,
    demandsList: demands.join("\n"),
    demandsInline: demands.map((d) => d.replace(/^- /, "")).join("; "),
    mentalFocus: MENTAL[kind],
  };
  if (kind === "team") {
    return {
      ...base, athlete: "football player", athletes: "football players",
      competition: "match", eventTitle: "Match", event: "match day", preCompetition: "pre-match",
      setback: "losing a match or making a costly mistake", unexpected: "the opponents play differently than expected",
      venue: "pitch", atSideline: "on the touchline", pause: "at half-time",
    };
  }
  if (kind === "general") {
    return {
      ...base, athlete: "fitness athlete", athletes: "people training for general fitness",
      competition: "event", eventTitle: "Event", event: "the day of the event", preCompetition: "pre-event",
      setback: "a bad session or a missed target", unexpected: "the session is harder than expected",
      venue: "gym floor", atSideline: "on the gym floor", pause: "between sets",
    };
  }
  const style = discipline ? ` ${discipline.label.split(" ")[0].toLowerCase()}` : "";
  if (kind === "forms") {
    return {
      ...base, athlete: `${sportName}${style} athlete`, athletes: `${sportName} athletes`,
      competition: "performance", eventTitle: "Competition", event: "competition day", preCompetition: "pre-performance",
      setback: "a poor score", unexpected: "the conditions are different than expected",
      venue: "mat", atSideline: "at the side of the mat", pause: "between performances",
    };
  }
  return {
    ...base, athlete: `${sportName}${style} athlete`, athletes: `${sportName} athletes`,
    competition: "fight", eventTitle: "Competition", event: "competition day", preCompetition: "pre-fight",
    setback: "losing a fight", unexpected: "the opponent is unexpected",
    venue: sport.slug === "kickboxing" ? "ring" : "mat", atSideline: "in the corner", pause: "between rounds",
  };
}

/** "- Position: Midfielder" / "- Discipline: KUMITE (fighter)" or "" when the sport has no such choice. */
export function roleLine(w: SportWording, prefix = "- "): string {
  return w.roleLabel ? `${prefix}${w.roleLabel}: ${w.roleValue ?? "not set"}\n` : "";
}
