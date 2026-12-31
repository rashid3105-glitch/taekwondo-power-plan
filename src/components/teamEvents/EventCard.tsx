import { Clock, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TeamEvent, TeamEventTotals } from "@/lib/teamEventsApi";
import { notAnswered } from "@/lib/teamEventsUi";
import type { TeamEventsT } from "@/i18n/teamEvents";
import { exampleEventText } from "@/i18n/teamEventsExample";
import { eventDayLabel, eventTimeLabel } from "./shared";

interface Props {
  event: TeamEvent;
  totals?: TeamEventTotals;
  teamName: string;
  tt: TeamEventsT;
  dateLocale: string;
  onOpen: () => void;
  hideDay?: boolean;
}

/** One event in a list: when, what, for whom, where and how many answered. */
export function EventCard({ event, totals, teamName, tt, dateLocale, onOpen, hideDay }: Props) {
  const cancelled = !!event.cancelled_at;
  const counts: Array<[string, number]> = totals
    ? [["ans_yes", totals.yes], ["ans_maybe", totals.maybe], ["ans_no", totals.no], ["ans_none", notAnswered(totals)]]
    : [];
  return (
    <button
      type="button" onClick={onOpen} data-testid="team-event-card" data-cancelled={cancelled}
      className={cn("w-full rounded-xl border border-border bg-card p-3 text-start transition-colors active:bg-muted", cancelled && "border-dashed opacity-80")}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted-foreground">
        {!hideDay && <span className="text-foreground">{eventDayLabel(event, dateLocale)}</span>}
        <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{eventTimeLabel(event, dateLocale)}</span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-foreground">{tt(`kind_${event.kind}`)}</span>
        {cancelled && <span className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-destructive-foreground">{tt("cancelled")}</span>}
      </div>
      <p className={cn("mt-1 text-base font-bold text-card-foreground break-words", cancelled && "line-through")}>{exampleEventText(event, event.title, tt)}</p>
      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        <span>{teamName}</span>
        {event.kind === "match" && event.opponent && <span>{tt("opponentLine", { name: event.opponent })}{event.home_away ? ` · ${tt(`ha_${event.home_away}`)}` : ""}</span>}
        {event.kind === "match" && event.goals_for != null && event.goals_against != null && (
          <span className="font-bold text-foreground" dir="ltr">{event.goals_for}–{event.goals_against}</span>
        )}
        {event.location && <span className="inline-flex items-center gap-1 break-words"><MapPin className="h-3 w-3 shrink-0" />{exampleEventText(event, event.location, tt)}</span>}
      </div>
      {!cancelled && counts.length > 0 && (
        <div className="mt-2 grid grid-cols-4 gap-1 text-center" data-testid="answer-counts">
          {counts.map(([key, n]) => (
            <div key={key} className="rounded-lg bg-muted px-1 py-1">
              <p className="text-sm font-extrabold text-foreground">{n}</p>
              <p className="text-[10px] font-semibold leading-tight text-muted-foreground break-words">{tt(key)}</p>
            </div>
          ))}
        </div>
      )}
      {cancelled && event.cancel_reason && <p className="mt-1 text-xs text-muted-foreground break-words">{tt("reasonLine", { reason: exampleEventText(event, event.cancel_reason, tt)! })}</p>}
    </button>
  );
}
