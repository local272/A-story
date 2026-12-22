-- Owner Studio 2.0: Atomic swap RPC for love_reasons reorder (Hardened)
-- Migration: 20261222100300_swap_love_reasons_rpc.sql
--
-- Replaces non-atomic two-step swaps with a single transactional RPC
-- using deterministic row-level locking.
--
-- STATUS: Local migration only. DO NOT apply to production without approval.

CREATE OR REPLACE FUNCTION public.swap_love_reasons(
  p_from_number integer,
  p_to_number integer
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_a public.love_reasons%ROWTYPE;
  v_b public.love_reasons%ROWTYPE;
  v_now timestamptz := now();
BEGIN
  IF p_from_number IS NULL OR p_to_number IS NULL
     OR p_from_number < 1 OR p_from_number > 10
     OR p_to_number < 1 OR p_to_number > 10
     OR p_from_number = p_to_number THEN
    RAISE EXCEPTION 'Invalid reason swap numbers.'
      USING ERRCODE = '23514';
  END IF;

  -- Lock rows in deterministic ascending reason_number order to avoid deadlocks.
  PERFORM 1
    FROM public.love_reasons
    WHERE reason_number IN (p_from_number, p_to_number)
    ORDER BY reason_number ASC
    FOR UPDATE;

  SELECT * INTO v_a
    FROM public.love_reasons
    WHERE reason_number = p_from_number;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reason not found.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_b
    FROM public.love_reasons
    WHERE reason_number = p_to_number;

  IF FOUND THEN
    UPDATE public.love_reasons
    SET
      title = v_b.title,
      message = v_b.message,
      is_published = v_b.is_published,
      updated_at = v_now
    WHERE id = v_a.id;

    UPDATE public.love_reasons
    SET
      title = v_a.title,
      message = v_a.message,
      is_published = v_a.is_published,
      updated_at = v_now
    WHERE id = v_b.id;
  ELSE
    UPDATE public.love_reasons
    SET
      reason_number = p_to_number,
      updated_at = v_now
    WHERE id = v_a.id;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.swap_love_reasons(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.swap_love_reasons(integer, integer) TO service_role;
