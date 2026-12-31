import { useActiveClub } from "@/contexts/ActiveClubContext";
import { useSportProfile } from "./useSportProfile";

/**
 * Team events (trainings, matches, answers, attendance, load) are only for
 * sports whose profile has hasTeamEvents. `enabled` is false until the club
 * and its sport are known, so nothing flashes for other sports.
 */
export function useTeamEventsGate() {
  const { activeClubId, loading: clubLoading } = useActiveClub();
  const { profile, loading: sportLoading } = useSportProfile(activeClubId);
  const ready = !clubLoading && !sportLoading;
  return { clubId: activeClubId, ready, enabled: ready && !!activeClubId && profile.hasTeamEvents };
}
