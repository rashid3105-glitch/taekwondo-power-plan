import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent, TeamEventRecord, TeamEventSubject } from "@/lib/teamEventsApi";
const api = vi.hoisted(() => ({
  getMyTeamEvent: vi.fn(), getMyTeamEvents: vi.fn(), getTeamEvent: vi.fn(), getTeamEventTotals: vi.fn(),
  listTeamEventRecords: vi.fn(), listTeamEventResponses: vi.fn(), respondToTeamEvent: vi.fn(), setMyTeamEventRpe: vi.fn(),
}));
vi.mock("@/lib/teamEventsApi", async (original) => ({ ...(await original<typeof import("@/lib/teamEventsApi")>()), ...api }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { useMyTeamEvents } from "./useMyTeamEvents";

const subject = { user_id: "anna", club_id: "fc", is_self: true, sport: "football", display_name: "Anna", teams: [] } as TeamEventSubject;
const event = { id: "event", club_id: "fc", starts_at: "2026-12-30T17:00:00Z", cancelled_at: null } as TeamEvent;
const record = { event_id: "event", user_id: "anna", status: "present", rpe: null } as TeamEventRecord;
const range = { from: "2026-12-01", to: "2027-02-01" };
const answerRow = (response: string, comment: string | null = null) => ({ event_id: "event", user_id: "anna", response, comment, responded_by: "anna" });
const deferred = () => { let resolve!: (v: unknown) => void; let reject!: (e: Error) => void; const promise = new Promise((r, j) => { resolve = r; reject = j; }); return { promise, resolve, reject }; };

beforeEach(() => {
  vi.resetAllMocks();
  api.getMyTeamEvents.mockResolvedValue([event]); api.getMyTeamEvent.mockResolvedValue(event); api.getTeamEvent.mockResolvedValue(event);
  api.getTeamEventTotals.mockResolvedValue([]); api.listTeamEventRecords.mockResolvedValue([record]); api.listTeamEventResponses.mockResolvedValue([]);
  api.respondToTeamEvent.mockImplementation(async (_e, _u, response, comment) => answerRow(response, comment));
  api.setMyTeamEventRpe.mockImplementation(async (_e, rpe) => ({ ...record, rpe, rpe_source: "player" }));
});
const start = async () => {
  const hook = renderHook(() => useMyTeamEvents(subject, range));
  await waitFor(() => expect(hook.result.current.status).toBe("ready"));
  return hook;
};

describe("a player's event saves", () => {
  it("reads only the target player's answers and records", async () => {
    await start();
    expect(api.listTeamEventResponses).toHaveBeenCalledWith(["event"], "anna");
    expect(api.listTeamEventRecords).toHaveBeenCalledWith(["event"], "anna");
    expect(api.getMyTeamEvents).toHaveBeenCalledWith("anna", "fc", range.from, range.to);
  });
  it("keeps an answer and comment on failure, and retries the same values", async () => {
    api.respondToTeamEvent.mockRejectedValueOnce(new Error("connection lost"));
    const { result } = await start();
    act(() => result.current.answer("event", "maybe", "Need a lift"));
    await waitFor(() => expect(result.current.answerState("event")).toBe("failed"));
    expect(result.current.answers.get("event")).toMatchObject({ response: "maybe", comment: "Need a lift" });
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.answerState("event")).toBe("saved"));
    expect(api.respondToTeamEvent).toHaveBeenLastCalledWith("event", "anna", "maybe", "Need a lift");
  });
  it("keeps a rating on failure and retries it", async () => {
    api.setMyTeamEventRpe.mockRejectedValueOnce(new Error("connection lost"));
    const { result } = await start();
    act(() => result.current.rate("event", 7));
    await waitFor(() => expect(result.current.rpeState("event")).toBe("failed"));
    expect(result.current.records.get("event")?.rpe).toBe(7);
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.rpeState("event")).toBe("saved"));
    expect(result.current.records.get("event")?.rpe).toBe(7);
  });
  it("a deadline refusal restores the stored answer and reports the reason instead of falsely saying saved", async () => {
    api.listTeamEventResponses.mockResolvedValue([answerRow("yes")]);
    api.respondToTeamEvent.mockRejectedValueOnce({ message: "team_event_response_closed" });
    const { result } = await start();
    act(() => result.current.answer("event", "no", null));
    await waitFor(() => expect(result.current.rejected.get("event")).toBe("team_event_response_closed"));
    await waitFor(() => expect(result.current.answers.get("event")?.response).toBe("yes"));
    expect(result.current.failed).toBe(0);
  });
  it("the latest answer wins while a previous save is in flight", async () => {
    const d = deferred();
    api.respondToTeamEvent.mockReturnValueOnce(d.promise);
    const { result } = await start();
    act(() => result.current.answer("event", "yes", null));
    act(() => result.current.answer("event", "no", "Busy"));
    expect(result.current.answers.get("event")?.response).toBe("no");
    await act(async () => d.resolve(answerRow("yes")));
    await waitFor(() => expect(result.current.answerState("event")).toBe("saved"));
    expect(api.respondToTeamEvent).toHaveBeenLastCalledWith("event", "anna", "no", "Busy");
    expect(result.current.answers.get("event")).toMatchObject({ response: "no", comment: "Busy" });
  });
  it("does not replace a failed edit on a reload", async () => {
    api.respondToTeamEvent.mockRejectedValueOnce(new Error("offline"));
    const { result } = await start();
    act(() => result.current.answer("event", "maybe", "Waiting"));
    await waitFor(() => expect(result.current.answerState("event")).toBe("failed"));
    await act(async () => result.current.reload());
    expect(result.current.answers.get("event")).toMatchObject({ response: "maybe", comment: "Waiting" });
  });
});
