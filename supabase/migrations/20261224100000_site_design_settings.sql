-- Owner Control Centre: Global Visual Design Settings (Hardened)
-- Migration: 20261224100000_site_design_settings.sql
--
-- Stores allowlisted global blush-pink visual tokens only.
-- Never stores arbitrary CSS, HTML, or JavaScript.
--
-- STATUS: Local migration only. DO NOT apply to production without approval.

CREATE TABLE IF NOT EXISTS public.site_design_settings (
  id text PRIMARY KEY CHECK (id = 'global'),
  settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.site_design_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_design_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.site_design_settings TO service_role;

CREATE OR REPLACE FUNCTION public.touch_site_design_settings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.touch_site_design_settings_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS site_design_settings_touch_updated_at ON public.site_design_settings;
CREATE TRIGGER site_design_settings_touch_updated_at
  BEFORE UPDATE ON public.site_design_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_site_design_settings_updated_at();
