-- Household v2: max 2 admin, onaylı katılım, visibility (household/private)
-- Supabase SQL Editor'da households_migration.sql sonrası çalıştırın

-- ---------------------------------------------------------------------------
-- Şema
-- ---------------------------------------------------------------------------
ALTER TABLE public.households
  ADD COLUMN IF NOT EXISTS max_members int NOT NULL DEFAULT 2;

ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'household'
  CHECK (visibility IN ('household', 'private'));

CREATE TABLE IF NOT EXISTS public.household_join_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_code text NOT NULL,
  display_name text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_hjr_one_pending_per_user
  ON public.household_join_requests (user_id)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_hjr_household_pending
  ON public.household_join_requests (household_id)
  WHERE status = 'pending';

-- ---------------------------------------------------------------------------
-- Yardımcı: evdeki üye sayısı
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.household_member_count(p_household_id uuid)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int FROM public.household_members WHERE household_id = p_household_id;
$$;

-- ---------------------------------------------------------------------------
-- ensure_own_household: yalnızca hiç üyelik yoksa yeni ev
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_own_household()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  hid uuid;
  existing_hid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  SELECT household_id INTO existing_hid
  FROM public.household_members
  WHERE user_id = uid
  LIMIT 1;

  IF existing_hid IS NOT NULL THEN
    SELECT active_household_id INTO hid FROM public.profiles WHERE id = uid;
    IF hid IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.household_members
      WHERE household_id = hid AND user_id = uid
    ) THEN
      RETURN hid;
    END IF;
    UPDATE public.profiles SET active_household_id = existing_hid WHERE id = uid;
    RETURN existing_hid;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.household_join_requests
    WHERE user_id = uid AND status = 'pending'
  ) THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.households (invite_code, name, max_members)
  VALUES (public.generate_invite_code(), 'Evim', 2)
  RETURNING id INTO hid;

  INSERT INTO public.household_members (household_id, user_id, role)
  VALUES (hid, uid, 'admin');

  UPDATE public.profiles SET active_household_id = hid WHERE id = uid;

  RETURN hid;
END;
$$;

-- ---------------------------------------------------------------------------
-- Katılım talebi (kod + isim)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_household_join(p_code text, p_display_name text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  code_clean text := upper(trim(p_code));
  name_clean text := trim(p_display_name);
  prof_name text;
  target_id uuid;
  member_cnt int;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authenticated');
  END IF;
  IF length(code_clean) < 4 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_code');
  END IF;
  IF length(name_clean) < 1 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_name');
  END IF;

  IF EXISTS (SELECT 1 FROM public.household_members WHERE user_id = uid) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_in_household');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.household_join_requests
    WHERE user_id = uid AND status = 'pending'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pending_exists');
  END IF;

  SELECT display_name INTO prof_name FROM public.profiles WHERE id = uid;
  IF prof_name IS NULL OR lower(trim(prof_name)) <> lower(name_clean) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'display_name_mismatch');
  END IF;

  SELECT id INTO target_id
  FROM public.households
  WHERE invite_code = code_clean
  LIMIT 1;

  IF target_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'code_not_found');
  END IF;

  member_cnt := public.household_member_count(target_id);
  IF member_cnt >= (SELECT max_members FROM public.households WHERE id = target_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'household_full');
  END IF;

  INSERT INTO public.household_join_requests (
    household_id, user_id, invite_code, display_name, status
  ) VALUES (target_id, uid, code_clean, name_clean, 'pending');

  RETURN jsonb_build_object('ok', true, 'household_id', target_id::text, 'status', 'pending');
END;
$$;

-- ---------------------------------------------------------------------------
-- Talep onay / red
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.approve_household_join(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  req record;
  member_cnt int;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authenticated');
  END IF;

  SELECT * INTO req
  FROM public.household_join_requests
  WHERE id = p_request_id AND status = 'pending';

  IF req IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'request_not_found');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = req.household_id AND user_id = uid AND role = 'admin'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authorized');
  END IF;

  member_cnt := public.household_member_count(req.household_id);
  IF member_cnt >= (SELECT max_members FROM public.households WHERE id = req.household_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'household_full');
  END IF;

  INSERT INTO public.household_members (household_id, user_id, role)
  VALUES (req.household_id, req.user_id, 'admin')
  ON CONFLICT (household_id, user_id) DO UPDATE SET role = 'admin';

  UPDATE public.profiles
  SET active_household_id = req.household_id
  WHERE id = req.user_id;

  UPDATE public.household_join_requests
  SET status = 'approved', reviewed_by = uid
  WHERE id = p_request_id;

  RETURN jsonb_build_object('ok', true, 'household_id', req.household_id::text);
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_household_join(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  req record;
BEGIN
  IF uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authenticated');
  END IF;

  SELECT * INTO req
  FROM public.household_join_requests
  WHERE id = p_request_id AND status = 'pending';

  IF req IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'request_not_found');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = req.household_id AND user_id = uid AND role = 'admin'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_authorized');
  END IF;

  UPDATE public.household_join_requests
  SET status = 'rejected', reviewed_by = uid
  WHERE id = p_request_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ---------------------------------------------------------------------------
-- Eski anında katılım → talep oluştur (geriye uyumluluk)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.join_household_by_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prof_name text;
BEGIN
  SELECT display_name INTO prof_name FROM public.profiles WHERE id = auth.uid();
  RETURN public.request_household_join(p_code, COALESCE(prof_name, ''));
END;
$$;

GRANT EXECUTE ON FUNCTION public.household_member_count(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_own_household() TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_household_join(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_household_join(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_household_join(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_household_by_code(text) TO authenticated;

-- ---------------------------------------------------------------------------
-- RLS: household_join_requests
-- ---------------------------------------------------------------------------
ALTER TABLE public.household_join_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hjr_select_own" ON public.household_join_requests;
CREATE POLICY "hjr_select_own" ON public.household_join_requests
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = household_join_requests.household_id
        AND hm.user_id = auth.uid()
        AND hm.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "hjr_insert_own" ON public.household_join_requests;
CREATE POLICY "hjr_insert_own" ON public.household_join_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- RLS: posts — visibility + admin silme/düzenleme
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "posts_select" ON public.posts;
CREATE POLICY "posts_select" ON public.posts
  FOR SELECT USING (
    household_id IS NOT NULL
    AND (
      (
        visibility = 'household'
        AND EXISTS (
          SELECT 1 FROM public.household_members hm
          WHERE hm.household_id = posts.household_id AND hm.user_id = auth.uid()
        )
      )
      OR (visibility = 'private' AND user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "posts_delete" ON public.posts;
CREATE POLICY "posts_delete_own" ON public.posts
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "posts_delete_household_admin" ON public.posts;
CREATE POLICY "posts_delete_household_admin" ON public.posts
  FOR DELETE USING (
    visibility = 'household'
    AND EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = posts.household_id
        AND hm.user_id = auth.uid()
        AND hm.role = 'admin'
    )
  );

DROP POLICY IF EXISTS "posts_update" ON public.posts;
CREATE POLICY "posts_update_own" ON public.posts
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "posts_update_household_admin" ON public.posts;
CREATE POLICY "posts_update_household_admin" ON public.posts
  FOR UPDATE USING (
    visibility = 'household'
    AND EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = posts.household_id
        AND hm.user_id = auth.uid()
        AND hm.role = 'admin'
    )
  );

-- Mevcut üyeleri admin yap (çift admin modeli)
UPDATE public.household_members SET role = 'admin' WHERE role = 'member';
