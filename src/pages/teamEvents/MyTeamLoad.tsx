import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppFooter } from "@/components/AppFooter";
import { ChildSwitcher, MySubjectGate, type MySubjectContext } from "@/components/teamEvents/MySubjectGate";
import { firstName } from "@/components/teamEvents/MyTeamEventsCard";
import { TeamEventsHeader } from "@/components/teamEvents/shared";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { getMyTeamLoad, type TeamLoadRow } from "@/lib/teamEventsApi";
import { lastWeeks, summarizeLoad, type LoadCell } from "@/lib/teamEventsUi";

function Load({ subject, kids, parentView, paths }: MySubjectContext) {
  const { tt, dateLocale } = useTeamEventsT();
  const [rows, setRows] = useState<TeamLoadRow[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const weeks = useMemo(() => lastWeeks(new Date(), 4), []);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      setRows(await getMyTeamLoad(weeks[0].start.toISOString(), weeks[weeks.length - 1].end.toISOString(), subject.user_id));
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [subject.user_id, weeks]);
  useEffect(() => { void load(); }, [load]);

  const summary = useMemo(() => summarizeLoad(rows, [subject], weeks)[0], [rows, subject, weeks]);
  const number = useMemo(() => new Intl.NumberFormat(dateLocale), [dateLocale]);
  const cells = (cell: LoadCell) => (
    <>
      <td className="px-1 py-2 text-center tabular-nums">{cell.events}</td>
      <td className="px-1 py-2 text-center tabular-nums">{number.format(cell.minutes)}</td>
      <td className="px-1 py-2 text-end tabular-nums font-bold" data-testid="load-value">
        {cell.load == null ? "–" : number.format(cell.load)}
        {cell.missing > 0 && <span className="block text-[10px] font-semibold text-muted-foreground" data-testid="load-missing">{tt("missingRatings", { n: cell.missing })}</span>}
      </td>
    </>
  );

  return (
    <div className="min-h-screen bg-background overflow-x-hidden" data-testid="my-team-load">
      <TeamEventsHeader title={parentView ? tt("myLoadTitleFor", { name: firstName(subject.display_name) || tt("myChild") }) : tt("myLoadTitle")} backTo={paths.list} />
      <main className="container max-w-3xl mx-auto px-3 py-4 space-y-3 pb-nav-safe">
        {parentView && <ChildSwitcher subject={subject} kids={kids} />}
        <p className="text-sm text-muted-foreground">{tt("myLoadIntro")}</p>
        {status === "loading" && <div className="py-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {status === "failed" && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-3 text-center">
            <p className="text-sm">{tt("loadFailed")}</p>
            <Button className="h-11" onClick={() => void load()}>{tt("retry")}</Button>
          </div>
        )}
        {status === "ready" && summary.total.events === 0 && <p className="text-sm text-muted-foreground" data-testid="load-none">{tt("loadNone")}</p>}
        {status === "ready" && (
          <section className="rounded-xl border border-border bg-card p-3 text-card-foreground">
            <table className="w-full table-fixed text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="w-[28%] px-1 py-1 text-start font-semibold" />
                  <th className="px-1 py-1 text-center font-semibold break-words">{tt("colEvents")}</th>
                  <th className="px-1 py-1 text-center font-semibold break-words">{tt("colMinutes")}</th>
                  <th className="px-1 py-1 text-end font-semibold break-words">{tt("colLoad")}</th>
                </tr>
              </thead>
              <tbody>
                {summary.weeks.map((cell, i) => (
                  <tr key={i} className="border-t border-border" data-testid="load-week">
                    <th scope="row" className="px-1 py-2 text-start font-semibold">{tt("week", { n: weeks[i].isoWeek })}</th>
                    {cells(cell)}
                  </tr>
                ))}
                <tr className="border-t-2 border-border">
                  <th scope="row" className="px-1 py-2 text-start font-bold">{tt("total")}</th>
                  {cells(summary.total)}
                </tr>
              </tbody>
            </table>
          </section>
        )}
      </main>
      <AppFooter />
    </div>
  );
}

/** A player's own raw load per week, or a linked child's for a parent. */
export default function MyTeamLoad({ parentView = false }: { parentView?: boolean }) {
  const { tt } = useTeamEventsT();
  return <MySubjectGate parentView={parentView} title={tt("myLoadTitle")}>{(ctx) => <Load {...ctx} />}</MySubjectGate>;
}
