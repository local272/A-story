-- Owner Studio 2.0: Chapter display settings (Hardened / Deferred)
-- Migration: 20261222100100_chapter_settings.sql
--
-- Stores ONLY safe display metadata (title override, subtitle override,
-- display visibility toggle).
-- Guest progression order, sequential unlock rules, contentStatus, access
-- permissions, and Chapter 13 special bypass remain strictly code-controlled.
--
-- STATUS: Local migration only. DO NOT apply to production without approval.
-- DO NOT apply to production without approval.

CREATE TABLE IF NOT EXISTS public.chapter_settings (
  chapter_slug text PRIMARY KEY CHECK (
    chapter_slug IN (
      'relationship-timeline',
      'memories-gallery',
      'ten-reasons',
      'story-quiz',
      'treasure-hunt',
      'photo-puzzle',
      'scratch-cards',
      'wheel-of-wishes',
      'our-constellation',
      'personal-letter',
      'open-when-letters',
      'virtual-gifts',
      'birthday-cake',
      'confetti-fireworks',
      'final-birthday-message'
    )
  ),
  display_title text CHECK (display_title IS NULL OR char_length(display_title) <= 120),
  display_subtitle text CHECK (display_subtitle IS NULL OR char_length(display_subtitle) <= 200),
  is_visible boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.chapter_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.chapter_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.chapter_settings TO service_role;

CREATE OR REPLACE FUNCTION public.touch_chapter_settings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.touch_chapter_settings_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS chapter_settings_touch_updated_at ON public.chapter_settings;
CREATE TRIGGER chapter_settings_touch_updated_at
  BEFORE UPDATE ON public.chapter_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_chapter_settings_updated_at();
