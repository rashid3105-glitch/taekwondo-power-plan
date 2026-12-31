import { ChevronRight, Clock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SaveState } from "@/lib/saveQueue";
import type { TeamEvent, TeamEventRecord, TeamEventResponseValue, TeamEventTotals } from "@/lib/teamEventsApi";
import { answerClosedReason, needsOwnRating, notAnswered } from "@/lib/teamEventsUi";
import type { TeamEventsT } from "@/i18n/teamEvents";
import { exampleEventText } from "@/i18n/teamEventsExample";
import type { MyAnswer } from "@/hooks/useMyTeamEvents";
import { SaveBadge, eventDayLabel, eventTimeLabel, useTeamEventClock } from "./shared";

interface Props {
  event: TeamEvent;
  teamName: string;
  answer?: MyAnswer;
  record?: TeamEventRecord;
  totals?: TeamEventTotals;
  tt: TeamEventsT;
  dateLocale: string;
  onOpen: () => void;
  /** Left out for a read-only card. */
  onAnswer?: (response: TeamEventResponseValue) => void;
  answerState?: SaveState;
  rejected?: boolean;
  /** Set when a parent looks at a child's event: the child's first name. */
  childName?: string;
  now?: Date;
}

/** Totals only: how many answered what. Never names. */
export function AnswerTotals({ totals, tt, className }: { totals?: TeamEventTotals; tt: TeamEventsT; className?: string }) {
  if (!totals) return null;
  const counts: Array<[string, number]> = [["ans_yes", totals.yes], ["ans_maybe", totals.maybe], ["ans_no", totals.no], ["ans_none", notAnswered(totals)]];
  return (
    <div className={cn("grid grid-cols-4 gap-1 text-center", className)} data-testid="my-answer-totals">
      {counts.map(([key, n]) => (
        <div key={key} className="rounded-lg bg-muted px-1 py-1">
          <p className="text-sm font-extrabold text-foreground">{n}</p>
          <p className="text-[10px] font-semibold leading-tight text-muted-foreground break-words">{tt(key)}</p>
        </div>
      ))}
    </div>
  );
}

/** The three answer buttons, large enough for one thumb. */
export function AnswerButtons({ value, onChange, disabled, tt }: {
  value?: TeamEventResponseValue; onChange: (response: TeamEventResponseValue) => void; disabled?: boolean; tt: TeamEventsT;
}) {
  return (
    <div className="grid grid-cols-3 gap-2" role="group" data-team-event-save>
      {(["yes", "maybe", "no"] as const).map((r) => (
        <button key={r} type="button" disabled={disabled} aria-pressed={value === r} onClick={() => onChange(r)} data-testid={`my-answer-${r}`}
          className={cn("min-h-12 rounded-lg border text-sm font-bold disabled:opacity-50",
            value === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground")}>
          {tt(`ans_${r}`)}
        </button>
      ))}
    </div>
  );
}

/** One event as the player (or a parent) sees it: what, when, where, own answer and own attendance. */
export function MyEventCard({ event, teamName, answer, record, totals, tt, dateLocale, onOpen, onAnswer, answerState, rejected, childName, now: providedNow }: Props) {
  const clockNow = useTeamEventClock(event);
  const now = providedNow ?? clockNow;
  const cancelled = !!event.cancelled_at;
  const over = Date.parse(event.ends_at) < now.getTime();
  const closed = answerClosedReason(event, now);
  const answerText = tt(`ans_${answer?.response ?? "none"}`);
  const answerLine = childName ? tt("myAnswerIsChild", { name: childName, answer: answerText }) : tt("myAnswerIs", { answer: answerText });
  return (
    <div data-testid="my-event-card" data-cancelled={cancelled}
      className={cn("rounded-xl border border-border bg-card text-card-foreground", cancelled && "border-dashed opacity-80")}>
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-2 p-3 text-start active:bg-muted rounded-xl" data-testid="my-event-open">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted-foreground">
            <span className="text-foreground">{eventDayLabel(event, dateLocale)}</span>
            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /><bdi dir="ltr">{eventTimeLabel(event, dateLocale)}</bdi></span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground">{tt(`kind_${event.kind}`)}</span>
            {cancelled && <span className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-destructive-foreground">{tt("cancelled")}</span>}
            {!cancelled && !closed && !answer && <span className="rounded-full border border-primary px-2 py-0.5 text-[11px] font-bold text-primary">{tt("myNeedsAnswer")}</span>}
          </span>
          <span className={cn("mt-1 block text-base font-bold break-words", cancelled && "line-through")}>{exampleEventText(event, event.title, tt)}</span>
          <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            {teamName && <span>{teamName}</span>}
            {event.kind === "match" && event.opponent && <span>{tt("opponentLine", { name: event.opponent })}{event.home_away ? ` · ${tt(`ha_${event.home_away}`)}` : ""}</span>}
            {event.kind === "match" && event.goals_for != null && event.goals_against != null && (
              <span className="font-bold text-foreground" dir="ltr">{event.goals_for}–{event.goals_against}</span>
            )}
            {event.location && <span className="inline-flex items-center gap-1 break-words"><MapPin className="h-3 w-3 shrink-0" />{exampleEventText(event, event.location, tt)}</span>}
          </span>
          {cancelled && event.cancel_reason && <span className="mt-1 block text-xs text-muted-foreground break-words">{tt("reasonLine", { reason: exampleEventText(event, event.cancel_reason, tt)! })}</span>}
        </span>
        <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground rtl:rotate-180" />
      </button>

      {!cancelled && (
        <div className="space-y-2 border-t border-border p-3">
          {!over && !closed && onAnswer && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold min-w-0 break-words">{childName ? tt("myAnswerQChild", { name: childName }) : tt("myAnswerQ")}</p>
                {!rejected && <SaveBadge state={answerState} tt={tt} />}
              </div>
              <AnswerButtons value={answer?.response} onChange={onAnswer} tt={tt} />
            </>
          )}
          {!over && (closed || !onAnswer) && (
            <p className="text-sm" data-testid="my-answer-closed">
              <span className="font-semibold">{answerLine}</span>
              {closed && <span className="text-muted-foreground"> · {tt("myClosed")}</span>}
            </p>
          )}
          {rejected && <p role="alert" className="text-xs font-semibold text-destructive">{tt("myRejected")}</p>}
          {over && (
            <p className="text-sm" data-testid="my-event-attendance">
              <span className="text-muted-foreground">{tt("tabAttendance")}: </span>
              <span className="font-semibold">{record?.status ? tt(`st_${record.status}`) : tt("myNotRegistered")}</span>
              {!childName && needsOwnRating(event, record, now) && <span className="ms-2 rounded-full border border-primary px-2 py-0.5 text-[11px] font-bold text-primary">{tt("myRateDue")}</span>}
            </p>
          )}
          {!over && <AnswerTotals totals={totals} tt={tt} />}
        </div>
      )}
    </div>
  );
}
