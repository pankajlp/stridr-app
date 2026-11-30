-- Optional: seed a second "demo" athlete so your feed has someone to follow.
--
-- 1) First create a second auth user: Supabase Dashboard → Authentication →
--    Users → Add user (tick "Auto Confirm User").
-- 2) Put that user's email below, then run this in the SQL Editor.
--
-- Requires schema.sql (Phase 2) and schema_phase3.sql (Phase 3a) applied first.

do $$
declare
  demo_email text := 'demo@stridr.app';   -- ← CHANGE to your 2nd user's email
  demo_id    uuid;
  now_ms     bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  select id into demo_id from auth.users where email = demo_email;
  if demo_id is null then
    raise exception
      'No auth user with email %. Create one in Dashboard → Authentication → Users first.',
      demo_email;
  end if;

  insert into public.profiles (id, display_name, created_at)
  values (demo_id, 'Demo Athlete', now_ms)
  on conflict (id) do update set display_name = excluded.display_name;

  insert into public.activities
    (id, user_id, sport, title, started_at, moving_seconds, elapsed_seconds,
     distance_meters, elevation_gain, path, updated_at, deleted)
  values
    ('demo-run-' || demo_id, demo_id, 'run', 'Demo Morning Run',
     now_ms - 86400000, 1500, 1600, 5000, 42,
     '[{"lat":37.4235,"lng":-122.084,"altitude":null,"t":0,"speed":null,"accuracy":5},
       {"lat":37.4250,"lng":-122.082,"altitude":null,"t":600000,"speed":null,"accuracy":5},
       {"lat":37.4275,"lng":-122.079,"altitude":null,"t":1500000,"speed":null,"accuracy":5}]'::jsonb,
     now_ms, false),
    ('demo-ride-' || demo_id, demo_id, 'ride', 'Demo Evening Ride',
     now_ms - 43200000, 2400, 2500, 18000, 120,
     '[{"lat":37.4200,"lng":-122.090,"altitude":null,"t":0,"speed":null,"accuracy":5},
       {"lat":37.4300,"lng":-122.080,"altitude":null,"t":1200000,"speed":null,"accuracy":5},
       {"lat":37.4400,"lng":-122.070,"altitude":null,"t":2400000,"speed":null,"accuracy":5}]'::jsonb,
     now_ms, false)
  on conflict (id) do nothing;
end $$;
