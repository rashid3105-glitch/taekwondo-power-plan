import { sportT } from "@/lib/sportTerms";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useActiveClub } from "@/contexts/ActiveClubContext";
import { AvatarImg } from "@/components/AvatarImg";
import {
  Loader2, AlertTriangle, Heart, Activity, Frown, Meh, Smile, Calendar,
  Search, LayoutGrid, List as ListIcon, UserCog, NotebookPen, Trash2, Building, Eye,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { useMySportProfile } from "@/hooks/useMySportProfile";
import { formatGrade, isTkdBeltSystem, TKD_BELT_ORDER, TKD_GRADE_LADDER } from "@/lib/sportGrade";
import { cn } from "@/lib/utils";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { PulseFilter } from "./SquadPulse";
import { ClubTeam, listClubTeams, listTeamMembers } from "@/lib/clubTeams";
import { TrainingStatusRow, getLatestTrainingStatuses } from "@/lib/trainingStatus";
import { TrainingStatusBadge } from "@/components/TrainingStatusCard";


interface SquadRow {
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  belt_level: string;
  athlete_code: string | null;
  sessions_per_week: number;
  last_seen_at: string | null;
  has_active_injury: boolean | null;
  consent_missing?: boolean;
  has_active_plan: boolean;
  latest_readiness_score: number | null;
  latest_readiness_date: string | null;
  latest_mood: number | null;
  latest_energy: number | null;
  latest_diary_date: string | null;
  sessions_logged_7d: number;
  planned_sessions_7d: number;
  // Locally augmented
  club_name?: string | null;
}

type SortKey = "attention" | "name" | "belt" | "lastActive";
type ViewMode = "compact" | "cards";

interface AthleteMeta {
  user_id: string;
  club_name?: string | null;
}

interface Props {
  coachId: string;
  onSelectAthlete?: (userId: string) => void;
  onDiary?: (userId: string, displayName: string) => void;
  onRemove?: (userId: string) => void;
  onViewPlan?: (userId: string) => void;
  allowedUserIds?: string[];
  /** Subset of allowedUserIds for which the remove (unlink) action should be shown.
   *  Coaches viewing club members without a direct coach_athletes link should NOT see it. */
  removableUserIds?: string[];
  athleteMeta?: AthleteMeta[];
  pulseFilter?: PulseFilter;
  onStatsChange?: (stats: { total: number; attention: number; injured: number; noPlan: number; stale: number }) => void;
  /** When true, query squad across ALL clubs (superadmin view) regardless of active club. */
  allClubs?: boolean;
}

/** Legacy colour-only values still stored on some profiles. */
const LEGACY_BELT_ORDER = ["white", "yellow", "green", "blue", "red", "black"];

const BELT_CHIP: Record<string, string> = {
  white: "bg-slate-200 text-slate-700",
  yellow: "bg-yellow-400 text-yellow-950",
  green: "bg-emerald-500 text-white",
  blue: "bg-sky-500 text-white",
  red: "bg-red-500 text-white",
  black: "bg-neutral-900 text-white",
};

/** Representative ladder index for a legacy colour value. */
const LEGACY_TO_LADDER: Record<string, string> = {
  white: "10th kup",
  yellow: "8th kup",
  green: "6th kup",
  blue: "4th kup",
  red: "2nd kup",
  black: "1st dan",
};

/** Sort rank that understands both kup/dan values and legacy colours. */
function beltRank(value: string | null): number {
  if (!value) return 999;
  const direct = TKD_BELT_ORDER.indexOf(value);
  if (direct >= 0) return direct;
  const mapped = LEGACY_TO_LADDER[value];
  return mapped ? TKD_BELT_ORDER.indexOf(mapped) : 999;
}

/** Chip colour + short label for a belt value (kup/dan or legacy colour). */
function beltChip(value: string): { cls: string; label: string } {
  const grade = TKD_GRADE_LADDER.find((g) => g.value === value);
  if (grade) {
    const colour = grade.colors[grade.colors.length - 1];
    return {
      cls: BELT_CHIP[colour] || "bg-muted text-muted-foreground",
      label: grade.dan ? `${grade.dan}d` : `${grade.kup}k`,
    };
  }
  return {
    cls: BELT_CHIP[value] || "bg-muted text-muted-foreground",
    label: (value || "?").charAt(0),
  };
}


function daysSince(date: string | null): number | null {
  if (!date) return null;
  const diff = Date.now() - new Date(date).getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

function rowSeverity(row: SquadRow): { score: number; status: "red" | "amber" | "green" } {
  let score = 0;
  if (row.has_active_injury && !row.has_active_plan) score += 4;
  if (row.has_active_injury) score += 2;
  if (!row.has_active_plan) score += 2;
  if ((row.latest_readiness_score ?? 100) < 50) score += 3;
  if ((row.latest_mood ?? 5) <= 2) score += 2;
  const completion = row.planned_sessions_7d > 0 ? row.sessions_logged_7d / row.planned_sessions_7d : 1;
  if (completion < 0.4) score += 3;
  else if (completion < 0.7) score += 1;
  const days = daysSince(row.last_seen_at);
  if (days !== null && days >= 7) score += 2;

  const status: "red" | "amber" | "green" = score >= 5 ? "red" : score >= 2 ? "amber" : "green";
  return { score, status };
}

export function SquadOverview({
  coachId,
  onSelectAthlete,
  onDiary,
  onRemove,
  onViewPlan,
  allowedUserIds,
  removableUserIds,
  athleteMeta,
  pulseFilter = "all",
  onStatsChange,
  allClubs = false,
}: Props) {
  const { t } = useLanguage();
  const { profile: sportProfile } = useMySportProfile();
  const isTkd = isTkdBeltSystem(sportProfile.slug);
  const { activeClubId } = useActiveClub();
  
  const [rows, setRows] = useState<SquadRow[]>([]);
  const [trainingStatuses, setTrainingStatuses] = useState<Record<string, TrainingStatusRow>>({});
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortKey>("name");
  const [view, setView] = useState<ViewMode>("compact");
  const [search, setSearch] = useState("");
  const [beltFilter, setBeltFilter] = useState<string>("all");
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [teamMembers, setTeamMembers] = useState<Record<string, string[]>>({});
  const [teamFilter, setTeamFilter] = useState<string>(
    () => sessionStorage.getItem("squadTeamFilter") || "all",
  );


  const allowedKey = (allowedUserIds || []).slice().sort().join(",");
  const metaKey = (athleteMeta || []).map((m) => `${m.user_id}:${m.club_name || ""}`).join("|");
  const effectiveClubId = allClubs ? null : (activeClubId ?? null);

  const load = async () => {
    const { data, error } = await supabase.rpc("get_squad_overview" as any, {
      _coach_id: coachId,
      _club_id: effectiveClubId,
    });
    if (!error && data) {
      const all = data as unknown as SquadRow[];
      const metaMap = new Map((athleteMeta || []).map((m) => [m.user_id, m.club_name || null]));
      const filtered = (allowedUserIds
        ? all.filter((r) => allowedUserIds.includes(r.user_id))
        : all
      ).map((r) => ({ ...r, club_name: metaMap.get(r.user_id) ?? null }));
      setRows(filtered);
      try {
        setTrainingStatuses(await getLatestTrainingStatuses(filtered.map((r) => r.user_id)));
      } catch {
        /* status is optional decoration */
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachId, allowedKey, metaKey, effectiveClubId]);

  // Club groups (teams) for filtering
  useEffect(() => {
    let active = true;
    (async () => {
      if (!effectiveClubId) {
        setTeams([]);
        setTeamMembers({});
        setTeamFilter("all");
        return;
      }
      try {
        const list = (await listClubTeams(effectiveClubId)).filter((x) => x.is_active);
        const rows = await listTeamMembers(list.map((x) => x.id));
        if (!active) return;
        const map: Record<string, string[]> = {};
        rows.forEach((r) => { (map[r.team_id] ||= []).push(r.user_id); });
        setTeams(list);
        setTeamMembers(map);
        setTeamFilter((current) => (
          current === "all" || list.some((team) => team.id === current) ? current : "all"
        ));
      } catch {
        if (active) {
          setTeams([]);
          setTeamMembers({});
          setTeamFilter("all");
        }
      }
    })();
    return () => { active = false; };
  }, [effectiveClubId]);

  useEffect(() => {
    sessionStorage.setItem("squadTeamFilter", teamFilter);
  }, [teamFilter]);


  // Stats for parent
  useEffect(() => {
    if (!onStatsChange) return;
    const stats = {
      total: rows.length,
      attention: rows.filter((r) => rowSeverity(r).status !== "green").length,
      injured: rows.filter((r) => r.has_active_injury).length,
      noPlan: rows.filter((r) => !r.has_active_plan).length,
      stale: rows.filter((r) => {
        const d = daysSince(r.last_seen_at);
        return d !== null && d >= 7;
      }).length,
    };
    onStatsChange(stats);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const filtered = useMemo(() => {
    let out = rows;
    if (pulseFilter === "attention") out = out.filter((r) => rowSeverity(r).status !== "green");
    else if (pulseFilter === "injured") out = out.filter((r) => r.has_active_injury);
    else if (pulseFilter === "noPlan") out = out.filter((r) => !r.has_active_plan);
    else if (pulseFilter === "stale") {
      out = out.filter((r) => {
        const d = daysSince(r.last_seen_at);
        return d !== null && d >= 7;
      });
    }
    if (isTkd && beltFilter !== "all") {
      out = out.filter(
        (r) => r.belt_level === beltFilter || LEGACY_TO_LADDER[r.belt_level] === beltFilter,
      );
    }
    if (teamFilter !== "all" && teams.some((tm) => tm.id === teamFilter)) {
      const ids = new Set(teamMembers[teamFilter] ?? []);
      out = out.filter((r) => ids.has(r.user_id));
    }
    const q = search.trim().toLowerCase();
    if (q) {
      out = out.filter(
        (r) =>
          (r.display_name || "").toLowerCase().includes(q) ||
          (r.athlete_code || "").toLowerCase().includes(q) ||
          (r.club_name || "").toLowerCase().includes(q),
      );
    }
    return out;
  }, [rows, pulseFilter, beltFilter, search, isTkd, teamFilter, teamMembers]);

  // Ladder grades, plus any legacy colour values still present on profiles.
  const beltFilterOptions = useMemo(() => {
    const legacyPresent = LEGACY_BELT_ORDER.filter(
      (c) => rows.some((r) => r.belt_level === c),
    );
    return [...TKD_BELT_ORDER, ...legacyPresent];
  }, [rows]);


  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      if (sort === "name") {
        const firstA = (a.display_name || "").trim().split(/\s+/)[0] || "";
        const firstB = (b.display_name || "").trim().split(/\s+/)[0] || "";
        return firstA.localeCompare(firstB, undefined, { sensitivity: "base" });
      }
      if (sort === "belt") {
        if (isTkd) return beltRank(a.belt_level) - beltRank(b.belt_level);
        return sportProfile.grades.indexOf(a.belt_level) - sportProfile.grades.indexOf(b.belt_level);
      }
      if (sort === "lastActive") {
        const da = a.last_seen_at ? new Date(a.last_seen_at).getTime() : 0;
        const db = b.last_seen_at ? new Date(b.last_seen_at).getTime() : 0;
        return db - da;
      }
      return rowSeverity(b).score - rowSeverity(a).score;
    });
  }, [filtered, sort, isTkd, sportProfile]);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {t("squadEmpty")}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="rounded-xl border border-border bg-card p-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchSquadPlaceholder")}
              className="pl-8 h-9"
            />
          </div>
          <div className="hidden sm:flex items-center rounded-md border border-border p-0.5">
            <button
              type="button"
              onClick={() => setView("compact")}
              className={cn(
                "h-8 px-2 rounded text-xs flex items-center gap-1 transition-colors",
                view === "compact" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50",
              )}
              aria-label={t("viewCompact")}
            >
              <ListIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setView("cards")}
              className={cn(
                "h-8 px-2 rounded text-xs flex items-center gap-1 transition-colors",
                view === "cards" ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/50",
              )}
              aria-label={t("viewCards")}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {isTkd && (
            <Select value={beltFilter} onValueChange={setBeltFilter}>
              <SelectTrigger className="h-8 w-[130px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allBelts")}</SelectItem>
                {beltFilterOptions.map((b) => (
                  <SelectItem key={b} value={b}>
                    {LEGACY_BELT_ORDER.includes(b) ? t(b) : formatGrade(sportProfile.slug, b, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {teams.length > 0 && (
            <Select value={teamFilter} onValueChange={setTeamFilter}>
              <SelectTrigger className="h-8 w-[150px] text-xs" aria-label={sportT(sportProfile.slug, t as (key: string) => string)("clubTeamsTitle")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{sportT(sportProfile.slug, t as (key: string) => string)("allTeamsFilter")}</SelectItem>
                {teams.map((tm) => (
                  <SelectItem key={tm.id} value={tm.id}>{tm.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="h-8 w-[170px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="attention">{t("sortNeedsAttention")}</SelectItem>
              <SelectItem value="name">{t("sortByName")}</SelectItem>
              {isTkd && <SelectItem value="belt">{t("sortByBelt")}</SelectItem>}
              <SelectItem value="lastActive">{t("sortLastActive")}</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-xs text-muted-foreground ml-auto">
            {sorted.length} / {rows.length}
          </span>
        </div>
      </div>

      {/* List */}
      {sorted.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          {t("noMatchingAthletes")}
        </div>
      ) : (
        <div className={cn("grid min-w-0 gap-3 [&>*]:min-w-0", view === "cards" && "sm:grid-cols-2")}>
          {sorted.map((r) => {
            const { status } = rowSeverity(r);
            const days = daysSince(r.last_seen_at);
            const moodIcon = r.latest_mood && r.latest_mood >= 4 ? Smile : r.latest_mood && r.latest_mood >= 3 ? Meh : Frown;
            const MoodIcon = moodIcon;
            const completion = r.planned_sessions_7d > 0 ? r.sessions_logged_7d / r.planned_sessions_7d : 0;
            const borderClass =
              status === "red" ? "border-l-destructive" : status === "amber" ? "border-l-orange-400" : "border-l-emerald-500";
            const scoreClass =
              status === "red" ? "text-destructive" : status === "amber" ? "text-orange-400" : "text-emerald-500";
            const barClass =
              completion >= 0.8 ? "bg-emerald-500" : completion >= 0.5 ? "bg-primary" : "bg-orange-400";
            const staleClass =
              days === null ? "text-muted-foreground" : days >= 7 ? "text-destructive" : days >= 3 ? "text-orange-400" : "text-emerald-500";
            const lastLabel =
              days === null ? "—" : days === 0 ? t("squadToday") : `${days} ${t(days === 1 ? "squadDayAgoSuffix" : "squadDaysAgoSuffix")}`;
            const canRemove = !!onRemove && (!removableUserIds || removableUserIds.includes(r.user_id));

            return (
              <div
                key={r.user_id}
                className={cn(
                  "group relative min-w-0 overflow-hidden rounded-lg border bg-card border-l-4 p-4 transition-colors hover:bg-muted/40",
                  borderClass,
                )}
              >
                {/* Top: identity + readiness */}
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectAthlete?.(r.user_id)}
                    className="flex items-start gap-3 min-w-0 flex-1 text-left"
                  >
                    <div className="relative flex-shrink-0">
                      <AvatarImg avatarUrl={r.avatar_url} />
                      {r.belt_level && (
                        <span
                          className={cn(
                            "absolute -bottom-1 -right-1 rounded-full border-2 border-card flex items-center justify-center text-[8px] font-bold uppercase",
                            isTkd
                              ? cn("h-4 min-w-4 px-0.5", beltChip(r.belt_level).cls)
                              : "h-5 px-1 bg-primary/20 text-primary",
                          )}
                          title={formatGrade(sportProfile.slug, r.belt_level, t)}
                        >
                          {isTkd
                            ? beltChip(r.belt_level).label
                            : (r.belt_level || "").slice(0, 3)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold text-sm text-card-foreground truncate">{r.display_name}</p>
                        {r.has_active_injury && <Heart className="h-3 w-3 text-destructive flex-shrink-0" />}
                      </div>
                      {trainingStatuses[r.user_id] && (
                        <div className="mt-1">
                          <TrainingStatusBadge row={trainingStatuses[r.user_id]} />
                        </div>
                      )}
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                        {r.club_name || r.athlete_code || "—"}
                      </p>
                    </div>
                  </button>
                  {r.consent_missing ? (
                    <div className="text-right flex-shrink-0">
                      <span className="inline-block rounded-md border border-border px-2 py-1 text-[10px] font-medium text-muted-foreground">
                        {t("squadConsentMissing")}
                      </span>
                    </div>
                  ) : (
                    <div className="text-right flex-shrink-0">
                      <div className={cn("text-2xl font-bold leading-none tabular-nums", scoreClass)}>
                        {r.latest_readiness_score ?? "—"}
                      </div>
                      <div className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mt-1">
                        {t("squadReadinessLabel")}
                      </div>
                    </div>
                  )}
                </div>

                {/* Middle: activity + last seen */}
                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-3 [&>*]:min-w-0">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex justify-between text-[10px] font-semibold">
                      <span className="text-muted-foreground uppercase tracking-tight truncate">
                        {t("squadWeeklyActivity")}
                      </span>
                      <span className="text-card-foreground tabular-nums">
                        {r.sessions_logged_7d} / {r.planned_sessions_7d || "?"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={cn("h-full rounded-full", barClass)}
                        style={{ width: `${Math.min(100, Math.round(completion * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col justify-end text-right">
                    <span className={cn("text-xs font-semibold", staleClass)}>{lastLabel}</span>
                    <span className="text-[9px] uppercase font-bold tracking-tight text-muted-foreground">
                      {days !== null && days >= 7 ? t("squadWarning") : t("squadLastActivity")}
                    </span>
                  </div>
                </div>

                {/* Footer: status + actions */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                    {r.has_active_plan ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 text-[9px] font-bold uppercase tracking-wider border border-emerald-500/20">
                        {t("squadPlanActive")}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-orange-400/10 text-orange-500 text-[9px] font-bold uppercase tracking-wider border border-orange-400/20">
                        {t("noPlan")}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground truncate">
                      {Math.round(completion * 100)}% {t("squadCompleted")}
                    </span>
                    {!r.consent_missing && (
                      <span
                        className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
                        title={t("mood")}
                      >
                        <MoodIcon className="h-3 w-3" />
                        {r.latest_mood ?? "—"}/5
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    {onSelectAthlete && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 hover:bg-primary/10 hover:text-primary"
                            onClick={() => onSelectAthlete(r.user_id)}
                            aria-label={t("manageAthlete")}
                          >
                            <UserCog className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="left">{t("manageAthlete")}</TooltipContent>
                      </Tooltip>
                    )}
                    {onViewPlan && r.has_active_plan && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onViewPlan(r.user_id)}
                            aria-label={t("viewPlan")}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="left">{t("viewPlan")}</TooltipContent>
                      </Tooltip>
                    )}
                    {onDiary && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onDiary(r.user_id, r.display_name)}
                            aria-label={t("diary")}
                          >
                            <NotebookPen className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="left">{t("diary")}</TooltipContent>
                      </Tooltip>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
