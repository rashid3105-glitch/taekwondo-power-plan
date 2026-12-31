/**
 * Pure logic behind the coach screens for team events: form values, grouping
 * of answers, one-tap bulk actions and the weekly load overview.
 */
import {
  TEAM_EVENT_LIMITS, eventTimeProblem, seriesEventCount,
  type TeamEvent, type TeamEventHomeAway, type TeamEventInput, type TeamEventKind, type TeamEventRecord,
  type TeamEventRecordInput, type TeamEventResponse, type TeamEventResponseValue, type TeamEventSeriesInput,
  type TeamEventTotals, type TeamLoadRow,
} from "./teamEventsApi";

const pad = (n: number) => String(n).padStart(2, "0");
export const localDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const localTimeStr = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** Local date "YYYY-MM-DD" and time "HH:MM" on this device as an ISO instant, or null when invalid. */
export function localToIso(date: string, time: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const value = new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

/** Choices for "answers close this many hours before the start". */
export const DEADLINE_HOURS = [2, 24, 48, 72] as const;

export interface TeamEventFormValues {
  kind: TeamEventKind;
  title: string;
  teamId: string | null;
  date: string;
  start: string;
  end: string;
  location: string;
  notes: string;
  /** Hours before start, null = open until the start, "keep" = leave a deadline that fits no choice. */
  deadlineHours: number | null | "keep";
  opponent: string;
  homeAway: TeamEventHomeAway;
  repeat: boolean;
  until: string;
}

export function emptyForm(teamId: string | null, now: Date = new Date()): TeamEventFormValues {
  return {
    kind: "training", title: "", teamId, date: localDateStr(now), start: "17:00", end: "18:30",
    location: "", notes: "", deadlineHours: null, opponent: "", homeAway: "home", repeat: false, until: "",
  };
}

/** The deadline of a stored event as one of the choices, or "keep" when it fits none. */
export function deadlineChoice(event: Pick<TeamEvent, "response_deadline" | "starts_at">): number | null | "keep" {
  if (!event.response_deadline) return null;
  const hours = (Date.parse(event.starts_at) - Date.parse(event.response_deadline)) / 3_600_000;
  return (DEADLINE_HOURS as readonly number[]).includes(hours) ? hours : "keep";
}

export function formFromEvent(event: TeamEvent): TeamEventFormValues {
  const start = new Date(event.starts_at);
  const end = new Date(event.ends_at);
  return {
    kind: event.kind, title: event.title, teamId: event.team_id, date: localDateStr(start),
    start: localTimeStr(start), end: localTimeStr(end), location: event.location ?? "", notes: event.notes ?? "",
    deadlineHours: deadlineChoice(event), opponent: event.opponent ?? "", homeAway: event.home_away ?? "home",
    repeat: false, until: "",
  };
}

export type FormProblem = "title" | "time" | "end_before_start" | "series_none" | "series_too_many";

/** Number of events a weekly repeat would create (0 when the dates are not usable). */
export function repeatCount(form: Pick<TeamEventFormValues, "date" | "until">): number {
  return form.until ? seriesEventCount(form.date, form.until) : 0;
}

/** First thing that stops the form from being saved, or null. */
export function formProblem(form: TeamEventFormValues): FormProblem | null {
  if (!form.title.trim()) return "title";
  const start = localToIso(form.date, form.start);
  const end = localToIso(form.date, form.end);
  if (!start || !end) return "time";
  if (eventTimeProblem(start, end)) return "end_before_start";
  if (form.repeat) {
    const n = repeatCount(form);
    if (n < 1) return "series_none";
    if (n > TEAM_EVENT_LIMITS.maxSeriesEvents) return "series_too_many";
  }
  return null;
}

const clean = (text: string) => (text.trim() ? text.trim() : null);

/** Values for one event. `existing` keeps a deadline the form cannot express. */
export function eventInputFromForm(form: TeamEventFormValues, clubId: string, existing?: TeamEvent | null): TeamEventInput {
  const starts_at = localToIso(form.date, form.start)!;
  const ends_at = localToIso(form.date, form.end)!;
  let response_deadline: string | null = null;
  if (form.deadlineHours === "keep") {
    // Keep the same distance to the start when the start moves.
    const gap = existing?.response_deadline ? Date.parse(existing.starts_at) - Date.parse(existing.response_deadline) : null;
    response_deadline = gap == null ? null : new Date(Date.parse(starts_at) - gap).toISOString();
  } else if (form.deadlineHours != null) {
    response_deadline = new Date(Date.parse(starts_at) - form.deadlineHours * 3_600_000).toISOString();
  }
  const match = form.kind === "match";
  return {
    club_id: clubId, team_id: form.teamId, kind: form.kind, title: form.title.trim(), starts_at, ends_at,
    location: clean(form.location), notes: clean(form.notes), response_deadline,
    opponent: match ? clean(form.opponent) : null, home_away: match ? form.homeAway : null,
  };
}

/** Values for a weekly series; the local clock time is kept by the database. */
export function seriesInputFromForm(form: TeamEventFormValues, clubId: string, timeZone: string): TeamEventSeriesInput {
  const minutes = Math.round((Date.parse(localToIso(form.date, form.end)!) - Date.parse(localToIso(form.date, form.start)!)) / 60_000);
  return {
    club_id: clubId, team_id: form.teamId, kind: form.kind, title: form.title.trim(), first_date: form.date,
    start_time: form.start, duration_minutes: minutes, until: form.until, time_zone: timeZone,
    location: clean(form.location), notes: clean(form.notes),
    response_deadline_hours: typeof form.deadlineHours === "number" ? form.deadlineHours : null,
  };
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

/** Upcoming (not finished yet, soonest first) and past (latest first). */
export function splitUpcomingPast<T extends Pick<TeamEvent, "starts_at" | "ends_at">>(events: T[], now: Date = new Date()) {
  const upcoming = events.filter((e) => Date.parse(e.ends_at) >= now.getTime());
  const past = events.filter((e) => Date.parse(e.ends_at) < now.getTime()).reverse();
  return { upcoming, past };
}

/** Players who have not answered; never negative. */
export function notAnswered(totals: Pick<TeamEventTotals, "yes" | "no" | "maybe" | "audience"> | undefined): number {
  if (!totals) return 0;
  return Math.max(0, totals.audience - totals.yes - totals.no - totals.maybe);
}

/* ------------------------------------------------------------------ */
/* Event page                                                          */
/* ------------------------------------------------------------------ */

export const ANSWER_GROUPS = ["yes", "maybe", "no", "none"] as const;
export type AnswerGroup = (typeof ANSWER_GROUPS)[number];

/** Players by answer, in the order they were given. */
export function groupByAnswer<P extends { user_id: string }>(
  players: P[],
  responses: Map<string, Pick<TeamEventResponse, "response">>,
): Record<AnswerGroup, P[]> {
  const out: Record<AnswerGroup, P[]> = { yes: [], maybe: [], no: [], none: [] };
  for (const p of players) out[(responses.get(p.user_id)?.response as TeamEventResponseValue | undefined) ?? "none"].push(p);
  return out;
}

type RecordView = Pick<TeamEventRecord, "status" | "selected">;

/** "Mark everyone who answered yes as present": only players without a status, so nothing is overwritten. */
export function yesAsPresent(
  players: Array<{ user_id: string }>,
  responses: Map<string, Pick<TeamEventResponse, "response">>,
  records: Map<string, Partial<RecordView>>,
): Array<{ id: string; patch: TeamEventRecordInput }> {
  return players
    .filter((p) => responses.get(p.user_id)?.response === "yes" && !records.get(p.user_id)?.status)
    .map((p) => ({ id: p.user_id, patch: { status: "present" } }));
}

/** "Select everyone who answered yes": adds to the squad, never removes. */
export function yesAsSelected(
  players: Array<{ user_id: string }>,
  responses: Map<string, Pick<TeamEventResponse, "response">>,
  records: Map<string, Partial<RecordView>>,
): Array<{ id: string; patch: TeamEventRecordInput }> {
  return players
    .filter((p) => responses.get(p.user_id)?.response === "yes" && !records.get(p.user_id)?.selected)
    .map((p) => ({ id: p.user_id, patch: { selected: true } }));
}

/** A whole number within the limits, null for an empty field, or "invalid". */
export function parseWhole(text: string, min: number, max: number): number | null | "invalid" {
  const value = text.trim();
  if (value === "") return null;
  if (!/^\d{1,3}$/.test(value)) return "invalid";
  const n = Number(value);
  return n >= min && n <= max ? n : "invalid";
}
export const parseMinutes = (text: string) => parseWhole(text, 0, TEAM_EVENT_LIMITS.maxMinutesPlayed);
export const parseGoals = (text: string) => parseWhole(text, 0, TEAM_EVENT_LIMITS.maxGoals);

/* ------------------------------------------------------------------ */
/* Load overview                                                       */
/* ------------------------------------------------------------------ */

export interface LoadWeek { start: Date; end: Date; isoWeek: number }

export function isoWeekOf(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

/** The last `count` weeks (Monday to Sunday, local time), oldest first, ending with the current week. */
export function lastWeeks(now: Date = new Date(), count = 4): LoadWeek[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weeks: LoadWeek[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * i);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    weeks.push({ start, end, isoWeek: isoWeekOf(start) });
  }
  return weeks;
}

export interface LoadCell {
  /** Events the player took part in (present or late). */
  events: number;
  minutes: number;
  /** Sum of effort x minutes over the rated events; null when no event was rated. */
  load: number | null;
  /** Events the player took part in that have no effort rating. */
  missing: number;
}
export interface LoadPlayerRow<P> { player: P; weeks: LoadCell[]; total: LoadCell }

const emptyCell = (): LoadCell => ({ events: 0, minutes: 0, load: null, missing: 0 });
function addToCell(cell: LoadCell, row: Pick<TeamLoadRow, "minutes" | "load">) {
  cell.events += 1;
  cell.minutes += row.minutes;
  if (row.load == null) cell.missing += 1;
  else cell.load = (cell.load ?? 0) + row.load;
}

/**
 * Raw sums per player and week. Only events where the player was present or
 * late count. A missing rating is counted as missing and never as zero.
 */
export function summarizeLoad<P extends { user_id: string }>(
  rows: TeamLoadRow[],
  players: P[],
  weeks: LoadWeek[],
): LoadPlayerRow<P>[] {
  const byPlayer = new Map<string, LoadPlayerRow<P>>();
  for (const player of players) byPlayer.set(player.user_id, { player, weeks: weeks.map(emptyCell), total: emptyCell() });
  for (const row of rows) {
    if (row.status !== "present" && row.status !== "late") continue;
    const entry = byPlayer.get(row.user_id);
    if (!entry) continue;
    const at = Date.parse(row.starts_at);
    const index = weeks.findIndex((w) => at >= w.start.getTime() && at < w.end.getTime());
    if (index < 0) continue;
    addToCell(entry.weeks[index], row);
    addToCell(entry.total, row);
  }
  return players.map((p) => byPlayer.get(p.user_id)!);
}

/* ------------------------------------------------------------------ */
/* Player and parent screens                                           */
/* ------------------------------------------------------------------ */

export type AnswerClosedReason = "cancelled" | "deadline" | "started";

/** Why a player or parent can no longer answer, or null while answering is open. */
export function answerClosedReason(
  event: Pick<TeamEvent, "response_deadline" | "starts_at" | "cancelled_at">,
  now: Date = new Date(),
): AnswerClosedReason | null {
  if (event.cancelled_at) return "cancelled";
  if (event.response_deadline) return now.getTime() >= Date.parse(event.response_deadline) ? "deadline" : null;
  if (now.getTime() >= Date.parse(event.starts_at)) return "started";
  return null;
}

/** The player was there, the start has passed and no effort rating is stored yet. */
export function needsOwnRating(
  event: Pick<TeamEvent, "starts_at" | "cancelled_at">,
  record: Pick<TeamEventRecord, "status" | "rpe"> | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!record || event.cancelled_at || record.rpe != null) return false;
  if (record.status !== "present" && record.status !== "late") return false;
  return now.getTime() >= Date.parse(event.starts_at);
}

export interface AttendanceSummary {
  /** Events, not cancelled, where the coach registered a status for the player. */
  registered: number;
  /** Of those: present or late. */
  attended: number;
  /** Whole percent, or null when nothing is registered. */
  rate: number | null;
}

/** Attendance figure from team events: attended (present or late) out of the events with a registered status. */
export function attendanceSummary(
  events: Array<Pick<TeamEvent, "id" | "cancelled_at">>,
  records: Array<Pick<TeamEventRecord, "event_id" | "status">>,
): AttendanceSummary {
  const counted = new Set(events.filter((e) => !e.cancelled_at).map((e) => e.id));
  let registered = 0;
  let attended = 0;
  for (const r of records) {
    if (!counted.has(r.event_id) || !r.status) continue;
    registered += 1;
    if (r.status === "present" || r.status === "late") attended += 1;
  }
  return { registered, attended, rate: registered ? Math.round((attended / registered) * 100) : null };
}

export interface EventPlayer { user_id: string; display_name: string | null; avatar_url: string | null; left?: boolean }

/**
 * Coach view of an event: the current players, plus players who are no longer
 * on the team but have an answer or attendance stored. Former players are
 * only added once the event has started, never to upcoming events.
 */
export function withFormerPlayers(
  audience: EventPlayer[],
  storedIds: Iterable<string>,
  profiles: EventPlayer[],
  event: Pick<TeamEvent, "starts_at">,
  now: Date = new Date(),
): EventPlayer[] {
  if (now.getTime() < Date.parse(event.starts_at)) return audience;
  const current = new Set(audience.map((p) => p.user_id));
  const known = new Map(profiles.map((p) => [p.user_id, p]));
  const former: EventPlayer[] = [];
  for (const id of new Set(storedIds)) {
    if (current.has(id)) continue;
    const p = known.get(id);
    former.push({ user_id: id, display_name: p?.display_name ?? null, avatar_url: p?.avatar_url ?? null, left: true });
  }
  former.sort((a, b) => (a.display_name ?? "").localeCompare(b.display_name ?? "") || a.user_id.localeCompare(b.user_id));
  return [...audience, ...former];
}

/** Ids with a stored answer or attendance that are not in the current audience. */
export function formerPlayerIds(audience: Array<{ user_id: string }>, storedIds: Iterable<string>): string[] {
  const current = new Set(audience.map((p) => p.user_id));
  return [...new Set(storedIds)].filter((id) => !current.has(id));
}

/**
 * The player a screen is about. Player screens: the signed-in player. Parent
 * screens: the child named in the address, else the first child; never the
 * parent themselves and never a child that is not linked.
 */
export function pickSubject<S extends { user_id: string; is_self: boolean }>(
  subjects: S[],
  parentView: boolean,
  childId?: string | null,
): S | null {
  if (!parentView) return subjects.find((s) => s.is_self) ?? null;
  const children = subjects.filter((s) => !s.is_self);
  return children.find((s) => s.user_id === childId) ?? children[0] ?? null;
}
