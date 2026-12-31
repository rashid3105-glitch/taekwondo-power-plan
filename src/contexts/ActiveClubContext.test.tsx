import { describe, expect, it, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";

type Rows = { data: any[] };
const membershipQueue: Array<Promise<Rows>> = [];

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "u1" } } } }),
      getUser: async () => ({ data: { user: { id: "u1" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    rpc: async () => ({ data: false }),
    from: (table: string) =>
      table === "club_memberships"
        ? { select: () => ({ eq: () => ({ eq: () => membershipQueue.shift() }) }) }
        : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { club_id: null, role: "athlete" } }) }) }) },
  },
}));

import { ActiveClubProvider, useActiveClub } from "./ActiveClubContext";

const FOOTBALL = { club_id: "club-football", role_in_club: "athlete", status: "active", clubs: { name: "FC Testby" } };

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

let reloadFn: () => Promise<void>;
function Probe() {
  const { activeClubId, loading, reload } = useActiveClub();
  reloadFn = reload;
  return <div data-testid="state">{loading ? "loading" : activeClubId ?? "none"}</div>;
}

describe("ActiveClubContext reload", () => {
  beforeEach(() => { membershipQueue.length = 0; window.localStorage.clear(); });

  it("loads the club again for the same user after an invite was applied", async () => {
    membershipQueue.push(Promise.resolve({ data: [] }), Promise.resolve({ data: [FOOTBALL] }));
    render(<ActiveClubProvider><Probe /></ActiveClubProvider>);
    await waitFor(() => expect(screen.getByTestId("state").textContent).toBe("none"));
    await act(async () => { await reloadFn(); });
    expect(screen.getByTestId("state").textContent).toBe("club-football");
  });

  it("an older, slower load never overwrites the newer result", async () => {
    // The load started at sign-in (no club yet) is still running when the
    // invite is applied and the reload finds the football club.
    const slowFirstLoad = deferred<Rows>();
    membershipQueue.push(slowFirstLoad.promise, Promise.resolve({ data: [FOOTBALL] }));
    render(<ActiveClubProvider><Probe /></ActiveClubProvider>);
    await waitFor(() => expect(membershipQueue.length).toBe(1));

    await act(async () => { await reloadFn(); });
    expect(screen.getByTestId("state").textContent).toBe("club-football");

    await act(async () => { slowFirstLoad.resolve({ data: [] }); await Promise.resolve(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(screen.getByTestId("state").textContent).toBe("club-football");
  });
});
