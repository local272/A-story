-- Owner Studio 2.0: Versioned static chapter content storage (Hardened)
-- Migration: 20261222100000_chapter_content_versions.sql
--
-- Supports Chapters 5, 6, 7, 8, 9, 10, 11, and 13.
-- Does NOT duplicate timeline_events, memories, love_reasons, or quiz_content.
--
-- STATUS: Local migration only. DO NOT apply to production without approval.

CREATE TABLE IF NOT EXISTS public.chapter_content (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_slug text NOT NULL CHECK (
    chapter_slug IN (
      'treasure-hunt',
      'photo-puzzle',
      'scratch-cards',
      'wheel-of-wishes',
      'our-constellation',
      'personal-letter',
      'open-when-letters',
      'birthday-cake'
    )
  ),
  status text NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  version integer NOT NULL CHECK (version >= 1),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  is_sample_content boolean NOT NULL DEFAULT true,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chapter_content_slug_version_unique
    UNIQUE (chapter_slug, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS chapter_content_one_draft_per_slug
  ON public.chapter_content (chapter_slug)
  WHERE status = 'draft';

CREATE UNIQUE INDEX IF NOT EXISTS chapter_content_one_published_per_slug
  ON public.chapter_content (chapter_slug)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS chapter_content_slug_status_idx
  ON public.chapter_content (chapter_slug, status, version DESC);

ALTER TABLE public.chapter_content ENABLE ROW LEVEL SECURITY;

-- Least-privilege table grants: no browser-role access.
REVOKE ALL ON TABLE public.chapter_content FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.chapter_content TO service_role;

-- ---------------------------------------------------------------------------
-- Atomic RPC: save_chapter_draft (mandatory expected_version, race-safe)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_chapter_draft(
  p_chapter_slug text,
  p_expected_version integer,
  p_payload jsonb,
  p_is_sample_content boolean DEFAULT false
)
RETURNS TABLE (chapter_content_id uuid, version integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_current_version integer;
  v_next_version integer;
BEGIN
  IF p_chapter_slug IS NULL OR btrim(p_chapter_slug) = '' THEN
    RAISE EXCEPTION 'Chapter slug is required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_chapter_slug NOT IN (
    'treasure-hunt',
    'photo-puzzle',
    'scratch-cards',
    'wheel-of-wishes',
    'our-constellation',
    'personal-letter',
    'open-when-letters',
    'birthday-cake'
  ) THEN
    RAISE EXCEPTION 'Unsupported chapter slug.'
      USING ERRCODE = '23514';
  END IF;

  IF p_expected_version IS NULL OR p_expected_version < 0 THEN
    RAISE EXCEPTION 'Expected version is required and must be a non-negative integer.'
      USING ERRCODE = '23514';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Chapter payload must be a JSON object.'
      USING ERRCODE = '23514';
  END IF;

  -- Serialize concurrent writes for the same chapter slug inside the transaction.
  PERFORM pg_advisory_xact_lock(hashtext('chapter_content:' || p_chapter_slug));

  SELECT cc.id, cc.version
    INTO v_id, v_current_version
    FROM public.chapter_content AS cc
    WHERE cc.chapter_slug = p_chapter_slug
      AND cc.status = 'draft'
    FOR UPDATE;

  IF v_id IS NULL THEN
    -- First draft creation requires explicit expected_version = 0.
    IF p_expected_version <> 0 THEN
      RAISE EXCEPTION 'The chapter draft changed since it was loaded. Reload and try again.'
        USING ERRCODE = 'P0001';
    END IF;

    SELECT COALESCE(MAX(cc.version), 0) + 1
      INTO v_next_version
      FROM public.chapter_content AS cc
      WHERE cc.chapter_slug = p_chapter_slug;

    BEGIN
      INSERT INTO public.chapter_content (
        chapter_slug,
        status,
        version,
        payload,
        is_sample_content
      )
      VALUES (
        p_chapter_slug,
        'draft',
        v_next_version,
        p_payload,
        COALESCE(p_is_sample_content, false)
      )
      RETURNING id, public.chapter_content.version INTO v_id, v_next_version;
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'The chapter draft changed since it was loaded. Reload and try again.'
        USING ERRCODE = 'P0001';
    END;

    RETURN QUERY SELECT v_id, v_next_version;
    RETURN;
  END IF;

  IF v_current_version IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'The chapter draft changed since it was loaded. Reload and try again.'
      USING ERRCODE = 'P0001';
  END IF;

  v_next_version := v_current_version + 1;

  UPDATE public.chapter_content
  SET
    payload = p_payload,
    is_sample_content = COALESCE(p_is_sample_content, false),
    version = v_next_version,
    updated_at = now()
  WHERE id = v_id;

  RETURN QUERY SELECT v_id, v_next_version;
END;
$$;

-- ---------------------------------------------------------------------------
-- Atomic RPC: publish_chapter_content (mandatory expected_version)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.publish_chapter_content(
  p_chapter_slug text,
  p_expected_version integer
)
RETURNS TABLE (
  published_id uuid,
  published_version integer,
  new_draft_id uuid,
  new_draft_version integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_draft_id uuid;
  v_draft_version integer;
  v_draft_sample boolean;
  v_draft_payload jsonb;
  v_published_id uuid;
  v_new_draft_id uuid;
  v_new_draft_version integer;
BEGIN
  IF p_chapter_slug IS NULL OR btrim(p_chapter_slug) = '' THEN
    RAISE EXCEPTION 'Chapter slug is required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_expected_version IS NULL OR p_expected_version < 1 THEN
    RAISE EXCEPTION 'Expected version is required and must be a positive integer.'
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('chapter_content:' || p_chapter_slug));

  SELECT cc.id, cc.version, cc.is_sample_content, cc.payload
    INTO v_draft_id, v_draft_version, v_draft_sample, v_draft_payload
    FROM public.chapter_content AS cc
    WHERE cc.chapter_slug = p_chapter_slug
      AND cc.status = 'draft'
    FOR UPDATE;

  IF v_draft_id IS NULL THEN
    RAISE EXCEPTION 'No draft exists for this chapter.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_draft_version IS DISTINCT FROM p_expected_version THEN
    RAISE EXCEPTION 'The chapter draft changed since it was loaded. Reload and try again.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_draft_sample THEN
    RAISE EXCEPTION 'Sample chapter content cannot be published as final birthday content.'
      USING ERRCODE = '23514';
  END IF;

  -- Layered DB-level sample, structure, and placeholder checks so direct RPC
  -- calls cannot bypass application-layer publishing rules.
  IF v_draft_payload IS NULL OR jsonb_typeof(v_draft_payload) <> 'object' THEN
    RAISE EXCEPTION 'Chapter payload must be a JSON object.'
      USING ERRCODE = '23514';
  END IF;

  -- Safe JSONB boolean check (never casts arbitrary strings to boolean).
  IF v_draft_payload ? 'isSampleContent' THEN
    IF jsonb_typeof(v_draft_payload->'isSampleContent') <> 'boolean' THEN
      RAISE EXCEPTION 'Field "isSampleContent" must be a JSON boolean.'
        USING ERRCODE = '23514';
    END IF;
    IF (v_draft_payload->'isSampleContent')::text = 'true' THEN
      RAISE EXCEPTION 'Sample chapter content cannot be published as final birthday content.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  -- Check nested collection types, safe boolean isSample flags, and known fixtures.
  DECLARE
    v_col text;
    v_arr jsonb;
    v_item jsonb;
    v_photo_src text;
  BEGIN
    FOREACH v_col IN ARRAY ARRAY['clues', 'cards', 'segments', 'stars', 'envelopes']
    LOOP
      IF v_draft_payload ? v_col THEN
        v_arr := v_draft_payload->v_col;
        IF jsonb_typeof(v_arr) <> 'array' THEN
          RAISE EXCEPTION 'Collection "%" must be a JSON array.', v_col
            USING ERRCODE = '23514';
        END IF;

        FOR v_item IN SELECT value FROM jsonb_array_elements(v_arr)
        LOOP
          IF jsonb_typeof(v_item) <> 'object' THEN
            RAISE EXCEPTION 'Each entry in "%" must be a JSON object.', v_col
              USING ERRCODE = '23514';
          END IF;

          IF v_item ? 'isSample' THEN
            IF jsonb_typeof(v_item->'isSample') <> 'boolean' THEN
              RAISE EXCEPTION 'Field "isSample" in "%" must be a JSON boolean.', v_col
                USING ERRCODE = '23514';
            END IF;
            IF (v_item->'isSample')::text = 'true' THEN
              RAISE EXCEPTION 'Cannot publish: "%" contains unresolved sample items.', v_col
                USING ERRCODE = '23514';
            END IF;
          END IF;
        END LOOP;
      END IF;
    END LOOP;

    -- Chapter-specific required collection, placeholder, and known fixture checks.
    IF p_chapter_slug = 'photo-puzzle' THEN
      v_photo_src := btrim(COALESCE(v_draft_payload->>'photoSrc', ''));
      IF v_photo_src = ''
         OR v_photo_src = '/flowers/flower-07.png'
         OR v_photo_src LIKE '//%'
         OR v_photo_src ~* '^(https?:|data:|javascript:)'
         OR v_photo_src LIKE '%..%' THEN
        RAISE EXCEPTION 'Photo Puzzle cannot be published with a placeholder or invalid photoSrc.'
          USING ERRCODE = '23514';
      END IF;
      IF btrim(COALESCE(v_draft_payload->>'photoAlt', '')) = 'Temporary placeholder photograph for the puzzle' THEN
        RAISE EXCEPTION 'Photo Puzzle alt text still matches the temporary placeholder fixture.'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'treasure-hunt' THEN
      IF jsonb_typeof(v_draft_payload->'clues') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_draft_payload->'clues') <> 5 THEN
        RAISE EXCEPTION 'Treasure Hunt requires exactly 5 clues before publishing.'
          USING ERRCODE = '23514';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(v_draft_payload->'clues') AS item
        WHERE btrim(COALESCE(item->>'riddle', '')) IN (
          'I have petals, not pages. I open my face to the morning sun and I was the first thing I ever brought you. What am I?',
          'I change my shape but never lose my place. I pull the sea, and I have watched you fall asleep more nights than I can count. What am I?',
          'I am small and silver. I open a door that is not a house, and I keep something safe that only two people know. What am I?',
          'I am old, I am far, and I twinkle on a clear night. We once named one together and promised to keep looking up. What am I?',
          'I cannot be bought, wrapped or posted. I grow when you say me out loud, and I am the only treasure worth the walk. What am I?'
        )
      ) THEN
        RAISE EXCEPTION 'Treasure Hunt contains unchanged sample clue riddle(s).'
          USING ERRCODE = '23514';
      END IF;
      IF btrim(COALESCE(v_draft_payload->>'treasureLine', '')) =
         'No gold, no jewels. Just a map that led me back to you, and a heart that was yours the whole time. Keep this one close.' THEN
        RAISE EXCEPTION 'Treasure Hunt final message still matches the sample fixture.'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'scratch-cards' THEN
      IF jsonb_typeof(v_draft_payload->'cards') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_draft_payload->'cards') < 3
         OR jsonb_array_length(v_draft_payload->'cards') > 10 THEN
        RAISE EXCEPTION 'Scratch Cards requires 3 to 10 cards before publishing.'
          USING ERRCODE = '23514';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(v_draft_payload->'cards') AS item
        WHERE btrim(COALESCE(item->>'message', '')) IN (
          'A slow morning with coffee and nowhere to be.',
          'A walk that ends with ice cream and a sunset.',
          'A handwritten note tucked into your bag.',
          'A quiet evening with your favorite film.',
          'A promise to listen, always, on the hard days.'
        )
      ) THEN
        RAISE EXCEPTION 'Scratch Cards contains unchanged sample card message(s).'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'wheel-of-wishes' THEN
      IF jsonb_typeof(v_draft_payload->'segments') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_draft_payload->'segments') < 4
         OR jsonb_array_length(v_draft_payload->'segments') > 12 THEN
        RAISE EXCEPTION 'Surprise Wheel requires 4 to 12 segments before publishing.'
          USING ERRCODE = '23514';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(v_draft_payload->'segments') AS item
        WHERE btrim(COALESCE(item->>'note', '')) IN (
          'Warm water, rose petals and no phone. Take all the time you want.',
          'A slow morning tray: something warm, something sweet, and a note on the napkin.',
          'Kitchen light down, one favourite song, nowhere else to be.',
          'Words I would rather write than say, sealed and left for you to find.',
          'Two spoons, one shared plate, and a table by the window.',
          'Your pick, your snacks, and my full attention.',
          'A small bouquet waiting where you least expect it.',
          'Name it and it is yours. The wheel will not argue.'
        )
      ) THEN
        RAISE EXCEPTION 'Surprise Wheel contains unchanged sample segment note(s).'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'our-constellation' THEN
      IF jsonb_typeof(v_draft_payload->'stars') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_draft_payload->'stars') <> 12 THEN
        RAISE EXCEPTION 'Our Constellation requires exactly 12 stars before publishing.'
          USING ERRCODE = '23514';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(v_draft_payload->'stars') AS item
        WHERE btrim(COALESCE(item->>'message', '')) IN (
          'Every story we tell starts with the same small word: us.',
          'Your laugh is the sound I look for in a crowded room.',
          'I would cross a whole sky to stand beside you.',
          'You make the quiet parts of life feel full.',
          'Some nights I still cannot believe you chose me.',
          'You are the soft place I return to.',
          'Loving you is the easiest thing I have ever done.',
          'I keep every ordinary day with you like a small treasure.',
          'The stars are only doing what your eyes already do.',
          'You are my favourite reason to look up.',
          'Even from far away, we would still find each other.',
          'If I could wish on every star, I would wish for more time with you.'
        )
      ) THEN
        RAISE EXCEPTION 'Our Constellation contains unchanged sample star message(s).'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'personal-letter' THEN
      IF btrim(COALESCE(v_draft_payload->>'completedLine', '')) =
         'Nine small pieces, one shape I would choose again and again. Keep this one close.' THEN
        RAISE EXCEPTION 'Love Puzzle closing message still matches the sample fixture.'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'open-when-letters' THEN
      IF jsonb_typeof(v_draft_payload->'envelopes') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_draft_payload->'envelopes') < 1
         OR jsonb_array_length(v_draft_payload->'envelopes') > 10 THEN
        RAISE EXCEPTION 'Open When Letters requires 1 to 10 envelopes before publishing.'
          USING ERRCODE = '23514';
      END IF;
      IF EXISTS (
        SELECT 1
        FROM jsonb_array_elements(v_draft_payload->'envelopes') AS item
        WHERE btrim(replace(COALESCE(item->>'body', ''), E'\r\n', E'\n')) IN (
          $ow1$I know the shape of this silence. It is the kind that comes with a cup of tea gone cold and a quiet room that used to hold two voices.

If you are reading this, I am not there the way you wanted me to be. So let me tell you what I would say if I were: I miss you too. I miss the way you laugh at nothing. I miss your hand finding mine without asking. I miss being the reason your day got a little softer.

Keep this envelope near. Open it when the distance feels too wide. It does not make me there, but it does remind you that I am holding you in my thoughts, exactly where you are.$ow1$,
          $ow2$You do not have to earn a smile today. You do not have to fix anything first. You do not have to be brave, or tidy, or ready.

I am sending this one with a ridiculous amount of hope, because you have a way of making ordinary things feel like small miracles. The kettle whistling. A shoe left by the door. Your hair when you have not checked the mirror. I love these things because they are yours.

If you need a smile, here is one: somewhere in the world, at this very moment, I am remembering the day your laugh made me feel like the luckiest person in it. That is still true. It is still me.$ow2$,
          $ow3$I am not going to tell you to cheer up. Some days are low on purpose, and they are allowed to be. Some days the sky inside you goes grey, and that does not make you less lovely. It just makes you human, which is more than enough for me.

When this feeling comes, I want you to remember two things. First, you have already survived every hard day that led to this one. Second, you do not have to carry it alone, even when it feels that way. I am keeping a place for you in my thoughts, and I am proud of you for getting through today.

Rest if you need to. Breathe if you can. Come back to this letter whenever you need a steady place to land.$ow3$,
          $ow4$Courage does not always look brave from the outside. Sometimes it is just a hand on the doorknob. Sometimes it is a breath you take before a hard conversation. Sometimes it is getting dressed when everything in you wants to stay under the blanket.

Whatever you are facing right now, I am not asking you to be fearless. I am asking you to take the next small step. Just one. The rest can wait. You have done hard things before, and you have done them with a heart that is stronger than it lets on.

I will be cheering for you from wherever I am. And when you come out the other side, I will still be here, just as glad to hear about it as I was to imagine it.$ow4$,
          $ow5$If you are reading this, you are in one of those moments when memory feels like a warm room you can step back into.

Remember us as we were: not perfect, not polished, just real. Remember the little things that never made it onto any grand stage. The way you looked when you thought no one was watching. The things we said that were not clever, only true. The ordinary afternoons that felt like the whole world.

Remember that what we had was not a story written for anyone else. It was ours, in our own messy, tender, stubborn way. And if you need to remember it again tomorrow, or next month, or years from now, this letter is here to say: I remember too. I will always remember.$ow5$
        )
      ) THEN
        RAISE EXCEPTION 'Open When Letters contains unchanged sample letter body(ies).'
          USING ERRCODE = '23514';
      END IF;
    ELSIF p_chapter_slug = 'birthday-cake' THEN
      IF btrim(COALESCE(v_draft_payload->>'finaleTitle', '')) = 'You are the wish I keep making.'
         AND btrim(COALESCE(v_draft_payload->>'finaleLine', '')) = 'Happy birthday to the one who makes ordinary days glow.' THEN
        RAISE EXCEPTION 'Birthday Cake finale copy still matches the sample fixture.'
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END;

  SELECT cc.id
    INTO v_published_id
    FROM public.chapter_content AS cc
    WHERE cc.chapter_slug = p_chapter_slug
      AND cc.status = 'published'
    FOR UPDATE;

  IF v_published_id IS NOT NULL THEN
    UPDATE public.chapter_content
    SET status = 'archived', updated_at = now()
    WHERE id = v_published_id;
  END IF;

  UPDATE public.chapter_content
  SET status = 'published', published_at = now(), updated_at = now()
  WHERE id = v_draft_id;

  SELECT COALESCE(MAX(cc.version), 0) + 1
    INTO v_new_draft_version
    FROM public.chapter_content AS cc
    WHERE cc.chapter_slug = p_chapter_slug;

  INSERT INTO public.chapter_content (
    chapter_slug,
    status,
    version,
    payload,
    is_sample_content,
    published_at
  )
  VALUES (
    p_chapter_slug,
    'draft',
    v_new_draft_version,
    v_draft_payload,
    false,
    NULL
  )
  RETURNING id INTO v_new_draft_id;

  RETURN QUERY SELECT v_draft_id, v_draft_version, v_new_draft_id, v_new_draft_version;
END;
$$;

-- ---------------------------------------------------------------------------
-- Atomic RPC: restore_chapter_version (chapter-isolated + mandatory version)
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.restore_chapter_version(uuid, integer);

CREATE OR REPLACE FUNCTION public.restore_chapter_version(
  p_chapter_slug text,
  p_source_id uuid,
  p_expected_version integer
)
RETURNS TABLE (new_draft_id uuid, new_draft_version integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_slug text;
  v_source_status text;
  v_source_payload jsonb;
  v_source_sample boolean;
  v_current_draft_id uuid;
  v_current_version integer;
  v_new_version integer;
  v_new_draft_id uuid;
BEGIN
  IF p_chapter_slug IS NULL OR btrim(p_chapter_slug) = '' THEN
    RAISE EXCEPTION 'Chapter slug is required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_source_id IS NULL THEN
    RAISE EXCEPTION 'Source version id is required.'
      USING ERRCODE = '23514';
  END IF;

  IF p_expected_version IS NULL OR p_expected_version < 0 THEN
    RAISE EXCEPTION 'Expected version is required and must be a non-negative integer.'
      USING ERRCODE = '23514';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('chapter_content:' || p_chapter_slug));

  SELECT cc.chapter_slug, cc.status, cc.payload, cc.is_sample_content
    INTO v_slug, v_source_status, v_source_payload, v_source_sample
    FROM public.chapter_content AS cc
    WHERE cc.id = p_source_id
      AND cc.chapter_slug = p_chapter_slug
    FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source chapter version was not found for this chapter.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_source_status NOT IN ('archived', 'published') THEN
    RAISE EXCEPTION 'Only an archived or published version can be restored.'
      USING ERRCODE = '23514';
  END IF;

  SELECT cc.id, cc.version
    INTO v_current_draft_id, v_current_version
    FROM public.chapter_content AS cc
    WHERE cc.chapter_slug = v_slug
      AND cc.status = 'draft'
    FOR UPDATE;

  IF v_current_draft_id IS NULL THEN
    IF p_expected_version <> 0 THEN
      RAISE EXCEPTION 'The chapter draft changed since it was loaded. Reload and try again.'
        USING ERRCODE = 'P0001';
    END IF;
  ELSE
    IF v_current_version IS DISTINCT FROM p_expected_version THEN
      RAISE EXCEPTION 'The chapter draft changed since it was loaded. Reload and try again.'
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.chapter_content
    SET status = 'archived', updated_at = now()
    WHERE id = v_current_draft_id;
  END IF;

  SELECT COALESCE(MAX(cc.version), 0) + 1
    INTO v_new_version
    FROM public.chapter_content AS cc
    WHERE cc.chapter_slug = v_slug;

  INSERT INTO public.chapter_content (
    chapter_slug,
    status,
    version,
    payload,
    is_sample_content,
    published_at
  )
  VALUES (
    v_slug,
    'draft',
    v_new_version,
    v_source_payload,
    v_source_sample,
    NULL
  )
  RETURNING id INTO v_new_draft_id;

  RETURN QUERY SELECT v_new_draft_id, v_new_version;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_chapter_draft(text, integer, jsonb, boolean) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.publish_chapter_content(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.restore_chapter_version(text, uuid, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.save_chapter_draft(text, integer, jsonb, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.publish_chapter_content(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.restore_chapter_version(text, uuid, integer) TO service_role;
