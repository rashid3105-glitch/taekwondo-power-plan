import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useTeamEventsT } from "@/i18n/teamEvents";
import {
  DEFAULT_TEAM_EVENT_TIME_ZONE, TEAM_EVENT_HOME_AWAY, TEAM_EVENT_KINDS, createTeamEvent, createTeamEventSeries,
  teamEventError, updateTeamEvent, type ClubTeam, type TeamEvent, type TeamEventKind,
} from "@/lib/teamEventsApi";
import {
  DEADLINE_HOURS, emptyForm, eventInputFromForm, formFromEvent, formProblem, repeatCount, seriesInputFromForm,
  type FormProblem, type TeamEventFormValues,
} from "@/lib/teamEventsUi";
import { Segments } from "./shared";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clubId: string;
  teams: ClubTeam[];
  /** Set when editing; editing changes this one event only. */
  event?: TeamEvent | null;
  defaultTeamId?: string | null;
  onSaved: (events: TeamEvent[]) => void;
}

const PROBLEM_KEY: Record<FormProblem, string> = {
  title: "errTitle", time: "errTime", end_before_start: "errEnd", series_none: "seriesNone", series_too_many: "seriesTooMany",
};
const deviceTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TEAM_EVENT_TIME_ZONE; } catch { return DEFAULT_TEAM_EVENT_TIME_ZONE; }
};

export function TeamEventForm({ open, onOpenChange, clubId, teams, event, defaultTeamId, onSaved }: Props) {
  const { tt } = useTeamEventsT();
  const defaultTitle = (kind: TeamEventKind) => tt(kind === "other" ? "defaultOther" : `kind_${kind}`);
  const [form, setForm] = useState<TeamEventFormValues>(() => emptyForm(null));
  const [saving, setSaving] = useState(false);
  const [showProblem, setShowProblem] = useState(false);
  const editing = !!event;

  useEffect(() => {
    if (!open) return;
    setShowProblem(false);
    setForm(event ? formFromEvent(event) : { ...emptyForm(defaultTeamId ?? null), title: defaultTitle("training") });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id]);

  const set = (patch: Partial<TeamEventFormValues>) => setForm((f) => ({ ...f, ...patch }));
  const setKind = (kind: TeamEventKind) => setForm((f) => ({
    ...f, kind,
    // Follow the type with the title until the coach has written their own.
    title: !f.title.trim() || TEAM_EVENT_KINDS.some((k) => f.title === defaultTitle(k)) ? defaultTitle(kind) : f.title,
    repeat: kind === "match" ? false : f.repeat,
  }));

  const problem = formProblem(form);
  const count = form.repeat ? repeatCount(form) : 0;
  const activeTeams = teams.filter((t) => t.is_active || t.id === form.teamId);

  const submit = async () => {
    if (problem) { setShowProblem(true); return; }
    setSaving(true);
    try {
      if (event) {
        const { club_id: _club, team_id: _team, ...patch } = eventInputFromForm(form, clubId, event);
        const saved = await updateTeamEvent(event.id, patch);
        toast.success(tt("saved"));
        onSaved([saved]);
      } else if (form.repeat) {
        const created = await createTeamEventSeries(seriesInputFromForm(form, clubId, deviceTimeZone()));
        toast.success(tt("createdSeries", { n: created.length }));
        onSaved(created);
      } else {
        const created = await createTeamEvent(eventInputFromForm(form, clubId));
        toast.success(tt("created"));
        onSaved([created]);
      }
      onOpenChange(false);
    } catch (error) {
      // The dialog stays open, so nothing the coach wrote is lost.
      const code = teamEventError(error as { message?: string; code?: string });
      toast.error(code === "unknown" ? tt("saveFailed") : tt(`err_${code}`) === `err_${code}` ? tt("saveFailed") : tt(`err_${code}`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!saving) onOpenChange(next); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto p-4 sm:p-6" data-testid="team-event-form">
        <DialogHeader><DialogTitle>{tt(editing ? "formEdit" : "formNew")}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          {editing && event?.series_id && (
            <p className="rounded-lg border border-border bg-muted px-3 py-2 text-sm" data-testid="series-edit-note">{tt("seriesEditNote")}</p>
          )}
          <div className="space-y-1.5">
            <Label>{tt("fKind")}</Label>
            <Segments value={form.kind} onChange={setKind} options={TEAM_EVENT_KINDS.map((k) => ({ value: k, label: tt(`kind_${k}`) }))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="te-title">{tt("fTitle")}</Label>
            <Input id="te-title" className="h-11" maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="te-team">{tt("fTeam")}</Label>
            <Select value={form.teamId ?? "club"} onValueChange={(v) => set({ teamId: v === "club" ? null : v })} disabled={editing}>
              <SelectTrigger id="te-team" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="club">{tt("wholeClub")}</SelectItem>
                {activeTeams.map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {teams.length === 0 && <p className="text-xs text-muted-foreground">{tt("noTeamsHint")}</p>}
          </div>
          {form.kind === "match" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="te-opponent">{tt("fOpponent")}</Label>
                <Input id="te-opponent" className="h-11" maxLength={120} value={form.opponent} onChange={(e) => set({ opponent: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{tt("fHomeAway")}</Label>
                <Segments value={form.homeAway} onChange={(homeAway) => set({ homeAway })} options={TEAM_EVENT_HOME_AWAY.map((h) => ({ value: h, label: tt(`ha_${h}`) }))} />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="te-date">{tt("fDate")}</Label>
            <Input id="te-date" type="date" className="h-11" value={form.date} onChange={(e) => set({ date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5 min-w-0">
              <Label htmlFor="te-start">{tt("fStart")}</Label>
              <Input id="te-start" type="time" className="h-11" value={form.start} onChange={(e) => set({ start: e.target.value })} />
            </div>
            <div className="space-y-1.5 min-w-0">
              <Label htmlFor="te-end">{tt("fEnd")}</Label>
              <Input id="te-end" type="time" className="h-11" value={form.end} onChange={(e) => set({ end: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="te-place">{tt("fPlace")}</Label>
            <Input id="te-place" className="h-11" maxLength={160} value={form.location} onChange={(e) => set({ location: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="te-deadline">{tt("fDeadline")}</Label>
            <Select value={String(form.deadlineHours ?? "none")} onValueChange={(v) => set({ deadlineHours: v === "none" ? null : v === "keep" ? "keep" : Number(v) })}>
              <SelectTrigger id="te-deadline" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{tt("deadlineNone")}</SelectItem>
                {DEADLINE_HOURS.map((h) => <SelectItem key={h} value={String(h)}>{tt("deadlineHours", { n: h })}</SelectItem>)}
                {form.deadlineHours === "keep" && <SelectItem value="keep">{tt("deadlineKeep")}</SelectItem>}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="te-notes">{tt("fNotes")}</Label>
            <Textarea id="te-notes" rows={2} maxLength={1000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>
          {!editing && form.kind !== "match" && (
            <div className="rounded-xl border border-border p-3 space-y-3">
              <label className="flex items-center justify-between gap-3 min-h-11">
                <span className="text-sm font-semibold">{tt("fRepeat")}</span>
                <Switch checked={form.repeat} onCheckedChange={(repeat) => set({ repeat })} aria-label={tt("fRepeat")} />
              </label>
              {form.repeat && (
                <div className="space-y-1.5">
                  <Label htmlFor="te-until">{tt("fUntil")}</Label>
                  <Input id="te-until" type="date" className="h-11" min={form.date} value={form.until} onChange={(e) => set({ until: e.target.value })} />
                  {form.until && (
                    <p data-testid="series-count" className={problem === "series_none" || problem === "series_too_many" ? "text-sm font-semibold text-destructive" : "text-sm font-semibold"}>
                      {problem === "series_none" ? tt("seriesNone") : problem === "series_too_many" ? `${tt("seriesCount", { n: count })}. ${tt("seriesTooMany")}` : tt("seriesCount", { n: count })}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {showProblem && problem && <p role="alert" className="text-sm font-semibold text-destructive">{tt(PROBLEM_KEY[problem])}</p>}
          <Button className="h-12 w-full text-base" onClick={submit} disabled={saving} data-testid="team-event-save">
            {saving && <Loader2 className="h-4 w-4 animate-spin me-2" />}
            {saving ? tt("saving") : tt(editing ? "save" : "create")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
