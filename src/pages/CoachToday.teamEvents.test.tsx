import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SPORT_ORDER, SPORT_PROFILES, getSportProfile } from "@/config/sportProfiles";

const state = vi.hoisted(() => ({ sport: "taekwondo", loading: false, coach: true }));
vi.mock("@/i18n/LanguageContext", () => ({ useLanguage: () => ({ locale: "en", t: (k: string) => k }) }));
vi.mock("@/contexts/ActiveClubContext", () => ({ useActiveClub: () => ({ activeClubId: "club-1", loading: false }) }));
vi.mock("@/contexts/RoleContext", () => ({ useRole: () => ({ hasCoachRole: state.coach, loading: false, role: "coach" }) }));
vi.mock("@/hooks/useSportProfile", async () => {
  const { getSportProfile: get } = await import("@/config/sportProfiles");
  return { useSportProfile: () => ({ profile: get(state.sport), loading: state.loading }) };
});
vi.mock("@/components/coach/SessionAttendance", () => ({ SessionAttendance: () => <div data-testid="old-attendance" /> }));
vi.mock("@/components/coach/AttendanceStatsDialog", () => ({ AttendanceStatsDialog: () => <div data-testid="old-attendance-stats" /> }));
vi.mock("@/components/teamEvents/TeamEventsToday", () => ({ TeamEventsToday: () => <div data-testid="team-events-today" /> }));
vi.mock("@/components/coach/CoachTriage", () => ({ CoachTriage: () => null }));
vi.mock("@/components/coach/CoachEveningFeed", () => ({ CoachEveningFeed: () => null }));
vi.mock("@/components/ClubSwitcher", () => ({ ClubSwitcher: () => null }));
vi.mock("@/components/Watermark", () => ({ Watermark: () => null }));
vi.mock("@/components/AppFooter", () => ({ AppFooter: () => null }));
vi.mock("@/lib/teamEventsApi", async (original) => ({
  ...(await original<typeof import("@/lib/teamEventsApi")>()),
  listClubTeams: async () => [], listTeamEvents: async () => [], getTeamEventTotals: async () => [],
  listTeamPlayers: async () => [], getTeamLoad: async () => [],
}));
vi.mock("@/integrations/supabase/client", () => {
  const result = { data: [{ role: "coach", athlete_id: "a1", user_id: "a1", display_name: "Player One", avatar_url: null, club_id: "club-1" }], error: null };
  const query: any = { then: (resolve: any) => Promise.resolve(result).then(resolve), select: () => query, eq: () => query, in: () => query };
  return { supabase: { auth: { getUser: async () => ({ data: { user: { id: "coach-1" } } }) }, from: () => query } };
});

import CoachToday from "./CoachToday";
import TeamCalendar from "./coach/TeamCalendar";
import TeamLoad from "./coach/TeamLoad";

const at = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/coach/today" element={<CoachToday />} />
      <Route path="/coach/team-calendar" element={<TeamCalendar />} />
      <Route path="/coach/team-load" element={<TeamLoad />} />
      <Route path="/coach/season-calendar" element={<div data-testid="season-calendar" />} />
      <Route path="/dashboard" element={<div data-testid="athlete-home" />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => { state.sport = "taekwondo"; state.loading = false; state.coach = true; });

describe("team events gate", () => {
  it("is on for football only", () => {
    expect(SPORT_ORDER.filter((slug) => SPORT_PROFILES[slug].hasTeamEvents)).toEqual(["football"]);
    expect(getSportProfile(null).hasTeamEvents).toBe(false);
  });

  it.each(["taekwondo", "karate", "kickboxing", "fitness"])("%s coaches keep the old attendance card and report on the home screen", async (sport) => {
    state.sport = sport;
    at("/coach/today");
    expect(await screen.findByTestId("old-attendance")).toBeInTheDocument();
    expect(screen.getByTestId("old-attendance-stats")).toBeInTheDocument();
    expect(screen.queryByTestId("team-events-today")).not.toBeInTheDocument();
  });

  it("football coaches get today's team events instead of the old attendance card", async () => {
    state.sport = "football";
    at("/coach/today");
    expect(await screen.findByTestId("team-events-today")).toBeInTheDocument();
    expect(screen.queryByTestId("old-attendance")).not.toBeInTheDocument();
    expect(screen.queryByTestId("old-attendance-stats")).not.toBeInTheDocument();
  });

  it("shows neither attendance card while the club's sport is still unknown", async () => {
    state.sport = "football"; state.loading = true;
    at("/coach/today");
    await waitFor(() => expect(screen.getByText("todayTab")).toBeInTheDocument());
    expect(screen.queryByTestId("old-attendance")).not.toBeInTheDocument();
    expect(screen.queryByTestId("team-events-today")).not.toBeInTheDocument();
  });

  it.each(["/coach/team-calendar", "/coach/team-load"])("%s sends a non-football coach to the season calendar", async (path) => {
    state.sport = "karate";
    at(path);
    expect(await screen.findByTestId("season-calendar")).toBeInTheDocument();
  });

  it("opens the team calendar for a football coach, with the hint when the club has no teams", async () => {
    state.sport = "football";
    at("/coach/team-calendar");
    expect(await screen.findByTestId("team-calendar")).toBeInTheDocument();
    expect(await screen.findByTestId("no-teams-hint")).toBeInTheDocument();
    expect(screen.getByTestId("new-team-event")).toBeEnabled();
  });

  it("keeps players out of the coach screens", async () => {
    state.sport = "football"; state.coach = false;
    at("/coach/team-calendar");
    expect(await screen.findByTestId("athlete-home")).toBeInTheDocument();
  });
});
