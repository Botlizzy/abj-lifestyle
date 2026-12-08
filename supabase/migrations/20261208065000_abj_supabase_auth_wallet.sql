-- ABJ Auth-backed profiles and wallet.
-- Apply with the Supabase CLI only after review; this file is intentionally not applied here.
-- Email/password credentials remain exclusively in Supabase Auth (auth.users).
-- New profiles start at zero: only the admin grant RPC may mint wallet tokens.

BEGIN;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  username text NOT NULL,
  origin text NOT NULL,
  abj_tokens bigint NOT NULL DEFAULT 0 CHECK (abj_tokens >= 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[A-Za-z0-9_]{3,16}$'),
  CONSTRAINT profiles_origin_allowed CHECK (origin IN ('Lapo', 'Nepo'))
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_uidx
  ON public.profiles (pg_catalog.lower(username));
CREATE INDEX IF NOT EXISTS profiles_leaderboard_order_idx
  ON public.profiles (abj_tokens DESC, created_at ASC, id ASC);

-- All balance mutations are represented by one immutable, private ledger row. The
-- request UUID is the idempotency key shared by every wallet operation.
CREATE TABLE IF NOT EXISTS public.abj_wallet_transactions (
  request_id uuid PRIMARY KEY,
  actor_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  recipient_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  transaction_type text NOT NULL CHECK (
    transaction_type IN ('transfer', 'job_reward', 'item_spend', 'admin_grant')
  ),
  reference_code text NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0),
  balance_after bigint NOT NULL CHECK (balance_after >= 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
CREATE INDEX IF NOT EXISTS abj_wallet_transactions_actor_created_idx
  ON public.abj_wallet_transactions (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS abj_wallet_transactions_recipient_created_idx
  ON public.abj_wallet_transactions (recipient_id, created_at DESC);

-- Admin membership is provisioned only by a trusted database-owner migration or
-- controlled operator session. App roles receive neither table privileges nor policies.
CREATE TABLE IF NOT EXISTS public.abj_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abj_wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abj_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_public_read ON public.profiles;
DROP POLICY IF EXISTS profiles_self_select ON public.profiles;
CREATE POLICY profiles_self_select ON public.profiles
  FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
DROP POLICY IF EXISTS profiles_owner_update ON public.profiles;
CREATE POLICY profiles_owner_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));
-- No INSERT/DELETE policy exists: profile rows are created by the Auth trigger only.
-- No wallet or admin-table policies exist: RPCs are the sole mutation path.

REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.abj_wallet_transactions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.abj_admins FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, username, origin, abj_tokens) ON TABLE public.profiles TO authenticated;
GRANT UPDATE (username) ON TABLE public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_abj_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_username text := NEW.raw_user_meta_data ->> 'username';
  v_origin text := NEW.raw_user_meta_data ->> 'origin';
BEGIN
  IF v_username IS NULL OR v_username !~ '^[A-Za-z0-9_]{3,16}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A valid username is required.';
  END IF;
  IF v_origin IS NULL OR v_origin NOT IN ('Lapo', 'Nepo') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A valid origin is required.';
  END IF;

  INSERT INTO public.profiles (id, username, origin, abj_tokens)
  VALUES (NEW.id, v_username, v_origin, 0);
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS on_auth_user_created_abj_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_abj_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_abj_user();

CREATE OR REPLACE FUNCTION public.is_abj_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.abj_admins AS a
    WHERE a.user_id = (SELECT auth.uid())
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_top_players()
RETURNS TABLE (rank integer, username text, abj_tokens bigint, medal text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH ranked AS (
    SELECT
      pg_catalog.row_number() OVER (
        ORDER BY p.abj_tokens DESC, p.created_at ASC, p.id ASC
      )::integer AS player_rank,
      p.username,
      p.abj_tokens
    FROM public.profiles AS p
  )
  SELECT
    r.player_rank,
    r.username,
    r.abj_tokens,
    CASE r.player_rank
      WHEN 1 THEN 'gold'
      WHEN 2 THEN 'silver'
      WHEN 3 THEN 'bronze'
      ELSE NULL
    END::text
  FROM ranked AS r
  WHERE r.player_rank <= 50
  ORDER BY r.player_rank;
$function$;

CREATE OR REPLACE FUNCTION public.transfer_abj_tokens(
  p_recipient_username text,
  p_amount bigint,
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_recipient_username text := pg_catalog.lower(pg_catalog.btrim(p_recipient_username));
  v_recipient_id uuid;
  v_balance bigint;
  v_recipient_balance bigint;
  v_prior public.abj_wallet_transactions%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;
  IF p_request_id IS NULL OR p_amount IS NULL OR p_amount <= 0
     OR p_recipient_username IS NULL
     OR v_recipient_username !~ '^[a-z0-9_]{3,16}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid transfer request.';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_id::text, 0)
  );
  SELECT * INTO v_prior FROM public.abj_wallet_transactions AS t
  WHERE t.request_id = p_request_id;
  IF FOUND THEN
    IF v_prior.actor_id IS DISTINCT FROM v_actor_id
       OR v_prior.transaction_type <> 'transfer'
       OR v_prior.reference_code <> v_recipient_username
       OR v_prior.amount <> p_amount THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Request ID already used for a different operation.';
    END IF;
    RETURN pg_catalog.jsonb_build_object(
      'balance_after', v_prior.balance_after,
      'transaction_id', v_prior.request_id
    );
  END IF;

  SELECT p.id INTO v_recipient_id FROM public.profiles AS p
  WHERE pg_catalog.lower(p.username) = v_recipient_username;
  IF v_recipient_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Recipient not found.';
  END IF;
  IF v_recipient_id = v_actor_id THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Cannot transfer to yourself.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles AS p WHERE p.id = v_actor_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authenticated profile required.';
  END IF;

  -- Lock both wallets in a stable order to avoid transfer/transfer deadlocks.
  PERFORM p.id FROM public.profiles AS p
  WHERE p.id IN (v_actor_id, v_recipient_id)
  ORDER BY p.id FOR UPDATE;
  SELECT p.abj_tokens INTO v_balance FROM public.profiles AS p WHERE p.id = v_actor_id;
  SELECT p.abj_tokens INTO v_recipient_balance FROM public.profiles AS p WHERE p.id = v_recipient_id;
  IF v_balance < p_amount THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Insufficient ABJ tokens.';
  END IF;
  IF v_recipient_balance > 9223372036854775807 - p_amount THEN
    RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'Recipient balance limit exceeded.';
  END IF;

  UPDATE public.profiles AS p SET abj_tokens = p.abj_tokens - p_amount WHERE p.id = v_actor_id;
  UPDATE public.profiles AS p SET abj_tokens = p.abj_tokens + p_amount WHERE p.id = v_recipient_id;
  INSERT INTO public.abj_wallet_transactions (
    request_id, actor_id, recipient_id, transaction_type, reference_code, amount, balance_after
  ) VALUES (
    p_request_id, v_actor_id, v_recipient_id, 'transfer', v_recipient_username, p_amount, v_balance - p_amount
  );

  RETURN pg_catalog.jsonb_build_object(
    'balance_after', v_balance - p_amount,
    'transaction_id', p_request_id
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.complete_abj_job(
  p_job_code text,
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_reward bigint;
  v_balance bigint;
  v_last_job_reward timestamptz;
  v_prior public.abj_wallet_transactions%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;
  IF p_request_id IS NULL OR p_job_code IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid job request.';
  END IF;
  v_reward := CASE p_job_code
    WHEN 'market_delivery' THEN 125
    WHEN 'city_shuttle_driver' THEN 200
    ELSE NULL
  END;
  IF v_reward IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unknown job code.';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_id::text, 0)
  );
  SELECT * INTO v_prior FROM public.abj_wallet_transactions AS t
  WHERE t.request_id = p_request_id;
  IF FOUND THEN
    IF v_prior.actor_id IS DISTINCT FROM v_actor_id
       OR v_prior.transaction_type <> 'job_reward'
       OR v_prior.reference_code <> p_job_code
       OR v_prior.amount <> v_reward THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Request ID already used for a different operation.';
    END IF;
    RETURN pg_catalog.jsonb_build_object('balance_after', v_prior.balance_after, 'transaction_id', v_prior.request_id);
  END IF;

  SELECT p.abj_tokens INTO v_balance FROM public.profiles AS p
  WHERE p.id = v_actor_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authenticated profile required.';
  END IF;
  -- The profile row lock serializes all reward attempts for this player. Check
  -- the private ledger only after acquiring it so fresh request IDs cannot race.
  SELECT pg_catalog.max(t.created_at) INTO v_last_job_reward
  FROM public.abj_wallet_transactions AS t
  WHERE t.actor_id = v_actor_id AND t.transaction_type = 'job_reward';
  IF v_last_job_reward > pg_catalog.clock_timestamp() - interval '60 seconds' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001',
      MESSAGE = 'Job reward cooldown active; wait 60 seconds between rewards.';
  END IF;
  IF v_balance > 9223372036854775807 - v_reward THEN
    RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'Balance limit exceeded.';
  END IF;
  UPDATE public.profiles AS p SET abj_tokens = p.abj_tokens + v_reward WHERE p.id = v_actor_id;
  INSERT INTO public.abj_wallet_transactions (
    request_id, actor_id, transaction_type, reference_code, amount, balance_after, created_at
  ) VALUES (
    p_request_id, v_actor_id, 'job_reward', p_job_code, v_reward, v_balance + v_reward,
    pg_catalog.clock_timestamp()
  );
  RETURN pg_catalog.jsonb_build_object('balance_after', v_balance + v_reward, 'transaction_id', p_request_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.spend_abj_tokens(
  p_item_code text,
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_cost bigint;
  v_balance bigint;
  v_prior public.abj_wallet_transactions%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;
  IF p_request_id IS NULL OR p_item_code IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid spending request.';
  END IF;
  v_cost := CASE p_item_code
    WHEN 'rest_recover' THEN 50
    WHEN 'soft_drink' THEN 25
    ELSE NULL
  END;
  IF v_cost IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unknown item code.';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_id::text, 0)
  );
  SELECT * INTO v_prior FROM public.abj_wallet_transactions AS t
  WHERE t.request_id = p_request_id;
  IF FOUND THEN
    IF v_prior.actor_id IS DISTINCT FROM v_actor_id
       OR v_prior.transaction_type <> 'item_spend'
       OR v_prior.reference_code <> p_item_code
       OR v_prior.amount <> v_cost THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Request ID already used for a different operation.';
    END IF;
    RETURN pg_catalog.jsonb_build_object('balance_after', v_prior.balance_after, 'transaction_id', v_prior.request_id);
  END IF;

  SELECT p.abj_tokens INTO v_balance FROM public.profiles AS p
  WHERE p.id = v_actor_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authenticated profile required.';
  END IF;
  IF v_balance < v_cost THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Insufficient ABJ tokens.';
  END IF;
  UPDATE public.profiles AS p SET abj_tokens = p.abj_tokens - v_cost WHERE p.id = v_actor_id;
  INSERT INTO public.abj_wallet_transactions (
    request_id, actor_id, transaction_type, reference_code, amount, balance_after
  ) VALUES (p_request_id, v_actor_id, 'item_spend', p_item_code, v_cost, v_balance - v_cost);
  RETURN pg_catalog.jsonb_build_object('balance_after', v_balance - v_cost, 'transaction_id', p_request_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_grant_abj(
  p_target_username text,
  p_amount bigint,
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_target_username text := pg_catalog.lower(pg_catalog.btrim(p_target_username));
  v_target_id uuid;
  v_balance bigint;
  v_prior public.abj_wallet_transactions%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_abj_admin() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'ABJ administrator privileges required.';
  END IF;
  IF p_request_id IS NULL OR p_amount IS NULL OR p_amount <= 0
     OR p_target_username IS NULL
     OR v_target_username !~ '^[a-z0-9_]{3,16}$' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid grant request.';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_id::text, 0)
  );
  SELECT * INTO v_prior FROM public.abj_wallet_transactions AS t
  WHERE t.request_id = p_request_id;
  IF FOUND THEN
    IF v_prior.actor_id IS DISTINCT FROM v_actor_id
       OR v_prior.transaction_type <> 'admin_grant'
       OR v_prior.reference_code <> v_target_username
       OR v_prior.amount <> p_amount THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Request ID already used for a different operation.';
    END IF;
    RETURN pg_catalog.jsonb_build_object('balance_after', v_prior.balance_after, 'transaction_id', v_prior.request_id);
  END IF;

  SELECT p.id INTO v_target_id FROM public.profiles AS p
  WHERE pg_catalog.lower(p.username) = v_target_username;
  IF v_target_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Target player not found.';
  END IF;
  SELECT p.abj_tokens INTO v_balance FROM public.profiles AS p
  WHERE p.id = v_target_id FOR UPDATE;
  IF v_balance > 9223372036854775807 - p_amount THEN
    RAISE EXCEPTION USING ERRCODE = '22003', MESSAGE = 'Balance limit exceeded.';
  END IF;
  UPDATE public.profiles AS p SET abj_tokens = p.abj_tokens + p_amount WHERE p.id = v_target_id;
  INSERT INTO public.abj_wallet_transactions (
    request_id, actor_id, recipient_id, transaction_type, reference_code, amount, balance_after
  ) VALUES (
    p_request_id, v_actor_id, v_target_id, 'admin_grant', v_target_username, p_amount, v_balance + p_amount
  );
  RETURN pg_catalog.jsonb_build_object('balance_after', v_balance + p_amount, 'transaction_id', p_request_id);
END;
$function$;

-- Explicitly remove default PUBLIC execution and expose only the intended RPCs.
REVOKE ALL ON FUNCTION public.handle_new_abj_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_abj_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_top_players() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.transfer_abj_tokens(text, bigint, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.complete_abj_job(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.spend_abj_tokens(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_grant_abj(text, bigint, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_abj_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_top_players() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_abj_tokens(text, bigint, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_abj_job(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.spend_abj_tokens(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_grant_abj(text, bigint, uuid) TO authenticated;

-- Supabase projects normally include this publication. Do not fail a local/plain
-- PostgreSQL migration if it is absent; add the table whenever it is available.
DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'profiles'
     ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles';
  END IF;
END;
$publication$;

COMMIT;
