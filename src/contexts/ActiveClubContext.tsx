import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

export type ClubRole = "athlete" | "coach" | "admin";

export type ClubMembership = {
  club_id: string;
  club_name: string;
  role_in_club: ClubRole;
  status: string;
};

type SwitchingTo = { id: string; name: string } | null;

type ActiveClubContextValue = {
  memberships: ClubMembership[];
  activeClubId: string | null;
  activeMembership: ClubMembership | null;
  primaryClubId: string | null;
  setActiveClubId: (id: string) => void;
  switchingTo: SwitchingTo;
  loading: boolean;
  /** Re-reads the signed-in user's clubs, e.g. right after an invite was applied. */
  reload: () => Promise<void>;
};

const ActiveClubContext = createContext<ActiveClubContextValue | undefined>(undefined);

const STORAGE_PREFIX = "activeClubId:";

export function ActiveClubProvider({ children }: { children: ReactNode }) {
  const [memberships, setMemberships] = useState<ClubMembership[]>([]);
  const [activeClubId, setActiveClubIdState] = useState<string | null>(null);
  const [primaryClubId, setPrimaryClubId] = useState<string | null>(null);
  const [switchingTo, setSwitchingTo] = useState<SwitchingTo>(null);
  const [loading, setLoading] = useState(true);

  // Every load gets a number; only the newest one may write its result, so an
  // older, slower load can never overwrite a newer one (e.g. the load started
  // at sign-in finishing after the reload that follows an applied invite).
  const loadSeq = useRef(0);

  const loadFor = useCallback(async (userId: string) => {
    const seq = ++loadSeq.current;
    const isLatest = () => seq === loadSeq.current;
    try {
      // Pull active memberships + club names + the user's primary club for fallback ordering.
      const [membershipsRes, profileRes, superRes] = await Promise.all([
        supabase
          .from("club_memberships" as any)
          .select("club_id, role_in_club, status, clubs:club_id ( name )")
          .eq("user_id", userId)
          .eq("status", "active"),
        supabase
          .from("profiles")
          .select("club_id, role")
          .eq("user_id", userId)
          .maybeSingle(),
        supabase.rpc("is_superadmin", { _user_id: userId } as any),
      ]);

      const rawRows = ((membershipsRes.data as any[]) ?? []);
      const rolePriority: Record<ClubRole, number> = { admin: 3, coach: 2, athlete: 1 };
      // Dedupe by club_id — same user may have multiple membership rows in one
      // club (e.g. both 'athlete' and 'coach'); keep highest-privilege role.
      const byClub = new Map<string, ClubMembership>();
      for (const r of rawRows) {
        const role: ClubRole = ((r.role_in_club as string) === "coach" || (r.role_in_club as string) === "admin")
          ? (r.role_in_club as ClubRole)
          : "athlete";
        const entry: ClubMembership = {
          club_id: r.club_id as string,
          club_name: (r.clubs?.name as string) ?? "",
          role_in_club: role,
          status: r.status as string,
        };
        const existing = byClub.get(entry.club_id);
        if (!existing || rolePriority[entry.role_in_club] > rolePriority[existing.role_in_club]) {
          byClub.set(entry.club_id, entry);
        }
      }

      // Superadmin: append all other clubs as virtual "admin" memberships so the
      // club switcher exposes every club without requiring real membership rows.
      const isSuper = (superRes as any)?.data === true;
      if (isSuper) {
        const { data: allClubs } = await supabase
          .from("clubs" as any)
          .select("id, name, deleted_at")
          .is("deleted_at", null);
        for (const c of ((allClubs as any[] | null) ?? [])) {
          if (!byClub.has(c.id as string)) {
            byClub.set(c.id as string, {
              club_id: c.id as string,
              club_name: (c.name as string) ?? "",
              role_in_club: "admin",
              status: "active",
            });
          }
        }
      }

      const list: ClubMembership[] = Array.from(byClub.values())
        .sort((a, b) => a.club_name.localeCompare(b.club_name));

      const profile = (profileRes.data as any) ?? null;
      const primaryClubId: string | null = profile?.club_id ?? null;
      const profileRole: string | null = profile?.role ?? null;

      // Pick active club:
      // 1) localStorage if still valid
      // 2) only membership if length === 1
      // 3) matches profiles.club_id
      // 4) first alphabetically
      let next: string | null = null;
      if (list.length > 0) {
        const stored = typeof window !== "undefined"
          ? window.localStorage.getItem(STORAGE_PREFIX + userId)
          : null;
        if (stored && list.some((m) => m.club_id === stored)) {
          next = stored;
        } else if (list.length === 1) {
          next = list[0].club_id;
        } else if (primaryClubId && list.some((m) => m.club_id === primaryClubId)) {
          next = primaryClubId;
        } else {
          next = list[0].club_id;
        }
      }

      // Dev-only selvtest: single-member should match profiles.role
      if (
        list.length === 1 &&
        profileRole &&
        ((profileRole === "coach" && list[0].role_in_club === "athlete") ||
          (profileRole === "athlete" && (list[0].role_in_club === "coach" || list[0].role_in_club === "admin")))
      ) {
        // eslint-disable-next-line no-console
        console.warn(
          "[ActiveClubContext] Single-member role mismatch: profile.role =",
          profileRole,
          "but membership.role_in_club =",
          list[0].role_in_club,
        );
      }

      if (list.length === 0 && primaryClubId) {
        // eslint-disable-next-line no-console
        console.warn(
          "[ActiveClubContext] No club_memberships rows for user — falling back to profiles.club_id.",
        );
      }

      if (!isLatest()) return;
      setMemberships(list);
      setActiveClubIdState(next);
      setPrimaryClubId(primaryClubId);
    } catch (err) {
      if (!isLatest()) return;
      // Defensive: never let a failed membership fetch (e.g. preview proxy
      // dropping the request with "TypeError: Load failed") freeze the app.
      // eslint-disable-next-line no-console
      console.error("[ActiveClubContext] loadFor failed:", err);
      setMemberships([]);
      setActiveClubIdState(null);
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, []);

  const reload = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      await loadFor(session.user.id);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("[ActiveClubContext] reload failed:", err);
    }
  }, [loadFor]);

  useEffect(() => {
    let mounted = true;
    let currentUserId: string | null = null;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        currentUserId = session.user.id;
        loadFor(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user) {
        if (session.user.id !== currentUserId) {
          currentUserId = session.user.id;
          setLoading(true);
          loadFor(session.user.id);
        }
      } else {
        currentUserId = null;
        loadSeq.current++; // drop any load still running for the signed-out user
        setMemberships([]);
        setActiveClubIdState(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadFor]);

  const setActiveClubId = useCallback((id: string) => {
    setActiveClubIdState((prev) => {
      if (prev && prev !== id) {
        const next = memberships.find((m) => m.club_id === id);
        if (next) {
          setSwitchingTo({ id: next.club_id, name: next.club_name });
          window.setTimeout(() => setSwitchingTo(null), 850);
        }
      }
      return id;
    });
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user && typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_PREFIX + user.id, id);
      }
    });
  }, [memberships]);

  const activeMembership = memberships.find((m) => m.club_id === activeClubId) ?? null;

  return (
    <ActiveClubContext.Provider
      value={{ memberships, activeClubId, activeMembership, primaryClubId, setActiveClubId, switchingTo, loading, reload }}
    >
      {children}
    </ActiveClubContext.Provider>
  );
}

export function useActiveClub() {
  const ctx = useContext(ActiveClubContext);
  if (!ctx) {
    return {
      memberships: [] as ClubMembership[],
      activeClubId: null,
      activeMembership: null,
      primaryClubId: null,
      setActiveClubId: () => {},
      switchingTo: null,
      loading: false,
      reload: async () => {},
    };
  }
  return ctx;
}
