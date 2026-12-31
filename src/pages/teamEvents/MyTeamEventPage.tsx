import { useTeamEventLeaveWarning } from "@/hooks/useTeamEventLeaveWarning";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AppFooter } from "@/components/AppFooter";
import { AnswerButtons, AnswerTotals } from "@/components/teamEvents/MyEventCard";
import { MySubjectGate, type MySubjectContext } from "@/components/teamEvents/MySubjectGate";
import { firstName } from "@/components/teamEvents/MyTeamEventsCard";
import { SaveBadge, TeamEventsHeader, dateTimeLabel, eventDayLabel, eventTimeLabel, useTeamEventClock } from "@/components/teamEvents/shared";
import { useMyTeamEvents } from "@/hooks/useMyTeamEvents";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { exampleEventText } from "@/i18n/teamEventsExample";
import { TEAM_EVENT_LIMITS, canSetOwnRpe, responseClosesAt } from "@/lib/teamEventsApi";
import { answerClosedReason } from "@/lib/teamEventsUi";
import { cn } from "@/lib/utils";

function Detail({ subject, parentView, paths }: MySubjectContext) {
  const { eventId } = useParams();
  const { tt, dateLocale } = useTeamEventsT();
  const source = useMemo(() => ({ eventId: eventId ?? "" }), [eventId]);
  const my = useMyTeamEvents(subject, source);
  const event = my.events[0] ?? null;
  const now = useTeamEventClock(event);
  const answer = event ? my.answers.get(event.id) : undefined;
  const record = event ? my.records.get(event.id) : undefined;
  const [comment, setComment] = useState("");
  const [touched, setTouched] = useState(false);
  useTeamEventLeaveWarning(() => my.hasUnsaved() || (touched && comment.trim() !== (answer?.comment ?? "")), tt("myLeaveUnsaved"));
  // Show the stored comment until the user starts typing.
  useEffect(() => { if (!touched) setComment(answer?.comment ?? ""); }, [answer?.comment, touched]);

  const childName = parentView ? firstName(subject.display_name) || tt("myChild") : undefined;
  if (my.status !== "ready" || !event) {
    return (
      <div className="min-h-screen bg-background">
        <TeamEventsHeader title={tt("myTitle")} backTo={paths.list} />
        <main className="container max-w-3xl mx-auto px-3 py-10 text-center space-y-3">
          {my.status === "loading" && <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />}
          {my.status === "ready" && <p className="text-sm" data-testid="my-event-missing">{tt("notFound")}</p>}
          {my.status === "failed" && <><p className="text-sm">{tt("loadFailed")}</p><Button className="h-11" onClick={() => void my.reload()}>{tt("retry")}</Button></>}
        </main>
      </div>
    );
  }

  const cancelled = !!event.cancelled_at;
  const isMatch = event.kind === "match";
  const started = now.getTime() >= Date.parse(event.starts_at);
  const closed = answerClosedReason(event, now);
  const rejected = my.rejected.has(event.id);
  const teamName = event.team_id ? subject.teams.find((t) => t.id === event.team_id)?.name ?? "" : tt("wholeClub");
  const answerText = tt(`ans_${answer?.response ?? "none"}`);
  const commentChanged = !!answer && comment.trim() !== (answer.comment ?? "");
  const mayRate = !parentView && canSetOwnRpe(event, record, now);
  const byOther = !!answer?.responded_by && answer.responded_by !== subject.user_id;

  return (
    <div className="min-h-screen bg-background overflow-x-hidden" data-testid="my-team-event-page">
      <TeamEventsHeader title={exampleEventText(event, event.title, tt)!} backTo={paths.list} />
      <main className="container max-w-3xl mx-auto px-3 py-4 space-y-3 pb-nav-safe">
        <section className="rounded-xl border border-border bg-card p-3 space-y-1 text-sm text-card-foreground">
          <p className="font-bold">{eventDayLabel(event, dateLocale)} · <bdi dir="ltr">{eventTimeLabel(event, dateLocale)}</bdi></p>
          <p className="text-muted-foreground">{tt(`kind_${event.kind}`)}{teamName ? ` · ${teamName}` : ""}</p>
          {isMatch && event.opponent && <p>{tt("opponentLine", { name: event.opponent })}{event.home_away ? ` · ${tt(`ha_${event.home_away}`)}` : ""}</p>}
          {event.location && <p className="flex items-start gap-1 break-words"><MapPin className="h-4 w-4 mt-0.5 shrink-0" />{exampleEventText(event, event.location, tt)}</p>}
          {event.notes && <p className="whitespace-pre-wrap break-words text-muted-foreground">{exampleEventText(event, event.notes, tt)}</p>}
        </section>

        {cancelled && (
          <div role="status" className="rounded-xl border border-destructive bg-destructive/10 p-3 text-sm font-semibold" data-testid="cancelled-banner">
            <p>{tt("myCancelledBanner")}</p>
            {event.cancel_reason && <p className="font-normal break-words">{tt("reasonLine", { reason: exampleEventText(event, event.cancel_reason, tt)! })}</p>}
            <p className="font-normal">{tt("myClosedCancelled")}</p>
          </div>
        )}

        {my.failed > 0 && (
          <Button variant="destructive" className="h-auto min-h-12 w-full whitespace-normal" onClick={my.retry} data-testid="my-retry-all" data-team-event-save>
            {tt("retryAll", { n: my.failed })}
          </Button>
        )}

        {!cancelled && (
          <section className="rounded-xl border border-border bg-card p-3 space-y-3 text-card-foreground" data-testid="my-answer-section" data-team-event-save>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold min-w-0 break-words">{childName ? tt("myAnswerQChild", { name: childName }) : tt("myAnswerQ")}</h2>
              {!rejected && <SaveBadge state={my.answerState(event.id)} tt={tt} />}
            </div>
            <p className="text-sm font-semibold" data-testid="my-answer-line">
              {childName ? tt("myAnswerIsChild", { name: childName, answer: answerText }) : tt("myAnswerIs", { answer: answerText })}
            </p>
            {byOther && <p className="text-xs text-muted-foreground">{tt("myByOther")}</p>}
            {closed ? (
              <>
                {answer?.comment && <p className="text-sm text-muted-foreground break-words">“{exampleEventText(event, answer.comment, tt)}”</p>}
                <p role="status" className="rounded-lg bg-muted p-2 text-sm" data-testid="my-answer-closed">
                  <b className="block">{tt("myClosed")}</b>
                  {closed === "deadline" ? tt("myClosedDeadline", { time: dateTimeLabel(event.response_deadline!, dateLocale) }) : tt("myClosedStarted")}
                </p>
              </>
            ) : (
              <>
                <AnswerButtons value={answer?.response} tt={tt}
                  onChange={(response) => { setTouched(false); my.answer(event.id, response, comment); }} />
                <div className="space-y-1">
                  <Label htmlFor="my-answer-comment">{tt("myComment")}</Label>
                  <Textarea id="my-answer-comment" rows={2} maxLength={TEAM_EVENT_LIMITS.maxCommentLength} value={comment} disabled={!answer}
                    onChange={(e) => { setTouched(true); setComment(e.target.value); }} className="min-h-11 text-base" />
                  {!answer && <p className="text-xs text-muted-foreground">{tt("myCommentFirst")}</p>}
                  {commentChanged && (
                    <Button className="h-11 w-full" data-testid="my-comment-save"
                      onClick={() => { setTouched(false); my.answer(event.id, answer!.response, comment); }}>{tt("myCommentSave")}</Button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground" data-testid="my-answer-open">{tt("myOpenUntil", { time: dateTimeLabel(responseClosesAt(event), dateLocale) })}</p>
              </>
            )}
            {rejected && <p role="alert" className="text-sm font-semibold text-destructive" data-testid="my-rejected">{tt("myRejected")}</p>}
            <div className="space-y-1 border-t border-border pt-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{tt("myTotals")}</h3>
              <AnswerTotals totals={my.totals.get(event.id)} tt={tt} />
              <p className="text-xs text-muted-foreground">{tt("myTotalsNote")}</p>
            </div>
          </section>
        )}

        {started && (
          <section className="rounded-xl border border-border bg-card p-3 space-y-3 text-card-foreground" data-testid="my-after-section">
            <h2 className="text-base font-extrabold">{tt("myAfter")}</h2>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <div className="rounded-lg bg-muted p-2 min-w-0">
                <dt className="text-xs text-muted-foreground">{tt("tabAttendance")}</dt>
                <dd className="font-bold break-words" data-testid="my-status">{record?.status ? tt(`st_${record.status}`) : tt("myNotRegistered")}</dd>
              </div>
              {isMatch && (
                <div className="rounded-lg bg-muted p-2 min-w-0">
                  <dt className="text-xs text-muted-foreground">{tt("minutes")}</dt>
                  <dd className="font-bold" data-testid="my-minutes">{record?.minutes_played ?? "–"}</dd>
                </div>
              )}
              {isMatch && (
                <div className="rounded-lg bg-muted p-2 min-w-0">
                  <dt className="text-xs text-muted-foreground">{tt("result")}</dt>
                  <dd className="font-bold" data-testid="my-result">
                    {event.goals_for != null && event.goals_against != null ? <span dir="ltr">{event.goals_for}–{event.goals_against}</span> : tt("myNoResult")}
                  </dd>
                </div>
              )}
              <div className="rounded-lg bg-muted p-2 min-w-0">
                <dt className="text-xs text-muted-foreground">{tt("effort")}</dt>
                <dd className="font-bold" data-testid="my-rpe">
                  {record?.rpe == null ? tt("effortMissing") : <>{record.rpe} <span className="text-xs font-normal text-muted-foreground">· {tt(record.rpe_source === "player" ? "fromPlayer" : "fromCoach")}</span></>}
                </dd>
              </div>
            </dl>

            {parentView ? (
              <p className="text-xs text-muted-foreground" data-testid="my-rate-parent">{tt("myRateParent")}</p>
            ) : mayRate ? (
              <div className="space-y-2" data-testid="my-rate" data-team-event-save>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">{tt("myRateTitle")}</h3>
                  {!rejected && <SaveBadge state={my.rpeState(event.id)} tt={tt} />}
                </div>
                <p className="text-xs text-muted-foreground">{tt("myRateHelp")}</p>
                <div className="grid grid-cols-5 gap-1.5" role="group" aria-label={tt("effort")}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button key={n} type="button" aria-pressed={record?.rpe === n} onClick={() => my.rate(event.id, n)}
                      className={cn("min-h-12 rounded-lg border text-base font-bold",
                        record?.rpe === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground")}>
                      {n}
                    </button>
                  ))}
                </div>
                {rejected && <p role="alert" className="text-sm font-semibold text-destructive">{tt("myRejectedRate")}</p>}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground" data-testid="my-rate-wait">{tt("myRateWait")}</p>
            )}
          </section>
        )}
      </main>
      <AppFooter />
    </div>
  );
}

/** One training or match as the player sees it: answer, totals, own attendance and own effort. */
export default function MyTeamEventPage({ parentView = false }: { parentView?: boolean }) {
  const { tt } = useTeamEventsT();
  return <MySubjectGate parentView={parentView} title={tt("myTitle")}>{(ctx) => <Detail {...ctx} />}</MySubjectGate>;
}
