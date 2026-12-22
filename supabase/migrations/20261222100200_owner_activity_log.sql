-- Owner Studio 2.0: Persistent append-only owner activity log (Hardened)
-- Migration: 20261222100200_owner_activity_log.sql
--
-- Append-only audit trail for Owner Studio mutations.
-- Never stores secrets, auth tokens, or full sensitive request bodies.
--
-- STATUS: Local migration only. DO NOT apply to production without approval.

CREATE TABLE IF NOT EXISTS public.owner_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id text NOT NULL CHECK (char_length(owner_id) BETWEEN 1 AND 128),
  owner_email text CHECK (owner_email IS NULL OR char_length(owner_email) <= 120),
  action text NOT NULL CHECK (
    action IN (
      'create',
      'update',
      'delete',
      'reorder',
      'save_draft',
      'publish',
      'restore',
      'media_upload',
      'media_confirm',
      'media_cleanup',
      'media_delete',
      'settings_update'
    )
  ),
  area text NOT NULL CHECK (
    area IN (
      'timeline',
      'memories',
      'reasons',
      'quiz',
      'chapter',
      'media',
      'settings'
    )
  ),
  entity_type text NOT NULL CHECK (char_length(entity_type) BETWEEN 1 AND 60),
  entity_id text CHECK (entity_id IS NULL OR char_length(entity_id) <= 120),
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 240),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS owner_activity_log_created_idx
  ON public.owner_activity_log (created_at DESC);

CREATE INDEX IF NOT EXISTS owner_activity_log_area_created_idx
  ON public.owner_activity_log (area, created_at DESC);

CREATE INDEX IF NOT EXISTS owner_activity_log_action_created_idx
  ON public.owner_activity_log (action, created_at DESC);

ALTER TABLE public.owner_activity_log ENABLE ROW LEVEL SECURITY;

-- Least-privilege table grants: append-only (SELECT + INSERT only for service_role).
REVOKE ALL ON TABLE public.owner_activity_log FROM PUBLIC, anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.owner_activity_log FROM service_role;
GRANT SELECT, INSERT ON TABLE public.owner_activity_log TO service_role;

-- Enforce append-only semantics at the database level (UPDATE, DELETE, TRUNCATE).
CREATE OR REPLACE FUNCTION public.prevent_owner_activity_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'owner_activity_log is append-only.'
    USING ERRCODE = '23514';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_owner_activity_log_mutation() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS owner_activity_log_no_update ON public.owner_activity_log;
CREATE TRIGGER owner_activity_log_no_update
  BEFORE UPDATE ON public.owner_activity_log
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_owner_activity_log_mutation();

DROP TRIGGER IF EXISTS owner_activity_log_no_delete ON public.owner_activity_log;
CREATE TRIGGER owner_activity_log_no_delete
  BEFORE DELETE ON public.owner_activity_log
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_owner_activity_log_mutation();

DROP TRIGGER IF EXISTS owner_activity_log_no_truncate ON public.owner_activity_log;
CREATE TRIGGER owner_activity_log_no_truncate
  BEFORE TRUNCATE ON public.owner_activity_log
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.prevent_owner_activity_log_mutation();
