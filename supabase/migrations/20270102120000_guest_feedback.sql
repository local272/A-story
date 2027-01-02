-- Private guest feedback submissions for Chapter 16 ("A Little Note for Us").
-- Accessible only via service_role / authenticated Owner Studio APIs.

CREATE TABLE IF NOT EXISTS public.guest_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rating smallint NULL CHECK (rating IS NULL OR (rating >= 1 AND rating <= 5)),
  favorite_chapter text NULL,
  loved_most text NULL,
  suggestions text NULL,
  personal_message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS guest_feedback_created_at_idx
  ON public.guest_feedback (created_at DESC);

ALTER TABLE public.guest_feedback ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.guest_feedback FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.guest_feedback TO service_role;
