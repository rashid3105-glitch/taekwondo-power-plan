import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useTeamEventClock } from "./shared";
import { answerClosedReason } from "@/lib/teamEventsUi";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
afterEach(() => vi.useRealTimers());
describe("the event clock", () => {
  it("shows answering closed as soon as the deadline is reached, without a reload", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-30T13:00:00Z"));
    const event = { starts_at: "2026-12-30T17:00:00Z", ends_at: "2026-12-30T18:00:00Z", response_deadline: "2026-12-30T13:01:00Z", cancelled_at: null };
    const { result } = renderHook(() => useTeamEventClock(event));
    expect(answerClosedReason(event, result.current)).toBeNull();
    act(() => vi.advanceTimersByTime(60_001));
    expect(answerClosedReason(event, result.current)).toBe("deadline");
  });
});
