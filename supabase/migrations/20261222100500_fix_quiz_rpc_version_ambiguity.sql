-- Fix PL/pgSQL OUT parameter `version` ambiguity (SQLSTATE 42702)
-- in ensure_quiz_draft() and save_quiz_draft() from 20261221120000_quiz_content_versions.sql.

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

  INSERT INTO public.quiz_content AS qc (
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
  RETURNING qc.id, qc.version INTO v_id, v_version;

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
  v_seen_keys text[];
  v_key text;
  v_is_active boolean;
BEGIN
  IF p_quiz_content_id IS NULL THEN
    RAISE EXCEPTION 'Quiz content id is required.'
      USING ERRCODE = '23514';
  END IF;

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
    RAISE EXCEPTION 'Only the current draft can be saved.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_expected_version IS NULL OR v_current_version <> p_expected_version THEN
    RAISE EXCEPTION 'Quiz draft version conflict.'
      USING ERRCODE = 'P0001';
  END IF;

  IF btrim(COALESCE(p_title, '')) = ''
     OR btrim(COALESCE(p_intro, '')) = ''
     OR btrim(COALESCE(p_closing_line, '')) = '' THEN
    RAISE EXCEPTION 'Quiz title, intro, and closing line are required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_questions IS NULL OR jsonb_typeof(p_questions) <> 'array' THEN
    RAISE EXCEPTION 'Questions must be a JSON array.'
      USING ERRCODE = '23514';
  END IF;

  IF jsonb_array_length(p_questions) < 1
     OR jsonb_array_length(p_questions) > 10 THEN
    RAISE EXCEPTION 'Quiz must contain between 1 and 10 questions.'
      USING ERRCODE = '23514';
  END IF;

  FOR v_question IN
    SELECT value FROM jsonb_array_elements(p_questions)
  LOOP
    IF btrim(COALESCE(v_question->>'prompt', '')) = '' THEN
      RAISE EXCEPTION 'Every question must have a prompt.'
        USING ERRCODE = '23514';
    END IF;

    IF jsonb_typeof(v_question->'options') <> 'array'
       OR jsonb_array_length(v_question->'options') <> 4 THEN
      RAISE EXCEPTION 'Every question must have exactly 4 options.'
        USING ERRCODE = '23514';
    END IF;

    v_correct_count := 0;
    v_seen_keys := ARRAY[]::text[];

    FOR v_option IN
      SELECT value FROM jsonb_array_elements(v_question->'options')
    LOOP
      v_key := v_option->>'key';

      IF NOT (v_key IN ('a', 'b', 'c', 'd')) THEN
        RAISE EXCEPTION 'Option keys must be a, b, c, or d.'
          USING ERRCODE = '23514';
      END IF;

      IF v_key = ANY(v_seen_keys) THEN
        RAISE EXCEPTION 'Option keys must be unique within a question.'
          USING ERRCODE = '23514';
      END IF;

      v_seen_keys := array_append(v_seen_keys, v_key);

      IF btrim(COALESCE(v_option->>'label', '')) = '' THEN
        RAISE EXCEPTION 'Every option must have a label.'
          USING ERRCODE = '23514';
      END IF;

      IF COALESCE((v_option->>'isCorrect')::boolean, false) THEN
        v_correct_count := v_correct_count + 1;
      END IF;
    END LOOP;

    IF v_correct_count <> 1 THEN
      RAISE EXCEPTION 'Every question must have exactly one correct option.'
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  UPDATE public.quiz_content AS qc
  SET
    eyebrow = btrim(COALESCE(p_eyebrow, '')),
    title = btrim(p_title),
    intro = btrim(p_intro),
    closing_line = btrim(p_closing_line),
    is_sample_content = false,
    version = qc.version + 1,
    updated_at = now()
  WHERE qc.id = p_quiz_content_id;

  DELETE FROM public.quiz_questions AS qq
  WHERE qq.quiz_content_id = p_quiz_content_id;

  v_q_order := 0;

  FOR v_question IN
    SELECT value FROM jsonb_array_elements(p_questions)
  LOOP
    v_q_order := v_q_order + 1;
    v_is_active := COALESCE((v_question->>'isActive')::boolean, true);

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
      v_is_active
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

REVOKE EXECUTE ON FUNCTION public.ensure_quiz_draft(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.save_quiz_draft(uuid, integer, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_quiz_draft(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_quiz_draft(uuid, integer, text, text, text, text, jsonb) TO service_role;
