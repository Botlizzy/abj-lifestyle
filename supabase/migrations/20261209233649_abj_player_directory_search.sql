-- Authenticated username-prefix search for the ABJ Lifestyle player directory.
-- A single unnamed jsonb argument supports clients using b_query, p_query, or p_prefix.

BEGIN;

CREATE OR REPLACE FUNCTION public.search_abj_players(jsonb)
RETURNS TABLE (user_id uuid, username text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_query text;
  v_access jsonb;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to search players.';
  END IF;
  IF $1 IS NULL OR pg_catalog.jsonb_typeof($1) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Enter at least two letters, numbers or underscores.';
  END IF;

  v_query := COALESCE($1 ->> 'b_query', $1 ->> 'p_query', $1 ->> 'p_prefix');
  IF v_query IS NULL OR v_query !~ '^[A-Za-z0-9_]{2,16}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Enter at least two letters, numbers or underscores.';
  END IF;

  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account cannot search player profiles.';
  END IF;

  RETURN QUERY
  SELECT p.id, p.username
  FROM public.profiles AS p
  WHERE p.id <> v_actor_id
    AND p.username ILIKE pg_catalog.replace(v_query, '_', E'\\_') || '%' ESCAPE E'\\'
    AND NOT EXISTS (
      SELECT 1 FROM public.abj_account_restrictions AS r
      WHERE r.user_id = p.id
        AND (r.restricted_until IS NULL OR r.restricted_until > pg_catalog.clock_timestamp())
    )
  ORDER BY p.username
  LIMIT 20;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_abj_players(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_abj_players(jsonb) TO authenticated;
COMMENT ON FUNCTION public.search_abj_players(jsonb) IS
  'Accepts p_query, b_query, or p_prefix and returns at most 20 active player usernames and opaque user IDs; never returns emails or balances.';

NOTIFY pgrst, 'reload schema';
COMMIT;
