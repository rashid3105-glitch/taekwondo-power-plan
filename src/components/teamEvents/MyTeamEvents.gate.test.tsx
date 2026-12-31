import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { TeamEventSubject } from "@/lib/teamEventsApi";

const state = vi.hoisted(() => ({ enabled: false, subject: null as TeamEventSubject | null, status: "ready", subjects: [] as TeamEventSubject[] }));
vi.mock("@/hooks/useTeamEventsGate", () => ({ useTeamEventsGate: () => ({ enabled: state.enabled }) }));
vi.mock("@/hooks/useTeamEventsSubject", async (original) => ({
  ...(await original<typeof import("@/hooks/useTeamEventsSubject")>()),
  useTeamEventsSubject: () => ({ subject: state.subject, status: state.status, children: state.subjects, retry: vi.fn() }),
}));
vi.mock("@/components/teamEvents/MyTeamEventsCard", () => ({ MyTeamEventsCard: () => <div data-testid="next-events" /> }));
vi.mock("@/i18n/LanguageContext", () => ({ useLanguage: () => ({ locale: "en", t: (key: string) => key }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { subjectsWithTeamEvents } from "@/hooks/useTeamEventsSubject";
import { MyTeamEventsToday } from "./MyTeamEventsToday";
import { MySubjectGate } from "./MySubjectGate";
import { MyEventCard } from "./MyEventCard";
import { teamEventsText } from "@/i18n/teamEvents";

const subject = (sport: string) => ({ user_id: "anna", is_self: true, sport, club_id: "fc", display_name: "Anna", teams: [] }) as TeamEventSubject;
beforeEach(() => { state.enabled = false; state.subject = null; state.status = "ready"; state.subjects = []; });

describe("player and parent team events gates", () => {
  it("keeps only clubs whose sport has team events", () => {
    const sports = ["football", "taekwondo", "karate", "kickboxing", "fitness", "unknown"];
    expect(subjectsWithTeamEvents(sports.map(subject)).map((s) => s.sport)).toEqual(["football"]);
  });
  it("does not render the new card when the football gate is off", () => {
    state.subject = subject("football");
    render(<MemoryRouter><MyTeamEventsToday /></MemoryRouter>);
    expect(screen.queryByTestId("next-events")).not.toBeInTheDocument();
  });
  it("renders next events only when the gate is on and there is a player", () => {
    state.enabled = true; state.subject = subject("football");
    render(<MemoryRouter><MyTeamEventsToday /></MemoryRouter>);
    expect(screen.getByTestId("next-events")).toBeInTheDocument();
  });
  it("a player without team events is sent back to Today", async () => {
    render(<MemoryRouter initialEntries={["/team-events"]}><Routes>
      <Route path="/team-events" element={<MySubjectGate parentView={false} title="Events">{() => <div data-testid="allowed" />}</MySubjectGate>} />
      <Route path="/dashboard" element={<div data-testid="home" />} />
    </Routes></MemoryRouter>);
    expect(await screen.findByTestId("home")).toBeInTheDocument();
    expect(screen.queryByTestId("allowed")).not.toBeInTheDocument();
  });
  it("a parent without a linked football player is sent back to the parent dashboard", async () => {
    render(<MemoryRouter initialEntries={["/parent-dashboard/team-events"]}><Routes>
      <Route path="/parent-dashboard/team-events" element={<MySubjectGate parentView title="Events">{() => <div data-testid="allowed" />}</MySubjectGate>} />
      <Route path="/parent-dashboard" element={<div data-testid="parent-home" />} />
    </Routes></MemoryRouter>);
    expect(await screen.findByTestId("parent-home")).toBeInTheDocument();
    expect(screen.queryByTestId("allowed")).not.toBeInTheDocument();
  });
});

describe("the player card", () => {
  const event = { id: "e", starts_at: "2099-01-01T17:00:00Z", ends_at: "2099-01-01T18:00:00Z", response_deadline: null, kind: "training", title: "Training", cancelled_at: null, club_id: "fc" } as any;
  const tt = teamEventsText("en");
  it("shows totals only, and never another player's answer", () => {
    render(<MyEventCard event={event} teamName="U15" tt={tt} dateLocale="en-GB" onOpen={vi.fn()} totals={{ event_id: "e", yes: 3, maybe: 1, no: 2, audience: 8 }} />);
    const counts = screen.getByTestId("my-answer-totals");
    expect(counts).toHaveTextContent("3Yes1Maybe2No2Not answered");
    expect(screen.queryByText(/Bo|Emil|Carl/)).not.toBeInTheDocument();
  });
  it("does not offer an answer after the deadline", () => {
    const onAnswer = vi.fn();
    render(<MyEventCard event={{ ...event, response_deadline: "2020-01-01T17:00:00Z" }} teamName="U15" tt={tt} dateLocale="en-GB" onOpen={vi.fn()} onAnswer={onAnswer} />);
    expect(screen.getByTestId("my-answer-closed")).toHaveTextContent("Answering closed");
    expect(screen.queryByTestId("my-answer-yes")).not.toBeInTheDocument();
  });
  it("keeps cancelled events visible with the reason but no answer buttons", () => {
    render(<MyEventCard event={{ ...event, cancelled_at: "2026-12-30", cancel_reason: "Frost" }} teamName="U15" tt={tt} dateLocale="en-GB" onOpen={vi.fn()} onAnswer={vi.fn()} />);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.getByText("Reason: Frost")).toBeInTheDocument();
    expect(screen.queryByTestId("my-answer-yes")).not.toBeInTheDocument();
  });
});
