-- Owner Studio 2.0: Media deletion reservations & non-mutating health metadata
-- Migration: 20261222100400_media_deletion_reservations.sql
--
-- Provides:
-- 1. public.media_deletion_reservations — recoverable reservation protocol
--    to close check-then-delete races between PostgreSQL references and
--    Supabase Storage object removal.
-- 2. Atomic RPCs: reserve_media_deletion, finalize_media_deletion,
--    release_media_deletion (restricted to service_role only).
-- 3. Read-only RPC: owner_studio_health_metadata — inspects pg_proc,
--    pg_namespace, and pg_class without invoking mutation RPCs.
--
-- STATUS: Local migration only. DO NOT apply to production without approval.

CREATE TABLE IF NOT EXISTS public.media_deletion_reservations (
  path text PRIMARY KEY,
  status text NOT NULL CHECK (status IN ('reserved', 'delete_failed', 'deleted')),
  reserved_by text NOT NULL,
  reserved_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts >= 1),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_deletion_reservations_status_idx
  ON public.media_deletion_reservations (status, updated_at DESC);

ALTER TABLE public.media_deletion_reservations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.media_deletion_reservations FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.media_deletion_reservations TO service_role;

-- ---------------------------------------------------------------------------
-- Recursive JSONB media path extractor (matches app extractMediaPathsFromPayload)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.jsonb_extract_media_paths(p_node jsonb)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_paths text[] := ARRAY[]::text[];
  v_key text;
  v_val jsonb;
  v_elem jsonb;
BEGIN
  IF p_node IS NULL THEN
    RETURN v_paths;
  END IF;

  IF jsonb_typeof(p_node) = 'array' THEN
    FOR v_elem IN SELECT value FROM jsonb_array_elements(p_node)
    LOOP
      v_paths := v_paths || public.jsonb_extract_media_paths(v_elem);
    END LOOP;
  ELSIF jsonb_typeof(p_node) = 'object' THEN
    FOR v_key, v_val IN SELECT key, value FROM jsonb_each(p_node)
    LOOP
      IF v_key IN ('photoSrc', 'imagePath', 'imageSrc') AND jsonb_typeof(v_val) = 'string' THEN
        IF btrim(v_val #>> '{}') <> '' THEN
          v_paths := array_append(v_paths, btrim(v_val #>> '{}'));
        END IF;
      ELSIF jsonb_typeof(v_val) IN ('object', 'array') THEN
        v_paths := v_paths || public.jsonb_extract_media_paths(v_val);
      END IF;
    END LOOP;
  END IF;

  RETURN COALESCE(
    (SELECT array_agg(DISTINCT p ORDER BY p ASC) FROM unnest(v_paths) AS p),
    ARRAY[]::text[]
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Shared coordination trigger: every reference write acquires the exact same
-- deterministic sorted advisory lock(s) as reserve_media_deletion().
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_media_reference_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_paths text[] := ARRAY[]::text[];
  v_path text;
  v_status text;
BEGIN
  IF TG_TABLE_NAME IN ('timeline_events', 'memories') THEN
    IF NEW.image_path IS NOT NULL AND btrim(NEW.image_path) <> '' THEN
      v_paths := ARRAY[btrim(NEW.image_path)];
    END IF;
  ELSIF TG_TABLE_NAME = 'chapter_content' THEN
    v_paths := public.jsonb_extract_media_paths(NEW.payload);
  END IF;

  -- Lock in deterministic sorted order to prevent deadlocks across multi-path writes.
  FOREACH v_path IN ARRAY (
    SELECT COALESCE(array_agg(DISTINCT p ORDER BY p ASC), ARRAY[]::text[])
    FROM unnest(v_paths) AS p
  )
  LOOP
    PERFORM pg_advisory_xact_lock(hashtext('media_deletion:' || v_path));

    SELECT r.status INTO v_status
      FROM public.media_deletion_reservations AS r
      WHERE r.path = v_path;

    IF v_status IN ('reserved', 'deleted') THEN
      RAISE EXCEPTION 'Media path "%" is reserved for deletion or already deleted.', v_path
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS timeline_events_guard_media_ref ON public.timeline_events;
CREATE TRIGGER timeline_events_guard_media_ref
  BEFORE INSERT OR UPDATE ON public.timeline_events
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_media_reference_write();

DROP TRIGGER IF EXISTS memories_guard_media_ref ON public.memories;
CREATE TRIGGER memories_guard_media_ref
  BEFORE INSERT OR UPDATE ON public.memories
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_media_reference_write();

DO $$
BEGIN
  IF to_regclass('public.chapter_content') IS NOT NULL THEN
    EXECUTE 'DROP TRIGGER IF EXISTS chapter_content_guard_media_ref ON public.chapter_content';
    EXECUTE 'CREATE TRIGGER chapter_content_guard_media_ref BEFORE INSERT OR UPDATE ON public.chapter_content FOR EACH ROW EXECUTE FUNCTION public.guard_media_reference_write()';
  END IF;
END;
$$;

-- ---------------------------------------------------------------------------
-- Atomic RPC: reserve_media_deletion
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reserve_media_deletion(
  p_path text,
  p_owner_id text
)
RETURNS TABLE (reserved boolean, reason text, reservation_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing public.media_deletion_reservations%ROWTYPE;
  v_ref_count integer := 0;
  v_path text;
BEGIN
  IF p_path IS NULL THEN
    RAISE EXCEPTION 'Media path is required.'
      USING ERRCODE = '23514';
  END IF;

  -- Canonicalize once: trim surrounding whitespace and reject empty/traversal/backslash paths.
  v_path := btrim(p_path);
  IF v_path = '' OR v_path LIKE '%..%' OR position(E'\\' in v_path) > 0 OR v_path LIKE '/%' THEN
    RAISE EXCEPTION 'Invalid media path.'
      USING ERRCODE = '23514';
  END IF;

  IF p_owner_id IS NULL OR btrim(p_owner_id) = '' THEN
    RAISE EXCEPTION 'Owner id is required.'
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('media_deletion:' || v_path));

  -- Check existing reservation state
  SELECT * INTO v_existing
    FROM public.media_deletion_reservations AS r
    WHERE r.path = v_path
    FOR UPDATE;

  IF FOUND THEN
    IF v_existing.status = 'reserved' THEN
      RETURN QUERY SELECT false, 'already_reserved'::text, v_existing.status;
      RETURN;
    END IF;
    -- delete_failed or deleted may be retried idempotently (references are re-checked below).
  END IF;

  -- Check timeline references using canonical path
  SELECT count(*)::integer INTO v_ref_count
    FROM public.timeline_events AS te
    WHERE btrim(te.image_path) = v_path;
  IF v_ref_count > 0 THEN
    RETURN QUERY SELECT false, 'referenced_by_timeline'::text, NULL::text;
    RETURN;
  END IF;

  -- Check memory references using canonical path
  SELECT count(*)::integer INTO v_ref_count
    FROM public.memories AS m
    WHERE btrim(m.image_path) = v_path;
  IF v_ref_count > 0 THEN
    RETURN QUERY SELECT false, 'referenced_by_memory'::text, NULL::text;
    RETURN;
  END IF;

  -- Check chapter_content references across ALL statuses (draft, published, archived)
  -- using the shared recursive JSONB media path extractor.
  IF to_regclass('public.chapter_content') IS NOT NULL THEN
    EXECUTE $q$
      SELECT count(*)::integer
      FROM public.chapter_content AS cc
      WHERE cc.status IN ('draft', 'published', 'archived')
        AND $1 = ANY(public.jsonb_extract_media_paths(cc.payload))
    $q$ INTO v_ref_count USING v_path;

    IF v_ref_count > 0 THEN
      RETURN QUERY SELECT false, 'referenced_by_chapter_content'::text, NULL::text;
      RETURN;
    END IF;
  END IF;

  INSERT INTO public.media_deletion_reservations (
    path,
    status,
    reserved_by,
    reserved_at,
    last_error,
    attempts,
    updated_at
  )
  VALUES (
    v_path,
    'reserved',
    btrim(p_owner_id),
    now(),
    NULL,
    1,
    now()
  )
  ON CONFLICT (path) DO UPDATE
  SET
    status = 'reserved',
    reserved_by = EXCLUDED.reserved_by,
    reserved_at = now(),
    last_error = NULL,
    attempts = public.media_deletion_reservations.attempts + 1,
    updated_at = now();

  RETURN QUERY SELECT true, 'reserved'::text, 'reserved'::text;
END;
$$;

-- ---------------------------------------------------------------------------
-- Atomic RPC: finalize_media_deletion
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finalize_media_deletion(
  p_path text,
  p_success boolean,
  p_error text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_path text;
BEGIN
  IF p_path IS NULL OR btrim(p_path) = '' THEN
    RAISE EXCEPTION 'Media path is required.'
      USING ERRCODE = '23514';
  END IF;

  v_path := btrim(p_path);
  PERFORM pg_advisory_xact_lock(hashtext('media_deletion:' || v_path));

  UPDATE public.media_deletion_reservations
  SET
    status = CASE WHEN p_success THEN 'deleted' ELSE 'delete_failed' END,
    last_error = CASE WHEN p_success THEN NULL ELSE left(COALESCE(p_error, 'Storage deletion failed'), 500) END,
    updated_at = now()
  WHERE path = v_path;
END;
$$;

-- ---------------------------------------------------------------------------
-- Administrative recovery RPC: release_media_deletion
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_media_deletion(
  p_path text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_deleted integer := 0;
  v_path text;
BEGIN
  IF p_path IS NULL OR btrim(p_path) = '' THEN
    RETURN false;
  END IF;

  v_path := btrim(p_path);
  PERFORM pg_advisory_xact_lock(hashtext('media_deletion:' || v_path));

  DELETE FROM public.media_deletion_reservations
  WHERE path = v_path
    AND status IN ('reserved', 'delete_failed');

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted > 0;
END;
$$;

-- ---------------------------------------------------------------------------
-- Read-only health metadata inspector (no mutation RPCs invoked)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.owner_studio_health_metadata()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_catalog, pg_temp
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'tables', jsonb_build_object(
      'chapter_content', to_regclass('public.chapter_content') IS NOT NULL,
      'owner_activity_log', to_regclass('public.owner_activity_log') IS NOT NULL,
      'media_deletion_reservations', to_regclass('public.media_deletion_reservations') IS NOT NULL,
      'timeline_events', to_regclass('public.timeline_events') IS NOT NULL,
      'memories', to_regclass('public.memories') IS NOT NULL,
      'love_reasons', to_regclass('public.love_reasons') IS NOT NULL,
      'quiz_content', to_regclass('public.quiz_content') IS NOT NULL
    ),
    'triggers', jsonb_build_object(
      'timeline_events_guard_media_ref', EXISTS (
        SELECT 1
        FROM pg_trigger AS t
        JOIN pg_class AS c ON c.oid = t.tgrelid
        JOIN pg_namespace AS n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = 'timeline_events'
          AND t.tgname = 'timeline_events_guard_media_ref'
          AND NOT t.tgisinternal
          AND t.tgenabled IN ('O', 'A')
          AND t.tgfoid = to_regprocedure('public.guard_media_reference_write()')
          AND (t.tgtype & 1) <> 0
          AND (t.tgtype & 2) <> 0
          AND (t.tgtype & 4) <> 0
          AND (t.tgtype & 16) <> 0
      ),
      'memories_guard_media_ref', EXISTS (
        SELECT 1
        FROM pg_trigger AS t
        JOIN pg_class AS c ON c.oid = t.tgrelid
        JOIN pg_namespace AS n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = 'memories'
          AND t.tgname = 'memories_guard_media_ref'
          AND NOT t.tgisinternal
          AND t.tgenabled IN ('O', 'A')
          AND t.tgfoid = to_regprocedure('public.guard_media_reference_write()')
          AND (t.tgtype & 1) <> 0
          AND (t.tgtype & 2) <> 0
          AND (t.tgtype & 4) <> 0
          AND (t.tgtype & 16) <> 0
      ),
      'chapter_content_guard_media_ref', EXISTS (
        SELECT 1
        FROM pg_trigger AS t
        JOIN pg_class AS c ON c.oid = t.tgrelid
        JOIN pg_namespace AS n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public'
          AND c.relname = 'chapter_content'
          AND t.tgname = 'chapter_content_guard_media_ref'
          AND NOT t.tgisinternal
          AND t.tgenabled IN ('O', 'A')
          AND t.tgfoid = to_regprocedure('public.guard_media_reference_write()')
          AND (t.tgtype & 1) <> 0
          AND (t.tgtype & 2) <> 0
          AND (t.tgtype & 4) <> 0
          AND (t.tgtype & 16) <> 0
      )
    ),
    'functions', jsonb_build_object(
      'guard_media_reference_write', jsonb_build_object(
        'exists', to_regprocedure('public.guard_media_reference_write()') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.guard_media_reference_write()') IS NOT NULL
            THEN NOT has_function_privilege('anon', to_regprocedure('public.guard_media_reference_write()'), 'EXECUTE')
          ELSE false
        END
      ),
      'swap_love_reasons', jsonb_build_object(
        'exists', to_regprocedure('public.swap_love_reasons(integer, integer)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.swap_love_reasons(integer, integer)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.swap_love_reasons(integer, integer)'), 'EXECUTE')
          ELSE false
        END
      ),
      'save_chapter_draft', jsonb_build_object(
        'exists', to_regprocedure('public.save_chapter_draft(text, integer, jsonb, boolean)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.save_chapter_draft(text, integer, jsonb, boolean)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.save_chapter_draft(text, integer, jsonb, boolean)'), 'EXECUTE')
          ELSE false
        END
      ),
      'publish_chapter_content', jsonb_build_object(
        'exists', to_regprocedure('public.publish_chapter_content(text, integer)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.publish_chapter_content(text, integer)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.publish_chapter_content(text, integer)'), 'EXECUTE')
          ELSE false
        END
      ),
      'restore_chapter_version', jsonb_build_object(
        'exists', to_regprocedure('public.restore_chapter_version(text, uuid, integer)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.restore_chapter_version(text, uuid, integer)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.restore_chapter_version(text, uuid, integer)'), 'EXECUTE')
          ELSE false
        END
      ),
      'reserve_media_deletion', jsonb_build_object(
        'exists', to_regprocedure('public.reserve_media_deletion(text, text)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.reserve_media_deletion(text, text)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.reserve_media_deletion(text, text)'), 'EXECUTE')
          ELSE false
        END
      ),
      'finalize_media_deletion', jsonb_build_object(
        'exists', to_regprocedure('public.finalize_media_deletion(text, boolean, text)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.finalize_media_deletion(text, boolean, text)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.finalize_media_deletion(text, boolean, text)'), 'EXECUTE')
          ELSE false
        END
      ),
      'release_media_deletion', jsonb_build_object(
        'exists', to_regprocedure('public.release_media_deletion(text)') IS NOT NULL,
        'executable', CASE
          WHEN to_regprocedure('public.release_media_deletion(text)') IS NOT NULL
            THEN has_function_privilege('service_role', to_regprocedure('public.release_media_deletion(text)'), 'EXECUTE')
          ELSE false
        END
      )
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.jsonb_extract_media_paths(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_media_reference_write() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.reserve_media_deletion(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.finalize_media_deletion(text, boolean, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_media_deletion(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.owner_studio_health_metadata() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.jsonb_extract_media_paths(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.reserve_media_deletion(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.finalize_media_deletion(text, boolean, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_media_deletion(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.owner_studio_health_metadata() TO service_role;
