import { useCallback, useEffect, useMemo, useState } from "react";
import { getSportProfile } from "@/config/sportProfiles";
import { listTeamEventSubjects, type TeamEventSubject } from "@/lib/teamEventsApi";
import { pickSubject } from "@/lib/teamEventsUi";

/** Only players whose club's sport has team events (football). */
export function subjectsWithTeamEvents(subjects: TeamEventSubject[]): TeamEventSubject[] {
  return subjects.filter((s) => getSportProfile(s.sport).hasTeamEvents);
}

/**
 * Who the player and parent screens for team events are about. `subject` is
 * null when the signed-in user has no player to show (other sports, coaches,
 * a parent without a linked football player).
 */
export function useTeamEventsSubject(parentView: boolean, childId?: string | null, enabled = true) {
  const [subjects, setSubjects] = useState<TeamEventSubject[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(enabled ? "loading" : "ready");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) { setSubjects([]); setStatus("ready"); return; }
    let stale = false;
    setStatus("loading");
    listTeamEventSubjects()
      .then((rows) => { if (!stale) { setSubjects(subjectsWithTeamEvents(rows)); setStatus("ready"); } })
      .catch(() => { if (!stale) setStatus("failed"); });
    return () => { stale = true; };
  }, [enabled, attempt]);

  const children = useMemo(() => subjects.filter((s) => !s.is_self), [subjects]);
  const subject = useMemo(() => pickSubject(subjects, parentView, childId), [subjects, parentView, childId]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { status, subject, children, subjects, retry };
}
