import { useTeamEventLeaveWarning } from "@/hooks/useTeamEventLeaveWarning";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMyTeamEvents } from "@/hooks/useMyTeamEvents";
import { useTeamEventsT } from "@/i18n/teamEvents";
import type { TeamEventSubject } from "@/lib/teamEventsApi";
import { needsOwnRating } from "@/lib/teamEventsUi";
import { MyEventCard } from "./MyEventCard";
import { myTeamEventPaths } from "./myPaths";

const DAY = 86_400_000;
const SHOWN = 3;

/** First name, for "Is Anna coming?". */
export const firstName = (name: string | null | undefined) => (name ?? "").trim().split(/\s+/)[0] || "";

/**
 * The next trainings and matches for one player, answerable right here, with
 * the events that still need an effort rating on top. Shown on the player's
 * Today screen, and once per child on the parent dashboard.
 */
export function MyTeamEventsCard({ subject, parentView = false }: { subject: TeamEventSubject; parentView?: boolean }) {
  const navigate = useNavigate();
  const { tt, dateLocale } = useTeamEventsT();
  const range = useMemo(() => {
    const now = Date.now();
    return { from: new Date(now - 7 * DAY).toISOString(), to: new Date(now + 60 * DAY).toISOString() };
  }, []);
  const my = useMyTeamEvents(subject, range);
  useTeamEventLeaveWarning(my.hasUnsaved, tt("myLeaveUnsaved"));
  const paths = myTeamEventPaths(parentView, subject.user_id);
  const childName = parentView ? firstName(subject.display_name) || tt("myChild") : undefined;
  const now = new Date();
  const toRate = parentView ? [] : my.events.filter((e) => needsOwnRating(e, my.records.get(e.id), now)).reverse();
  const upcoming = my.events.filter((e) => Date.parse(e.ends_at) >= now.getTime()).slice(0, SHOWN);
  const teamName = (teamId: string | null) => (teamId ? subject.teams.find((t) => t.id === teamId)?.name ?? "" : tt("wholeClub"));

  return (
    <section className="rounded-2xl border border-border bg-card p-3 space-y-3 text-card-foreground" data-testid="my-team-events-card">
      <div className="flex items-center gap-2">
        <CalendarDays className="h-5 w-5 text-primary shrink-0" />
        <h2 className="text-base font-extrabold min-w-0 flex-1 break-words">
          {parentView ? tt("myTitleFor", { name: childName! }) : tt("myTitle")}
        </h2>
      </div>
      {my.status === "loading" && <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>}
      {my.status === "failed" && (
        <div className="space-y-2 text-center">
          <p className="text-sm">{tt("loadFailed")}</p>
          <Button className="h-11" onClick={() => void my.reload()}>{tt("retry")}</Button>
        </div>
      )}
      {my.failed > 0 && (
        <Button variant="destructive" className="h-auto min-h-12 w-full whitespace-normal" onClick={my.retry} data-testid="my-retry-all" data-team-event-save>
          {tt("retryAll", { n: my.failed })}
        </Button>
      )}
      {my.status === "ready" && toRate.slice(0, 2).map((event) => (
        <MyEventCard key={`rate-${event.id}`} event={event} teamName={teamName(event.team_id)} record={my.records.get(event.id)}
          answer={my.answers.get(event.id)} tt={tt} dateLocale={dateLocale} onOpen={() => navigate(paths.event(event.id))} />
      ))}
      {my.status === "ready" && upcoming.length === 0 && <p className="text-sm text-muted-foreground">{tt("myNoUpcoming")}</p>}
      {my.status === "ready" && upcoming.map((event) => (
        <MyEventCard key={event.id} event={event} teamName={teamName(event.team_id)} answer={my.answers.get(event.id)}
          record={my.records.get(event.id)} totals={my.totals.get(event.id)} tt={tt} dateLocale={dateLocale} childName={childName}
          answerState={my.answerState(event.id)} rejected={my.rejected.has(event.id)}
          onAnswer={(response) => my.answer(event.id, response, my.answers.get(event.id)?.comment ?? null)}
          onOpen={() => navigate(paths.event(event.id))} />
      ))}
      <Button variant="outline" className="h-11 w-full" onClick={() => navigate(paths.list)} data-testid="my-team-events-all">{tt("mySeeAll")}</Button>
    </section>
  );
}
