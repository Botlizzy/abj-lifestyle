-- Admin user management and server-enforced ABJ Lifestyle account restrictions.
-- Apply only after the auth/wallet and lifestyle migrations have been validated.
BEGIN;

CREATE TABLE IF NOT EXISTS public.abj_account_restrictions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  restricted_until timestamptz,
  reason text NOT NULL,
  set_by uuid NOT NULL,
  set_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  CONSTRAINT abj_account_restriction_reason_length CHECK (pg_catalog.char_length(reason) BETWEEN 5 AND 240)
);
ALTER TABLE public.abj_account_restrictions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.abj_account_restrictions FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.abj_account_restriction_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  target_id uuid NOT NULL,
  target_username text NOT NULL,
  action text NOT NULL CHECK (action IN ('restrict', 'lift')),
  duration_hours integer,
  restricted_until timestamptz,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
ALTER TABLE public.abj_account_restriction_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.abj_account_restriction_audit FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_abj_account_access_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_until timestamptz;
  v_reason text;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;
  SELECT r.restricted_until, r.reason INTO v_until, v_reason
  FROM public.abj_account_restrictions AS r
  WHERE r.user_id = v_actor_id
    AND (r.restricted_until IS NULL OR r.restricted_until > pg_catalog.clock_timestamp());
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('allowed', true);
  END IF;
  RETURN pg_catalog.jsonb_build_object(
    'allowed', false,
    'restricted_until', v_until,
    'message', CASE WHEN v_until IS NULL
      THEN 'This ABJ Lifestyle account has been permanently banned.'
      ELSE 'This ABJ Lifestyle account is suspended until ' || v_until::text || '.' END,
    'reason', v_reason
  );
END;
$function$;

-- This trigger covers all wallet balance writes, including existing and future RPCs.
CREATE OR REPLACE FUNCTION public.enforce_abj_restriction_wallet_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF OLD.abj_tokens IS DISTINCT FROM NEW.abj_tokens AND EXISTS (
    SELECT 1 FROM public.abj_account_restrictions AS r
    WHERE r.user_id = NEW.id
      AND (r.restricted_until IS NULL OR r.restricted_until > pg_catalog.clock_timestamp())
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account is suspended or banned from ABJ Lifestyle.';
  END IF;
  RETURN NEW;
END;
$function$;
DROP TRIGGER IF EXISTS abj_restriction_wallet_guard ON public.profiles;
CREATE TRIGGER abj_restriction_wallet_guard
BEFORE UPDATE OF abj_tokens ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.enforce_abj_restriction_wallet_guard();

CREATE OR REPLACE FUNCTION public.get_abj_admin_users(
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  user_id uuid,
  username text,
  abj_tokens bigint,
  created_at timestamptz,
  account_status text,
  restricted_until timestamptz,
  restriction_reason text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT public.is_abj_admin() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'ABJ administrator privileges required.';
  END IF;
  IF p_limit IS NULL OR p_limit < 1 OR p_limit > 100 OR p_offset IS NULL OR p_offset < 0 OR p_offset > 100000
     OR pg_catalog.length(COALESCE(p_search, '')) > 32 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid user-list request.';
  END IF;
  RETURN QUERY
  SELECT p.id, p.username, p.abj_tokens, p.created_at,
    CASE WHEN a.user_id IS NOT NULL THEN 'admin' WHEN r.user_id IS NULL THEN 'active' ELSE 'restricted' END::text,
    r.restricted_until, r.reason
  FROM public.profiles AS p
  LEFT JOIN public.abj_admins AS a ON a.user_id = p.id
  LEFT JOIN public.abj_account_restrictions AS r
    ON r.user_id = p.id
    AND (r.restricted_until IS NULL OR r.restricted_until > pg_catalog.clock_timestamp())
  WHERE COALESCE(p_search, '') = ''
     OR pg_catalog.lower(p.username) LIKE '%' || pg_catalog.lower(pg_catalog.btrim(p_search)) || '%'
  ORDER BY p.created_at DESC, p.id
  LIMIT p_limit OFFSET p_offset;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_abj_user_restriction(
  p_target_username text,
  p_duration_hours integer,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_target_id uuid;
  v_username text;
  v_until timestamptz;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_abj_admin() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'ABJ administrator privileges required.';
  END IF;
  IF p_target_username IS NULL OR pg_catalog.lower(pg_catalog.btrim(p_target_username)) !~ '^[a-z0-9_]{3,16}$'
     OR p_reason IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_reason)) NOT BETWEEN 5 AND 240
     OR (p_duration_hours IS NOT NULL AND (p_duration_hours < 1 OR p_duration_hours > 8760)) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid account restriction request.';
  END IF;
  SELECT p.id, p.username INTO v_target_id, v_username
  FROM public.profiles AS p
  WHERE pg_catalog.lower(p.username) = pg_catalog.lower(pg_catalog.btrim(p_target_username));
  IF v_target_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Player not found.';
  END IF;
  IF v_target_id = v_actor_id OR EXISTS (
    SELECT 1 FROM public.abj_admins AS a WHERE a.user_id = v_target_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Admin accounts cannot be restricted in this Users panel.';
  END IF;
  v_until := CASE WHEN p_duration_hours IS NULL THEN NULL
    ELSE pg_catalog.clock_timestamp() + pg_catalog.make_interval(hours => p_duration_hours) END;
  INSERT INTO public.abj_account_restrictions(user_id, restricted_until, reason, set_by, set_at)
  VALUES (v_target_id, v_until, pg_catalog.btrim(p_reason), v_actor_id, pg_catalog.clock_timestamp())
  ON CONFLICT (user_id) DO UPDATE SET
    restricted_until = EXCLUDED.restricted_until,
    reason = EXCLUDED.reason,
    set_by = EXCLUDED.set_by,
    set_at = EXCLUDED.set_at;
  INSERT INTO public.abj_account_restriction_audit(
    actor_id, target_id, target_username, action, duration_hours, restricted_until, reason
  ) VALUES (
    v_actor_id, v_target_id, v_username, 'restrict', p_duration_hours, v_until, pg_catalog.btrim(p_reason)
  );
  RETURN pg_catalog.jsonb_build_object(
    'user_id', v_target_id, 'username', v_username,
    'restricted_until', v_until, 'permanent', p_duration_hours IS NULL
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_lift_abj_user_restriction(
  p_target_username text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_target_id uuid;
  v_username text;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_abj_admin() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'ABJ administrator privileges required.';
  END IF;
  IF p_target_username IS NULL OR pg_catalog.lower(pg_catalog.btrim(p_target_username)) !~ '^[a-z0-9_]{3,16}$'
     OR p_reason IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_reason)) NOT BETWEEN 5 AND 240 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid restriction removal request.';
  END IF;
  SELECT p.id, p.username INTO v_target_id, v_username
  FROM public.profiles AS p
  WHERE pg_catalog.lower(p.username) = pg_catalog.lower(pg_catalog.btrim(p_target_username));
  IF v_target_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Player not found.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.abj_account_restrictions AS r WHERE r.user_id = v_target_id) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'This player has no restriction to remove.';
  END IF;
  DELETE FROM public.abj_account_restrictions AS r WHERE r.user_id = v_target_id;
  INSERT INTO public.abj_account_restriction_audit(
    actor_id, target_id, target_username, action, reason
  ) VALUES (v_actor_id, v_target_id, v_username, 'lift', pg_catalog.btrim(p_reason));
  RETURN pg_catalog.jsonb_build_object('user_id', v_target_id, 'username', v_username, 'restricted', false);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_abj_account_access_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_abj_restriction_wallet_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_abj_admin_users(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_set_abj_user_restriction(text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_lift_abj_user_restriction(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_abj_account_access_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_abj_admin_users(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_abj_user_restriction(text, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_lift_abj_user_restriction(text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
