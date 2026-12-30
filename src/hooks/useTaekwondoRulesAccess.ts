import { useActiveClub } from "@/contexts/ActiveClubContext";
import { useMySportProfile } from "./useMySportProfile";
import { rulesAccess, type RulesAccess } from "@/lib/taekwondoRulesAccess";

/** "loading" until both the active club and its sport are known. */
export function useTaekwondoRulesAccess(): RulesAccess {
  const { loading: clubLoading } = useActiveClub();
  const { profile, loading: sportLoading } = useMySportProfile();
  return rulesAccess(profile.slug, clubLoading || sportLoading);
}
