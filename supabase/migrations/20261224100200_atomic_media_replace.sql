-- Owner Control Centre: Transactional media path replacement RPC
-- Migration: 20261224100200_atomic_media_replace.sql
--
-- STATUS: Local migration only. DO NOT apply to production without approval.

CREATE OR REPLACE FUNCTION public.jsonb_replace_media_path(
  p_node jsonb,
  p_old_path text,
  p_new_path text
)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_node IS NULL THEN NULL
    WHEN jsonb_typeof(p_node) = 'string' THEN
      CASE
        WHEN (p_node #>> '{}') = p_old_path THEN to_jsonb(p_new_path)
        ELSE p_node
      END
    WHEN jsonb_typeof(p_node) = 'array' THEN
      COALESCE(
        (
          SELECT jsonb_agg(public.jsonb_replace_media_path(elem, p_old_path, p_new_path))
          FROM jsonb_array_elements(p_node) AS elem
        ),
        '[]'::jsonb
      )
    WHEN jsonb_typeof(p_node) = 'object' THEN
      COALESCE(
        (
          SELECT jsonb_object_agg(
            kv.key,
            public.jsonb_replace_media_path(kv.value, p_old_path, p_new_path)
          )
          FROM jsonb_each(p_node) AS kv
        ),
        '{}'::jsonb
      )
    ELSE p_node
  END;
$$;

CREATE OR REPLACE FUNCTION public.replace_media_path(
  p_old_path text,
  p_new_path text
)
RETURNS TABLE (
  updated_timeline integer,
  updated_memories integer,
  updated_chapters integer,
  updated_chapter_settings integer,
  updated_site_design integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_updated_timeline integer := 0;
  v_updated_memories integer := 0;
  v_updated_chapters integer := 0;
  v_updated_chapter_settings integer := 0;
  v_updated_site_design integer := 0;
  v_lock_first text;
  v_lock_second text;
BEGIN
  IF p_old_path IS NULL OR btrim(p_old_path) = '' OR p_new_path IS NULL OR btrim(p_new_path) = '' THEN
    RAISE EXCEPTION 'Both old and new media paths are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_old_path = p_new_path THEN
    RAISE EXCEPTION 'Replacement media path must differ from original path.'
      USING ERRCODE = '23514';
  END IF;

  v_lock_first := LEAST(p_old_path, p_new_path);
  v_lock_second := GREATEST(p_old_path, p_new_path);
  PERFORM pg_advisory_xact_lock(hashtext('media_path:' || v_lock_first));
  PERFORM pg_advisory_xact_lock(hashtext('media_path:' || v_lock_second));

  IF EXISTS (
    SELECT 1
    FROM public.media_deletion_reservations AS r
    WHERE r.path IN (p_old_path, p_new_path)
      AND r.status = 'reserved'
  ) THEN
    RAISE EXCEPTION 'Media path is currently reserved for deletion.'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.timeline_events
  SET image_path = p_new_path
  WHERE image_path = p_old_path;
  GET DIAGNOSTICS v_updated_timeline = ROW_COUNT;

  UPDATE public.memories
  SET image_path = p_new_path
  WHERE image_path = p_old_path;
  GET DIAGNOSTICS v_updated_memories = ROW_COUNT;

  UPDATE public.chapter_content
  SET
    payload = public.jsonb_replace_media_path(payload, p_old_path, p_new_path),
    updated_at = now()
  WHERE status IN ('draft', 'published', 'archived')
    AND payload IS DISTINCT FROM public.jsonb_replace_media_path(payload, p_old_path, p_new_path);
  GET DIAGNOSTICS v_updated_chapters = ROW_COUNT;

  UPDATE public.chapter_settings
  SET
    metadata = public.jsonb_replace_media_path(metadata, p_old_path, p_new_path),
    updated_at = now()
  WHERE metadata IS DISTINCT FROM public.jsonb_replace_media_path(metadata, p_old_path, p_new_path);
  GET DIAGNOSTICS v_updated_chapter_settings = ROW_COUNT;

  UPDATE public.site_design_settings
  SET
    settings = public.jsonb_replace_media_path(settings, p_old_path, p_new_path),
    updated_at = now()
  WHERE settings IS DISTINCT FROM public.jsonb_replace_media_path(settings, p_old_path, p_new_path);
  GET DIAGNOSTICS v_updated_site_design = ROW_COUNT;

  RETURN QUERY SELECT
    v_updated_timeline,
    v_updated_memories,
    v_updated_chapters,
    v_updated_chapter_settings,
    v_updated_site_design;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.jsonb_replace_media_path(jsonb, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.replace_media_path(text, text) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.jsonb_replace_media_path(jsonb, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.replace_media_path(text, text) TO service_role;
