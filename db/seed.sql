-- Example data for drafts: one football club (FC Pitch) with a coach, two teams,
-- 18 players and eight weeks of trainings and matches around today's date.
-- Every person, club and opponent here is invented. Dates are relative to the day the file is applied.
-- Login for the example coach: coach@fcpitch.example.com / Showcase-2027 (throwaway, drafts only).

INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new) VALUES
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'coach@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-01 08:00:00+00', '2026-01-01 08:00:00+00', '2026-01-01 08:00:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000011', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'anna@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:00:00+00', '2026-01-02 08:00:00+00', '2026-01-02 08:00:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000012', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bo@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:01:00+00', '2026-01-02 08:01:00+00', '2026-01-02 08:01:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000013', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'carl@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:02:00+00', '2026-01-02 08:02:00+00', '2026-01-02 08:02:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000014', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dina@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:03:00+00', '2026-01-02 08:03:00+00', '2026-01-02 08:03:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000015', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'felix@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:04:00+00', '2026-01-02 08:04:00+00', '2026-01-02 08:04:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000016', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'gustav@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:05:00+00', '2026-01-02 08:05:00+00', '2026-01-02 08:05:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000017', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hugo@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:06:00+00', '2026-01-02 08:06:00+00', '2026-01-02 08:06:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000018', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ida@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:07:00+00', '2026-01-02 08:07:00+00', '2026-01-02 08:07:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000019', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'jonas@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:08:00+00', '2026-01-02 08:08:00+00', '2026-01-02 08:08:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000020', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'karla@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:09:00+00', '2026-01-02 08:09:00+00', '2026-01-02 08:09:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000021', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'liam@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:10:00+00', '2026-01-02 08:10:00+00', '2026-01-02 08:10:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000022', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'malthe@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:11:00+00', '2026-01-02 08:11:00+00', '2026-01-02 08:11:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000023', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nora@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:12:00+00', '2026-01-02 08:12:00+00', '2026-01-02 08:12:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000024', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'emil@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:13:00+00', '2026-01-02 08:13:00+00', '2026-01-02 08:13:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000025', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'oskar@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:14:00+00', '2026-01-02 08:14:00+00', '2026-01-02 08:14:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000026', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'petra@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:15:00+00', '2026-01-02 08:15:00+00', '2026-01-02 08:15:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000027', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rasmus@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:16:00+00', '2026-01-02 08:16:00+00', '2026-01-02 08:16:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', ''),
  ('a0000000-0000-4000-8000-000000000028', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'sofie@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-02 08:17:00+00', '2026-01-02 08:17:00+00', '2026-01-02 08:17:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', '');

-- Example parent (Maria Holm) with two children on different teams: Anna (U15) and Emil (U13).
-- Login: parent@fcpitch.example.com / Showcase-2027 (throwaway, drafts only).
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, confirmation_token, recovery_token, email_change, email_change_token_new) VALUES
  ('a0000000-0000-4000-8000-000000000041', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'parent@fcpitch.example.com', extensions.crypt('Showcase-2027', extensions.gen_salt('bf')), '2026-01-03 08:00:00+00', '2026-01-03 08:00:00+00', '2026-01-03 08:00:00+00', '{"provider":"email","providers":["email"]}', '{}', '', '', '', '');

INSERT INTO auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at)
SELECT gen_random_uuid(), u.id, 'email', u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email), u.created_at, u.created_at
FROM auth.users u WHERE u.email LIKE '%@fcpitch.example.com';

INSERT INTO public.clubs (id, name, slug, sport, max_athletes, license_active, created_at) VALUES
  ('c0000000-0000-4000-8000-000000000001', 'FC Pitch', 'fc-pitch', 'football', 30, true, '2026-01-01 08:00:00+00');

-- Guardian consent for the example players (all under 18), stored before the profiles so each player starts with it.
INSERT INTO public.consent_records (athlete_id, consent_type, status, granted_by_email, granted_by_relation, policy_version, granted_at, club_id)
SELECT u.id, 'health_data_processing', 'granted', 'guardian.' || split_part(u.email, '@', 1) || '@fcpitch.example.com', 'parent', '2026-06-13', now() - interval '60 days', 'c0000000-0000-4000-8000-000000000001'
FROM auth.users u WHERE u.email LIKE '%@fcpitch.example.com' AND u.email NOT IN ('coach@fcpitch.example.com', 'parent@fcpitch.example.com');

-- The stored level and position values are the app's own (football levels and positions).
INSERT INTO public.profiles (user_id, display_name, role, roles, belt_level, discipline, is_approved, onboarding_completed, club_id, created_at, birth_date, age) VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Coach Kim', 'coach', ARRAY['athlete','coach'], 'Elite', 'sparring', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-01 08:00:00+00', NULL, NULL),
  ('a0000000-0000-4000-8000-000000000011', 'Anna Holm', 'athlete', ARRAY['athlete'], 'Talent', 'midfielder', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:00:00+00', (current_date - interval '14 years' - interval '303 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000012', 'Bo Winther', 'athlete', ARRAY['athlete'], 'Øvet', 'defender', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:01:00+00', (current_date - interval '14 years' - interval '56 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000013', 'Carl Dalgaard', 'athlete', ARRAY['athlete'], 'Talent', 'forward', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:02:00+00', (current_date - interval '14 years' - interval '109 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000014', 'Dina Krogh', 'athlete', ARRAY['athlete'], 'Øvet', 'goalkeeper', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:03:00+00', (current_date - interval '14 years' - interval '162 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000015', 'Felix Brandt', 'athlete', ARRAY['athlete'], 'Bredde', 'defender', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:04:00+00', (current_date - interval '14 years' - interval '215 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000016', 'Gustav Lind', 'athlete', ARRAY['athlete'], 'Øvet', 'midfielder', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:05:00+00', (current_date - interval '14 years' - interval '268 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000017', 'Hugo Skov', 'athlete', ARRAY['athlete'], 'Øvet', 'forward', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:06:00+00', (current_date - interval '14 years' - interval '21 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000018', 'Ida Friis', 'athlete', ARRAY['athlete'], 'Talent', 'defender', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:07:00+00', (current_date - interval '14 years' - interval '74 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000019', 'Jonas Bech', 'athlete', ARRAY['athlete'], 'Bredde', 'midfielder', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:08:00+00', (current_date - interval '14 years' - interval '127 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000020', 'Karla Juhl', 'athlete', ARRAY['athlete'], 'Øvet', 'defender', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:09:00+00', (current_date - interval '14 years' - interval '180 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000021', 'Liam Vester', 'athlete', ARRAY['athlete'], 'Elite', 'midfielder', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:10:00+00', (current_date - interval '14 years' - interval '233 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000022', 'Malthe Ravn', 'athlete', ARRAY['athlete'], 'Bredde', 'forward', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:11:00+00', (current_date - interval '14 years' - interval '286 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000023', 'Nora Kjær', 'athlete', ARRAY['athlete'], 'Bredde', 'goalkeeper', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:12:00+00', (current_date - interval '14 years' - interval '39 days')::date, 14),
  ('a0000000-0000-4000-8000-000000000024', 'Emil Thygesen', 'athlete', ARRAY['athlete'], 'Begynder', 'midfielder', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:13:00+00', (current_date - interval '12 years' - interval '92 days')::date, 12),
  ('a0000000-0000-4000-8000-000000000025', 'Oskar Damm', 'athlete', ARRAY['athlete'], 'Begynder', 'defender', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:14:00+00', (current_date - interval '12 years' - interval '145 days')::date, 12),
  ('a0000000-0000-4000-8000-000000000026', 'Petra Lund', 'athlete', ARRAY['athlete'], 'Bredde', 'forward', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:15:00+00', (current_date - interval '12 years' - interval '198 days')::date, 12),
  ('a0000000-0000-4000-8000-000000000027', 'Rasmus Hald', 'athlete', ARRAY['athlete'], 'Begynder', 'goalkeeper', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:16:00+00', (current_date - interval '12 years' - interval '251 days')::date, 12),
  ('a0000000-0000-4000-8000-000000000028', 'Sofie Agger', 'athlete', ARRAY['athlete'], 'Bredde', 'midfielder', true, true, 'c0000000-0000-4000-8000-000000000001', '2026-01-02 08:17:00+00', (current_date - interval '12 years' - interval '304 days')::date, 12);

INSERT INTO public.user_roles (user_id, role) VALUES ('a0000000-0000-4000-8000-000000000001', 'coach');

INSERT INTO public.club_memberships (user_id, club_id, role_in_club, status)
SELECT p.user_id, p.club_id, 'athlete', 'active' FROM public.profiles p WHERE p.club_id = 'c0000000-0000-4000-8000-000000000001'
ON CONFLICT DO NOTHING;

INSERT INTO public.club_memberships (user_id, club_id, role_in_club, status) VALUES ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'coach', 'active');

INSERT INTO public.coach_athletes (coach_id, athlete_id, club_id)
SELECT 'a0000000-0000-4000-8000-000000000001', p.user_id, p.club_id FROM public.profiles p WHERE p.club_id = 'c0000000-0000-4000-8000-000000000001' AND p.user_id <> 'a0000000-0000-4000-8000-000000000001';

INSERT INTO public.club_teams (id, club_id, name, sort_order, created_by) VALUES
  ('c0000000-0000-4000-8000-000000000015', 'c0000000-0000-4000-8000-000000000001', 'U15', 0, 'a0000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-000000000013', 'c0000000-0000-4000-8000-000000000001', 'U13', 1, 'a0000000-0000-4000-8000-000000000001');

INSERT INTO public.club_team_members (team_id, user_id) VALUES
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000011'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000012'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000013'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000014'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000015'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000016'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000017'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000018'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000019'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000020'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000021'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000022'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000023'),
  ('c0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000024'),
  ('c0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000025'),
  ('c0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000026'),
  ('c0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000027'),
  ('c0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000028');

-- U15: two weekly training series, one on today's weekday, so the coach has a training today, and one two or three days later (never on match day).
INSERT INTO public.team_events (id, club_id, team_id, kind, title, starts_at, ends_at, location, response_deadline, series_id, cancelled_at, cancel_reason, created_by)
SELECT md5('fcpitch-a-' || v.off)::uuid, 'c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000015', 'training', 'Træning',
  ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '17:30') at time zone 'Europe/Copenhagen', ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '19:00') at time zone 'Europe/Copenhagen', 'Kunstgræsbanen',
  (((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '17:30') at time zone 'Europe/Copenhagen') - interval '24 hours', md5('fcpitch-series-a')::uuid, NULL, NULL, 'a0000000-0000-4000-8000-000000000001'
FROM (VALUES (-28 + 0), (-21 + 0), (-14 + 0), (-7 + 0), (0 + 0), (7 + 0), (14 + 0), (21 + 0)) AS v(off);

INSERT INTO public.team_events (id, club_id, team_id, kind, title, starts_at, ends_at, location, response_deadline, series_id, cancelled_at, cancel_reason, created_by)
SELECT md5('fcpitch-b-' || v.off)::uuid, 'c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000015', 'training', 'Træning',
  ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '17:30') at time zone 'Europe/Copenhagen', ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '19:00') at time zone 'Europe/Copenhagen', 'Kunstgræsbanen',
  (((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '17:30') at time zone 'Europe/Copenhagen') - interval '24 hours', md5('fcpitch-series-b')::uuid, CASE WHEN v.off = 7 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END) THEN now() END, CASE WHEN v.off = 7 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END) THEN 'Banen er lukket på grund af frost' END, 'a0000000-0000-4000-8000-000000000001'
FROM (VALUES (-28 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END)), (-21 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END)), (-14 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END)), (-7 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END)), (0 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END)), (7 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END)), (14 + (CASE WHEN extract(isodow FROM ((now() at time zone 'Europe/Copenhagen')::date) + 3) = 6 THEN 2 ELSE 3 END))) AS v(off);

-- U13: one weekly training series.
INSERT INTO public.team_events (id, club_id, team_id, kind, title, starts_at, ends_at, location, response_deadline, series_id, cancelled_at, cancel_reason, created_by)
SELECT md5('fcpitch-c-' || v.off)::uuid, 'c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000013', 'training', 'Træning',
  ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '16:30') at time zone 'Europe/Copenhagen', ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '17:45') at time zone 'Europe/Copenhagen', 'Bane 3',
  (((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '16:30') at time zone 'Europe/Copenhagen') - interval '24 hours', md5('fcpitch-series-c')::uuid, NULL, NULL, 'a0000000-0000-4000-8000-000000000001'
FROM (VALUES (-27 + 0), (-20 + 0), (-13 + 0), (-6 + 0), (1 + 0), (8 + 0), (15 + 0)) AS v(off);

-- U15: a match every Saturday; matches that are already played have a result.
INSERT INTO public.team_events (id, club_id, team_id, kind, title, starts_at, ends_at, location, opponent, home_away, goals_for, goals_against, response_deadline, created_by)
SELECT md5('fcpitch-match-' || v.w)::uuid, 'c0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000015', 'match', 'Kamp',
  (((date_trunc('week', now() at time zone 'Europe/Copenhagen')::date + 5) + v.w * 7) + time '11:00') at time zone 'Europe/Copenhagen', (((date_trunc('week', now() at time zone 'Europe/Copenhagen')::date + 5) + v.w * 7) + time '12:30') at time zone 'Europe/Copenhagen',
  CASE WHEN v.ha = 'home' THEN 'Pitch Park, bane 1' ELSE v.op || ', hjemmebane' END, v.op, v.ha,
  CASE WHEN ((((date_trunc('week', now() at time zone 'Europe/Copenhagen')::date + 5) + v.w * 7) + time '12:30') at time zone 'Europe/Copenhagen') < now() THEN v.gf END, CASE WHEN ((((date_trunc('week', now() at time zone 'Europe/Copenhagen')::date + 5) + v.w * 7) + time '12:30') at time zone 'Europe/Copenhagen') < now() THEN v.ga END,
  ((((date_trunc('week', now() at time zone 'Europe/Copenhagen')::date + 5) + v.w * 7) + time '11:00') at time zone 'Europe/Copenhagen') - interval '48 hours', 'a0000000-0000-4000-8000-000000000001'
FROM (VALUES (-4, 'Nordby IF', 'home', 2, 1), (-3, 'Søvang Boldklub', 'away', 0, 0), (-2, 'Engholm FC', 'home', 3, 2), (-1, 'Havnebyen IF', 'away', 1, 4), (0, 'Lindeskov BK', 'home', 2, 0), (1, 'Strandmarken IF', 'away', 1, 1), (2, 'Nordby IF', 'away', 0, 2)) AS v(w, op, ha, gf, ga);

-- Events for the whole club (no team).
INSERT INTO public.team_events (id, club_id, team_id, kind, title, starts_at, ends_at, location, notes, created_by)
SELECT md5('fcpitch-club-' || v.off)::uuid, 'c0000000-0000-4000-8000-000000000001', NULL, 'other', v.title,
  ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '10:00') at time zone 'Europe/Copenhagen' + v.shift, ((((now() at time zone 'Europe/Copenhagen')::date) + v.off) + time '10:00') at time zone 'Europe/Copenhagen' + v.shift + v.len, 'Klubhuset', v.notes, 'a0000000-0000-4000-8000-000000000001'
FROM (VALUES (-10, 'Klubdag', interval '0 hours', interval '3 hours', 'Fælles træning, turnering på tværs af holdene og grill bagefter.'),
             (6, 'Sæsonstart og holdfoto', interval '8 hours', interval '90 minutes', 'Husk klubtrøjen. Forældre er velkomne.')) AS v(off, title, shift, len, notes);

-- Answers: almost everyone has answered past events, fewer the further ahead an event is.
INSERT INTO public.team_event_responses (event_id, club_id, user_id, response, comment, responded_by)
SELECT x.event_id, x.club_id, x.user_id, x.response,
  CASE WHEN x.response = 'no' AND x.c < 45 THEN (ARRAY['På ferie', 'Familiefødselsdag', 'Skolearrangement'])[1 + x.c % 3]
       WHEN x.response = 'maybe' AND x.c < 60 THEN (ARRAY['Kommer måske lidt senere', 'Afventer kørsel'])[1 + x.c % 2] END,
  x.user_id
FROM (
  SELECT e.id AS event_id, e.club_id, m.user_id, ((('x'||substr(md5(e.id::text||m.user_id::text||'c'),1,6))::bit(24)::int) % 100) AS c,
    CASE WHEN e.starts_at < now() THEN CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 74 THEN 'yes' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 86 THEN 'no' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 92 THEN 'maybe' END
         WHEN e.starts_at < now() + interval '5 days' THEN CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 62 THEN 'yes' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 74 THEN 'no' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 82 THEN 'maybe' END
         ELSE CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 30 THEN 'yes' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 38 THEN 'no' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'r'),1,6))::bit(24)::int) % 100) < 43 THEN 'maybe' END END AS response
  FROM public.team_events e
JOIN public.club_memberships m ON m.club_id = e.club_id AND m.role_in_club = 'athlete' AND m.status = 'active' AND m.user_id <> 'a0000000-0000-4000-8000-000000000001'
WHERE e.club_id = 'c0000000-0000-4000-8000-000000000001' AND e.cancelled_at IS NULL
  AND (e.team_id IS NULL OR EXISTS (SELECT 1 FROM public.club_team_members tm WHERE tm.team_id = e.team_id AND tm.user_id = m.user_id))
) x WHERE x.response IS NOT NULL;

-- Attendance, minutes and effort ratings for events that are over. A few ratings are left out on purpose.
INSERT INTO public.team_event_records (event_id, club_id, user_id, status, selected, minutes_played, rpe, recorded_by)
SELECT x.event_id, x.club_id, x.user_id, x.status, x.is_match = 1 AND x.status IN ('present','late'),
  CASE WHEN x.is_match = 1 AND x.status IN ('present','late') THEN CASE WHEN x.q < 58 THEN 90 WHEN x.q < 80 THEN 60 ELSE 30 END END,
  CASE WHEN x.status IN ('present','late') AND x.s >= 10 THEN LEAST(9, 3 + x.q % 6 + x.is_match) END, 'a0000000-0000-4000-8000-000000000001'
FROM (
  SELECT e.id AS event_id, e.club_id, m.user_id, (e.kind = 'match')::int AS is_match, ((('x'||substr(md5(e.id::text||m.user_id::text||'q'),1,6))::bit(24)::int) % 100) AS q, ((('x'||substr(md5(e.id::text||m.user_id::text||'s'),1,6))::bit(24)::int) % 100) AS s,
    CASE WHEN m.user_id = 'a0000000-0000-4000-8000-000000000017' AND e.starts_at > now() - interval '12 days' THEN 'injured'
         WHEN r.response = 'yes' THEN CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'a'),1,6))::bit(24)::int) % 100) < 88 THEN 'present' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'a'),1,6))::bit(24)::int) % 100) < 95 THEN 'late' ELSE 'absent' END
         WHEN r.response = 'no' THEN CASE WHEN r.comment = 'På ferie' THEN 'vacation' ELSE 'absent' END
         ELSE CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'a'),1,6))::bit(24)::int) % 100) < 50 THEN 'present' ELSE 'absent' END END AS status
  FROM public.team_events e
  JOIN public.club_memberships m ON m.club_id = e.club_id AND m.role_in_club = 'athlete' AND m.status = 'active' AND m.user_id <> 'a0000000-0000-4000-8000-000000000001'
  LEFT JOIN public.team_event_responses r ON r.event_id = e.id AND r.user_id = m.user_id
  WHERE e.club_id = 'c0000000-0000-4000-8000-000000000001' AND e.cancelled_at IS NULL AND e.ends_at < now()
    AND (e.team_id IS NULL OR EXISTS (SELECT 1 FROM public.club_team_members tm WHERE tm.team_id = e.team_id AND tm.user_id = m.user_id))
) x WHERE NOT (x.status IN ('present','late') AND x.s >= 10 AND x.s < 45);

-- Ratings the players gave themselves: the flag makes the database mark them as coming from the player.
SELECT set_config('app.team_event_rpe_by_player', '1', false);
INSERT INTO public.team_event_records (event_id, club_id, user_id, status, selected, minutes_played, rpe, recorded_by)
SELECT x.event_id, x.club_id, x.user_id, x.status, x.is_match = 1 AND x.status IN ('present','late'),
  CASE WHEN x.is_match = 1 AND x.status IN ('present','late') THEN CASE WHEN x.q < 58 THEN 90 WHEN x.q < 80 THEN 60 ELSE 30 END END,
  LEAST(9, 3 + x.q % 6 + x.is_match), 'a0000000-0000-4000-8000-000000000001'
FROM (
  SELECT e.id AS event_id, e.club_id, m.user_id, (e.kind = 'match')::int AS is_match, ((('x'||substr(md5(e.id::text||m.user_id::text||'q'),1,6))::bit(24)::int) % 100) AS q, ((('x'||substr(md5(e.id::text||m.user_id::text||'s'),1,6))::bit(24)::int) % 100) AS s,
    CASE WHEN m.user_id = 'a0000000-0000-4000-8000-000000000017' AND e.starts_at > now() - interval '12 days' THEN 'injured'
         WHEN r.response = 'yes' THEN CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'a'),1,6))::bit(24)::int) % 100) < 88 THEN 'present' WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'a'),1,6))::bit(24)::int) % 100) < 95 THEN 'late' ELSE 'absent' END
         WHEN r.response = 'no' THEN CASE WHEN r.comment = 'På ferie' THEN 'vacation' ELSE 'absent' END
         ELSE CASE WHEN ((('x'||substr(md5(e.id::text||m.user_id::text||'a'),1,6))::bit(24)::int) % 100) < 50 THEN 'present' ELSE 'absent' END END AS status
  FROM public.team_events e
  JOIN public.club_memberships m ON m.club_id = e.club_id AND m.role_in_club = 'athlete' AND m.status = 'active' AND m.user_id <> 'a0000000-0000-4000-8000-000000000001'
  LEFT JOIN public.team_event_responses r ON r.event_id = e.id AND r.user_id = m.user_id
  WHERE e.club_id = 'c0000000-0000-4000-8000-000000000001' AND e.cancelled_at IS NULL AND e.ends_at < now()
    AND (e.team_id IS NULL OR EXISTS (SELECT 1 FROM public.club_team_members tm WHERE tm.team_id = e.team_id AND tm.user_id = m.user_id))
) x WHERE x.status IN ('present','late') AND x.s >= 10 AND x.s < 45;

SELECT set_config('app.team_event_rpe_by_player', '', false);

-- ---------------------------------------------------------------------------
-- Showcase extras: birth dates with guardian consent, a training plan, check-ins and diary.
INSERT INTO public.training_plans (user_id, name, plan_data, is_active, club_id, created_at)
SELECT p.user_id, 'In-season strength and speed · 6', '{"planName": "In-season strength and speed · 6", "weeks": 6, "weeklySchedule": [{"dayOfWeek": "Monday", "type": "tkd", "label": "Team training · passing and first touch", "sessions": [{"type": "tkd", "label": "Team training · passing and first touch", "focus": "Team training · passing and first touch", "exercises": []}]}, {"dayOfWeek": "Tuesday", "type": "gym", "label": "Strength · lower body", "sessions": [{"type": "gym", "label": "Strength · lower body", "focus": "Lower body strength and jumps", "exercises": [{"name": "Low Pogo Jumps", "sets": 2, "reps": "10 m", "rest": "60-90 s", "category": "plyometric", "tempo": null}, {"name": "Seated Box Jump", "sets": 4, "reps": "4", "rest": "60-90 s", "category": "plyometric", "tempo": null}, {"name": "Trap Bar Deadlift", "sets": 3, "reps": "8", "rest": "2 min", "category": "strength", "tempo": "@7 RPE"}, {"name": "Hip Thrust", "sets": 3, "reps": "8", "rest": "2 min", "category": "strength", "tempo": "@7 RPE"}, {"name": "Romanian Deadlift (RDL)", "sets": 3, "reps": "8", "rest": "2 min", "category": "strength", "tempo": "@7 RPE"}, {"name": "Copenhagen Plank", "sets": 3, "reps": "10", "rest": "60-90 s", "category": "prehab", "tempo": null}]}]}, {"dayOfWeek": "Wednesday", "type": "tkd", "label": "Team training · small-sided games", "sessions": [{"type": "tkd", "label": "Team training · small-sided games", "focus": "Team training · small-sided games", "exercises": []}]}, {"dayOfWeek": "Thursday", "type": "gym", "label": "Recovery · hips and core", "sessions": [{"type": "gym", "label": "Recovery · hips and core", "focus": "Mobility, hips and core", "exercises": [{"name": "Active Recovery", "sets": 1, "reps": "10-20 min", "rest": "60-90 s", "category": "mobility", "tempo": null}, {"name": "Side Plank Hip Abduction", "sets": 3, "reps": "10", "rest": "60-90 s", "category": "prehab", "tempo": null}, {"name": "Single Leg Bridge Isometric", "sets": 2, "reps": "4 × 20 s", "rest": "60-90 s", "category": "prehab", "tempo": null}, {"name": "Hip Flexor Sit Up", "sets": 3, "reps": "10", "rest": "60-90 s", "category": "core", "tempo": null}]}]}, {"dayOfWeek": "Friday", "type": "gym", "label": "Speed · short sprints", "sessions": [{"type": "gym", "label": "Speed · short sprints", "focus": "Acceleration before match day", "exercises": [{"name": "Progressive Build Ups (Sprint)", "sets": 3, "reps": "20 m", "rest": "60-90 s", "category": "speed", "tempo": "@70/80/90%"}, {"name": "Fly Sprint", "sets": 3, "reps": "20 m", "rest": "60-90 s", "category": "speed", "tempo": "@90%"}]}, {"type": "tkd", "label": "Team training · set pieces", "focus": "Team training · set pieces", "exercises": []}]}, {"dayOfWeek": "Saturday", "type": "tkd", "label": "Match day", "sessions": [{"type": "tkd", "label": "Match day", "focus": "Match day", "exercises": []}]}, {"dayOfWeek": "Sunday", "type": "rest", "label": "Rest", "sessions": [{"type": "rest", "label": "Rest", "focus": "Full rest, sleep and normal meals", "exercises": []}]}], "periodization": [{"phase": "Build", "weeks": "1", "startWeek": 1, "endWeek": 1, "focus": "Learn the lifts, moderate load", "keyChanges": "Learn the lifts, moderate load", "volumePercent": 80, "intensityPercent": 70}, {"phase": "Build", "weeks": "2", "startWeek": 2, "endWeek": 2, "focus": "Add a little load each week", "keyChanges": "Add a little load each week", "volumePercent": 90, "intensityPercent": 75}, {"phase": "Load", "weeks": "3", "startWeek": 3, "endWeek": 3, "focus": "Highest training volume", "keyChanges": "Highest training volume", "volumePercent": 100, "intensityPercent": 80}, {"phase": "Load", "weeks": "4", "startWeek": 4, "endWeek": 4, "focus": "Keep volume, raise intensity", "keyChanges": "Keep volume, raise intensity", "volumePercent": 100, "intensityPercent": 85}, {"phase": "Sharpen", "weeks": "5", "startWeek": 5, "endWeek": 5, "focus": "Less volume, faster work", "keyChanges": "Less volume, faster work", "volumePercent": 75, "intensityPercent": 90}, {"phase": "Recover", "weeks": "6", "startWeek": 6, "endWeek": 6, "focus": "Light week before the next block", "keyChanges": "Light week before the next block", "volumePercent": 60, "intensityPercent": 65}]}'::jsonb, true, 'c0000000-0000-4000-8000-000000000001', now() - interval '16 days'
FROM public.profiles p WHERE p.club_id = 'c0000000-0000-4000-8000-000000000001' AND p.role = 'athlete';
INSERT INTO public.readiness_checkins (user_id, checkin_date, sleep_hours, soreness, mood, motivation, is_sick, score, recommendation, club_id, created_at)
SELECT user_id, d, sl, so, mo, mt, sick,
       greatest(0, least(100, round(least(1, sl / 8.0) * 30 + (6 - so) * 7 + mo * 7 + mt * 6 - CASE WHEN sick THEN 40 ELSE 0 END)))::int,
       CASE WHEN sick OR (least(1, sl / 8.0) * 30 + (6 - so) * 7 + mo * 7 + mt * 6) < 40 THEN 'red'
            WHEN (least(1, sl / 8.0) * 30 + (6 - so) * 7 + mo * 7 + mt * 6 - CASE WHEN sick THEN 40 ELSE 0 END) < 65 THEN 'amber' ELSE 'green' END,
       'c0000000-0000-4000-8000-000000000001', d + time '07:15'
FROM (SELECT p.user_id, g.d::date AS d, abs(hashtext(p.user_id::text || g.d::text)) AS h
      FROM public.profiles p CROSS JOIN generate_series(current_date - 13, current_date, interval '1 day') g(d)
      WHERE p.club_id = 'c0000000-0000-4000-8000-000000000001' AND p.role = 'athlete') s,
LATERAL (SELECT abs(hashtext(user_id::text)) % 5 = 0 AS tired) w,
LATERAL (SELECT (CASE WHEN tired THEN 4.5 ELSE 6.0 END + (h % 7) * 0.5)::numeric(3,1) AS sl, least(5, 1 + (h / 7) % 4 + CASE WHEN tired THEN 2 ELSE 0 END) AS so,
                greatest(1, 2 + (h / 31) % 4 - CASE WHEN tired THEN 2 ELSE 0 END) AS mo, greatest(1, 2 + (h / 131) % 4 - CASE WHEN tired THEN 1 ELSE 0 END) AS mt, (h % 97) = 0 AS sick) v
WHERE (user_id = 'a0000000-0000-4000-8000-000000000011' AND d < current_date) OR (user_id <> 'a0000000-0000-4000-8000-000000000011' AND h % 5 <> 0);  -- Anna has no check-in today, so she can do it live
INSERT INTO public.diary_entries (id, user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at) VALUES ('d1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011', current_date - 0, 'Good session today. First touch felt sharper and I won most of my duels in the small-sided games.', 'training', ARRAY['training'], 'c0000000-0000-4000-8000-000000000001', 4, 4, (current_date - 0) + time '20:10');
INSERT INTO public.diary_entries (id, user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at) VALUES ('d1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000011', current_date - 1, 'Legs a bit heavy after the strength session. Did the hip and core routine and went to bed early.', 'recovery', ARRAY['recovery'], 'c0000000-0000-4000-8000-000000000001', 3, 3, (current_date - 1) + time '20:10');
INSERT INTO public.diary_entries (id, user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at) VALUES ('d1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000011', current_date - 3, 'We won 2-1. Played the full match in midfield. Tired in the last ten minutes but kept my position.', 'competition', ARRAY['competition'], 'c0000000-0000-4000-8000-000000000001', 5, 4, (current_date - 3) + time '20:10');
INSERT INTO public.diary_entries (id, user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at) VALUES ('d1000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000011', current_date - 4, 'Set pieces. Took the corners from the right. Need to hit the near post more consistently.', 'training', ARRAY['training'], 'c0000000-0000-4000-8000-000000000001', 4, 5, (current_date - 4) + time '20:10');
INSERT INTO public.diary_entries (id, user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at) VALUES ('d1000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000011', current_date - 6, 'Nervous before the match on Saturday. Used the breathing exercise before warm-up and it helped.', 'mental', ARRAY['mental'], 'c0000000-0000-4000-8000-000000000001', 3, 3, (current_date - 6) + time '20:10');
INSERT INTO public.diary_entries (id, user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at) VALUES ('d1000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000011', current_date - 8, 'Sprint work felt fast today. Coach said my acceleration over the first five metres has improved.', 'training', ARRAY['training'], 'c0000000-0000-4000-8000-000000000001', 4, 4, (current_date - 8) + time '20:10');
INSERT INTO public.diary_entries (user_id, entry_date, content, entry_type, entry_types, club_id, mood, energy, created_at)
SELECT p.user_id, current_date - k, (ARRAY['Felt strong in training today.','A bit tired after school, but a good session.','Worked on my weaker foot. Slowly getting better.','Tough match. Happy with my effort.'])[1 + abs(hashtext(p.user_id::text || k::text)) % 4],
       'training', ARRAY['training'], 'c0000000-0000-4000-8000-000000000001', 3 + abs(hashtext(p.user_id::text || k::text)) % 3, 2 + abs(hashtext(k::text || p.user_id::text)) % 4, (current_date - k) + time '19:40'
FROM public.profiles p CROSS JOIN (VALUES (0), (2), (5)) x(k)
WHERE p.club_id = 'c0000000-0000-4000-8000-000000000001' AND p.role = 'athlete' AND p.user_id <> 'a0000000-0000-4000-8000-000000000011' AND abs(hashtext(p.user_id::text || k::text)) % 3 <> 0;
INSERT INTO public.diary_comments (diary_entry_id, coach_id, content, club_id, author_role, created_at) VALUES ('d1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Strong match, Anna. You kept the midfield together. We will work on endurance in the last block.', 'c0000000-0000-4000-8000-000000000001', 'coach', (current_date - 3) + time '21:30');

-- Logged sessions for the last week, so the squad overview shows who follows the plan.
INSERT INTO public.workout_logs (user_id, plan_id, day_index, exercise_index, completed, logged_date, club_id, duration_minutes)
SELECT p.user_id, tp.id, extract(isodow FROM current_date - k)::int - 1, 0, true, current_date - k, 'c0000000-0000-4000-8000-000000000001', 45 + (abs(hashtext(p.user_id::text || k::text)) % 4) * 10
FROM public.profiles p JOIN public.training_plans tp ON tp.user_id = p.user_id AND tp.is_active
CROSS JOIN generate_series(0, 34) k
WHERE p.club_id = 'c0000000-0000-4000-8000-000000000001' AND p.role = 'athlete'
  AND CASE WHEN p.user_id = 'a0000000-0000-4000-8000-000000000011' THEN k % 7 IN (1, 2, 4, 6) OR k = 0
           ELSE k < 7 AND abs(hashtext(k::text || p.user_id::text)) % 10 < CASE WHEN abs(hashtext(p.user_id::text)) % 6 = 0 THEN 1 ELSE 5 END END;

-- ---------------------------------------------------------------------------
-- Example parent: sees and answers team events for two linked children.
INSERT INTO public.profiles (user_id, display_name, role, roles, is_parent, is_approved, onboarding_completed, created_at) VALUES
  ('a0000000-0000-4000-8000-000000000041', 'Maria Holm', 'athlete', ARRAY['athlete'], true, true, true, '2026-01-03 08:00:00+00');
INSERT INTO public.parent_athletes (parent_user_id, athlete_id) VALUES
  ('a0000000-0000-4000-8000-000000000041', 'a0000000-0000-4000-8000-000000000011'),
  ('a0000000-0000-4000-8000-000000000041', 'a0000000-0000-4000-8000-000000000024');
