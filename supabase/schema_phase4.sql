-- Stridr - Phase 4 schema: activity photos.
-- Run once in your Supabase SQL Editor after the earlier schema files.

alter table public.activities
  add column if not exists photos jsonb not null default '[]'::jsonb;

-- Existing activity visibility policies continue to control who can read
-- followed athletes' photo metadata. Writes remain owner-only through the
-- activities update policy.
