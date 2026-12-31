import { describe, it, expect, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import {
  canRespondTo, canSetOwnRpe, eventFieldsForKind, eventLoad, eventTimeProblem, loadMinutes,
  responseClosesAt, seriesEventCount, teamEventError, TEAM_EVENT_LIMITS,
} from "@/lib/teamEventsApi";
import { SPORT_PROFILES } from "@/config/sportProfiles";
import { SPORT_PROFILES as SERVER_PROFILES } from "../../supabase/functions/_shared/sportProfiles.ts";
import { HARD_DELETE, ANONYMIZE } from "../../supabase/functions/_shared/deletion-lists.ts";
import { readFileSync } from "node:fs";

const training = { kind: "training" as const, starts_at: "2027-03-02T17:00:00Z", ends_at: "2027-03-02T18:30:00Z" };
const match = { kind: "match" as const, starts_at: "2027-03-06T13:00:00Z", ends_at: "2027-03-06T15:00:00Z" };

describe("team events flag", () => {
  it("is on for football only, on both sides", () => {
    for (const [slug, p] of Object.entries(SPORT_PROFILES)) expect(p.hasTeamEvents, slug).toBe(slug === "football");
    for (const [slug, p] of Object.entries(SERVER_PROFILES)) expect((p as { hasTeamEvents: boolean }).hasTeamEvents, slug).toBe(slug === "football");
  });
});

describe("load = rpe x minutes", () => {
  it("uses the event length for training", () => {
    expect(loadMinutes(training, { minutes_played: null })).toBe(90);
    expect(eventLoad(training, { minutes_played: null, rpe: 6, status: "present" })).toBe(540);
    // minutes_played only counts for matches
    expect(eventLoad(training, { minutes_played: 30, rpe: 6, status: "late" })).toBe(540);
  });
  it("uses minutes played in a match when recorded, otherwise the event length", () => {
    expect(eventLoad(match, { minutes_played: 62, rpe: 8, status: "present" })).toBe(496);
    expect(eventLoad(match, { minutes_played: 0, rpe: 8, status: "present" })).toBe(0);
    expect(eventLoad(match, { minutes_played: null, rpe: 8, status: "present" })).toBe(960);
  });
  it("gives no load without an rpe or when the player was not present or late", () => {
    expect(eventLoad(training, { minutes_played: null, rpe: null, status: "present" })).toBeNull();
    for (const status of ["absent", "vacation", "injured", null] as const) {
      expect(eventLoad(training, { minutes_played: null, rpe: 7, status })).toBeNull();
    }
  });
});

describe("answer and rpe windows", () => {
  const event = { starts_at: "2027-03-02T17:00:00Z", response_deadline: "2027-03-01T17:00:00Z", cancelled_at: null };
  it("closes answers at the deadline, or at the start when there is none", () => {
    expect(responseClosesAt(event)).toBe("2027-03-01T17:00:00Z");
    expect(canRespondTo(event, new Date("2027-03-01T16:59:59Z"))).toBe(true);
    expect(canRespondTo(event, new Date("2027-03-01T17:00:00Z"))).toBe(false);
    const open = { ...event, response_deadline: null };
    expect(canRespondTo(open, new Date("2027-03-02T16:59:00Z"))).toBe(true);
    expect(canRespondTo(open, new Date("2027-03-02T17:00:00Z"))).toBe(false);
  });
  it("never allows an answer on a cancelled event", () => {
    expect(canRespondTo({ ...event, cancelled_at: "2027-02-20T10:00:00Z" }, new Date("2027-02-21T10:00:00Z"))).toBe(false);
  });
  it("lets a player rate effort only after the start and when present or late", () => {
    const after = new Date("2027-03-02T17:00:01Z");
    expect(canSetOwnRpe(event, { status: "present" }, after)).toBe(true);
    expect(canSetOwnRpe(event, { status: "late" }, after)).toBe(true);
    expect(canSetOwnRpe(event, { status: "present" }, new Date("2027-03-02T16:59:00Z"))).toBe(false);
    for (const status of ["absent", "vacation", "injured", null] as const) expect(canSetOwnRpe(event, { status }, after)).toBe(false);
    expect(canSetOwnRpe(event, null, after)).toBe(false);
    expect(canSetOwnRpe({ ...event, cancelled_at: "2027-03-01T00:00:00Z" }, { status: "present" }, after)).toBe(false);
  });
});

describe("event input rules", () => {
  it("keeps opponent, home/away and goals for matches only", () => {
    const base = { opponent: "B 93", home_away: "home" as const, goals_for: 2, goals_against: 1 };
    expect(eventFieldsForKind({ kind: "match" as const, ...base })).toMatchObject(base);
    for (const kind of ["training", "other"] as const) {
      expect(eventFieldsForKind({ kind, ...base })).toMatchObject({ opponent: null, home_away: null, goals_for: null, goals_against: null });
    }
    expect(eventFieldsForKind({ title: "x" })).toEqual({ title: "x" });
  });
  it("requires an end after the start and at most 24 hours later", () => {
    expect(eventTimeProblem("2027-03-02T17:00:00Z", "2027-03-02T18:00:00Z")).toBeNull();
    expect(eventTimeProblem("2027-03-02T17:00:00Z", "2027-03-03T17:00:00Z")).toBeNull();
    expect(eventTimeProblem("2027-03-02T17:00:00Z", "2027-03-02T17:00:00Z")).toBe("end_before_start");
    expect(eventTimeProblem("2027-03-02T17:00:00Z", "2027-03-03T17:00:01Z")).toBe("too_long");
    expect(eventTimeProblem("nope", "2027-03-03T17:00:01Z")).toBe("invalid");
  });
  it("counts weekly events inclusively and knows the limit of 60", () => {
    expect(seriesEventCount("2027-03-02", "2027-03-02")).toBe(1);
    expect(seriesEventCount("2027-03-02", "2027-03-08")).toBe(1);
    expect(seriesEventCount("2027-03-02", "2027-03-09")).toBe(2);
    expect(seriesEventCount("2027-03-02", "2027-03-01")).toBe(0);
    expect(seriesEventCount("2027-01-05", "2028-02-22")).toBe(60);
    expect(seriesEventCount("2027-01-05", "2028-02-29")).toBeGreaterThan(TEAM_EVENT_LIMITS.maxSeriesEvents);
  });
  it("maps database errors to stable codes", () => {
    expect(teamEventError({ message: "team_event_response_closed", code: "23514" })).toBe("team_event_response_closed");
    expect(teamEventError({ message: "new row violates row-level security policy", code: "42501" })).toBe("forbidden");
    expect(teamEventError({ message: "boom" })).toBe("unknown");
    expect(teamEventError(null)).toBe("unknown");
  });
});

describe("personal data paths cover the team event tables", () => {
  const read = (p: string) => readFileSync(`${process.cwd()}/supabase/functions/${p}`, "utf8");
  it("deletes a player's answers and records with the account", () => {
    for (const table of ["team_event_responses", "team_event_records"]) {
      expect(HARD_DELETE).toContainEqual({ table, column: "user_id" });
    }
    expect(HARD_DELETE.some((x) => x.table === "team_events")).toBe(false);
  });
  it("anonymizes created_by, recorded_by and responded_by to NULL", () => {
    expect(ANONYMIZE).toContainEqual({ table: "team_events", column: "created_by", nullable: true });
    expect(ANONYMIZE).toContainEqual({ table: "team_event_responses", column: "responded_by", nullable: true });
    expect(ANONYMIZE).toContainEqual({ table: "team_event_records", column: "recorded_by", nullable: true });
  });
  it("exports them, and removes them when a player leaves a club or is deleted by an administrator", () => {
    for (const file of ["export-my-data/index.ts", "_shared/purge-user.ts", "delete-user/index.ts"]) {
      const text = read(file);
      expect(text, file).toContain("team_event_responses");
      expect(text, file).toContain("team_event_records");
    }
  });
});
