import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

const lookups: Array<() => Promise<any>> = [];
let calls = 0;

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => { calls++; return lookups.shift()!(); } }) }) }),
  },
}));

import { clearSportProfileCache, useSportProfile } from "./useSportProfile";

describe("useSportProfile", () => {
  beforeEach(() => { lookups.length = 0; calls = 0; clearSportProfileCache(); });

  it("does not remember a failed sport lookup", async () => {
    lookups.push(async () => ({ data: null, error: { message: "Load failed" } }), async () => ({ data: { sport: "football" }, error: null }));
    const first = renderHook(() => useSportProfile("club-1"));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    expect(first.result.current.profile.slug).toBe("taekwondo"); // falls back, never hangs
    first.unmount();

    const second = renderHook(() => useSportProfile("club-1"));
    await waitFor(() => expect(second.result.current.profile.slug).toBe("football"));
    expect(calls).toBe(2);
  });

  it("does not remember a lookup that threw", async () => {
    lookups.push(async () => { throw new TypeError("Load failed"); }, async () => ({ data: { sport: "football" }, error: null }));
    const first = renderHook(() => useSportProfile("club-2"));
    await waitFor(() => expect(first.result.current.loading).toBe(false));
    first.unmount();
    const second = renderHook(() => useSportProfile("club-2"));
    await waitFor(() => expect(second.result.current.profile.slug).toBe("football"));
  });

  it("keeps a successful lookup", async () => {
    lookups.push(async () => ({ data: { sport: "football" }, error: null }));
    const first = renderHook(() => useSportProfile("club-3"));
    await waitFor(() => expect(first.result.current.profile.slug).toBe("football"));
    first.unmount();
    const second = renderHook(() => useSportProfile("club-3"));
    await waitFor(() => expect(second.result.current.profile.slug).toBe("football"));
    expect(calls).toBe(1);
  });
});
