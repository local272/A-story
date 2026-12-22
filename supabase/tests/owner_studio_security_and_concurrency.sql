-- Owner Studio 2.0 — Disposable Database Verification Script
-- Run ONLY against a disposable Postgres/Supabase instance after applying
-- migrations 001, 002, 20261221120000, 20261222100000, 20261222100200,
-- 20261222100300, and 20261222100400.
-- DO NOT run against production.

BEGIN;

-- 1. Verify recursive JSONB media extractor
DO $$
DECLARE
  v_paths text[];
BEGIN
  v_paths := public.jsonb_extract_media_paths(
    '{"photoSrc": "memories/b.jpg", "nested": [{"imagePath": "timeline/a.png"}, {"imageSrc": "memories/b.jpg"}]}'::jsonb
  );
  IF v_paths <> ARRAY['memories/b.jpg', 'timeline/a.png'] THEN
    RAISE EXCEPTION 'FAIL: jsonb_extract_media_paths returned %', v_paths;
  END IF;
  RAISE NOTICE 'PASS: jsonb_extract_media_paths extracts and sorts distinct paths';
END;
$$;

-- 2. Verify direct RPC publish blocks placeholder photoSrc and per-item isSample
DO $$
DECLARE
  v_id uuid;
  v_ver integer;
BEGIN
  SELECT chapter_content_id, version INTO v_id, v_ver
  FROM public.save_chapter_draft(
    'photo-puzzle',
    0,
    '{"title":"Test","photoSrc":"/flowers/flower-07.png","isSampleContent":false}'::jsonb,
    false
  );

  BEGIN
    PERFORM public.publish_chapter_content('photo-puzzle', v_ver);
    RAISE EXCEPTION 'FAIL: publish_chapter_content should reject placeholder photoSrc';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: publish_chapter_content rejected placeholder photoSrc';
  END;

  SELECT chapter_content_id, version INTO v_id, v_ver
  FROM public.save_chapter_draft(
    'scratch-cards',
    0,
    '{"title":"Test","isSampleContent":false,"cards":[{"id":"c1","message":"One","isSample":true},{"id":"c2","message":"Two","isSample":false},{"id":"c3","message":"Three","isSample":false}]}'::jsonb,
    false
  );

  BEGIN
    PERFORM public.publish_chapter_content('scratch-cards', v_ver);
    RAISE EXCEPTION 'FAIL: publish_chapter_content should reject per-item isSample=true';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: publish_chapter_content rejected per-item isSample=true';
  END;
END;
$$;

-- 3. Verify media deletion reservation blocks concurrent/subsequent reference writes
DO $$
DECLARE
  v_reserved boolean;
  v_reason text;
BEGIN
  SELECT reserved, reason INTO v_reserved, v_reason
  FROM public.reserve_media_deletion('memories/test-lock.jpg', 'owner-test');

  IF NOT v_reserved THEN
    RAISE EXCEPTION 'FAIL: expected reservation to succeed, got %', v_reason;
  END IF;

  BEGIN
    INSERT INTO public.memories (title, caption, image_path, sort_order, is_published)
    VALUES ('Blocked', '', 'memories/test-lock.jpg', 0, false);
    RAISE EXCEPTION 'FAIL: trigger should block inserting reserved media path';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: guard_media_reference_write blocked reserved path insert';
  END;

  PERFORM public.finalize_media_deletion('memories/test-lock.jpg', false, 'Simulated storage outage');
  SELECT reserved, reason INTO v_reserved, v_reason
  FROM public.reserve_media_deletion('memories/test-lock.jpg', 'owner-test');

  IF NOT v_reserved THEN
    RAISE EXCEPTION 'FAIL: delete_failed reservation should be retryable';
  END IF;
  RAISE NOTICE 'PASS: delete_failed reservation is retryable';
END;
$$;

-- 4. Verify non-mutating health metadata RPC
DO $$
DECLARE
  v_meta jsonb;
BEGIN
  v_meta := public.owner_studio_health_metadata();
  IF COALESCE((v_meta->'functions'->'reserve_media_deletion'->>'exists')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: metadata RPC did not report reserve_media_deletion';
  END IF;
  RAISE NOTICE 'PASS: owner_studio_health_metadata reports expected functions';
END;
$$;

ROLLBACK;
