import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { BarChart3, CalendarRange, Loader2, Plus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppFooter } from "@/components/AppFooter";
import { ClubSwitcher } from "@/components/ClubSwitcher";
import { EventCard } from "@/components/teamEvents/EventCard";
import { TeamEventForm } from "@/components/teamEvents/TeamEventForm";
import { Segments, TeamEventsHeader } from "@/components/teamEvents/shared";
import { useRole } from "@/contexts/RoleContext";
import { useTeamEventsGate } from "@/hooks/useTeamEventsGate";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { getTeamEventTotals, listClubTeams, listTeamEvents, type ClubTeam, type TeamEvent, type TeamEventTotals } from "@/lib/teamEventsApi";
import { splitUpcomingPast } from "@/lib/teamEventsUi";

const WINDOW_DAYS = 90;
const DAY = 86_400_000;

export default function TeamCalendar() {
  const navigate = useNavigate();
  const { tt, dateLocale } = useTeamEventsT();
  const { clubId, ready, enabled } = useTeamEventsGate();
  const { hasCoachRole, loading: roleLoading } = useRole();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "past" ? "past" : "upcoming";
  const teamParam = params.get("team");
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [events, setEvents] = useState<TeamEvent[]>([]);
  const [totals, setTotals] = useState<Map<string, TeamEventTotals>>(new Map());
  const [windows, setWindows] = useState(1);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [formOpen, setFormOpen] = useState(false);

  const teamId = teamParam && teams.some((t) => t.id === teamParam) ? teamParam : null;
  const setParam = (name: string, value: string | null) => setParams((prev) => {
    const next = new URLSearchParams(prev);
    if (value) next.set(name, value); else next.delete(name);
    return next;
  }, { replace: true });

  const load = useCallback(async () => {
    if (!enabled || !clubId) return;
    setStatus((s) => (s === "ready" ? s : "loading"));
    try {
      const now = Date.now();
      const [teamRows, eventRows] = await Promise.all([
        listClubTeams(clubId),
        listTeamEvents({
          clubId, includeCancelled: true, teamId: teamParam ?? undefined,
          from: new Date(now - windows * WINDOW_DAYS * DAY).toISOString(),
          to: new Date(now + windows * WINDOW_DAYS * DAY).toISOString(),
        }),
      ]);
      const totalRows = await getTeamEventTotals(eventRows.filter((e) => !e.cancelled_at).map((e) => e.id));
      setTeams(teamRows);
      setEvents(eventRows);
      setTotals(new Map(totalRows.map((r) => [r.event_id, r])));
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [enabled, clubId, teamParam, windows]);
  useEffect(() => { void load(); }, [load]);

  const { upcoming, past } = useMemo(() => splitUpcomingPast(events), [events]);
  const teamName = (event: TeamEvent) => (event.team_id ? teams.find((t) => t.id === event.team_id)?.name ?? "" : tt("wholeClub"));
  const shown = tab === "past" ? past : upcoming;
  const activeTeams = teams.filter((t) => t.is_active);

  if (!ready || roleLoading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!hasCoachRole) return <Navigate to="/dashboard" replace />;
  if (!enabled || !clubId) return <Navigate to="/coach/season-calendar" replace />;

  return (
    <div className="min-h-screen bg-background overflow-x-hidden" data-testid="team-calendar">
      <TeamEventsHeader title={tt("calTitle")}><ClubSwitcher /></TeamEventsHeader>
      <main className="container max-w-3xl mx-auto px-3 py-4 space-y-3 pb-nav-safe">
        <Button className="h-12 w-full text-base" onClick={() => setFormOpen(true)} data-testid="new-team-event">
          <Plus className="h-5 w-5 me-2" />{tt("newEvent")}
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11 min-w-0" onClick={() => navigate(`/coach/team-load${teamId ? `?team=${teamId}` : ""}`)}>
            <BarChart3 className="h-4 w-4 me-2 shrink-0" /><span className="truncate">{tt("loadLink")}</span>
          </Button>
          <Button variant="outline" className="h-11 min-w-0" onClick={() => navigate("/coach/season-calendar")}>
            <CalendarRange className="h-4 w-4 me-2 shrink-0" /><span className="truncate">{tt("seasonPlan")}</span>
          </Button>
        </div>

        {status === "ready" && activeTeams.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-3 space-y-2" data-testid="no-teams-hint">
            <p className="text-sm text-muted-foreground">{tt("noTeamsHint")}</p>
            <Button variant="outline" className="h-11" onClick={() => navigate("/hold/grupper")}><Users className="h-4 w-4 me-2" />{tt("manageTeams")}</Button>
          </div>
        ) : activeTeams.length > 0 && (
          <Select value={teamId ?? "all"} onValueChange={(v) => setParam("team", v === "all" ? null : v)}>
            <SelectTrigger className="h-11" aria-label={tt("teamFilter")}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tt("filterAll")}</SelectItem>
              {activeTeams.map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        <Segments value={tab} onChange={(v) => setParam("tab", v === "past" ? "past" : null)}
          options={[{ value: "upcoming", label: tt("upcoming") }, { value: "past", label: tt("past") }]} />

        {status === "loading" && <div className="py-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {status === "failed" && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-3 text-center">
            <p className="text-sm">{tt("loadFailed")}</p>
            <Button className="h-11" onClick={() => void load()}>{tt("retry")}</Button>
          </div>
        )}
        {status === "ready" && (
          <>
            {shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{tt(tab === "past" ? "noPast" : "noUpcoming")}</p>}
            <div className="space-y-2">
              {shown.map((event) => (
                <EventCard key={event.id} event={event} totals={totals.get(event.id)} teamName={teamName(event)} tt={tt} dateLocale={dateLocale}
                  onOpen={() => navigate(`/coach/team-events/${event.id}`)} />
              ))}
            </div>
            <Button variant="ghost" className="h-11 w-full" onClick={() => setWindows((n) => n + 1)}>{tt("showMore")}</Button>
          </>
        )}
      </main>
      <TeamEventForm open={formOpen} onOpenChange={setFormOpen} clubId={clubId} teams={teams} defaultTeamId={teamId} onSaved={() => void load()} />
      <AppFooter />
    </div>
  );
}
