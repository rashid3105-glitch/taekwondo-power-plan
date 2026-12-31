// Resolves an athlete's sport and discipline/position on the server, from the
// athlete's own club. Nothing here reads the request body: the body may only
// name WHICH athlete or club a coach is working with, and that is verified.

import { buildSportContext, type SportContext } from "./sportContext.ts";

// deno-lint-ignore no-explicit-any
type Admin = any;

/** Sport context for one athlete, from the athlete's active club. Falls back to taekwondo. */
export async function resolveAthleteSport(admin: Admin, athleteId: string): Promise<SportContext> {
  try {
    const { data: profile } = await admin
      .from("profiles").select("club_id, discipline, belt_level").eq("user_id", athleteId).maybeSingle();
    let clubId: string | null = profile?.club_id ?? null;
    if (!clubId) {
      const { data: membership } = await admin
        .from("club_memberships").select("club_id")
        .eq("user_id", athleteId).eq("status", "active")
        .order("created_at", { ascending: true }).limit(1).maybeSingle();
      clubId = membership?.club_id ?? null;
    }
    const sportSlug = clubId ? await clubSport(admin, clubId) : null;
    return buildSportContext(sportSlug, profile?.discipline ?? null, profile?.belt_level ?? null, clubId);
  } catch (e) {
    console.warn("resolveAthleteSport failed, using default sport", e);
    return buildSportContext(null);
  }
}

async function clubSport(admin: Admin, clubId: string): Promise<string | null> {
  const { data: club } = await admin.from("clubs").select("sport").eq("id", clubId).maybeSingle();
  return club?.sport ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Which athlete a request is about. A coach, parent or admin may name another
 * athlete; anyone else (or an unverifiable id) gets their own profile.
 */
export async function resolveAuthorizedAthleteId(admin: Admin, callerId: string, requested: unknown): Promise<string> {
  if (typeof requested !== "string" || !UUID.test(requested) || requested === callerId) return callerId;
  try {
    const { data: coachLink } = await admin
      .from("coach_athletes").select("athlete_id").eq("coach_id", callerId).eq("athlete_id", requested).limit(1).maybeSingle();
    if (coachLink) return requested;
    const { data: parentLink } = await admin
      .from("parent_athletes").select("athlete_id").eq("parent_user_id", callerId).eq("athlete_id", requested).limit(1).maybeSingle();
    if (parentLink) return requested;
    const { data: isAdmin } = await admin.rpc("is_admin", { _user_id: callerId });
    if (isAdmin === true) return requested;
    // Coaches read club-wide: an active coach of the athlete's club may act for them.
    const { data: athlete } = await admin.from("profiles").select("club_id").eq("user_id", requested).maybeSingle();
    if (athlete?.club_id) {
      const { data: m } = await admin
        .from("club_memberships").select("role_in_club, status")
        .eq("user_id", callerId).eq("club_id", athlete.club_id).maybeSingle();
      if (m?.status === "active" && (m.role_in_club === "coach" || m.role_in_club === "admin")) return requested;
    }
  } catch (e) {
    console.warn("resolveAuthorizedAthleteId failed, using caller", e);
  }
  return callerId;
}

/**
 * Sport context for a team-level request (no single athlete). Uses the named
 * club only when the caller is an active member of it; otherwise the caller's own club.
 */
export async function resolveClubSportForCaller(admin: Admin, callerId: string, requestedClubId: unknown): Promise<SportContext> {
  try {
    if (typeof requestedClubId === "string" && UUID.test(requestedClubId)) {
      const { data: m } = await admin
        .from("club_memberships").select("status").eq("user_id", callerId).eq("club_id", requestedClubId).maybeSingle();
      const { data: isAdmin } = m?.status === "active" ? { data: false } : await admin.rpc("is_admin", { _user_id: callerId });
      if (m?.status === "active" || isAdmin === true) {
        return buildSportContext(await clubSport(admin, requestedClubId), null, null, requestedClubId);
      }
    }
  } catch (e) {
    console.warn("resolveClubSportForCaller failed, using caller's club", e);
  }
  return resolveAthleteSport(admin, callerId);
}
