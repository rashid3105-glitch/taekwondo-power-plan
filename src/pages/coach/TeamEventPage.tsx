import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, Clock, HeartCrack, Loader2, MapPin, Palmtree, Pencil, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppFooter } from "@/components/AppFooter";
import { AvatarImg } from "@/components/AvatarImg";
import { CancelDeleteDialog } from "@/components/teamEvents/CancelDeleteDialog";
import { TeamEventForm } from "@/components/teamEvents/TeamEventForm";
import { SaveBadge, Segments, TeamEventsHeader, dateTimeLabel, eventDayLabel, eventTimeLabel } from "@/components/teamEvents/shared";
import { useRole } from "@/contexts/RoleContext";
import { useTeamEventsGate } from "@/hooks/useTeamEventsGate";
import { useTeamEventsT, type TeamEventsT } from "@/i18n/teamEvents";
import { exampleEventText } from "@/i18n/teamEventsExample";
import { SaveQueue, type SaveItem, type SaveState } from "@/lib/saveQueue";
import {
  TEAM_EVENT_STATUSES, getTeamEvent, getTeamEventAudience, listClubTeams, listPlayersById, listTeamEventRecords,
  listTeamEventResponses, respondToTeamEvent, saveTeamEventRecordPatches, updateTeamEvent,
  type ClubTeam, type TeamEvent, type TeamEventRecordInput, type TeamEventResponseValue,
  type TeamEventRpeSource, type TeamEventStatus,
} from "@/lib/teamEventsApi";
import { ANSWER_GROUPS, formerPlayerIds, groupByAnswer, parseGoals, parseMinutes, withFormerPlayers, yesAsPresent, yesAsSelected, type EventPlayer } from "@/lib/teamEventsUi";
import { cn } from "@/lib/utils";

type Tab = "answers" | "squad" | "attendance" | "after";
interface AnswerView { response: TeamEventResponseValue; comment: string | null }
interface RecordView { status: TeamEventStatus | null; selected: boolean; minutes_played: number | null; rpe: number | null; rpe_source: TeamEventRpeSource | null }
const EMPTY_RECORD: RecordView = { status: null, selected: false, minutes_played: null, rpe: null, rpe_source: null };
const STATUS_ICON: Record<TeamEventStatus, typeof Check> = { present: Check, late: Clock, absent: X, vacation: Palmtree, injured: HeartCrack };

/** Shown on a player who has left the team but still has an answer or attendance stored on this event. */
function FormerBadge({ player, tt }: { player: EventPlayer; tt: TeamEventsT }) {
  if (!player.left) return null;
  return <span className="mt-0.5 block w-fit rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground" data-testid="former-player">{tt("former")}</span>;
}

function PlayerName({ player, tt, children }: { player: EventPlayer; tt: TeamEventsT; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <AvatarImg avatarUrl={player.avatar_url} className="h-8 w-8 rounded-full object-cover border border-border shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-card-foreground break-words">{player.display_name || "–"}</span>
        <FormerBadge player={player} tt={tt} />
      </span>
      {children}
    </div>
  );
}

/** Minutes field that keeps what was typed until it is valid and saved on leaving the field. */
function MinutesField({ id, value, onCommit, tt }: { id: string; value: number | null; onCommit: (value: number | null) => void; tt: TeamEventsT }) {
  const [text, setText] = useState(value == null ? "" : String(value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => { setText(value == null ? "" : String(value)); setInvalid(false); }, [value]);
  const commit = () => {
    const parsed = parseMinutes(text);
    if (parsed === "invalid") { setInvalid(true); return; }
    setInvalid(false);
    if (parsed !== value) onCommit(parsed);
  };
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{tt("minutes")}</Label>
      <Input id={id} inputMode="numeric" className="h-11 w-28" value={text} aria-invalid={invalid}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
      {invalid && <p role="alert" className="text-xs font-semibold text-destructive">{tt("minutesInvalid")}</p>}
    </div>
  );
}

function ResultCard({ event, onSaved, tt }: { event: TeamEvent; onSaved: (event: TeamEvent) => void; tt: TeamEventsT }) {
  const [ours, setOurs] = useState(event.goals_for == null ? "" : String(event.goals_for));
  const [theirs, setTheirs] = useState(event.goals_against == null ? "" : String(event.goals_against));
  const [state, setState] = useState<SaveState | undefined>();
  const [invalid, setInvalid] = useState(false);
  const save = async () => {
    const a = parseGoals(ours);
    const b = parseGoals(theirs);
    // A result is two numbers; both empty clears it.
    if (a === "invalid" || b === "invalid" || (a == null) !== (b == null)) { setInvalid(true); return; }
    setInvalid(false);
    setState("saving");
    try {
      onSaved(await updateTeamEvent(event.id, { kind: "match", goals_for: a, goals_against: b }));
      setState("saved");
    } catch {
      setState("failed");
    }
  };
  const disabled = !!event.cancelled_at;
  return (
    <section className="rounded-xl border border-border bg-card p-3 space-y-2" data-testid="result-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{tt("result")}</h2>
        <SaveBadge state={state} tt={tt} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1 min-w-0">
          <Label htmlFor="te-goals-for">{tt("goalsFor")}</Label>
          <Input id="te-goals-for" inputMode="numeric" className="h-11" value={ours} disabled={disabled} onChange={(e) => setOurs(e.target.value)} />
        </div>
        <div className="space-y-1 min-w-0">
          <Label htmlFor="te-goals-against">{tt("goalsAgainst")}</Label>
          <Input id="te-goals-against" inputMode="numeric" className="h-11" value={theirs} disabled={disabled} onChange={(e) => setTheirs(e.target.value)} />
        </div>
      </div>
      {invalid && <p role="alert" className="text-xs font-semibold text-destructive">{tt("goalsInvalid")}</p>}
      <Button className="h-11 w-full" onClick={save} disabled={disabled || state === "saving"} data-testid="save-result">
        {state === "failed" ? tt("retry") : tt("saveResult")}
      </Button>
    </section>
  );
}

export default function TeamEventPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { tt, dateLocale } = useTeamEventsT();
  const { clubId, ready, enabled } = useTeamEventsGate();
  const { hasCoachRole, loading: roleLoading } = useRole();
  const [params, setParams] = useSearchParams();
  const [event, setEvent] = useState<TeamEvent | null>(null);
  const [teams, setTeams] = useState<ClubTeam[]>([]);
  const [players, setPlayers] = useState<EventPlayer[]>([]);
  const [answers, setAnswers] = useState<Map<string, AnswerView>>(new Map());
  const [records, setRecords] = useState<Map<string, RecordView>>(new Map());
  const [status, setStatus] = useState<"loading" | "ready" | "failed" | "missing">("loading");
  const [formOpen, setFormOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);

  // Changes wait in these queues until the server has confirmed them.
  const recordQueue = useMemo(
    () => new SaveQueue<TeamEventRecordInput>((items) => saveTeamEventRecordPatches(eventId!, items), bump),
    [eventId, bump],
  );
  const answerQueue = useMemo(
    () => new SaveQueue<AnswerView>(async (items: SaveItem<AnswerView>[]) => {
      for (const { id, patch } of items) await respondToTeamEvent(eventId!, id, patch.response, patch.comment);
    }, bump),
    [eventId, bump],
  );

  const load = useCallback(async () => {
    if (!enabled || !eventId) return;
    setStatus("loading");
    try {
      const found = await getTeamEvent(eventId);
      if (!found) { setStatus("missing"); return; }
      const [teamRows, audience, responseRows, recordRows] = await Promise.all([
        listClubTeams(found.club_id), getTeamEventAudience(eventId), listTeamEventResponses([eventId]), listTeamEventRecords([eventId]),
      ]);
      setEvent(found);
      setTeams(teamRows);
      // Players who have left the team stay on past events where an answer or attendance is stored.
      const stored = [...responseRows.map((r) => r.user_id), ...recordRows.map((r) => r.user_id)];
      const formerIds = Date.now() >= Date.parse(found.starts_at) ? formerPlayerIds(audience, stored) : [];
      const formerProfiles = formerIds.length ? await listPlayersById(formerIds).catch(() => []) : [];
      setPlayers(withFormerPlayers(audience, stored, formerProfiles, found));
      setAnswers(new Map(responseRows.map((r) => [r.user_id, { response: r.response, comment: r.comment }])));
      setRecords(new Map(recordRows.map((r) => [r.user_id, { status: r.status, selected: r.selected, minutes_played: r.minutes_played, rpe: r.rpe, rpe_source: r.rpe_source }])));
      setStatus("ready");
    } catch {
      setStatus("failed");
    }
  }, [enabled, eventId]);
  useEffect(() => { void load(); }, [load]);

  // Warn before leaving while something is still unsaved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (recordQueue.hasUnsaved() || answerQueue.hasUnsaved()) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [recordQueue, answerQueue]);

  if (!ready || roleLoading) return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (!hasCoachRole) return <Navigate to="/dashboard" replace />;
  if (!enabled || !clubId) return <Navigate to="/coach/season-calendar" replace />;

  const backTo = "/coach/team-calendar";
  if (status !== "ready" || !event) {
    return (
      <div className="min-h-screen bg-background">
        <TeamEventsHeader title={tt("calTitle")} backTo={backTo} />
        <main className="container max-w-3xl mx-auto px-3 py-10 text-center space-y-3">
          {status === "loading" && <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />}
          {status === "missing" && <p className="text-sm">{tt("notFound")}</p>}
          {status === "failed" && <><p className="text-sm">{tt("loadFailed")}</p><Button className="h-11" onClick={() => void load()}>{tt("retry")}</Button></>}
        </main>
      </div>
    );
  }

  const cancelled = !!event.cancelled_at;
  const isMatch = event.kind === "match";
  const tabs: Tab[] = isMatch ? ["answers", "squad", "attendance", "after"] : ["answers", "attendance", "after"];
  const tabParam = params.get("tab") as Tab | null;
  const tab: Tab = tabParam && tabs.includes(tabParam) ? tabParam : "answers";
  const setTab = (next: Tab) => setParams((prev) => { const p = new URLSearchParams(prev); p.set("tab", next); return p; }, { replace: true });
  const recordOf = (id: string) => records.get(id) ?? EMPTY_RECORD;
  const teamName = event.team_id ? teams.find((t) => t.id === event.team_id)?.name ?? "" : tt("wholeClub");

  const changeRecords = (items: Array<{ id: string; patch: TeamEventRecordInput }>) => {
    if (cancelled || items.length === 0) return;
    setRecords((prev) => {
      const next = new Map(prev);
      for (const { id, patch } of items) {
        const merged = { ...(next.get(id) ?? EMPTY_RECORD), ...patch } as RecordView;
        // A rating the coach sets or clears is the coach's.
        if ("rpe" in patch) merged.rpe_source = patch.rpe == null ? null : "coach";
        next.set(id, merged);
      }
      return next;
    });
    void recordQueue.submit(items);
  };
  const changeAnswer = (id: string, response: TeamEventResponseValue) => {
    if (cancelled) return;
    const view = { response, comment: answers.get(id)?.comment ?? null };
    setAnswers((prev) => new Map(prev).set(id, view));
    void answerQueue.submit([{ id, patch: view }]);
  };

  const failed = recordQueue.failedIds().length + answerQueue.failedIds().length;
  // Former players are shown read-only: one-tap actions and edits apply to the current players.
  const current = players.filter((p) => !p.left);
  const hasFormer = current.length < players.length;
  const groups = groupByAnswer(players, answers);
  const selectedCount = players.filter((p) => recordOf(p.user_id).selected).length;
  const registered = players.filter((p) => recordOf(p.user_id).status).length;
  const attended = players.filter((p) => ["present", "late"].includes(recordOf(p.user_id).status ?? ""));
  const noPlayers = players.length === 0 && (
    <div className="rounded-xl border border-border bg-card p-4 space-y-2 text-center" data-testid="no-players">
      <p className="text-sm text-muted-foreground">{tt("noPlayers")} {event.team_id ? tt("noPlayersTeam") : ""}</p>
      {event.team_id && <Button variant="outline" className="h-11" onClick={() => navigate("/hold/grupper")}><Users className="h-4 w-4 me-2" />{tt("manageTeams")}</Button>}
    </div>
  );

  return (
    <div className="min-h-screen bg-background overflow-x-hidden" data-testid="team-event-page">
      <TeamEventsHeader title={exampleEventText(event, event.title, tt)!} backTo={backTo}>
        {!cancelled && (
          <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={tt("edit")} title={tt("edit")} onClick={() => setFormOpen(true)}>
            <Pencil className="h-5 w-5" />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={tt("cancelOrDelete")} title={tt("cancelOrDelete")} onClick={() => setRemoveOpen(true)}>
          <Trash2 className="h-5 w-5" />
        </Button>
      </TeamEventsHeader>

      <main className="container max-w-3xl mx-auto px-3 py-4 space-y-3 pb-nav-safe">
        <section className="rounded-xl border border-border bg-card p-3 space-y-1 text-sm">
          <p className="font-bold text-card-foreground">{eventDayLabel(event, dateLocale)} · {eventTimeLabel(event, dateLocale)}</p>
          <p className="text-muted-foreground">{tt(`kind_${event.kind}`)} · {teamName}</p>
          {isMatch && event.opponent && <p>{tt("opponentLine", { name: event.opponent })}{event.home_away ? ` · ${tt(`ha_${event.home_away}`)}` : ""}</p>}
          {event.location && <p className="flex items-start gap-1 break-words"><MapPin className="h-4 w-4 mt-0.5 shrink-0" />{exampleEventText(event, event.location, tt)}</p>}
          {event.notes && <p className="whitespace-pre-wrap break-words text-muted-foreground">{exampleEventText(event, event.notes, tt)}</p>}
          {!cancelled && event.response_deadline && <p className="text-xs text-muted-foreground">{tt("deadlineLine", { time: dateTimeLabel(event.response_deadline, dateLocale) })}</p>}
        </section>

        {cancelled && (
          <div role="status" className="rounded-xl border border-destructive bg-destructive/10 p-3 text-sm font-semibold" data-testid="cancelled-banner">
            <p>{tt("cancelledBanner")}</p>
            {event.cancel_reason && <p className="font-normal break-words">{tt("reasonLine", { reason: exampleEventText(event, event.cancel_reason, tt)! })}</p>}
          </div>
        )}

        {failed > 0 && (
          <Button variant="destructive" className="h-auto min-h-12 w-full whitespace-normal" data-testid="retry-all"
            onClick={() => { void recordQueue.retry(); void answerQueue.retry(); }}>
            {tt("retryAll", { n: failed })}
          </Button>
        )}

        {hasFormer && <p className="text-xs text-muted-foreground" data-testid="former-hint">{tt("formerHint")}</p>}

        <Segments value={tab} onChange={setTab} options={tabs.map((v) => ({ value: v, label: tt(`tab${v[0].toUpperCase()}${v.slice(1)}`) }))} />

        {tab === "answers" && (noPlayers || (
          <div className="space-y-3">
            {!cancelled && <p className="text-xs text-muted-foreground">{tt("coachAnswerHint")}</p>}
            {ANSWER_GROUPS.map((group) => groups[group].length > 0 && (
              <section key={group} data-testid={`answers-${group}`}>
                <h2 className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{tt(`ans_${group}`)} · {groups[group].length}</h2>
                <ul className="space-y-2">
                  {groups[group].map((p) => {
                    const answer = answers.get(p.user_id);
                    return (
                      <li key={p.user_id} className="rounded-xl border border-border bg-card p-3 space-y-2" data-testid="answer-row">
                        <PlayerName player={p} tt={tt}><SaveBadge state={answerQueue.state(p.user_id)} tt={tt} /></PlayerName>
                        {answer?.comment && <p className="text-sm text-muted-foreground break-words">“{exampleEventText(event, answer.comment, tt)}”</p>}
                        <div className="grid grid-cols-3 gap-2">
                          {(["yes", "maybe", "no"] as const).map((r) => (
                            <button key={r} type="button" disabled={cancelled || p.left} aria-pressed={answer?.response === r} onClick={() => changeAnswer(p.user_id, r)}
                              className={cn("min-h-11 rounded-lg border text-sm font-bold transition-colors disabled:opacity-50",
                                answer?.response === r ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground")}>
                              {tt(`ans_${r}`)}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ))}

        {tab === "squad" && (noPlayers || (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-base font-extrabold" data-testid="squad-count">{tt("squadCount", { n: selectedCount })}</p>
            </div>
            <Button variant="outline" className="h-auto min-h-12 w-full whitespace-normal" disabled={cancelled} data-testid="select-yes"
              onClick={() => changeRecords(yesAsSelected(current, answers, records))}>{tt("selectYes")}</Button>
            <p className="text-xs text-muted-foreground">{tt("squadNote")}</p>
            <ul className="space-y-2">
              {players.map((p) => {
                const selected = recordOf(p.user_id).selected;
                const answer = answers.get(p.user_id)?.response;
                return (
                  <li key={p.user_id}>
                    <button type="button" disabled={cancelled || p.left} aria-pressed={selected} data-testid="squad-row"
                      onClick={() => changeRecords([{ id: p.user_id, patch: { selected: !selected } }])}
                      className={cn("flex w-full min-h-14 items-center gap-3 rounded-xl border p-3 text-start transition-colors disabled:opacity-60",
                        selected ? "border-primary bg-primary/10" : "border-border bg-card")}>
                      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2", selected ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>
                        {selected && <Check className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold break-words">{p.display_name || "–"}</span>
                        <span className="block text-xs text-muted-foreground">{tt(`ans_${answer ?? "none"}`)}</span>
                        <FormerBadge player={p} tt={tt} />
                      </span>
                      <SaveBadge state={recordQueue.state(p.user_id)} tt={tt} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {tab === "attendance" && (noPlayers || (
          <div className="space-y-3">
            <p className="text-sm font-semibold" data-testid="attendance-count">{tt("attendanceCount", { n: registered, total: players.length })}</p>
            <Button variant="outline" className="h-auto min-h-12 w-full whitespace-normal" disabled={cancelled} data-testid="mark-yes-present"
              onClick={() => changeRecords(yesAsPresent(current, answers, records))}>{tt("markYesPresent")}</Button>
            <ul className="space-y-2">
              {players.map((p) => {
                const status = recordOf(p.user_id).status;
                return (
                  <li key={p.user_id} className="rounded-xl border border-border bg-card p-3 space-y-2" data-testid="attendance-row">
                    <PlayerName player={p} tt={tt}><SaveBadge state={recordQueue.state(p.user_id)} tt={tt} /></PlayerName>
                    <div className="grid grid-cols-5 gap-1">
                      {TEAM_EVENT_STATUSES.map((s) => {
                        const Icon = STATUS_ICON[s];
                        return (
                          <button key={s} type="button" disabled={cancelled || p.left} aria-pressed={status === s} aria-label={tt(`st_${s}`)}
                            onClick={() => changeRecords([{ id: p.user_id, patch: { status: status === s ? null : s } }])}
                            className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 transition-colors disabled:opacity-50",
                              status === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground")}>
                            <Icon className="h-4 w-4" />
                            <span className="text-[9px] font-bold leading-tight break-words text-center">{tt(`st_${s}`)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        {tab === "after" && (
          <div className="space-y-3">
            {isMatch && <ResultCard event={event} onSaved={setEvent} tt={tt} />}
            {noPlayers || (attended.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="after-hint">{tt("afterHint")}</p>
            ) : (
              <ul className="space-y-2">
                {attended.map((p) => {
                  const record = recordOf(p.user_id);
                  const open = expanded === p.user_id;
                  return (
                    <li key={p.user_id} className="rounded-xl border border-border bg-card" data-testid="after-row">
                      <button type="button" className="flex w-full min-h-14 items-center gap-2 p-3 text-start" aria-expanded={open} onClick={() => setExpanded(open ? null : p.user_id)}>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold break-words">{p.display_name || "–"}</span>
                          <FormerBadge player={p} tt={tt} />
                          <span className="block text-xs text-muted-foreground">
                            {isMatch && <>{tt("minutes")}: {record.minutes_played ?? "–"} · </>}
                            {record.rpe == null ? tt("effortMissing") : <>{tt("effort")}: <b className="text-foreground">{record.rpe}</b> · {tt(record.rpe_source === "player" ? "fromPlayer" : "fromCoach")}</>}
                          </span>
                        </span>
                        <SaveBadge state={recordQueue.state(p.user_id)} tt={tt} />
                        <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
                      </button>
                      {open && (
                        <div className="space-y-3 border-t border-border p-3">
                          {isMatch && !cancelled && !p.left && (
                            <MinutesField id={`te-min-${p.user_id}`} value={record.minutes_played} tt={tt}
                              onCommit={(minutes_played) => changeRecords([{ id: p.user_id, patch: { minutes_played } }])} />
                          )}
                          <div className="space-y-1">
                            <p className="text-sm font-medium">{tt("effort")}</p>
                            <div className="grid grid-cols-5 gap-1" role="group" aria-label={tt("effort")}>
                              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                                <button key={n} type="button" disabled={cancelled || p.left} aria-pressed={record.rpe === n}
                                  onClick={() => changeRecords([{ id: p.user_id, patch: { rpe: n } }])}
                                  className={cn("min-h-11 rounded-lg border text-base font-bold transition-colors disabled:opacity-50",
                                    record.rpe === n ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background")}>
                                  {n}
                                </button>
                              ))}
                            </div>
                            {record.rpe != null && !cancelled && !p.left && (
                              <Button variant="ghost" className="h-11" onClick={() => changeRecords([{ id: p.user_id, patch: { rpe: null } }])}>{tt("clear")}</Button>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ))}
          </div>
        )}
      </main>

      <TeamEventForm open={formOpen} onOpenChange={setFormOpen} clubId={event.club_id} teams={teams} event={event} onSaved={(saved) => setEvent(saved[0])} />
      <CancelDeleteDialog open={removeOpen} onOpenChange={setRemoveOpen} event={event}
        onDone={(mode, change) => {
          if (mode === "delete" && change.deleted > 0 && change.cancelled === 0) { toast.success(tt("resDeleted", { n: change.deleted })); navigate(backTo); }
          else void load();
        }} />
      <AppFooter />
    </div>
  );
}
