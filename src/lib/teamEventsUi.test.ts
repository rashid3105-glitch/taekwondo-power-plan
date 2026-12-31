import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { groupRecordPatches, type TeamEvent, type TeamLoadRow } from "./teamEventsApi";
import {
  deadlineChoice, emptyForm, eventInputFromForm, formFromEvent, formProblem, groupByAnswer, isoWeekOf, lastWeeks,
  localToIso, notAnswered, parseGoals, parseMinutes, repeatCount, seriesInputFromForm, splitUpcomingPast, summarizeLoad,
  yesAsPresent, yesAsSelected, type TeamEventFormValues,
} from "./teamEventsUi";

const form = (patch: Partial<TeamEventFormValues> = {}): TeamEventFormValues =>
  ({ ...emptyForm("team-1", new Date(2027, 2, 16, 10)), title: "Training", ...patch });

describe("event form", () => {
  it("needs a title, valid times and an end after the start", () => {
    expect(formProblem(form())).toBeNull();
    expect(formProblem(form({ title: "  " }))).toBe("title");
    expect(formProblem(form({ start: "" }))).toBe("time");
    expect(formProblem(form({ start: "18:00", end: "18:00" }))).toBe("end_before_start");
    expect(formProblem(form({ start: "18:00", end: "17:00" }))).toBe("end_before_start");
  });

  it("counts the events of a weekly repeat and stops at 60", () => {
    expect(repeatCount(form({ date: "2027-03-16", until: "2027-04-06" }))).toBe(4);
    expect(formProblem(form({ repeat: true, until: "2027-04-06" }))).toBeNull();
    expect(formProblem(form({ repeat: true, until: "" }))).toBe("series_none");
    expect(formProblem(form({ repeat: true, until: "2027-03-01" }))).toBe("series_none");
    expect(repeatCount(form({ date: "2027-03-16", until: "2028-05-02" }))).toBe(60);
    expect(formProblem(form({ repeat: true, until: "2028-05-02" }))).toBeNull();
    expect(formProblem(form({ repeat: true, until: "2028-05-09" }))).toBe("series_too_many");
  });

  it("sends opponent and home/away for a match only", () => {
    const match = eventInputFromForm(form({ kind: "match", opponent: " FC Nord ", homeAway: "away" }), "club");
    expect(match).toMatchObject({ club_id: "club", team_id: "team-1", kind: "match", opponent: "FC Nord", home_away: "away" });
    const training = eventInputFromForm(form({ kind: "training", opponent: "FC Nord", homeAway: "away" }), "club");
    expect(training).toMatchObject({ opponent: null, home_away: null });
  });

  it("turns the local date and time into the instant, and the deadline into hours before it", () => {
    const input = eventInputFromForm(form({ date: "2027-03-16", start: "17:30", end: "19:00", deadlineHours: 24, location: " ", notes: "Bring water" }), "club");
    expect(input.starts_at).toBe(new Date(2027, 2, 16, 17, 30).toISOString());
    expect(input.ends_at).toBe(new Date(2027, 2, 16, 19, 0).toISOString());
    expect(input.response_deadline).toBe(new Date(2027, 2, 15, 17, 30).toISOString());
    expect(input.location).toBeNull();
    expect(input.notes).toBe("Bring water");
    expect(eventInputFromForm(form({ deadlineHours: null }), "club").response_deadline).toBeNull();
    expect(localToIso("2027-03-16", "nope")).toBeNull();
  });

  it("keeps a deadline that fits no choice, at the same distance to the start", () => {
    const event = { kind: "training", title: "T", team_id: null, location: null, notes: null, opponent: null, home_away: null,
      starts_at: new Date(2027, 2, 16, 17, 0).toISOString(), ends_at: new Date(2027, 2, 16, 18, 0).toISOString(),
      response_deadline: new Date(2027, 2, 16, 12, 0).toISOString() } as TeamEvent;
    expect(deadlineChoice(event)).toBe("keep");
    const values = formFromEvent(event);
    expect(values).toMatchObject({ date: "2027-03-16", start: "17:00", end: "18:00", deadlineHours: "keep" });
    const moved = eventInputFromForm({ ...values, start: "18:00", end: "19:00" }, "club", event);
    expect(moved.response_deadline).toBe(new Date(2027, 2, 16, 13, 0).toISOString());
    expect(deadlineChoice({ ...event, response_deadline: new Date(2027, 2, 14, 17, 0).toISOString() })).toBe(48);
    expect(deadlineChoice({ ...event, response_deadline: null })).toBeNull();
  });

  it("builds a weekly series from local clock time", () => {
    const series = seriesInputFromForm(form({ date: "2027-03-16", start: "17:30", end: "19:00", repeat: true, until: "2027-04-06", deadlineHours: 2 }), "club", "Europe/Copenhagen");
    expect(series).toMatchObject({ first_date: "2027-03-16", start_time: "17:30", duration_minutes: 90, until: "2027-04-06", time_zone: "Europe/Copenhagen", response_deadline_hours: 2 });
  });
});

describe("calendar", () => {
  it("splits upcoming (soonest first) from past (latest first)", () => {
    const now = new Date("2027-03-16T12:00:00Z");
    const e = (id: string, start: string, end: string) => ({ id, starts_at: start, ends_at: end });
    const events = [e("old", "2027-03-01T10:00:00Z", "2027-03-01T11:00:00Z"), e("yesterday", "2027-03-15T10:00:00Z", "2027-03-15T11:00:00Z"),
      e("running", "2027-03-16T11:30:00Z", "2027-03-16T13:00:00Z"), e("next", "2027-03-17T10:00:00Z", "2027-03-17T11:00:00Z")];
    const { upcoming, past } = splitUpcomingPast(events, now);
    expect(upcoming.map((x) => x.id)).toEqual(["running", "next"]);
    expect(past.map((x) => x.id)).toEqual(["yesterday", "old"]);
  });
  it("counts players who have not answered, never below zero", () => {
    expect(notAnswered({ yes: 5, no: 2, maybe: 1, audience: 12 })).toBe(4);
    expect(notAnswered({ yes: 5, no: 2, maybe: 1, audience: 6 })).toBe(0);
    expect(notAnswered(undefined)).toBe(0);
  });
});

describe("event page", () => {
  const players = ["a", "b", "c", "d"].map((user_id) => ({ user_id }));
  const answers = new Map([["a", { response: "yes" as const }], ["b", { response: "yes" as const }], ["c", { response: "no" as const }]]);

  it("groups players by answer, with a group for no answer", () => {
    const groups = groupByAnswer(players, answers);
    expect(groups.yes.map((p) => p.user_id)).toEqual(["a", "b"]);
    expect(groups.no.map((p) => p.user_id)).toEqual(["c"]);
    expect(groups.maybe).toEqual([]);
    expect(groups.none.map((p) => p.user_id)).toEqual(["d"]);
  });
  it("marks yes-answers present without overwriting a status already set", () => {
    const records = new Map([["b", { status: "injured" as const }]]);
    expect(yesAsPresent(players, answers, records)).toEqual([{ id: "a", patch: { status: "present" } }]);
  });
  it("selects yes-answers and never removes anyone", () => {
    const records = new Map([["a", { selected: true }], ["c", { selected: true }]]);
    expect(yesAsSelected(players, answers, records)).toEqual([{ id: "b", patch: { selected: true } }]);
  });
  it("accepts whole minutes 0-200 and goals 0-99, and empty as not recorded", () => {
    expect(parseMinutes("")).toBeNull();
    expect(parseMinutes(" 90 ")).toBe(90);
    expect(parseMinutes("0")).toBe(0);
    expect(parseMinutes("201")).toBe("invalid");
    expect(parseMinutes("4.5")).toBe("invalid");
    expect(parseMinutes("-1")).toBe("invalid");
    expect(parseGoals("99")).toBe(99);
    expect(parseGoals("100")).toBe("invalid");
  });
  it("groups changes so each write has rows with the same fields", () => {
    const groups = groupRecordPatches([
      { id: "a", patch: { status: "present" } }, { id: "b", patch: { status: "late" } },
      { id: "c", patch: { rpe: 7 } }, { id: "d", patch: {} },
    ]);
    expect(groups).toEqual([[{ user_id: "a", status: "present" }, { user_id: "b", status: "late" }], [{ user_id: "c", rpe: 7 }]]);
  });
});

describe("load overview", () => {
  const now = new Date(2027, 2, 18, 15); // Thursday 18 March 2027
  const weeks = lastWeeks(now, 4);
  const row = (user_id: string, day: Date, patch: Partial<TeamLoadRow>): TeamLoadRow => ({
    user_id, event_id: `${user_id}-${day.getTime()}`, team_id: null, kind: "training", starts_at: day.toISOString(),
    ends_at: new Date(day.getTime() + 90 * 60_000).toISOString(), status: "present", rpe: null, rpe_source: null, minutes: 90, load: null, ...patch,
  });

  it("covers the last 4 weeks, Monday to Sunday, ending with this week", () => {
    expect(weeks).toHaveLength(4);
    expect(weeks[3].start).toEqual(new Date(2027, 2, 15));
    expect(weeks[3].end).toEqual(new Date(2027, 2, 22));
    expect(weeks[0].start).toEqual(new Date(2027, 1, 22));
    expect(weeks.map((w) => w.isoWeek)).toEqual([8, 9, 10, 11]);
    expect(isoWeekOf(new Date(2027, 0, 1))).toBe(53);
  });

  it("sums effort x minutes per week and shows a missing rating as missing, not zero", () => {
    const players = [{ user_id: "a" }, { user_id: "b" }, { user_id: "c" }];
    const rows = [
      row("a", new Date(2027, 2, 16, 17), { rpe: 6, load: 540 }),
      row("a", new Date(2027, 2, 17, 17), { rpe: 8, minutes: 60, load: 480, kind: "match" }),
      row("a", new Date(2027, 2, 18, 9), {}), // took part, no rating
      row("a", new Date(2027, 2, 9, 17), { status: "absent" }), // not there: does not count
      row("b", new Date(2027, 2, 16, 17), {}), // only unrated
      row("zz", new Date(2027, 2, 16, 17), { rpe: 5, load: 450 }), // not in the list
      row("a", new Date(2027, 0, 5, 17), { rpe: 5, load: 450 }), // outside the 4 weeks
    ];
    const [a, b, c] = summarizeLoad(rows, players, weeks);
    expect(a.weeks[3]).toEqual({ events: 3, minutes: 240, load: 1020, missing: 1 });
    expect(a.weeks[2]).toEqual({ events: 0, minutes: 0, load: null, missing: 0 });
    expect(a.total).toEqual({ events: 3, minutes: 240, load: 1020, missing: 1 });
    expect(b.total).toEqual({ events: 1, minutes: 90, load: null, missing: 1 });
    expect(c.total).toEqual({ events: 0, minutes: 0, load: null, missing: 0 });
  });
});
