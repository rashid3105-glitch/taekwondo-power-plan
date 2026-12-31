import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getSportProfile, type SportProfile } from "@/config/sportProfiles";

/**
 * PREVIEW hook — resolves the sport profile for a club.
 * Falls back to taekwondo, so existing clubs behave exactly as before.
 */
// Many components on one screen ask for the same club's sport (e.g. every
// exercise card), so lookups are shared and kept for a short while.
const CACHE_MS = 60_000;
const sportCache = new Map<string, { at: number; slug: Promise<string | null> }>();

function fetchClubSport(clubId: string): Promise<string | null> {
  const hit = sportCache.get(clubId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.slug;
  const slug = (async () => {
    try {
      const { data, error } = await supabase.from("clubs" as any).select("sport").eq("id", clubId).maybeSingle();
      if (error) throw error;
      return ((data as any)?.sport ?? null) as string | null;
    } catch {
      // A failed lookup must not be remembered: the next ask tries again
      // instead of serving the taekwondo fallback for a minute.
      if (sportCache.get(clubId)?.slug === slug) sportCache.delete(clubId);
      return null;
    }
  })();
  sportCache.set(clubId, { at: Date.now(), slug });
  return slug;
}

/** Test helper: forget every remembered club sport. */
export function clearSportProfileCache() {
  sportCache.clear();
}

export function useSportProfile(clubId?: string | null) {
  const [profile, setProfile] = useState<SportProfile>(getSportProfile(null));
  const [loading, setLoading] = useState(!!clubId);

  useEffect(() => {
    let cancelled = false;
    if (!clubId) {
      setProfile(getSportProfile(null));
      setLoading(false);
      return;
    }
    setLoading(true);
    (async () => {
      const slug = await fetchClubSport(clubId);
      if (cancelled) return;
      setProfile(getSportProfile(slug));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [clubId]);

  return { profile, loading };
}
