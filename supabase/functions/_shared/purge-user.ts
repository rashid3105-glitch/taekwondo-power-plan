// Shared hard-deletion routine used by the automated retention cleanup.
// Classification comes from deletion-lists.ts, the same lists used by
// delete-my-account / account-deletion-dry-run, so the manual and the
// automated path can never drift apart.
import { DELETED_USER_ID, HARD_DELETE, ANONYMIZE, STORAGE_BUCKETS } from "./deletion-lists.ts";

export interface PurgeResult {
  user_id: string;
  deleted_rows: number;
  anonymized_rows: number;
  storage_objects: number;
  errors: string[];
}

/** Hard-deletes one user: anonymize shared data, delete own data, remove files, delete the login. */
export async function purgeUser(admin: any, uid: string): Promise<PurgeResult> {
  const result: PurgeResult = {
    user_id: uid,
    deleted_rows: 0,
    anonymized_rows: 0,
    storage_objects: 0,
    errors: [],
  };

  if (uid === DELETED_USER_ID) {
    result.errors.push("refused:system_user");
    return result;
  }

  // 1) Anonymize shared / other people's data first.
  for (const { table, column, nullable } of ANONYMIZE) {
    try {
      const { count, error } = await admin
        .from(table)
        .update({ [column]: nullable ? null : DELETED_USER_ID }, { count: "exact" })
        .eq(column, uid)
        .neq(column, DELETED_USER_ID);
      if (error) throw error;
      result.anonymized_rows += count ?? 0;
    } catch (e) {
      result.errors.push(`anonymize:${table}.${column}`);
    }
  }

  // 2) Comments on the user's own diary entries (children of diary_entries).
  try {
    const { data: entries } = await admin.from("diary_entries").select("id").eq("user_id", uid);
    const entryIds = (entries ?? []).map((r: any) => r.id);
    if (entryIds.length > 0) {
      const { count, error } = await admin
        .from("diary_comments").delete({ count: "exact" }).in("diary_entry_id", entryIds);
      if (error) throw error;
      result.deleted_rows += count ?? 0;
    }
  } catch (e) {
    result.errors.push("delete:diary_comments");
  }

  // 3) The user's own data.
  for (const { table, column } of HARD_DELETE) {
    if (table === "diary_comments") continue;
    try {
      const { count, error } = await admin
        .from(table)
        .delete({ count: "exact" })
        .eq(column, uid)
        .neq(column, DELETED_USER_ID);
      if (error) throw error;
      result.deleted_rows += count ?? 0;
    } catch (e) {
      result.errors.push(`delete:${table}.${column}`);
    }
  }

  // 4) Profile row.
  try {
    const { error } = await admin.from("profiles").delete().eq("user_id", uid).neq("user_id", DELETED_USER_ID);
    if (error) throw error;
    result.deleted_rows += 1;
  } catch (e) {
    result.errors.push("delete:profiles");
  }

  // 5) Storage objects under the user's prefix.
  for (const { bucket, prefix } of STORAGE_BUCKETS) {
    try {
      const pfx = prefix(uid);
      while (true) {
        const { data, error } = await admin.storage.from(bucket).list(pfx, { limit: 1000 });
        if (error) throw error;
        if (!data || data.length === 0) break;
        const paths = data.map((o: any) => `${pfx}${o.name}`);
        const { error: rmErr } = await admin.storage.from(bucket).remove(paths);
        if (rmErr) throw rmErr;
        result.storage_objects += paths.length;
        if (data.length < 1000) break;
      }
    } catch (e) {
      result.errors.push(`storage:${bucket}`);
    }
  }

  // 6) The login itself.
  try {
    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) throw error;
  } catch (e) {
    result.errors.push("auth:deleteUser");
  }

  return result;
}

/**
 * Deletes the health-related data of an athlete who left the club; the account stays.
 * Covers both structured health tables and free-text that can carry health details
 * (diary, reflections, coach feedback).
 */
export async function purgeHealthData(
  admin: any,
  uid: string,
  opts: { preserveHistory?: boolean; counts?: Record<string, number> } = {},
): Promise<{ deleted_rows: number; errors: string[] }> {
  const preserve = !!opts.preserveHistory;
  const counts = opts.counts ?? {};
  const HEALTH_TABLES: Array<{ table: string; column: string }> = [
    { table: "diary_entry_health", column: "user_id" },
    { table: "health_data", column: "user_id" },
    { table: "wearable_samples", column: "user_id" },
    { table: "wearable_daily_summary", column: "user_id" },
    { table: "wearable_connections", column: "user_id" },
    { table: "readiness_checkins", column: "user_id" },
    { table: "mental_assessments", column: "user_id" },
    { table: "rehab_plans", column: "user_id" },
    { table: "nutrition_logs", column: "user_id" },
    { table: "nutrition_plans", column: "user_id" },
    { table: "weight_logs", column: "user_id" },
    { table: "weight_goals", column: "user_id" },
    { table: "supplement_checks", column: "user_id" },
    // Own test results are the athlete's history — kept when preserveHistory.
    ...(preserve ? [] : [{ table: "physical_test_results", column: "user_id" }]),
    { table: "form_curve_weekly", column: "user_id" },
    // Free text that can contain health information about the athlete.
    // coach_reflection_comments / workout_log_feedback both carry coach_id and
    // athlete_id — we key on athlete_id, so the coach keeps the comments written
    // for their other athletes.
    // coach_mental_assessments is deliberately NOT here: it is the coach's own
    // self-review (user_id = the coach), not an assessment of an athlete.
    { table: "competition_reflections", column: "user_id" },
    { table: "coach_reflection_comments", column: "athlete_id" },
    { table: "workout_log_feedback", column: "athlete_id" },
  ];
  let deleted_rows = 0;
  const errors: string[] = [];

  if (preserve) {
    // Keep the athlete's own diary text; mood/energy live in diary_entry_health.
    try {
      const { count, error } = await admin
        .from("diary_entry_health").delete({ count: "exact" }).eq("user_id", uid);
      if (error) throw error;
      counts["diary_entry_health"] = count ?? 0;
    } catch {
      errors.push("health:diary_entry_health");
    }
  } else {
    // Diary comments first (children of the athlete's own diary entries), then the entries.
    try {
      const { data: entries } = await admin.from("diary_entries").select("id").eq("user_id", uid);
      const entryIds = (entries ?? []).map((r: any) => r.id);
      if (entryIds.length > 0) {
        const { count, error } = await admin
          .from("diary_comments").delete({ count: "exact" }).in("diary_entry_id", entryIds);
        if (error) throw error;
        deleted_rows += count ?? 0;
      }
      const { count: entryCount, error: entryErr } = await admin
        .from("diary_entries").delete({ count: "exact" }).eq("user_id", uid);
      if (entryErr) throw entryErr;
      deleted_rows += entryCount ?? 0;
    } catch (e) {
      errors.push("health:diary_entries");
    }
  }

  for (const { table, column } of HEALTH_TABLES) {
    try {
      const { count, error } = await admin.from(table).delete({ count: "exact" }).eq(column, uid);
      if (error) throw error;
      deleted_rows += count ?? 0;
      counts[table] = (counts[table] ?? 0) + (count ?? 0);
    } catch (e) {
      errors.push(`health:${table}`);
    }
  }
  return { deleted_rows, errors };
}

/**
 * Terminated club: removes the club's data about one athlete (and, if the athlete
 * is not active in another club, their health data). The account, profile, own
 * diary text, own test results and own personal plans are kept.
 * Returns per-table counts only — no personal data.
 */
export async function purgeClubMembershipData(
  admin: any,
  uid: string,
  clubId: string,
): Promise<{ counts: Record<string, number>; health_purged: boolean; errors: string[] }> {
  const counts: Record<string, number> = {};
  const errors: string[] = [];

  // 1) Coach comments from this club on the athlete's diary entries.
  try {
    const { data: entries } = await admin.from("diary_entries").select("id").eq("user_id", uid);
    const ids = (entries ?? []).map((r: any) => r.id);
    if (ids.length > 0) {
      const { count, error } = await admin.from("diary_comments")
        .delete({ count: "exact" }).eq("club_id", clubId).in("diary_entry_id", ids);
      if (error) throw error;
      counts["diary_comments"] = count ?? 0;
    }
  } catch { errors.push("club:diary_comments"); }

  // 2) Club-owned rows about this athlete (club_id = terminated club).
  const CLUB_TABLES: Array<{ table: string; column: string }> = [
    { table: "coach_athletes", column: "athlete_id" },
    { table: "coach_athlete_notes", column: "athlete_id" },
    { table: "coach_messages", column: "athlete_id" },
    { table: "coach_reflection_comments", column: "athlete_id" },
    { table: "workout_log_feedback", column: "athlete_id" },
    { table: "competition_reflection_requests", column: "athlete_id" },
    { table: "event_reminders", column: "athlete_id" },
    { table: "session_attendance", column: "athlete_id" },
    { table: "team_event_responses", column: "user_id" },
    { table: "team_event_records", column: "user_id" },
    { table: "athlete_modules", column: "athlete_id" },
    { table: "athlete_module_overrides", column: "user_id" },
    { table: "athlete_week_technique_focus", column: "athlete_id" },
    { table: "compliance_alerts", column: "athlete_id" },
  ];
  for (const { table, column } of CLUB_TABLES) {
    try {
      const { count, error } = await admin.from(table)
        .delete({ count: "exact" }).eq(column, uid).eq("club_id", clubId);
      if (error) throw error;
      counts[table] = count ?? 0;
    } catch { errors.push(`club:${table}`); }
  }

  // 3) Team memberships and season-plan assignments in this club.
  try {
    const { data: teams } = await admin.from("club_teams").select("id").eq("club_id", clubId);
    const teamIds = (teams ?? []).map((t: any) => t.id);
    if (teamIds.length > 0) {
      const { count, error } = await admin.from("club_team_members")
        .delete({ count: "exact" }).eq("user_id", uid).in("team_id", teamIds);
      if (error) throw error;
      counts["club_team_members"] = count ?? 0;
    }
  } catch { errors.push("club:club_team_members"); }
  try {
    const { data: plans } = await admin.from("club_season_plans").select("id").eq("club_id", clubId);
    const planIds = (plans ?? []).map((p: any) => p.id);
    if (planIds.length > 0) {
      const { count, error } = await admin.from("club_season_plan_visibility")
        .delete({ count: "exact" }).eq("athlete_id", uid).in("season_plan_id", planIds);
      if (error) throw error;
      counts["club_season_plan_visibility"] = count ?? 0;
    }
  } catch { errors.push("club:club_season_plan_visibility"); }

  // 4) Health data — only if the athlete is not active in another club.
  let health_purged = false;
  const { count: otherActive } = await admin.from("club_memberships")
    .select("*", { count: "exact", head: true })
    .eq("user_id", uid).eq("status", "active").neq("club_id", clubId);
  if ((otherActive ?? 0) === 0) {
    const res = await purgeHealthData(admin, uid, { preserveHistory: true, counts });
    errors.push(...res.errors);
    health_purged = true;
  }

  // 5) End the membership.
  try {
    const { error } = await admin.from("club_memberships")
      .update({ status: "removed", ended_at: new Date().toISOString() })
      .eq("user_id", uid).eq("club_id", clubId).neq("status", "removed");
    if (error) throw error;
  } catch { errors.push("club:membership"); }

  return { counts, health_purged, errors };
}


