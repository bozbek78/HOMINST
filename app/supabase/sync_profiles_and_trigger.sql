-- Bir kerelik: auth.users ile profiles senkron (eski kayıtlar için)
-- Supabase SQL Editor'da çalıştırın

INSERT INTO public.profiles (id, display_name)
SELECT id, split_part(COALESCE(email, ''), '@', 1)
FROM auth.users
ON CONFLICT (id) DO UPDATE
SET display_name = EXCLUDED.display_name
WHERE public.profiles.display_name IS DISTINCT FROM EXCLUDED.display_name;

-- Trigger'ı güvenli hale getir (migration ile aynı)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, split_part(COALESCE(NEW.email, ''), '@', 1))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
