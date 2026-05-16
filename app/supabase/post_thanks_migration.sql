-- Teşekkürler (post_thanks) — likes ile aynı mantık
-- Supabase SQL Editor'da çalıştırın

CREATE TABLE IF NOT EXISTS public.post_thanks (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_post_thanks_post ON public.post_thanks(post_id);

ALTER TABLE public.post_thanks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "post_thanks_select" ON public.post_thanks;
CREATE POLICY "post_thanks_select" ON public.post_thanks
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.posts p
      JOIN public.household_members hm ON p.household_id = hm.household_id
      WHERE p.id = post_thanks.post_id AND hm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "post_thanks_insert" ON public.post_thanks;
CREATE POLICY "post_thanks_insert" ON public.post_thanks
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.posts p
      JOIN public.household_members hm ON p.household_id = hm.household_id
      WHERE p.id = post_thanks.post_id AND hm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "post_thanks_delete" ON public.post_thanks;
CREATE POLICY "post_thanks_delete" ON public.post_thanks
  FOR DELETE USING (auth.uid() = user_id);
