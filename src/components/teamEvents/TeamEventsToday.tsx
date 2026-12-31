import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, ClipboardCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { getTeamEventTotals, listClubTeams, listTeamEvents, type ClubTeam, type TeamEvent, type TeamEventTotals } from "@/lib/teamEventsApi";
import { EventCard } from "./EventCard";

/**
 * Coach home for sports with team events: today's trainings and matches, each
 * with a direct way to attendance. Replaces the per-day attendance card.
 */
export function TeamEventsToday({ clubId }: { clubId: string }) {
  const navigate = useNavigate();
  const { tt, dateLocale } = useTeamEventsT();
  const [events, setEvents] = useState<TeamEvent[]>([]);
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [totals, setTotals] = useState<Map<string, TeamEventTotals>>(new Map());
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    setStatus("loading");
    (async () => {
      try {
        const now = new Date();
        const from = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const [rows, teamRows] = await Promise.all([
          listTeamEvents({ clubId, from: from.toISOString(), to: to.toISOString(), includeCancelled: true }),
          listClubTeams(clubId),
        ]);
        const totalRows = await getTeamEventTotals(rows.filter((e) => !e.cancelled_at).map((e) => e.id));
        if (stale) return;
        setEvents(rows); setTeams(teamRows); setTotals(new Map(totalRows.map((r) => [r.event_id, r]))); setStatus("ready");
      } catch {
        if (!stale) setStatus("failed");
      }
    })();
    return () => { stale = true; };
  }, [clubId, attempt]);

  return (
    <section className="rounded-2xl border border-border bg-card p-3 space-y-3" data-testid="team-events-today">
      <div className="flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-primary shrink-0" />
        <h2 className="text-base font-extrabold text-card-foreground min-w-0 flex-1 break-words">{tt("todayTitle")}</h2>
      </div>
      {status === "loading" && <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}
      {status === "failed" && (
        <div className="space-y-2 text-center">
          <p className="text-sm">{tt("loadFailed")}</p>
          <Button className="h-11" onClick={() => setAttempt((n) => n + 1)}>{tt("retry")}</Button>
        </div>
      )}
      {status === "ready" && events.length === 0 && <p className="text-sm text-muted-foreground">{tt("todayNone")}</p>}
      {status === "ready" && events.map((event) => (
        <div key={event.id} className="space-y-1.5">
          <EventCard event={event} totals={totals.get(event.id)} tt={tt} dateLocale={dateLocale} hideDay
            teamName={event.team_id ? teams.find((t) => t.id === event.team_id)?.name ?? "" : tt("wholeClub")}
            onOpen={() => navigate(`/coach/team-events/${event.id}`)} />
          {!event.cancelled_at && (
            <Button variant="outline" className="h-11 w-full" onClick={() => navigate(`/coach/team-events/${event.id}?tab=attendance`)}>
              <ClipboardCheck className="h-4 w-4 me-2" />{tt("takeAttendance")}
            </Button>
          )}
        </div>
      ))}
      <Button variant="ghost" className="h-11 w-full" onClick={() => navigate("/coach/team-calendar")}>{tt("openCalendar")}</Button>
    </section>
  );
}
