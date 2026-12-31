import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppFooter } from "@/components/AppFooter";
import { TeamEventsHeader } from "@/components/teamEvents/shared";
import { useRole } from "@/contexts/RoleContext";
import { useTeamEventsGate } from "@/hooks/useTeamEventsGate";
import { useTeamEventsT } from "@/i18n/teamEvents";
import { getTeamLoad, listClubTeams, listTeamPlayers, type ClubTeam, type TeamLoadRow, type TeamPlayer } from "@/lib/teamEventsApi";
import { lastWeeks, summarizeLoad, type LoadCell } from "@/lib/teamEventsUi";

export default function TeamLoad() {
  const { tt, dateLocale } = useTeamEventsT();
  const { clubId, ready, enabled } = useTeamEventsGate();
  const { hasCoachRole, loading: roleLoading } = useRole();
  const [params, setParams] = useSearchParams();
  const teamParam = params.get("team");
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [players, setPlayers] = useState<TeamPlayer[]>([]);
  const [rows, setRows] = useState<TeamLoadRow[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const weeks = useMemo(() => lastWeeks(new Date(), 4), []);

  const load = useCallback(async () => {
    if (!enabled || !clubId) return;
    setStatus("loading");
    try {
      const teamRows = await listClubTeams(clubId);
      const teamId = teamParam && teamRows.some((t) => t.id === teamParam) ? teamParam : null;
      const [playerRows, loadRows] = await Promise.all([
        listTeamPlayers(clubId, teamId),
        getTeamLoad(clubId, teamId, weeks[0].start.toISOString(), weeks[weeks.length - 1].end.toISOString()),
      ]);
      setTeams(teamRows); setPlayers(playerRows); setRows(loadRows); setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [enabled, clubId, teamParam, weeks]);
  useEffect(() => { void load(); }, [load]);

  const summary = useMemo(() => summarizeLoad(rows, players, weeks), [rows, players, weeks]);
  const number = useMemo(() => new Intl.NumberFormat(dateLocale), [dateLocale]);
  const activeTeams = teams.filter((t) => t.is_active);
  const teamId = teamParam && teams.some((t) => t.id === teamParam) ? teamParam : null;
  const anyData = summary.some((r) => r.total.events > 0);

  if (!ready || roleLoading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!hasCoachRole) return <Navigate to="/dashboard" replace />;
  if (!enabled || !clubId) return <Navigate to="/coach/season-calendar" replace />;

  const cells = (cell: LoadCell) => (
    <>
      <td className="px-1 py-1.5 text-center tabular-nums">{cell.events}</td>
      <td className="px-1 py-1.5 text-center tabular-nums">{number.format(cell.minutes)}</td>
      <td className="px-1 py-1.5 text-end tabular-nums font-bold" data-testid="load-value">
        {cell.load == null ? "–" : number.format(cell.load)}
        {cell.missing > 0 && <span className="block text-[10px] font-semibold text-muted-foreground" data-testid="load-missing">{tt("missingRatings", { n: cell.missing })}</span>}
      </td>
    </>
  );

  return (
    <div className="min-h-screen bg-background overflow-x-hidden" data-testid="team-load">
      <TeamEventsHeader title={tt("loadTitle")} backTo="/coach/team-calendar" />
      <main className="container max-w-3xl mx-auto px-3 py-4 space-y-3 pb-nav-safe">
        <p className="text-sm text-muted-foreground">{tt("loadIntro")}</p>
        {activeTeams.length > 0 && (
          <Select value={teamId ?? "all"} onValueChange={(v) => setParams((prev) => { const next = new URLSearchParams(prev); if (v === "all") next.delete("team"); else next.set("team", v); return next; }, { replace: true })}>
            <SelectTrigger className="h-11" aria-label={tt("teamFilter")}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{tt("wholeClub")}</SelectItem>
              {activeTeams.map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {status === "loading" && <div className="py-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>}
        {status === "failed" && (
          <div className="rounded-xl border border-border bg-card p-4 space-y-3 text-center">
            <p className="text-sm">{tt("loadFailed")}</p>
            <Button className="h-11" onClick={() => void load()}>{tt("retry")}</Button>
          </div>
        )}
        {status === "ready" && players.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{tt("noPlayers")}</p>}
        {status === "ready" && players.length > 0 && !anyData && <p className="text-sm text-muted-foreground" data-testid="load-none">{tt("loadNone")}</p>}
        {status === "ready" && summary.map(({ player, weeks: perWeek, total }) => (
          <section key={player.user_id} className="rounded-xl border border-border bg-card p-3" data-testid="load-player">
            <h2 className="text-sm font-bold text-card-foreground break-words">{player.display_name || "–"}</h2>
            <table className="mt-2 w-full table-fixed text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="w-[28%] px-1 py-1 text-start font-semibold" />
                  <th className="px-1 py-1 text-center font-semibold break-words">{tt("colEvents")}</th>
                  <th className="px-1 py-1 text-center font-semibold break-words">{tt("colMinutes")}</th>
                  <th className="px-1 py-1 text-end font-semibold break-words">{tt("colLoad")}</th>
                </tr>
              </thead>
              <tbody>
                {perWeek.map((cell, i) => (
                  <tr key={i} className="border-t border-border">
                    <th scope="row" className="px-1 py-1.5 text-start font-semibold">{tt("week", { n: weeks[i].isoWeek })}</th>
                    {cells(cell)}
                  </tr>
                ))}
                <tr className="border-t-2 border-border">
                  <th scope="row" className="px-1 py-1.5 text-start font-bold">{tt("total")}</th>
                  {cells(total)}
                </tr>
              </tbody>
            </table>
          </section>
        ))}
      </main>
      <AppFooter />
    </div>
  );
}
