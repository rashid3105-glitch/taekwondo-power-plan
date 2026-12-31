import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SaveQueue, type SaveItem, type SaveState } from "@/lib/saveQueue";
import {
  getMyTeamEvent, getMyTeamEvents, getTeamEvent, getTeamEventTotals, isPermanentTeamEventError, listTeamEventRecords,
  listTeamEventResponses, respondToTeamEvent, setMyTeamEventRpe, teamEventError,
  type TeamEvent, type TeamEventErrorCode, type TeamEventRecord, type TeamEventResponse, type TeamEventResponseValue,
  type TeamEventSubject, type TeamEventTotals,
} from "@/lib/teamEventsApi";

export interface MyAnswer { response: TeamEventResponseValue; comment: string | null; responded_by?: string | null }
interface AnswerPatch { response: TeamEventResponseValue; comment: string | null }
interface RpePatch { rpe: number }
type Source = { from: string; to: string } | { eventId: string };

/**
 * One player's team events with their own answers, attendance records and the
 * answer totals. Answers and effort ratings go through a SaveQueue: a change
 * that fails on a bad connection is kept and can be retried. A change the
 * rules refuse (answering closed, event cancelled) is not retried: the stored
 * value is shown again and the reason is reported in `rejected`.
 */
export function useMyTeamEvents(subject: TeamEventSubject | null, source: Source | null) {
  const athleteId = subject?.user_id ?? null;
  const clubId = subject?.club_id ?? null;
  const from = source && "from" in source ? source.from : null;
  const to = source && "to" in source ? source.to : null;
  const eventId = source && "eventId" in source ? source.eventId : null;

  const [events, setEvents] = useState<TeamEvent[]>([]);
  const [answers, setAnswers] = useState<Map<string, MyAnswer>>(new Map());
  const [records, setRecords] = useState<Map<string, TeamEventRecord>>(new Map());
  const [totals, setTotals] = useState<Map<string, TeamEventTotals>>(new Map());
  const [rejected, setRejected] = useState<Map<string, TeamEventErrorCode>>(new Map());
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [, setTick] = useState(0);
  const bump = useCallback(() => setTick((n) => n + 1), []);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const refreshTotals = useCallback(async (ids: string[]) => {
    try {
      const rows = await getTeamEventTotals(ids);
      if (alive.current) setTotals((prev) => { const next = new Map(prev); for (const r of rows) next.set(r.event_id, r); return next; });
    } catch { /* totals are refreshed again on the next load */ }
  }, []);

  /** After a refused change: show what is stored, and the event as it is now. */
  const showStored = useCallback(async (id: string, code: TeamEventErrorCode) => {
    if (!athleteId) return;
    if (alive.current) setRejected((prev) => new Map(prev).set(id, code));
    try {
      const [event, answerRows, recordRows] = await Promise.all([
        getTeamEvent(id), listTeamEventResponses([id], athleteId), listTeamEventRecords([id], athleteId),
      ]);
      if (!alive.current) return;
      if (event) setEvents((prev) => prev.map((e) => (e.id === id ? event : e)));
      setAnswers((prev) => { const next = new Map(prev); const row = answerRows[0]; if (row) next.set(id, toAnswer(row)); else next.delete(id); return next; });
      setRecords((prev) => { const next = new Map(prev); const row = recordRows[0]; if (row) next.set(id, row); else next.delete(id); return next; });
    } catch { /* the next load shows the stored values */ }
  }, [athleteId]);

  const answerQueue = useMemo(() => new SaveQueue<AnswerPatch>(async (items: SaveItem<AnswerPatch>[]) => {
    if (!athleteId) return;
    const saved: string[] = [];
    try {
      for (const { id, patch } of items) {
        try {
          const row = await respondToTeamEvent(id, athleteId, patch.response, patch.comment);
          saved.push(id);
          if (alive.current) setAnswers((prev) => {
            // The latest thumb tap wins over a slower confirmation of an earlier tap.
            const latest = prev.get(id);
            const next = latest && (latest.response !== patch.response || latest.comment !== patch.comment)
              ? { ...latest, responded_by: row.responded_by } : toAnswer(row);
            return new Map(prev).set(id, next);
          });
        } catch (error) {
          if (!isPermanentTeamEventError(error as { message?: string })) throw error;
          await showStored(id, teamEventError(error as { message?: string }));
        }
      }
    } finally {
      if (saved.length) void refreshTotals(saved);
    }
  }, bump), [athleteId, bump, refreshTotals, showStored]);

  const rpeQueue = useMemo(() => new SaveQueue<RpePatch>(async (items: SaveItem<RpePatch>[]) => {
    for (const { id, patch } of items) {
      try {
        const row = await setMyTeamEventRpe(id, patch.rpe);
        if (alive.current) setRecords((prev) => {
          const latest = prev.get(id);
          return new Map(prev).set(id, latest && latest.rpe !== patch.rpe ? { ...row, rpe: latest.rpe, rpe_source: "player" } : row);
        });
      } catch (error) {
        if (!isPermanentTeamEventError(error as { message?: string })) throw error;
        await showStored(id, teamEventError(error as { message?: string }));
      }
    }
  }, bump), [bump, showStored]);

  const load = useCallback(async () => {
    if (!athleteId || !clubId || (!eventId && !(from && to))) return;
    setStatus((s) => (s === "ready" ? s : "loading"));
    try {
      let rows: TeamEvent[];
      if (eventId) {
        const one = await getMyTeamEvent(athleteId, clubId, eventId);
        rows = one ? [one] : [];
      } else {
        rows = await getMyTeamEvents(athleteId, clubId, from!, to!);
      }
      const ids = rows.map((e) => e.id);
      const [answerRows, recordRows, totalRows] = await Promise.all([
        listTeamEventResponses(ids, athleteId), listTeamEventRecords(ids, athleteId),
        getTeamEventTotals(rows.filter((e) => !e.cancelled_at).map((e) => e.id)),
      ]);
      if (!alive.current) return;
      setEvents(rows);
      // A change that is still waiting to be saved wins over what the server has.
      setAnswers((prev) => {
        const next = new Map(answerRows.map((r) => [r.event_id, toAnswer(r)]));
        for (const id of ids) if (answerQueue.state(id) === "saving" || answerQueue.state(id) === "failed") { const mine = prev.get(id); if (mine) next.set(id, mine); }
        return next;
      });
      setRecords((prev) => {
        const next = new Map(recordRows.map((r) => [r.event_id, r]));
        for (const id of ids) if (rpeQueue.state(id) === "saving" || rpeQueue.state(id) === "failed") { const mine = prev.get(id); if (mine) next.set(id, mine); }
        return next;
      });
      setTotals(new Map(totalRows.map((r) => [r.event_id, r])));
      setStatus("ready");
    } catch {
      if (alive.current) setStatus("failed");
    }
  }, [athleteId, clubId, eventId, from, to, answerQueue, rpeQueue]);
  useEffect(() => { void load(); }, [load]);

  // Warn before leaving while something is still unsaved.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (answerQueue.hasUnsaved() || rpeQueue.hasUnsaved()) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [answerQueue, rpeQueue]);

  const answer = useCallback((id: string, response: TeamEventResponseValue, comment: string | null) => {
    const text = comment?.trim() ? comment.trim() : null;
    setRejected((prev) => { if (!prev.has(id)) return prev; const next = new Map(prev); next.delete(id); return next; });
    setAnswers((prev) => new Map(prev).set(id, { response, comment: text, responded_by: athleteId }));
    void answerQueue.submit([{ id, patch: { response, comment: text } }]);
  }, [answerQueue, athleteId]);

  const rate = useCallback((id: string, rpe: number) => {
    setRejected((prev) => { if (!prev.has(id)) return prev; const next = new Map(prev); next.delete(id); return next; });
    setRecords((prev) => {
      const current = prev.get(id);
      return current ? new Map(prev).set(id, { ...current, rpe, rpe_source: "player" }) : prev;
    });
    void rpeQueue.submit([{ id, patch: { rpe } }]);
  }, [rpeQueue]);

  const failed = answerQueue.failedIds().length + rpeQueue.failedIds().length;
  const retry = useCallback(() => { void answerQueue.retry(); void rpeQueue.retry(); }, [answerQueue, rpeQueue]);
  const answerState = (id: string): SaveState | undefined => answerQueue.state(id);
  const rpeState = (id: string): SaveState | undefined => rpeQueue.state(id);

  return { status, events, answers, records, totals, rejected, answer, rate, answerState, rpeState, failed, retry, reload: load,
    hasUnsaved: () => answerQueue.hasUnsaved() || rpeQueue.hasUnsaved() };
}

function toAnswer(row: TeamEventResponse): MyAnswer {
  return { response: row.response, comment: row.comment, responded_by: row.responded_by };
}
