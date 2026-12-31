import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { canRespondTo, canSetOwnRpe, isPermanentTeamEventError, type TeamEvent, type TeamEventRecord } from "./teamEventsApi";
import { answerClosedReason, attendanceSummary, formerPlayerIds, needsOwnRating, pickSubject, withFormerPlayers } from "./teamEventsUi";

const now = new Date("2026-12-30T13:00:00Z");
const e = { starts_at: "2026-12-30T17:00:00Z", response_deadline: "2026-12-30T14:00:00Z", cancelled_at: null };
const record = (status: string | null, rpe: number | null = null) => ({ status, rpe }) as TeamEventRecord;

describe("player and parent answers", () => {
  it("opens until the deadline, closes at the deadline with the reason", () => {
    expect(answerClosedReason(e, now)).toBeNull();
    expect(canRespondTo(e, now)).toBe(true);
    expect(answerClosedReason(e, new Date(e.response_deadline))).toBe("deadline");
    expect(canRespondTo(e, new Date(e.response_deadline))).toBe(false);
  });
  it("honours an explicit deadline even when it is after the start", () => {
    const lateDeadline = { ...e, starts_at: "2026-12-30T12:00:00Z" };
    expect(answerClosedReason(lateDeadline, now)).toBeNull();
    expect(canRespondTo(lateDeadline, now)).toBe(true);
    expect(answerClosedReason(lateDeadline, new Date(e.response_deadline))).toBe("deadline");
  });
  it("closes at the start without a deadline", () => {
    const noDeadline = { ...e, response_deadline: null };
    expect(answerClosedReason(noDeadline, now)).toBeNull();
    expect(answerClosedReason(noDeadline, new Date(e.starts_at))).toBe("started");
    expect(canRespondTo(noDeadline, new Date(e.starts_at))).toBe(false);
  });
  it("never asks for an answer on a cancelled event", () => {
    const cancelled = { ...e, cancelled_at: now.toISOString() };
    expect(answerClosedReason(cancelled, now)).toBe("cancelled");
    expect(canRespondTo(cancelled, now)).toBe(false);
  });
  it("retries connection failures, never a change refused by the rules", () => {
    expect(isPermanentTeamEventError(new Error("Failed to fetch"))).toBe(false);
    for (const code of ["team_event_cancelled", "team_event_response_closed", "not_authorized", "team_event_not_in_audience", "team_event_rpe_not_open"]) {
      expect(isPermanentTeamEventError({ message: code })).toBe(true);
    }
    expect(isPermanentTeamEventError({ code: "42501" })).toBe(true);
  });
});

describe("own effort rating", () => {
  const started = { ...e, starts_at: "2026-12-30T12:00:00Z" };
  it("is only open when present or late, after the start", () => {
    for (const s of ["present", "late"]) {
      expect(canSetOwnRpe(started, record(s), now)).toBe(true);
      expect(needsOwnRating(started, record(s), now)).toBe(true);
      expect(needsOwnRating(started, record(s, 7), now)).toBe(false);
      expect(canSetOwnRpe(e, record(s), now)).toBe(false);
    }
    for (const s of ["absent", "vacation", "injured", null]) {
      expect(canSetOwnRpe(started, record(s), now)).toBe(false);
      expect(needsOwnRating(started, record(s), now)).toBe(false);
    }
    expect(canSetOwnRpe(started, null, now)).toBe(false);
    expect(canSetOwnRpe({ ...started, cancelled_at: now.toISOString() }, record("present"), now)).toBe(false);
  });
});

describe("team-event attendance figure", () => {
  it("counts events, not days, and excludes cancelled events and missing statuses", () => {
    const events = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, cancelled_at: id === "f" ? "cancelled" : null }));
    const records = ["present", "late", "absent", "vacation", null, "present"].map((status, i) => ({ event_id: events[i].id, status })) as TeamEventRecord[];
    expect(attendanceSummary(events, records)).toEqual({ registered: 4, attended: 2, rate: 50 });
    expect(attendanceSummary([], records)).toEqual({ registered: 0, attended: 0, rate: null });
  });
});

describe("former players", () => {
  const anna = { user_id: "anna", display_name: "Anna", avatar_url: null };
  const bo = { user_id: "bo", display_name: "Bo", avatar_url: null };
  const past = { starts_at: "2026-12-30T12:00:00Z" };
  it("keeps a player with a stored answer or attendance on a past event, marked as no longer on the team", () => {
    expect(withFormerPlayers([anna], ["anna", "bo", "bo"], [bo], past, now)).toEqual([anna, { ...bo, left: true }]);
    expect(formerPlayerIds([anna], ["anna", "bo", "bo"])).toEqual(["bo"]);
  });
  it("never adds a former player to an upcoming event", () => {
    expect(withFormerPlayers([anna], ["bo"], [bo], e, now)).toEqual([anna]);
  });
  it("does not drop a stored row when its profile name is missing", () => {
    expect(withFormerPlayers([], ["bo"], [], past, now)).toEqual([{ user_id: "bo", display_name: null, avatar_url: null, left: true }]);
  });
});

describe("parent child choice", () => {
  const subjects = [{ user_id: "me", is_self: true }, { user_id: "anna", is_self: false }, { user_id: "emil", is_self: false }];
  it("a player gets themselves, never a linked child", () => {
    expect(pickSubject(subjects, false, "emil")).toEqual(subjects[0]);
    expect(pickSubject(subjects.slice(1), false)).toBeNull();
  });
  it("a parent can pick either linked child, never themselves or an unlinked child", () => {
    expect(pickSubject(subjects, true, "emil")).toEqual(subjects[2]);
    expect(pickSubject(subjects, true, "unlinked")).toEqual(subjects[1]);
    expect(pickSubject([subjects[0]], true)).toBeNull();
  });
});
