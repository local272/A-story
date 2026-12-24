-- Chapter 4: The Story of Us Quiz content foundation
-- Migration: 20261221120000_quiz_content_versions.sql
--
-- Adds typed quiz content storage, versioning, and atomic database functions.
-- This migration does not modify existing tables, policies, or migrations.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.quiz_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_slug text NOT NULL DEFAULT 'story-quiz',
  status text NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  version integer NOT NULL,
  eyebrow text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  intro text NOT NULL DEFAULT '',
  closing_line text NOT NULL DEFAULT '',
  is_sample_content boolean NOT NULL DEFAULT true,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quiz_content_chapter_version_unique
    UNIQUE (chapter_slug, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS quiz_content_one_draft_per_chapter
  ON public.quiz_content (chapter_slug)
  WHERE status = 'draft';

CREATE UNIQUE INDEX IF NOT EXISTS quiz_content_one_published_per_chapter
  ON public.quiz_content (chapter_slug)
  WHERE status = 'published';

CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_content_id uuid NOT NULL
    REFERENCES public.quiz_content (id) ON DELETE CASCADE,
  prompt text NOT NULL,
  sort_order integer NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quiz_questions_order_unique
    UNIQUE (quiz_content_id, sort_order)
);

CREATE INDEX IF NOT EXISTS quiz_questions_content_order_idx
  ON public.quiz_questions (quiz_content_id, sort_order);

CREATE TABLE IF NOT EXISTS public.quiz_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL
    REFERENCES public.quiz_questions (id) ON DELETE CASCADE,
  option_key text NOT NULL CHECK (option_key IN ('a', 'b', 'c', 'd')),
  label text NOT NULL,
  sort_order integer NOT NULL,
  is_correct boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT quiz_options_key_unique
    UNIQUE (question_id, option_key)
);

CREATE UNIQUE INDEX IF NOT EXISTS quiz_options_one_correct_per_question
  ON public.quiz_options (question_id)
  WHERE is_correct;

CREATE INDEX IF NOT EXISTS quiz_options_question_order_idx
  ON public.quiz_options (question_id, sort_order);

ALTER TABLE public.quiz_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_options ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.quiz_content FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.quiz_questions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.quiz_options FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Atomic functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.ensure_quiz_draft(
  p_chapter_slug text,
  p_sample jsonb
)
RETURNS TABLE (quiz_content_id uuid, version integer, created boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_version integer;
  v_created boolean := false;
  v_question jsonb;
  v_option jsonb;
  v_question_id uuid;
  v_q_order integer := 0;
  v_o_order integer;
  v_correct_count integer;
BEGIN
  IF p_chapter_slug IS NULL OR btrim(p_chapter_slug) = '' THEN
    RAISE EXCEPTION 'Chapter slug is required.'
      USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(MAX(qc.version), 0) + 1
    INTO v_version
    FROM public.quiz_content AS qc
    WHERE qc.chapter_slug = p_chapter_slug;

  INSERT INTO public.quiz_content (
    chapter_slug,
    status,
    version,
    is_sample_content
  )
  VALUES (
    p_chapter_slug,
    'draft',
    v_version,
    true
  )
  ON CONFLICT DO NOTHING
  RETURNING id, version INTO v_id, v_version;

  IF v_id IS NULL THEN
    SELECT qc.id, qc.version
      INTO v_id, v_version
      FROM public.quiz_content AS qc
      WHERE qc.chapter_slug = p_chapter_slug
        AND qc.status = 'draft'
      FOR UPDATE;
  ELSE
    v_created := true;
  END IF;

  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Unable to create or load the quiz draft.'
      USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.quiz_questions AS qq
    WHERE qq.quiz_content_id = v_id
  ) THEN
    IF p_sample IS NULL OR jsonb_typeof(p_sample) <> 'array' THEN
      RAISE EXCEPTION 'Sample quiz content must be a JSON array.'
        USING ERRCODE = '23514';
    END IF;

    IF jsonb_array_length(p_sample) < 1
       OR jsonb_array_length(p_sample) > 10 THEN
      RAISE EXCEPTION 'Sample quiz must contain 1 to 10 questions.'
        USING ERRCODE = '23514';
    END IF;

    FOR v_question IN
      SELECT value FROM jsonb_array_elements(p_sample)
    LOOP
      v_q_order := v_q_order + 1;

      IF btrim(COALESCE(v_question->>'prompt', '')) = '' THEN
        RAISE EXCEPTION 'Sample question prompt is required.'
          USING ERRCODE = '23514';
      END IF;

      IF jsonb_typeof(v_question->'options') <> 'array'
         OR jsonb_array_length(v_question->'options') <> 4 THEN
        RAISE EXCEPTION 'Each sample question must have exactly 4 options.'
          USING ERRCODE = '23514';
      END IF;

      INSERT INTO public.quiz_questions (
        quiz_content_id,
        prompt,
        sort_order
      )
      VALUES (
        v_id,
        btrim(v_question->>'prompt'),
        v_q_order
      )
      RETURNING id INTO v_question_id;

      v_o_order := 0;
      v_correct_count := 0;

      FOR v_option IN
        SELECT value FROM jsonb_array_elements(v_question->'options')
      LOOP
        v_o_order := v_o_order + 1;

        IF btrim(COALESCE(v_option->>'label', '')) = '' THEN
          RAISE EXCEPTION 'Sample option label is required.'
            USING ERRCODE = '23514';
        END IF;

        IF NOT (v_option->>'key' IN ('a', 'b', 'c', 'd')) THEN
          RAISE EXCEPTION 'Sample option key must be a, b, c, or d.'
            USING ERRCODE = '23514';
        END IF;

        IF COALESCE((v_option->>'isCorrect')::boolean, false) THEN
          v_correct_count := v_correct_count + 1;
        END IF;

        INSERT INTO public.quiz_options (
          question_id,
          option_key,
          label,
          sort_order,
          is_correct
        )
        VALUES (
          v_question_id,
          v_option->>'key',
          btrim(v_option->>'label'),
          v_o_order,
          COALESCE((v_option->>'isCorrect')::boolean, false)
        );
      END LOOP;

      IF v_correct_count <> 1 THEN
        RAISE EXCEPTION 'Each sample question must have exactly one correct option.'
          USING ERRCODE = '23514';
      END IF;
    END LOOP;
  END IF;

  RETURN QUERY
  SELECT v_id, v_version, v_created;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_quiz_draft(
  p_quiz_content_id uuid,
  p_expected_version integer,
  p_eyebrow text,
  p_title text,
  p_intro text,
  p_closing_line text,
  p_questions jsonb
)
RETURNS TABLE (quiz_content_id uuid, version integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
  v_current_version integer;
  v_chapter_slug text;
  v_question jsonb;
  v_option jsonb;
  v_question_id uuid;
  v_q_order integer := 0;
  v_o_order integer;
  v_correct_count integer;
  v_question_count integer;
BEGIN
  SELECT qc.status, qc.version, qc.chapter_slug
    INTO v_status, v_current_version, v_chapter_slug
    FROM public.quiz_content AS qc
    WHERE qc.id = p_quiz_content_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz draft was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'Only a draft quiz can be saved.'
      USING ERRCODE = '23514';
  END IF;

  IF v_current_version IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'The quiz draft changed since it was loaded. Reload and try again.'
      USING ERRCODE = 'P0001';
  END IF;

  IF btrim(COALESCE(p_title, '')) = '' THEN
    RAISE EXCEPTION 'Quiz title is required.'
      USING ERRCODE = '23514';
  END IF;

  IF btrim(COALESCE(p_intro, '')) = '' THEN
    RAISE EXCEPTION 'Quiz introduction is required.'
      USING ERRCODE = '23514';
  END IF;

  IF btrim(COALESCE(p_closing_line, '')) = '' THEN
    RAISE EXCEPTION 'Quiz closing text is required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_questions IS NULL OR jsonb_typeof(p_questions) <> 'array' THEN
    RAISE EXCEPTION 'Quiz questions must be a JSON array.'
      USING ERRCODE = '23514';
  END IF;

  v_question_count := jsonb_array_length(p_questions);

  IF v_question_count < 1 OR v_question_count > 10 THEN
    RAISE EXCEPTION 'Quiz must contain 1 to 10 questions.'
      USING ERRCODE = '23514';
  END IF;

  FOR v_question IN
    SELECT value FROM jsonb_array_elements(p_questions)
  LOOP
    v_q_order := v_q_order + 1;

    IF btrim(COALESCE(v_question->>'prompt', '')) = '' THEN
      RAISE EXCEPTION 'Question prompt is required.'
        USING ERRCODE = '23514';
    END IF;

    IF jsonb_typeof(v_question->'options') <> 'array'
       OR jsonb_array_length(v_question->'options') <> 4 THEN
      RAISE EXCEPTION 'Each question must have exactly 4 options.'
        USING ERRCODE = '23514';
    END IF;

    v_o_order := 0;
    v_correct_count := 0;

    FOR v_option IN
      SELECT value FROM jsonb_array_elements(v_question->'options')
    LOOP
      v_o_order := v_o_order + 1;

      IF NOT (v_option->>'key' IN ('a', 'b', 'c', 'd')) THEN
        RAISE EXCEPTION 'Option key must be a, b, c, or d.'
          USING ERRCODE = '23514';
      END IF;

      IF btrim(COALESCE(v_option->>'label', '')) = '' THEN
        RAISE EXCEPTION 'Option label is required.'
          USING ERRCODE = '23514';
      END IF;

      IF COALESCE((v_option->>'isCorrect')::boolean, false) THEN
        v_correct_count := v_correct_count + 1;
      END IF;
    END LOOP;

    IF v_correct_count <> 1 THEN
      RAISE EXCEPTION 'Each question must have exactly one correct option.'
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  UPDATE public.quiz_content
  SET
    eyebrow = btrim(COALESCE(p_eyebrow, '')),
    title = btrim(p_title),
    intro = btrim(p_intro),
    closing_line = btrim(p_closing_line),
    is_sample_content = false,
    version = version + 1,
    updated_at = now()
  WHERE id = p_quiz_content_id;

  DELETE FROM public.quiz_questions
  WHERE quiz_content_id = p_quiz_content_id;

  v_q_order := 0;

  FOR v_question IN
    SELECT value FROM jsonb_array_elements(p_questions)
  LOOP
    v_q_order := v_q_order + 1;

    INSERT INTO public.quiz_questions (
      quiz_content_id,
      prompt,
      sort_order,
      is_active
    )
    VALUES (
      p_quiz_content_id,
      btrim(v_question->>'prompt'),
      v_q_order,
      COALESCE((v_question->>'isActive')::boolean, true)
    )
    RETURNING id INTO v_question_id;

    v_o_order := 0;

    FOR v_option IN
      SELECT value FROM jsonb_array_elements(v_question->'options')
    LOOP
      v_o_order := v_o_order + 1;

      INSERT INTO public.quiz_options (
        question_id,
        option_key,
        label,
        sort_order,
        is_correct
      )
      VALUES (
        v_question_id,
        v_option->>'key',
        btrim(v_option->>'label'),
        v_o_order,
        COALESCE((v_option->>'isCorrect')::boolean, false)
      );
    END LOOP;
  END LOOP;

  RETURN QUERY
  SELECT p_quiz_content_id, v_current_version + 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_quiz(
  p_quiz_content_id uuid,
  p_expected_version integer
)
RETURNS TABLE (
  published_quiz_content_id uuid,
  published_version integer,
  new_draft_quiz_content_id uuid,
  new_draft_version integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_status text;
  v_current_version integer;
  v_chapter_slug text;
  v_question_count integer;
  v_first_publish boolean;
  v_published_id uuid;
  v_new_draft_id uuid;
  v_new_draft_version integer;
  v_question record;
  v_new_question_id uuid;
BEGIN
  SELECT qc.status, qc.version, qc.chapter_slug
    INTO v_status, v_current_version, v_chapter_slug
    FROM public.quiz_content AS qc
    WHERE qc.id = p_quiz_content_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz draft was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'Only a draft quiz can be published.'
      USING ERRCODE = '23514';
  END IF;

  IF v_current_version IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'The quiz draft changed since it was loaded. Reload and try again.'
      USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.quiz_content AS qc
    WHERE qc.id = p_quiz_content_id
      AND qc.is_sample_content = true
  ) THEN
    RAISE EXCEPTION 'Sample quiz content cannot be published.'
      USING ERRCODE = '23514';
  END IF;

  SELECT count(*)::integer
    INTO v_question_count
    FROM public.quiz_questions AS qq
    WHERE qq.quiz_content_id = p_quiz_content_id
      AND qq.is_active = true;

  v_first_publish := NOT EXISTS (
    SELECT 1
    FROM public.quiz_content AS qc
    WHERE qc.chapter_slug = v_chapter_slug
      AND qc.status IN ('published', 'archived')
      AND qc.published_at IS NOT NULL
  );

  IF v_first_publish THEN
    IF v_question_count <> 6 THEN
      RAISE EXCEPTION 'First publication requires exactly 6 questions.'
        USING ERRCODE = '23514';
    END IF;
  ELSE
    IF v_question_count < 1 OR v_question_count > 10 THEN
      RAISE EXCEPTION 'Quiz must contain 1 to 10 questions.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.quiz_questions AS qq
    WHERE qq.quiz_content_id = p_quiz_content_id
      AND qq.is_active = true
      AND (
        btrim(qq.prompt) = ''
        OR (
          SELECT count(*)::integer
          FROM public.quiz_options AS qo
          WHERE qo.question_id = qq.id
        ) <> 4
        OR (
          SELECT count(*)::integer
          FROM public.quiz_options AS qo
          WHERE qo.question_id = qq.id
            AND qo.is_correct = true
        ) <> 1
        OR EXISTS (
          SELECT 1
          FROM public.quiz_options AS qo
          WHERE qo.question_id = qq.id
            AND btrim(qo.label) = ''
        )
      )
  ) THEN
    RAISE EXCEPTION 'Each active question must have a prompt, 4 options, and exactly one correct answer.'
      USING ERRCODE = '23514';
  END IF;

  SELECT qc.id
    INTO v_published_id
    FROM public.quiz_content AS qc
    WHERE qc.chapter_slug = v_chapter_slug
      AND qc.status = 'published'
    FOR UPDATE;

  IF v_published_id IS NOT NULL THEN
    UPDATE public.quiz_content
    SET status = 'archived',
        updated_at = now()
    WHERE id = v_published_id;
  END IF;

  UPDATE public.quiz_content
  SET
    status = 'published',
    published_at = now(),
    updated_at = now()
  WHERE id = p_quiz_content_id;

  SELECT COALESCE(MAX(qc.version), 0) + 1
    INTO v_new_draft_version
    FROM public.quiz_content AS qc
    WHERE qc.chapter_slug = v_chapter_slug;

  INSERT INTO public.quiz_content (
    chapter_slug,
    status,
    version,
    eyebrow,
    title,
    intro,
    closing_line,
    is_sample_content,
    published_at
  )
  SELECT
    qc.chapter_slug,
    'draft',
    v_new_draft_version,
    qc.eyebrow,
    qc.title,
    qc.intro,
    qc.closing_line,
    qc.is_sample_content,
    NULL
  FROM public.quiz_content AS qc
  WHERE qc.id = p_quiz_content_id
  RETURNING id INTO v_new_draft_id;

  FOR v_question IN
    SELECT qq.id, qq.prompt, qq.sort_order, qq.is_active
    FROM public.quiz_questions AS qq
    WHERE qq.quiz_content_id = p_quiz_content_id
    ORDER BY qq.sort_order
  LOOP
    INSERT INTO public.quiz_questions (
      quiz_content_id,
      prompt,
      sort_order,
      is_active
    )
    VALUES (
      v_new_draft_id,
      v_question.prompt,
      v_question.sort_order,
      v_question.is_active
    )
    RETURNING id INTO v_new_question_id;

    INSERT INTO public.quiz_options (
      question_id,
      option_key,
      label,
      sort_order,
      is_correct
    )
    SELECT
      v_new_question_id,
      qo.option_key,
      qo.label,
      qo.sort_order,
      qo.is_correct
    FROM public.quiz_options AS qo
    WHERE qo.question_id = v_question.id;
  END LOOP;

  RETURN QUERY
  SELECT
    p_quiz_content_id,
    v_current_version,
    v_new_draft_id,
    v_new_draft_version;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_quiz_version(
  p_source_id uuid,
  p_expected_version integer
)
RETURNS TABLE (new_draft_quiz_content_id uuid, new_draft_version integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_current_draft_id uuid;
  v_current_version integer;
  v_chapter_slug text;
  v_source_status text;
  v_source_sample boolean;
  v_source record;
  v_question record;
  v_new_question_id uuid;
  v_new_version integer;
BEGIN
  SELECT qc.id, qc.version, qc.chapter_slug
    INTO v_current_draft_id, v_current_version, v_chapter_slug
    FROM public.quiz_content AS qc
    WHERE qc.status = 'draft'
      AND qc.chapter_slug = (
        SELECT source.chapter_slug
        FROM public.quiz_content AS source
        WHERE source.id = p_source_id
      )
    FOR UPDATE;

  IF v_current_draft_id IS NULL THEN
    RAISE EXCEPTION 'Current quiz draft was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_current_version IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'The quiz draft changed since it was loaded. Reload and try again.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT qc.status, qc.is_sample_content, qc.chapter_slug
    INTO v_source_status, v_source_sample, v_chapter_slug
    FROM public.quiz_content AS qc
    WHERE qc.id = p_source_id
    FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source quiz version was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_source_status <> 'archived' THEN
    RAISE EXCEPTION 'Only an archived quiz version can be restored.'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.quiz_content
  SET
    status = 'archived',
    updated_at = now()
  WHERE id = v_current_draft_id;

  SELECT COALESCE(MAX(qc.version), 0) + 1
    INTO v_new_version
    FROM public.quiz_content AS qc
    WHERE qc.chapter_slug = v_chapter_slug;

  INSERT INTO public.quiz_content (
    chapter_slug,
    status,
    version,
    eyebrow,
    title,
    intro,
    closing_line,
    is_sample_content,
    published_at
  )
  SELECT
    qc.chapter_slug,
    'draft',
    v_new_version,
    qc.eyebrow,
    qc.title,
    qc.intro,
    qc.closing_line,
    qc.is_sample_content,
    NULL
  FROM public.quiz_content AS qc
  WHERE qc.id = p_source_id
  RETURNING id INTO v_current_draft_id;

  FOR v_question IN
    SELECT qq.id, qq.prompt, qq.sort_order, qq.is_active
    FROM public.quiz_questions AS qq
    WHERE qq.quiz_content_id = p_source_id
    ORDER BY qq.sort_order
  LOOP
    INSERT INTO public.quiz_questions (
      quiz_content_id,
      prompt,
      sort_order,
      is_active
    )
    VALUES (
      v_current_draft_id,
      v_question.prompt,
      v_question.sort_order,
      v_question.is_active
    )
    RETURNING id INTO v_new_question_id;

    INSERT INTO public.quiz_options (
      question_id,
      option_key,
      label,
      sort_order,
      is_correct
    )
    SELECT
      v_new_question_id,
      qo.option_key,
      qo.label,
      qo.sort_order,
      qo.is_correct
    FROM public.quiz_options AS qo
    WHERE qo.question_id = v_question.id;
  END LOOP;

  RETURN QUERY
  SELECT v_current_draft_id, v_new_version;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.ensure_quiz_draft(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.save_quiz_draft(uuid, integer, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.publish_quiz(uuid, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.restore_quiz_version(uuid, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.ensure_quiz_draft(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_quiz_draft(uuid, integer, text, text, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.publish_quiz(uuid, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.restore_quiz_version(uuid, integer) TO service_role;
