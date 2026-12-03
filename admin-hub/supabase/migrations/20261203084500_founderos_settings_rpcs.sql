-- Durable `service_role`-only RPCs for `founderos.settings` so cloud/serverless instances
-- without direct `DATABASE_URL` can still read, write, and delete settings cleanly over
-- Supabase REST without exposing the `founderos` schema to PostgREST public access.

CREATE OR REPLACE FUNCTION public.founderos_get_settings(p_prefix text DEFAULT NULL)
RETURNS TABLE(key text, value text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = founderos, public
AS $$
  SELECT s.key, s.value
  FROM founderos.settings s
  WHERE p_prefix IS NULL OR s.key LIKE (p_prefix || '%')
  ORDER BY s.key;
$$;

CREATE OR REPLACE FUNCTION public.founderos_set_setting(p_key text, p_value text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = founderos, public
AS $$
BEGIN
  INSERT INTO founderos.settings (key, value, updated_at)
  VALUES (p_key, p_value, now())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.founderos_delete_setting(p_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = founderos, public
AS $$
BEGIN
  DELETE FROM founderos.settings WHERE key = p_key;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.founderos_get_settings(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.founderos_set_setting(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.founderos_delete_setting(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.founderos_get_settings(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.founderos_set_setting(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.founderos_delete_setting(text) TO service_role;
