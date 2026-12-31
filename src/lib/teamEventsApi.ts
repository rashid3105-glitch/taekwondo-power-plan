/**
 * Team events: trainings, matches and other events for a club or one team,
 * with answers, attendance records and raw training load.
 *
 * All access rules live in the database. A call that is not allowed fails with
 * an error whose message is one of TEAM_EVENT_ERRORS (see teamEventError).
 */
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
type EventRow = Tables["team_events"]["Row"];
type ResponseRow = Tables["team_event_responses"]["Row"];
type RecordRow = Tables["team_event_records"]["Row"];

export const TEAM_EVENT_KINDS = ["training", "match", "other"] as const;
export type TeamEventKind = (typeof TEAM_EVENT_KINDS)[number];
export const TEAM_EVENT_HOME_AWAY = ["home", "away", "neutral"] as const;
export type TeamEventHomeAway = (typeof TEAM_EVENT_HOME_AWAY)[number];
export const TEAM_EVENT_RESPONSES = ["yes", "no", "maybe"] as const;
export type TeamEventResponseValue = (typeof TEAM_EVENT_RESPONSES)[number];
export const TEAM_EVENT_STATUSES = ["present", "late", "absent", "vacation", "injured"] as const;
export type TeamEventStatus = (typeof TEAM_EVENT_STATUSES)[number];
export type TeamEventRpeSource = "coach" | "player";
export type TeamEventScope = "this" | "following";

export const TEAM_EVENT_LIMITS = {
  maxSeriesEvents: 60,
  maxDurationMinutes: 24 * 60,
  maxCommentLength: 200,
  maxGoals: 99,
  maxMinutesPlayed: 200,
  minRpe: 1,
  maxRpe: 10,
} as const;
export const DEFAULT_TEAM_EVENT_TIME_ZONE = "Europe/Copenhagen";

export type TeamEvent = Omit<EventRow, "kind" | "home_away"> & {
  kind: TeamEventKind;
  home_away: TeamEventHomeAway | null;
};
export type TeamEventResponse = Omit<ResponseRow, "response"> & { response: TeamEventResponseValue };
export type TeamEventRecord = Omit<RecordRow, "status" | "rpe_source"> & {
  status: TeamEventStatus | null;
  rpe_source: TeamEventRpeSource | null;
};

export interface TeamEventInput {
  club_id: string;
  /** null = everyone in the club. */
  team_id: string | null;
  kind: TeamEventKind;
  title: string;
  starts_at: string;
  ends_at: string;
  location?: string | null;
  notes?: string | null;
  response_deadline?: string | null;
  /** Match only. */
  opponent?: string | null;
  home_away?: TeamEventHomeAway | null;
  goals_for?: number | null;
  goals_against?: number | null;
}
export type TeamEventPatch = Partial<Omit<TeamEventInput, "club_id">>;

export interface TeamEventSeriesInput {
  club_id: string;
  team_id: string | null;
  kind: TeamEventKind;
  title: string;
  /** Local calendar date of the first event, "YYYY-MM-DD". */
  first_date: string;
  /** Local clock time, "HH:MM". Stays the same across daylight saving changes. */
  start_time: string;
  duration_minutes: number;
  /** Last local date an event may fall on, "YYYY-MM-DD". */
  until: string;
  time_zone?: string;
  location?: string | null;
  notes?: string | null;
  /** Answers close this many hours before each start. */
  response_deadline_hours?: number | null;
}

export interface TeamEventTotals { event_id: string; yes: number; no: number; maybe: number; audience: number }
export interface TeamEventAudienceMember { user_id: string; display_name: string | null; avatar_url: string | null }
export interface TeamEventChange { cancelled: number; deleted: number }
export interface TeamLoadRow {
  user_id: string;
  event_id: string;
  team_id: string | null;
  kind: TeamEventKind;
  starts_at: string;
  ends_at: string;
  status: TeamEventStatus | null;
  rpe: number | null;
  rpe_source: TeamEventRpeSource | null;
  minutes: number;
  /** rpe x minutes; null when there is no rpe or the player was not present or late. */
  load: number | null;
}
export interface TeamEventRecordInput {
  status?: TeamEventStatus | null;
  selected?: boolean;
  minutes_played?: number | null;
  rpe?: number | null;
}

/** Error codes raised by the database rules. */
export const TEAM_EVENT_ERRORS = [
  "not_authorized", "team_event_not_found", "team_event_cancelled", "team_event_not_in_audience",
  "team_event_response_closed", "team_event_team_not_in_club", "team_event_rpe_not_allowed",
  "team_event_rpe_not_open", "team_event_invalid_rpe", "team_event_series_too_long",
  "team_event_series_invalid_dates", "team_event_series_invalid_duration",
  "team_event_series_invalid_deadline", "team_event_series_invalid_time_zone", "team_event_invalid_scope",
] as const;
export type TeamEventErrorCode = (typeof TEAM_EVENT_ERRORS)[number] | "forbidden" | "unknown";

/** Maps a database error to a stable code the screens can translate. */
export function teamEventError(error: { message?: string; code?: string } | null | undefined): TeamEventErrorCode {
  const message = error?.message ?? "";
  const known = TEAM_EVENT_ERRORS.find((code) => message.includes(code));
  if (known) return known;
  if (error?.code === "42501") return "forbidden";
  return "unknown";
}

/* ------------------------------------------------------------------ */
/* Pure helpers (the database applies the same rules).                 */
/* ------------------------------------------------------------------ */

/** Opponent, home/away and goals belong to matches only. */
export function eventFieldsForKind<T extends Partial<TeamEventInput>>(input: T): T {
  if (input.kind === undefined || input.kind === "match") return input;
  return { ...input, opponent: null, home_away: null, goals_for: null, goals_against: null };
}

/** Why an event's times are invalid, or null when they are fine. */
export function eventTimeProblem(startsAt: string, endsAt: string): "invalid" | "end_before_start" | "too_long" | null {
  const start = Date.parse(startsAt);
  const end = Date.parse(endsAt);
  if (Number.isNaN(start) || Number.isNaN(end)) return "invalid";
  if (end <= start) return "end_before_start";
  if (end - start > TEAM_EVENT_LIMITS.maxDurationMinutes * 60_000) return "too_long";
  return null;
}

/** Number of weekly events from the first date to the end date, both inclusive. */
export function seriesEventCount(firstDate: string, until: string): number {
  const first = Date.parse(`${firstDate}T00:00:00Z`);
  const last = Date.parse(`${until}T00:00:00Z`);
  if (Number.isNaN(first) || Number.isNaN(last) || last < first) return 0;
  return Math.floor((last - first) / (7 * 86_400_000)) + 1;
}

/** When answers close: the deadline, or the start when there is none. */
export function responseClosesAt(event: Pick<TeamEvent, "response_deadline" | "starts_at">): string {
  return event.response_deadline ?? event.starts_at;
}

/** Whether a player or parent may still answer. Coaches are not bound by the deadline. */
export function canRespondTo(
  event: Pick<TeamEvent, "response_deadline" | "starts_at" | "cancelled_at">,
  now: Date = new Date(),
): boolean {
  if (event.cancelled_at) return false;
  return now.getTime() < Date.parse(responseClosesAt(event));
}

/** Whether a player may rate their own effort for this event. */
export function canSetOwnRpe(
  event: Pick<TeamEvent, "starts_at" | "cancelled_at">,
  record: Pick<TeamEventRecord, "status"> | null | undefined,
  now: Date = new Date(),
): boolean {
  if (event.cancelled_at || !record) return false;
  if (record.status !== "present" && record.status !== "late") return false;
  return now.getTime() >= Date.parse(event.starts_at);
}

/** Minutes that count for load: minutes played in a match when recorded, otherwise the event's length. */
export function loadMinutes(
  event: Pick<TeamEvent, "kind" | "starts_at" | "ends_at">,
  record: Pick<TeamEventRecord, "minutes_played">,
): number {
  if (event.kind === "match" && record.minutes_played != null) return record.minutes_played;
  return Math.round((Date.parse(event.ends_at) - Date.parse(event.starts_at)) / 60_000);
}

/** Raw load = rpe x minutes. Null without an rpe, or when the player was not present or late. */
export function eventLoad(
  event: Pick<TeamEvent, "kind" | "starts_at" | "ends_at">,
  record: Pick<TeamEventRecord, "minutes_played" | "rpe" | "status">,
): number | null {
  if (record.rpe == null) return null;
  if (record.status !== "present" && record.status !== "late") return null;
  return record.rpe * loadMinutes(event, record);
}

function must<T>(result: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (result.error) throw result.error;
  return result.data as T;
}
const first = <T>(rows: T[] | T | null): T | undefined => (Array.isArray(rows) ? rows[0] : rows ?? undefined);

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export interface ListTeamEventsOptions {
  clubId: string;
  /** Inclusive start, ISO. */
  from: string;
  /** Exclusive end, ISO. */
  to: string;
  /** Only this team's events plus the events for the whole club. */
  teamId?: string;
  includeCancelled?: boolean;
}

/** Events the signed-in user may see, oldest first. Several events on one day are all returned. */
export async function listTeamEvents(opts: ListTeamEventsOptions): Promise<TeamEvent[]> {
  let query = supabase
    .from("team_events")
    .select("*")
    .eq("club_id", opts.clubId)
    .gte("starts_at", opts.from)
    .lt("starts_at", opts.to)
    .order("starts_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(1000);
  if (opts.teamId) query = query.or(`team_id.is.null,team_id.eq.${opts.teamId}`);
  if (!opts.includeCancelled) query = query.is("cancelled_at", null);
  return must(await query) as TeamEvent[];
}

export async function getTeamEvent(eventId: string): Promise<TeamEvent | null> {
  return must(await supabase.from("team_events").select("*").eq("id", eventId).maybeSingle()) as TeamEvent | null;
}

/** Coach: create one event. */
export async function createTeamEvent(input: TeamEventInput): Promise<TeamEvent> {
  const row = eventFieldsForKind(input);
  return must(await supabase.from("team_events").insert(row).select("*").single()) as TeamEvent;
}

/** Coach: change one event. */
export async function updateTeamEvent(eventId: string, patch: TeamEventPatch): Promise<TeamEvent> {
  const row = eventFieldsForKind(patch);
  return must(await supabase.from("team_events").update(row).eq("id", eventId).select("*").single()) as TeamEvent;
}

/** Coach: weekly events until an end date (at most 60), all in one series. */
export async function createTeamEventSeries(input: TeamEventSeriesInput): Promise<TeamEvent[]> {
  const rows = must(
    await supabase.rpc("create_team_event_series", {
      _club_id: input.club_id,
      _team_id: input.team_id as string,
      _kind: input.kind,
      _title: input.title,
      _first_date: input.first_date,
      _start_time: input.start_time,
      _duration_minutes: input.duration_minutes,
      _until: input.until,
      _time_zone: input.time_zone ?? DEFAULT_TEAM_EVENT_TIME_ZONE,
      _location: input.location ?? undefined,
      _notes: input.notes ?? undefined,
      _response_deadline_hours: input.response_deadline_hours ?? undefined,
    }),
  );
  return (rows ?? []) as TeamEvent[];
}

/** Coach: cancel this event, or this and all following events of its series. */
export async function cancelTeamEvent(eventId: string, scope: TeamEventScope = "this", reason?: string): Promise<TeamEventChange> {
  const row = first(must(await supabase.rpc("cancel_team_event", { _event_id: eventId, _scope: scope, _reason: reason })));
  return { cancelled: row?.cancelled_count ?? 0, deleted: row?.deleted_count ?? 0 };
}

/**
 * Coach: delete this event, or this and all following events of its series.
 * Events that already have attendance records are cancelled instead.
 */
export async function deleteTeamEvent(eventId: string, scope: TeamEventScope = "this", reason?: string): Promise<TeamEventChange> {
  const row = first(must(await supabase.rpc("delete_team_event", { _event_id: eventId, _scope: scope, _reason: reason })));
  return { cancelled: row?.cancelled_count ?? 0, deleted: row?.deleted_count ?? 0 };
}

/** Coach: the players an event is meant for (no coaches, no parents). */
export async function getTeamEventAudience(eventId: string): Promise<TeamEventAudienceMember[]> {
  return (must(await supabase.rpc("get_team_event_audience", { _event_id: eventId })) ?? []) as TeamEventAudienceMember[];
}

/* ------------------------------------------------------------------ */
/* Answers                                                             */
/* ------------------------------------------------------------------ */

/** Answer for a player: the signed-in player, a parent's child, or any player when called by a coach. */
export async function respondToTeamEvent(
  eventId: string,
  userId: string,
  response: TeamEventResponseValue,
  comment?: string | null,
): Promise<TeamEventResponse> {
  const text = comment?.trim() ? comment.trim().slice(0, TEAM_EVENT_LIMITS.maxCommentLength) : null;
  return must(
    await supabase
      .from("team_event_responses")
      .upsert({ event_id: eventId, user_id: userId, response, comment: text } as Tables["team_event_responses"]["Insert"], {
        onConflict: "event_id,user_id",
      })
      .select("*")
      .single(),
  ) as TeamEventResponse;
}

/**
 * Answers the signed-in user may read: a player gets their own, a parent their
 * child's, a coach everyone's.
 */
export async function listTeamEventResponses(eventIds: string[], userId?: string): Promise<TeamEventResponse[]> {
  if (eventIds.length === 0) return [];
  let query = supabase.from("team_event_responses").select("*").in("event_id", eventIds).limit(1000);
  if (userId) query = query.eq("user_id", userId);
  return must(await query) as TeamEventResponse[];
}

/** Yes/no/maybe totals per event, without names. */
export async function getTeamEventTotals(eventIds: string[]): Promise<TeamEventTotals[]> {
  if (eventIds.length === 0) return [];
  const rows = must(await supabase.rpc("get_team_event_response_totals", { _event_ids: eventIds })) ?? [];
  return rows.map((r) => ({ event_id: r.event_id, yes: r.yes_count, no: r.no_count, maybe: r.maybe_count, audience: r.audience_count }));
}

/* ------------------------------------------------------------------ */
/* Attendance records                                                  */
/* ------------------------------------------------------------------ */

/** Records the signed-in user may read: own, a child's, or all for a coach. */
export async function listTeamEventRecords(eventIds: string[], userId?: string): Promise<TeamEventRecord[]> {
  if (eventIds.length === 0) return [];
  let query = supabase.from("team_event_records").select("*").in("event_id", eventIds).limit(1000);
  if (userId) query = query.eq("user_id", userId);
  return must(await query) as TeamEventRecord[];
}

/** Coach: set attendance, squad selection, minutes played or effort rating for players. */
export async function saveTeamEventRecords(
  eventId: string,
  records: Array<TeamEventRecordInput & { user_id: string }>,
): Promise<TeamEventRecord[]> {
  if (records.length === 0) return [];
  const rows = records.map((r) => ({ ...r, event_id: eventId })) as Tables["team_event_records"]["Insert"][];
  return must(
    await supabase.from("team_event_records").upsert(rows, { onConflict: "event_id,user_id" }).select("*"),
  ) as TeamEventRecord[];
}

/** Player: rate own effort, after the start and only when marked present or late. */
export async function setMyTeamEventRpe(eventId: string, rpe: number): Promise<TeamEventRecord> {
  return must(await supabase.rpc("set_my_team_event_rpe", { _event_id: eventId, _rpe: rpe })) as unknown as TeamEventRecord;
}

/* ------------------------------------------------------------------ */
/* Load                                                                */
/* ------------------------------------------------------------------ */

/** Coach: raw load per player and event for the club, or for one team's players. */
export async function getTeamLoad(clubId: string, teamId: string | null, from: string, to: string): Promise<TeamLoadRow[]> {
  const rows = must(await supabase.rpc("get_team_load", { _club_id: clubId, _team_id: teamId as string, _from: from, _to: to }));
  return (rows ?? []) as TeamLoadRow[];
}

/** The player's own raw load; a linked parent passes the child's id. */
export async function getMyTeamLoad(from: string, to: string, athleteId?: string): Promise<TeamLoadRow[]> {
  const rows = must(await supabase.rpc("get_my_team_load", { _from: from, _to: to, _athlete_id: athleteId }));
  return (rows ?? []) as TeamLoadRow[];
}

/* ------------------------------------------------------------------ */
/* Teams and players (coach screens)                                   */
/* ------------------------------------------------------------------ */

export { listClubTeams, type ClubTeam } from "./clubTeams";

export interface TeamPlayer { user_id: string; display_name: string | null; avatar_url: string | null }

/**
 * Coach: the players of the club, or of one team. Follows the same rule as
 * the event audience: no coaches and no parent accounts.
 */
export async function listTeamPlayers(clubId: string, teamId: string | null): Promise<TeamPlayer[]> {
  const members = (must(
    await supabase.from("club_memberships").select("user_id, role_in_club").eq("club_id", clubId).eq("status", "active").limit(1000),
  ) ?? []) as Array<{ user_id: string; role_in_club: string }>;
  const staff = new Set(members.filter((m) => m.role_in_club === "coach" || m.role_in_club === "admin").map((m) => m.user_id));
  let ids = members.filter((m) => m.role_in_club === "athlete" && !staff.has(m.user_id)).map((m) => m.user_id);
  if (teamId && ids.length) {
    const inTeam = (must(
      await supabase.from("club_team_members").select("user_id").eq("team_id", teamId).limit(1000),
    ) ?? []) as Array<{ user_id: string }>;
    const teamIds = new Set(inTeam.map((r) => r.user_id));
    ids = ids.filter((id) => teamIds.has(id));
  }
  if (ids.length === 0) return [];
  const profiles = (must(
    await supabase.from("profiles").select("user_id, display_name, avatar_url, is_parent").in("user_id", ids).limit(1000),
  ) ?? []) as Array<TeamPlayer & { is_parent: boolean | null }>;
  return profiles
    .filter((p) => !p.is_parent)
    .map((p) => ({ user_id: p.user_id, display_name: p.display_name, avatar_url: p.avatar_url }))
    .sort((a, b) => (a.display_name ?? "").localeCompare(b.display_name ?? "") || a.user_id.localeCompare(b.user_id));
}

/** Groups record changes so every write sends rows with the same fields. */
export function groupRecordPatches(
  items: Array<{ id: string; patch: TeamEventRecordInput }>,
): Array<Array<TeamEventRecordInput & { user_id: string }>> {
  const groups = new Map<string, Array<TeamEventRecordInput & { user_id: string }>>();
  for (const { id, patch } of items) {
    const fields = Object.keys(patch).sort().join(",");
    if (!fields) continue;
    if (!groups.has(fields)) groups.set(fields, []);
    groups.get(fields)!.push({ ...patch, user_id: id });
  }
  return [...groups.values()];
}

/** Coach: save changed fields only, so a rating the player just gave is never overwritten. */
export async function saveTeamEventRecordPatches(
  eventId: string,
  items: Array<{ id: string; patch: TeamEventRecordInput }>,
): Promise<void> {
  for (const rows of groupRecordPatches(items)) await saveTeamEventRecords(eventId, rows);
}

/* ------------------------------------------------------------------ */
/* Player and parent screens                                           */
/* ------------------------------------------------------------------ */

/** A player the signed-in user may open team events for: themselves, or a parent's linked child. */
export interface TeamEventSubject {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  club_id: string;
  /** The club's sport slug; the screens are shown only when its profile has team events. */
  sport: string | null;
  is_self: boolean;
  teams: Array<{ id: string; name: string }>;
}

/** The signed-in player (when they are one) and, for a parent, each linked child. */
export async function listTeamEventSubjects(): Promise<TeamEventSubject[]> {
  const rows = must(await supabase.rpc("get_team_event_subjects")) ?? [];
  return rows.map((r) => ({
    user_id: r.user_id, display_name: r.display_name, avatar_url: r.avatar_url, club_id: r.club_id, sport: r.sport,
    is_self: r.is_self, teams: Array.isArray(r.teams) ? (r.teams as Array<{ id: string; name: string }>) : [],
  }));
}

/** The events meant for one player (own, or a parent's child), oldest first, cancelled ones included. */
export async function getMyTeamEvents(athleteId: string, clubId: string, from: string, to: string): Promise<TeamEvent[]> {
  const rows = must(await supabase.rpc("get_my_team_events", { _athlete_id: athleteId, _club_id: clubId, _from: from, _to: to }));
  return (rows ?? []) as TeamEvent[];
}

/** One event, or null when it does not exist or is not meant for this player. */
export async function getMyTeamEvent(athleteId: string, clubId: string, eventId: string): Promise<TeamEvent | null> {
  const event = await getTeamEvent(eventId);
  if (!event || event.club_id !== clubId) return null;
  const to = new Date(Date.parse(event.starts_at) + 1).toISOString();
  const mine = await getMyTeamEvents(athleteId, clubId, event.starts_at, to);
  return mine.find((e) => e.id === eventId) ?? null;
}

/**
 * Errors that trying again cannot fix (answering closed, event cancelled, no
 * access). Everything else is treated as a connection problem and retried.
 */
export function isPermanentTeamEventError(error: { message?: string; code?: string } | null | undefined): boolean {
  return teamEventError(error) !== "unknown";
}

/** Coach: names of players by id, for players who are no longer part of an event's team. */
export async function listPlayersById(ids: string[]): Promise<TeamPlayer[]> {
  if (ids.length === 0) return [];
  const rows = (must(
    await supabase.from("profiles").select("user_id, display_name, avatar_url").in("user_id", ids).limit(1000),
  ) ?? []) as TeamPlayer[];
  return rows;
}
