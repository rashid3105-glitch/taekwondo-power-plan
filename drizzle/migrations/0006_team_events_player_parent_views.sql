-- Player and parent screens for team events. Purely additive: two read-only functions.

-- The players the signed-in user may open team events for: themselves (when
-- they are a player) and, for a parent, each linked child. One club per
-- player: the profile's club when the player is an active athlete there.
CREATE FUNCTION public.get_team_event_subjects()
RETURNS TABLE (user_id uuid, display_name text, avatar_url text, club_id uuid, sport text, is_self boolean, teams jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH who AS (
    SELECT auth.uid() AS uid, true AS is_self WHERE auth.uid() IS NOT NULL
    UNION
    SELECT pa.athlete_id, false FROM public.parent_athletes pa WHERE pa.parent_user_id = auth.uid()
  )
  SELECT w.uid, p.display_name, p.avatar_url, c.id, c.sport, w.is_self,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) ORDER BY t.sort_order, t.name)
      FROM public.club_team_members tm
      JOIN public.club_teams t ON t.id = tm.team_id
      WHERE tm.user_id = w.uid AND t.club_id = c.id), '[]'::jsonb)
  FROM who w
  JOIN public.profiles p ON p.user_id = w.uid
  JOIN LATERAL (
    SELECT m.club_id FROM public.club_memberships m
    WHERE m.user_id = w.uid AND m.role_in_club = 'athlete' AND m.status = 'active'
      AND public.team_event_audience_includes(m.club_id, NULL, w.uid)
    ORDER BY (m.club_id = p.club_id) DESC NULLS LAST, m.club_id
    LIMIT 1) pick ON true
  JOIN public.clubs c ON c.id = pick.club_id
  ORDER BY w.is_self DESC, p.display_name NULLS LAST, w.uid;
$$;
REVOKE ALL ON FUNCTION public.get_team_event_subjects() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team_event_subjects() TO authenticated, service_role;

-- The events meant for one player. Only the player or a linked parent.
CREATE FUNCTION public.get_my_team_events(_athlete_id uuid, _club_id uuid, _from timestamptz, _to timestamptz)
RETURNS SETOF public.team_events
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR _athlete_id IS NULL
     OR (_athlete_id <> _uid AND NOT public.is_parent_of(_uid, _athlete_id)) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT e.* FROM public.team_events e
    WHERE e.club_id = _club_id AND e.starts_at >= _from AND e.starts_at < _to
      AND public.team_event_audience_includes(e.club_id, e.team_id, _athlete_id)
    ORDER BY e.starts_at, e.id
    LIMIT 1000;
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_team_events(uuid, uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_team_events(uuid, uuid, timestamptz, timestamptz) TO authenticated, service_role;