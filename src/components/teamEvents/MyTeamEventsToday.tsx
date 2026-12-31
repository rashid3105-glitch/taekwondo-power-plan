import { useTeamEventsGate } from "@/hooks/useTeamEventsGate";
import { useTeamEventsSubject } from "@/hooks/useTeamEventsSubject";
import { MyTeamEventsCard } from "./MyTeamEventsCard";

/**
 * The player's Today screen: next trainings and matches. Renders nothing, and
 * asks the server nothing, for clubs whose sport has no team events.
 */
export function MyTeamEventsToday() {
  const { enabled } = useTeamEventsGate();
  const { subject } = useTeamEventsSubject(false, null, enabled);
  if (!enabled || !subject) return null;
  return <MyTeamEventsCard subject={subject} />;
}
