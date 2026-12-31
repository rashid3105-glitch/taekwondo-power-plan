import { useEffect, useMemo, useState } from "react";
import { Calendar, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { exampleEventText } from "@/i18n/teamEventsExample";
import { getMyTeamEvents, listTeamEventRecords, type TeamEvent, type TeamEventRecord, type TeamEventSubject } from "@/lib/teamEventsApi";
import { attendanceSummary } from "@/lib/teamEventsUi";
import { eventDayLabel } from "./shared";

const DAY = 86_400_000;
export const ATTENDANCE_DAYS = 90;

/**
 * Parent dashboard, clubs with team events: the child's attendance as the
 * coach registered it on trainings and matches (not completed plan days).
 */
export function TeamAttendanceCard({ subject }: { subject: TeamEventSubject }) {
  const { t } = useLanguage();
  const { tt, dateLocale } = useTeamEventsT();
  const [events, setEvents] = useState<TeamEvent[]>([]);
  const [records, setRecords] = useState<TeamEventRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    setStatus("loading");
    (async () => {
      try {
        const now = Date.now();
        const rows = await getMyTeamEvents(subject.user_id, subject.club_id, new Date(now - ATTENDANCE_DAYS * DAY).toISOString(), new Date(now).toISOString());
        const recordRows = await listTeamEventRecords(rows.map((e) => e.id), subject.user_id);
        if (stale) return;
        setEvents(rows); setRecords(recordRows); setStatus("ready");
      } catch {
        if (!stale) setStatus("failed");
      }
    })();
    return () => { stale = true; };
  }, [subject.user_id, subject.club_id, attempt]);

  const summary = useMemo(() => attendanceSummary(events, records), [events, records]);
  const recent = useMemo(() => {
    const byEvent = new Map(records.filter((r) => r.status).map((r) => [r.event_id, r]));
    return events.filter((e) => !e.cancelled_at && byEvent.has(e.id)).reverse().slice(0, 10).map((e) => ({ event: e, status: byEvent.get(e.id)!.status! }));
  }, [events, records]);

  return (
    <Card className="p-4 space-y-3" data-testid="team-attendance-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="h-4 w-4 text-primary shrink-0" />
          <h2 className="font-semibold text-sm">{t("parentAttendanceTitle")}</h2>
        </div>
        {summary.rate != null && (
          <span className="rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-bold shrink-0" data-testid="team-attendance-rate">
            {summary.rate}% {t("parentAttendanceRate")}
          </span>
        )}
      </div>
      {status === "loading" && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      {status === "failed" && (
        <div className="space-y-2">
          <p className="text-sm">{tt("loadFailed")}</p>
          <Button variant="outline" className="h-11" onClick={() => setAttempt((n) => n + 1)}>{tt("retry")}</Button>
        </div>
      )}
      {status === "ready" && (
        <>
          {summary.registered > 0 && <p className="text-sm font-semibold" data-testid="team-attendance-count">{tt("myAttended", { n: summary.attended, total: summary.registered })}</p>}
          <p className="text-xs text-muted-foreground">{tt("myAttendedNote")}</p>
          {recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="space-y-1.5">
              {recent.map(({ event, status: s }) => (
                <li key={event.id} className="flex items-center justify-between gap-2 text-sm" data-testid="team-attendance-row">
                  <span className="min-w-0 break-words">{eventDayLabel(event, dateLocale)} · {exampleEventText(event, event.title, tt)}</span>
                  <span className="shrink-0 font-semibold">{tt(`st_${s}`)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
