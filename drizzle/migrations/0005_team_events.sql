-- Team events for one football team: events, responses and attendance records.
-- Purely additive: only new tables, functions, triggers and policies.

-- ---------------------------------------------------------------- tables
CREATE TABLE public.team_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.club_teams(id),
  kind text NOT NULL CHECK (kind IN ('training','match','other')),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  location text CHECK (location IS NULL OR char_length(location) <= 200),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 2000),
  opponent text CHECK (opponent IS NULL OR char_length(opponent) <= 120),
  home_away text CHECK (home_away IS NULL OR home_away IN ('home','away','neutral')),
  goals_for smallint CHECK (goals_for IS NULL OR goals_for BETWEEN 0 AND 99),
  goals_against smallint CHECK (goals_against IS NULL OR goals_against BETWEEN 0 AND 99),
  response_deadline timestamptz,
  series_id uuid,
  cancelled_at timestamptz,
  cancel_reason text CHECK (cancel_reason IS NULL OR char_length(cancel_reason) <= 200),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_events_time_range CHECK (ends_at > starts_at AND ends_at <= starts_at + interval '24 hours'),
  CONSTRAINT team_events_match_fields CHECK (
    kind = 'match' OR (opponent IS NULL AND home_away IS NULL AND goals_for IS NULL AND goals_against IS NULL)
  ),
  CONSTRAINT team_events_cancel_reason_needs_cancel CHECK (cancel_reason IS NULL OR cancelled_at IS NOT NULL)
);
CREATE INDEX team_events_club_starts_idx ON public.team_events (club_id, starts_at);
CREATE INDEX team_events_team_starts_idx ON public.team_events (team_id, starts_at);
CREATE INDEX team_events_series_idx ON public.team_events (series_id, starts_at) WHERE series_id IS NOT NULL;
CREATE INDEX team_events_created_by_idx ON public.team_events (created_by) WHERE created_by IS NOT NULL;

CREATE TABLE public.team_event_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.team_events(id) ON DELETE CASCADE,
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  response text NOT NULL CHECK (response IN ('yes','no','maybe')),
  comment text CHECK (comment IS NULL OR char_length(comment) <= 200),
  responded_by uuid,
  responded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_event_responses_event_user_key UNIQUE (event_id, user_id)
);
CREATE INDEX team_event_responses_user_idx ON public.team_event_responses (user_id);
CREATE INDEX team_event_responses_club_idx ON public.team_event_responses (club_id);
CREATE INDEX team_event_responses_responded_by_idx ON public.team_event_responses (responded_by) WHERE responded_by IS NOT NULL;

CREATE TABLE public.team_event_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.team_events(id) ON DELETE CASCADE,
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  status text CHECK (status IS NULL OR status IN ('present','late','absent','vacation','injured')),
  selected boolean NOT NULL DEFAULT false,
  minutes_played smallint CHECK (minutes_played IS NULL OR minutes_played BETWEEN 0 AND 200),
  rpe smallint CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  rpe_source text CHECK (rpe_source IS NULL OR rpe_source IN ('coach','player')),
  recorded_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_event_records_event_user_key UNIQUE (event_id, user_id),
  CONSTRAINT team_event_records_rpe_source_pair CHECK ((rpe IS NULL) = (rpe_source IS NULL))
);
CREATE INDEX team_event_records_user_idx ON public.team_event_records (user_id);
CREATE INDEX team_event_records_club_idx ON public.team_event_records (club_id);
CREATE INDEX team_event_records_recorded_by_idx ON public.team_event_records (recorded_by) WHERE recorded_by IS NOT NULL;

-- ---------------------------------------------------------------- grants (no anon)
REVOKE ALL ON public.team_events, public.team_event_responses, public.team_event_records FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.team_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_event_responses, public.team_event_records TO authenticated;
GRANT ALL ON public.team_events, public.team_event_responses, public.team_event_records TO service_role;

-- ---------------------------------------------------------------- helpers
-- Internal: is this user an athlete the event is meant for? Coaches and
-- parents are never part of the audience. Not callable by app users.
CREATE FUNCTION public.team_event_audience_includes(_club uuid, _team uuid, _user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
      SELECT 1 FROM public.club_memberships m
      WHERE m.user_id = _user AND m.club_id = _club AND m.role_in_club = 'athlete' AND m.status = 'active')
    AND NOT EXISTS (
      SELECT 1 FROM public.club_memberships c
      WHERE c.user_id = _user AND c.club_id = _club AND c.role_in_club IN ('coach','admin') AND c.status = 'active')
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = _user AND p.is_parent)
    AND (_team IS NULL OR EXISTS (
      SELECT 1 FROM public.club_team_members tm WHERE tm.team_id = _team AND tm.user_id = _user));
$$;
REVOKE ALL ON FUNCTION public.team_event_audience_includes(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_event_audience_includes(uuid, uuid, uuid) TO service_role;

-- Coach of the club or platform admin.
CREATE FUNCTION public.can_manage_team_events(_club uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (public.is_coach_of_club(_club) OR public.is_admin(auth.uid()));
$$;
REVOKE ALL ON FUNCTION public.can_manage_team_events(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_team_events(uuid) TO authenticated, service_role;

-- May the signed-in user read an event with this club and team?
CREATE FUNCTION public.can_view_team_event(_club uuid, _team uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.can_manage_team_events(_club)
    OR public.team_event_audience_includes(_club, _team, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.parent_athletes pa
      WHERE pa.parent_user_id = auth.uid()
        AND public.team_event_audience_includes(_club, _team, pa.athlete_id))
  );
$$;
REVOKE ALL ON FUNCTION public.can_view_team_event(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_team_event(uuid, uuid) TO authenticated, service_role;

-- ---------------------------------------------------------------- triggers
CREATE FUNCTION public.team_events_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.club_id IS DISTINCT FROM OLD.club_id THEN
      RAISE EXCEPTION 'team_event_club_immutable' USING ERRCODE = '23514';
    END IF;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  ELSE
    IF auth.uid() IS NOT NULL THEN NEW.created_by := auth.uid(); END IF;
  END IF;
  IF NEW.team_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.team_id IS DISTINCT FROM OLD.team_id) THEN
    IF NOT EXISTS (SELECT 1 FROM public.club_teams t WHERE t.id = NEW.team_id AND t.club_id = NEW.club_id) THEN
      RAISE EXCEPTION 'team_event_team_not_in_club' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER team_events_before_write BEFORE INSERT OR UPDATE ON public.team_events
  FOR EACH ROW EXECUTE FUNCTION public.team_events_before_write();

CREATE FUNCTION public.team_event_responses_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _e record;
  _actor uuid := auth.uid();
  _manager boolean;
  _answer_changed boolean;
BEGIN
  SELECT * INTO _e FROM public.team_events WHERE id = NEW.event_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'team_event_not_found' USING ERRCODE = '23503'; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.event_id IS DISTINCT FROM OLD.event_id OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    RAISE EXCEPTION 'team_event_response_key_immutable' USING ERRCODE = '23514';
  END IF;
  NEW.club_id := _e.club_id;
  _answer_changed := TG_OP = 'INSERT'
    OR NEW.response IS DISTINCT FROM OLD.response OR NEW.comment IS DISTINCT FROM OLD.comment;
  IF NOT _answer_changed THEN
    RETURN NEW; -- e.g. anonymizing responded_by
  END IF;
  IF _e.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'team_event_cancelled' USING ERRCODE = '23514';
  END IF;
  _manager := _actor IS NULL OR public.can_manage_team_events(_e.club_id);
  IF TG_OP = 'INSERT' OR NOT _manager THEN
    IF NOT public.team_event_audience_includes(_e.club_id, _e.team_id, NEW.user_id) THEN
      RAISE EXCEPTION 'team_event_not_in_audience' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NOT _manager AND now() >= COALESCE(_e.response_deadline, _e.starts_at) THEN
    RAISE EXCEPTION 'team_event_response_closed' USING ERRCODE = '23514';
  END IF;
  IF _actor IS NOT NULL THEN NEW.responded_by := _actor; END IF;
  NEW.responded_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER team_event_responses_before_write BEFORE INSERT OR UPDATE ON public.team_event_responses
  FOR EACH ROW EXECUTE FUNCTION public.team_event_responses_before_write();

CREATE FUNCTION public.team_event_records_before_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _e record;
  _actor uuid := auth.uid();
  _by_player boolean := COALESCE(current_setting('app.team_event_rpe_by_player', true), '') = '1';
BEGIN
  SELECT * INTO _e FROM public.team_events WHERE id = NEW.event_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'team_event_not_found' USING ERRCODE = '23503'; END IF;
  NEW.club_id := _e.club_id;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.event_id IS DISTINCT FROM OLD.event_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'team_event_record_key_immutable' USING ERRCODE = '23514';
    END IF;
    IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.selected = OLD.selected
       AND NEW.minutes_played IS NOT DISTINCT FROM OLD.minutes_played AND NEW.rpe IS NOT DISTINCT FROM OLD.rpe
       AND NEW.rpe_source IS NOT DISTINCT FROM OLD.rpe_source THEN
      RETURN NEW; -- e.g. anonymizing recorded_by
    END IF;
  ELSE
    IF NOT public.team_event_audience_includes(_e.club_id, _e.team_id, NEW.user_id) THEN
      RAISE EXCEPTION 'team_event_not_in_audience' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF NEW.rpe IS NULL THEN
    NEW.rpe_source := NULL;
  ELSIF TG_OP = 'INSERT' OR NEW.rpe IS DISTINCT FROM OLD.rpe OR OLD.rpe_source IS NULL THEN
    NEW.rpe_source := CASE WHEN _by_player THEN 'player' ELSE 'coach' END;
  ELSE
    NEW.rpe_source := OLD.rpe_source;
  END IF;
  IF _actor IS NOT NULL AND NOT _by_player THEN NEW.recorded_by := _actor; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER team_event_records_before_write BEFORE INSERT OR UPDATE ON public.team_event_records
  FOR EACH ROW EXECUTE FUNCTION public.team_event_records_before_write();

REVOKE ALL ON FUNCTION public.team_events_before_write() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.team_event_responses_before_write() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.team_event_records_before_write() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- row level security
ALTER TABLE public.team_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_event_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_event_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY team_events_select ON public.team_events FOR SELECT TO authenticated
  USING (public.can_view_team_event(club_id, team_id));
CREATE POLICY team_events_insert_manager ON public.team_events FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_team_events(club_id));
CREATE POLICY team_events_update_manager ON public.team_events FOR UPDATE TO authenticated
  USING (public.can_manage_team_events(club_id)) WITH CHECK (public.can_manage_team_events(club_id));
-- No DELETE policy: events are removed through delete_team_event, which
-- cancels instead of deleting when attendance has been recorded.

CREATE POLICY team_event_responses_select ON public.team_event_responses FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_parent_of(auth.uid(), user_id) OR public.can_manage_team_events(club_id));
CREATE POLICY team_event_responses_insert ON public.team_event_responses FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_parent_of(auth.uid(), user_id) OR public.can_manage_team_events(club_id));
CREATE POLICY team_event_responses_update ON public.team_event_responses FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_parent_of(auth.uid(), user_id) OR public.can_manage_team_events(club_id))
  WITH CHECK (user_id = auth.uid() OR public.is_parent_of(auth.uid(), user_id) OR public.can_manage_team_events(club_id));
CREATE POLICY team_event_responses_delete_manager ON public.team_event_responses FOR DELETE TO authenticated
  USING (public.can_manage_team_events(club_id));

CREATE POLICY team_event_records_select ON public.team_event_records FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_parent_of(auth.uid(), user_id) OR public.can_manage_team_events(club_id));
CREATE POLICY team_event_records_insert_manager ON public.team_event_records FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_team_events(club_id));
CREATE POLICY team_event_records_update_manager ON public.team_event_records FOR UPDATE TO authenticated
  USING (public.can_manage_team_events(club_id)) WITH CHECK (public.can_manage_team_events(club_id));
CREATE POLICY team_event_records_delete_manager ON public.team_event_records FOR DELETE TO authenticated
  USING (public.can_manage_team_events(club_id));

-- ---------------------------------------------------------------- functions for the app
-- Totals only: players never see who answered what.
CREATE FUNCTION public.get_team_event_response_totals(_event_ids uuid[])
RETURNS TABLE (event_id uuid, yes_count integer, no_count integer, maybe_count integer, audience_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e.id,
    (SELECT count(*) FROM public.team_event_responses r WHERE r.event_id = e.id AND r.response = 'yes')::int,
    (SELECT count(*) FROM public.team_event_responses r WHERE r.event_id = e.id AND r.response = 'no')::int,
    (SELECT count(*) FROM public.team_event_responses r WHERE r.event_id = e.id AND r.response = 'maybe')::int,
    (SELECT count(DISTINCT m.user_id) FROM public.club_memberships m
      WHERE m.club_id = e.club_id AND m.role_in_club = 'athlete' AND m.status = 'active'
        AND public.team_event_audience_includes(e.club_id, e.team_id, m.user_id))::int
  FROM public.team_events e
  WHERE e.id = ANY (_event_ids) AND public.can_view_team_event(e.club_id, e.team_id);
$$;

-- The players an event is meant for (coaches only).
CREATE FUNCTION public.get_team_event_audience(_event_id uuid)
RETURNS TABLE (user_id uuid, display_name text, avatar_url text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _e record;
BEGIN
  SELECT * INTO _e FROM public.team_events WHERE id = _event_id;
  IF NOT FOUND OR NOT public.can_manage_team_events(_e.club_id) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT m.user_id, p.display_name, p.avatar_url
    FROM public.club_memberships m
    LEFT JOIN public.profiles p ON p.user_id = m.user_id
    WHERE m.club_id = _e.club_id AND m.role_in_club = 'athlete' AND m.status = 'active'
      AND public.team_event_audience_includes(_e.club_id, _e.team_id, m.user_id)
    ORDER BY p.display_name NULLS LAST, m.user_id;
END;
$$;

-- Weekly events until an end date. The local clock time is kept across
-- daylight saving changes.
CREATE FUNCTION public.create_team_event_series(
  _club_id uuid, _team_id uuid, _kind text, _title text,
  _first_date date, _start_time time, _duration_minutes integer, _until date,
  _time_zone text DEFAULT 'Europe/Copenhagen',
  _location text DEFAULT NULL, _notes text DEFAULT NULL,
  _response_deadline_hours integer DEFAULT NULL)
RETURNS SETOF public.team_events
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _series uuid := gen_random_uuid();
  _d date := _first_date;
  _n integer := 0;
  _start timestamptz;
BEGIN
  IF NOT public.can_manage_team_events(_club_id) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF _first_date IS NULL OR _until IS NULL OR _start_time IS NULL OR _until < _first_date THEN
    RAISE EXCEPTION 'team_event_series_invalid_dates' USING ERRCODE = '22023';
  END IF;
  IF _duration_minutes IS NULL OR _duration_minutes < 1 OR _duration_minutes > 1440 THEN
    RAISE EXCEPTION 'team_event_series_invalid_duration' USING ERRCODE = '22023';
  END IF;
  IF _response_deadline_hours IS NOT NULL AND (_response_deadline_hours < 0 OR _response_deadline_hours > 720) THEN
    RAISE EXCEPTION 'team_event_series_invalid_deadline' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = _time_zone) THEN
    RAISE EXCEPTION 'team_event_series_invalid_time_zone' USING ERRCODE = '22023';
  END IF;
  IF ((_until - _first_date) / 7) + 1 > 60 THEN
    RAISE EXCEPTION 'team_event_series_too_long' USING ERRCODE = '22023';
  END IF;
  WHILE _d <= _until LOOP
    _start := (_d + _start_time) AT TIME ZONE _time_zone;
    RETURN QUERY
      INSERT INTO public.team_events
        (club_id, team_id, kind, title, starts_at, ends_at, location, notes, response_deadline, series_id, created_by)
      VALUES (_club_id, _team_id, _kind, _title, _start,
        ((_d + _start_time) + make_interval(mins => _duration_minutes)) AT TIME ZONE _time_zone,
        _location, _notes,
        CASE WHEN _response_deadline_hours IS NULL THEN NULL
             ELSE _start - make_interval(hours => _response_deadline_hours) END,
        _series, auth.uid())
      RETURNING *;
    _n := _n + 1;
    _d := _d + 7;
  END LOOP;
  RETURN;
END;
$$;

-- Cancel one event, or this and all following events of its series.
CREATE FUNCTION public.cancel_team_event(_event_id uuid, _scope text DEFAULT 'this', _reason text DEFAULT NULL)
RETURNS TABLE (cancelled_count integer, deleted_count integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _e record; _c integer;
BEGIN
  IF _scope NOT IN ('this','following') THEN RAISE EXCEPTION 'team_event_invalid_scope' USING ERRCODE = '22023'; END IF;
  SELECT * INTO _e FROM public.team_events WHERE id = _event_id;
  IF NOT FOUND OR NOT public.can_manage_team_events(_e.club_id) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  UPDATE public.team_events t
     SET cancelled_at = now(), cancel_reason = NULLIF(btrim(_reason), '')
   WHERE t.cancelled_at IS NULL AND t.club_id = _e.club_id
     AND (t.id = _e.id OR (_scope = 'following' AND _e.series_id IS NOT NULL
          AND t.series_id = _e.series_id AND t.starts_at >= _e.starts_at));
  GET DIAGNOSTICS _c = ROW_COUNT;
  RETURN QUERY SELECT _c, 0;
END;
$$;

-- Delete one event, or this and all following events of its series. Events
-- that already have attendance records are cancelled instead, never deleted.
CREATE FUNCTION public.delete_team_event(_event_id uuid, _scope text DEFAULT 'this', _reason text DEFAULT NULL)
RETURNS TABLE (cancelled_count integer, deleted_count integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _e record; _c integer; _d integer; _keep uuid[]; _remove uuid[];
BEGIN
  IF _scope NOT IN ('this','following') THEN RAISE EXCEPTION 'team_event_invalid_scope' USING ERRCODE = '22023'; END IF;
  SELECT * INTO _e FROM public.team_events WHERE id = _event_id;
  IF NOT FOUND OR NOT public.can_manage_team_events(_e.club_id) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  SELECT COALESCE(array_agg(x.id) FILTER (WHERE x.has_records), '{}'),
         COALESCE(array_agg(x.id) FILTER (WHERE NOT x.has_records), '{}')
    INTO _keep, _remove
  FROM (
    SELECT t.id, EXISTS (SELECT 1 FROM public.team_event_records r WHERE r.event_id = t.id) AS has_records
    FROM public.team_events t
    WHERE t.club_id = _e.club_id
      AND (t.id = _e.id OR (_scope = 'following' AND _e.series_id IS NOT NULL
           AND t.series_id = _e.series_id AND t.starts_at >= _e.starts_at))
  ) x;
  UPDATE public.team_events t
     SET cancelled_at = now(), cancel_reason = NULLIF(btrim(_reason), '')
   WHERE t.id = ANY (_keep) AND t.cancelled_at IS NULL;
  GET DIAGNOSTICS _c = ROW_COUNT;
  DELETE FROM public.team_events t WHERE t.id = ANY (_remove);
  GET DIAGNOSTICS _d = ROW_COUNT;
  RETURN QUERY SELECT _c, _d;
END;
$$;

-- A player sets their own RPE: after the start, only when marked present or late.
CREATE FUNCTION public.set_my_team_event_rpe(_event_id uuid, _rpe integer)
RETURNS public.team_event_records
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _e record; _r record; _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF _rpe IS NULL OR _rpe < 1 OR _rpe > 10 THEN RAISE EXCEPTION 'team_event_invalid_rpe' USING ERRCODE = '22023'; END IF;
  SELECT * INTO _e FROM public.team_events WHERE id = _event_id;
  SELECT * INTO _r FROM public.team_event_records WHERE event_id = _event_id AND user_id = _uid;
  IF _e.id IS NULL OR _r.id IS NULL OR _r.status IS NULL OR _r.status NOT IN ('present','late') THEN
    RAISE EXCEPTION 'team_event_rpe_not_allowed' USING ERRCODE = '42501';
  END IF;
  IF _e.cancelled_at IS NOT NULL OR now() < _e.starts_at THEN
    RAISE EXCEPTION 'team_event_rpe_not_open' USING ERRCODE = '42501';
  END IF;
  PERFORM set_config('app.team_event_rpe_by_player', '1', true);
  UPDATE public.team_event_records SET rpe = _rpe, rpe_source = 'player' WHERE id = _r.id RETURNING * INTO _r;
  PERFORM set_config('app.team_event_rpe_by_player', '', true);
  RETURN _r;
END;
$$;

-- Internal: raw load rows. load = rpe x minutes; minutes = minutes played in a
-- match when recorded, otherwise the length of the event. No score or label.
CREATE FUNCTION public.team_load_rows(_club_id uuid, _team_id uuid, _user_id uuid, _from timestamptz, _to timestamptz)
RETURNS TABLE (user_id uuid, event_id uuid, team_id uuid, kind text, starts_at timestamptz, ends_at timestamptz,
               status text, rpe integer, rpe_source text, minutes integer, load integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.user_id, e.id, e.team_id, e.kind, e.starts_at, e.ends_at, r.status, r.rpe::int, r.rpe_source,
         x.minutes,
         CASE WHEN r.rpe IS NOT NULL AND r.status IN ('present','late') THEN r.rpe::int * x.minutes END
  FROM public.team_event_records r
  JOIN public.team_events e ON e.id = r.event_id
  CROSS JOIN LATERAL (SELECT CASE
      WHEN e.kind = 'match' AND r.minutes_played IS NOT NULL THEN r.minutes_played::int
      ELSE round(extract(epoch FROM (e.ends_at - e.starts_at)) / 60)::int END AS minutes) x
  WHERE e.club_id = _club_id AND e.cancelled_at IS NULL
    AND e.starts_at >= _from AND e.starts_at < _to
    AND (_user_id IS NULL OR r.user_id = _user_id)
    AND (_team_id IS NULL OR (
          (e.team_id IS NULL OR e.team_id = _team_id)
          AND EXISTS (SELECT 1 FROM public.club_team_members tm WHERE tm.team_id = _team_id AND tm.user_id = r.user_id)))
  ORDER BY e.starts_at, r.user_id;
$$;
REVOKE ALL ON FUNCTION public.team_load_rows(uuid, uuid, uuid, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_load_rows(uuid, uuid, uuid, timestamptz, timestamptz) TO service_role;

-- Coaches: load per player and event for a club, or for one team's players.
CREATE FUNCTION public.get_team_load(_club_id uuid, _team_id uuid, _from timestamptz, _to timestamptz)
RETURNS TABLE (user_id uuid, event_id uuid, team_id uuid, kind text, starts_at timestamptz, ends_at timestamptz,
               status text, rpe integer, rpe_source text, minutes integer, load integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_manage_team_events(_club_id) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF _team_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.club_teams t WHERE t.id = _team_id AND t.club_id = _club_id) THEN
    RAISE EXCEPTION 'team_event_team_not_in_club' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY SELECT * FROM public.team_load_rows(_club_id, _team_id, NULL, _from, _to);
END;
$$;

-- The player's own load (or a linked parent for their child).
CREATE FUNCTION public.get_my_team_load(_from timestamptz, _to timestamptz, _athlete_id uuid DEFAULT NULL)
RETURNS TABLE (user_id uuid, event_id uuid, team_id uuid, kind text, starts_at timestamptz, ends_at timestamptz,
               status text, rpe integer, rpe_source text, minutes integer, load integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _target uuid := COALESCE(_athlete_id, auth.uid());
BEGIN
  IF _uid IS NULL OR (_target <> _uid AND NOT public.is_parent_of(_uid, _target)) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT l.* FROM (SELECT DISTINCT r.club_id FROM public.team_event_records r WHERE r.user_id = _target) c
    CROSS JOIN LATERAL public.team_load_rows(c.club_id, NULL, _target, _from, _to) l
    ORDER BY l.starts_at;
END;
$$;

REVOKE ALL ON FUNCTION public.get_team_event_response_totals(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team_event_response_totals(uuid[]) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_team_event_audience(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team_event_audience(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.create_team_event_series(uuid, uuid, text, text, date, time, integer, date, text, text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_team_event_series(uuid, uuid, text, text, date, time, integer, date, text, text, text, integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.cancel_team_event(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_team_event(uuid, text, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.delete_team_event(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_team_event(uuid, text, text) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.set_my_team_event_rpe(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_my_team_event_rpe(uuid, integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_team_load(uuid, uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_team_load(uuid, uuid, timestamptz, timestamptz) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_my_team_load(timestamptz, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_team_load(timestamptz, timestamptz, uuid) TO authenticated, service_role;
