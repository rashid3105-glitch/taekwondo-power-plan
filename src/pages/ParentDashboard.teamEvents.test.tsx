import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TeamEventSubject } from "@/lib/teamEventsApi";
const state = vi.hoisted(() => ({ subjects: [] as TeamEventSubject[] }));
vi.mock("@/hooks/useTeamEventsSubject", async (original) => ({
  ...(await original<typeof import("@/hooks/useTeamEventsSubject")>()),
  useTeamEventsSubject: () => ({ children: state.subjects, status: "ready", retry: vi.fn() }),
}));
vi.mock("@/i18n/LanguageContext", () => ({ useLanguage: () => ({ locale: "en", t: (k: string) => k }) }));
vi.mock("@/components/teamEvents/MyTeamEventsCard", () => ({ MyTeamEventsCard: () => <div data-testid="football-events" /> }));
vi.mock("@/components/teamEvents/TeamAttendanceCard", () => ({ TeamAttendanceCard: () => <div data-testid="football-attendance" /> }));
vi.mock("@/components/TrainingStatusCard", () => ({ TrainingStatusCard: () => null }));
vi.mock("@/components/LanguageSwitcher", () => ({ LanguageSwitcher: () => null }));
vi.mock("@/components/parent/ParentConsentCard", () => ({ ParentConsentCard: () => null }));
vi.mock("@/components/parent/ParentGuideChat", () => ({ ParentGuideChat: () => null }));
vi.mock("@/components/hub/SeasonCalendarMini", () => ({ SeasonCalendarMini: () => null }));
vi.mock("@/components/PlanViewDialog", () => ({ PlanViewDialog: () => null }));
vi.mock("@/components/SupplementChecker", () => ({ SupplementChecker: () => null }));
vi.mock("@/components/AvatarImg", () => ({ AvatarImg: () => null }));
vi.mock("@/integrations/supabase/client", () => {
  const data = (table: string) => table === "profiles" ? { user_id: "anna", display_name: "Anna", club_id: "fc" }
    : table === "parent_athletes" ? [{ athlete_id: "anna" }]
    : table === "workout_logs" ? [{ logged_date: "2026-12-29", completed: true }, { logged_date: "2026-12-28", completed: false }]
    : table === "club_season_plans" || table === "training_plans" ? null : [];
  return { supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "parent" } } }) },
    from: (table: string) => {
      const q: any = { select: () => q, eq: () => q, order: () => q, limit: () => q, maybeSingle: () => q,
        then: (resolve: any) => Promise.resolve({ data: data(table), error: null }).then(resolve) };
      return q;
    },
  } };
});
import ParentDashboard from "./ParentDashboard";
import { subjectsWithTeamEvents } from "@/hooks/useTeamEventsSubject";
beforeEach(() => { state.subjects = []; });
describe("parent attendance and the football gate", () => {
  it.each(["taekwondo", "karate", "kickboxing", "fitness"])("%s keeps the attendance figure from completed plan days", async (sport) => {
    state.subjects = subjectsWithTeamEvents([{ user_id: "anna", club_id: "fc", sport, is_self: false, teams: [] } as TeamEventSubject]);
    render(<MemoryRouter><ParentDashboard /></MemoryRouter>);
    expect(await screen.findByText("50% parentAttendanceRate")).toBeInTheDocument();
    expect(screen.getByText("2026-12-29")).toBeInTheDocument();
    expect(screen.queryByTestId("football-events")).not.toBeInTheDocument();
    expect(screen.queryByTestId("football-attendance")).not.toBeInTheDocument();
  });
  it("football gets events for the child and attendance from those events, not the plan-day figure", async () => {
    state.subjects = [{ user_id: "anna", club_id: "fc", sport: "football", is_self: false, teams: [] } as TeamEventSubject];
    render(<MemoryRouter><ParentDashboard /></MemoryRouter>);
    expect(await screen.findByTestId("football-events")).toBeInTheDocument();
    expect(screen.getByTestId("football-attendance")).toBeInTheDocument();
    expect(screen.queryByText("50% parentAttendanceRate")).not.toBeInTheDocument();
    expect(screen.queryByText("2026-12-29")).not.toBeInTheDocument();
  });
});
