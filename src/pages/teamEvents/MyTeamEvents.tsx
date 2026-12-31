import { useTeamEventLeaveWarning } from "@/hooks/useTeamEventLeaveWarning";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BarChart3, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppFooter } from "@/components/AppFooter";
import { MyEventCard } from "@/components/teamEvents/MyEventCard";
import { ChildSwitcher, MySubjectGate, type MySubjectContext } from "@/components/teamEvents/MySubjectGate";
import { firstName } from "@/components/teamEvents/MyTeamEventsCard";
import { Segments, TeamEventsHeader } from "@/components/teamEvents/shared";
import { useMyTeamEvents } from "@/hooks/useMyTeamEvents";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { splitUpcomingPast } from "@/lib/teamEventsUi";

const WINDOW_DAYS = 90;
const DAY = 86_400_000;

function List({ subject, kids, parentView, paths }: MySubjectContext) {
  const navigate = useNavigate();
  const { tt, dateLocale } = useTeamEventsT();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "past" ? "past" : "upcoming";
  const [windows, setWindows] = useState(1);
  const range = useMemo(() => {
    const now = Date.now();
    return { from: new Date(now - windows * WINDOW_DAYS * DAY).toISOString(), to: new Date(now + windows * WINDOW_DAYS * DAY).toISOString() };
  }, [windows]);
  const my = useMyTeamEvents(subject, range);
  useTeamEventLeaveWarning(my.hasUnsaved, tt("myLeaveUnsaved"));
  const { upcoming, past } = useMemo(() => splitUpcomingPast(my.events), [my.events]);
  const shown = tab === "past" ? past : upcoming;
  const childName = parentView ? firstName(subject.display_name) || tt("myChild") : undefined;
  const teamName = (teamId: string | null) => (teamId ? subject.teams.find((t) => t.id === teamId)?.name ?? "" : tt("wholeClub"));
  const setTab = (value: string) => setParams((prev) => { const next = new URLSearchParams(prev); if (value === "past") next.set("tab", "past"); else next.delete("tab"); return next; }, { replace: true });

  return (
    <div className="min-h-screen bg-background overflow-x-hidden" data-testid="my-team-events">
      <TeamEventsHeader title={parentView ? tt("myTitleFor", { name: childName! }) : tt("myTitle")} backTo={paths.home} />
      <main className="container max-w-3xl mx-auto px-3 py-4 space-y-3 pb-nav-safe">
        {parentView && <ChildSwitcher subject={subject} kids={kids} />}
        <Button variant="outline" className="h-11 w-full" onClick={() => navigate(paths.load)} data-testid="my-load-link">
          <BarChart3 className="h-4 w-4 me-2 shrink-0" />{tt("myLoadTitle")}
        </Button>
        <Segments value={tab} onChange={setTab} options={[{ value: "upcoming", label: tt("upcoming") }, { value: "past", label: tt("past") }]} />
        {my.failed > 0 && (
          <Button variant="destructive" className="h-auto min-h-12 w-full whitespace-normal" onClick={my.retry} data-testid="my-retry-all" data-team-event-save>
            {tt("retryAll", { n: my.failed })}
          </Button>
        )}
        {my.status === "loading" && <div className="py-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {my.status === "failed" && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-3 text-center">
            <p className="text-sm">{tt("loadFailed")}</p>
            <Button className="h-11" onClick={() => void my.reload()}>{tt("retry")}</Button>
          </div>
        )}
        {my.status === "ready" && (
          <>
            {shown.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{tt(tab === "past" ? "noPast" : "myNoUpcoming")}</p>}
            <div className="space-y-2">
              {shown.map((event) => (
                <MyEventCard key={event.id} event={event} teamName={teamName(event.team_id)} answer={my.answers.get(event.id)}
                  record={my.records.get(event.id)} totals={my.totals.get(event.id)} tt={tt} dateLocale={dateLocale} childName={childName}
                  answerState={my.answerState(event.id)} rejected={my.rejected.has(event.id)}
                  onAnswer={(response) => my.answer(event.id, response, my.answers.get(event.id)?.comment ?? null)}
                  onOpen={() => navigate(paths.event(event.id))} />
              ))}
            </div>
            <Button variant="ghost" className="h-11 w-full" onClick={() => setWindows((n) => n + 1)}>{tt("showMore")}</Button>
          </>
        )}
      </main>
      <AppFooter />
    </div>
  );
}

/** All trainings and matches for the signed-in player, or for a parent's child. */
export default function MyTeamEvents({ parentView = false }: { parentView?: boolean }) {
  const { tt } = useTeamEventsT();
  return <MySubjectGate parentView={parentView} title={tt("myTitle")}>{(ctx) => <List {...ctx} />}</MySubjectGate>;
}
