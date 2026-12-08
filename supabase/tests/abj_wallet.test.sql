-- Run after migrations with `supabase test db` (requires a normal Supabase test DB).
-- All fixtures and wallet mutations are rolled back. No real credentials are used.
BEGIN;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'abj-alpha@example.invalid', '', '{"username":"Alpha","origin":"Lapo"}'::jsonb),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'abj-bravo@example.invalid', '', '{"username":"Bravo","origin":"Nepo"}'::jsonb);

DO $test$
BEGIN
  IF (SELECT count(*) FROM public.profiles WHERE id IN (
    '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'
  )) <> 2 THEN
    RAISE EXCEPTION 'Auth insert trigger did not create both profiles';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id IN (
    '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'
  ) AND abj_tokens <> 0) THEN
    RAISE EXCEPTION 'New accounts must start with zero tokens';
  END IF;
  IF has_column_privilege('authenticated', 'public.profiles', 'abj_tokens', 'UPDATE') THEN
    RAISE EXCEPTION 'Authenticated role can update wallet balance directly';
  END IF;
  IF has_table_privilege('authenticated', 'public.abj_admins', 'INSERT')
     OR has_table_privilege('authenticated', 'public.abj_admins', 'UPDATE')
     OR has_table_privilege('anon', 'public.abj_admins', 'INSERT') THEN
    RAISE EXCEPTION 'App roles can modify admin membership';
  END IF;
  IF has_function_privilege('anon', 'public.transfer_abj_tokens(text,bigint,uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.admin_grant_abj(text,bigint,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'An unintended role can execute protected RPCs';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'profiles'
     ) THEN
    RAISE EXCEPTION 'profiles is not in the Supabase Realtime publication';
  END IF;
END;
$test$;

-- Case-insensitive username collision must fail during Auth-triggered profile creation.
DO $test$
BEGIN
  BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data)
    VALUES ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
            'abj-duplicate@example.invalid', '', '{"username":"aLpHa","origin":"Lapo"}'::jsonb);
    RAISE EXCEPTION 'Expected duplicate username rejection';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END;
$test$;

SET LOCAL ROLE anon;
DO $test$
DECLARE
  v_rows integer;
BEGIN
  SELECT count(*) INTO v_rows FROM public.get_top_players()
  WHERE username IN ('Alpha', 'Bravo');
  IF v_rows <> 2 THEN
    RAISE EXCEPTION 'Anonymous public leaderboard should include both fixture profiles';
  END IF;
  BEGIN
    PERFORM id, username, origin, abj_tokens FROM public.profiles;
    RAISE EXCEPTION 'Expected anonymous profile reads to be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    UPDATE public.profiles SET username = 'Changed' WHERE username = 'Alpha';
    RAISE EXCEPTION 'Expected anonymous profile mutation to be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    SELECT public.transfer_abj_tokens('Bravo', 1, '20000000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'Expected anonymous wallet RPC execution to be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    SELECT * FROM public.abj_wallet_transactions;
    RAISE EXCEPTION 'Expected anonymous ledger reads to be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$test$;

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $test$
DECLARE
  v_result jsonb;
  v_replay jsonb;
  v_rows integer;
  v_cooldown_denied boolean := false;
BEGIN
  IF public.is_abj_admin() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'A normal authenticated user was incorrectly identified as admin';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND username = 'Alpha' AND origin = 'Lapo' AND abj_tokens = 0
  ) THEN
    RAISE EXCEPTION 'Authenticated user could not read their own profile columns';
  END IF;
  SELECT count(*) INTO v_rows FROM public.profiles WHERE id <> auth.uid();
  IF v_rows <> 0 THEN
    RAISE EXCEPTION 'Authenticated user can read another player profile';
  END IF;

  BEGIN
    UPDATE public.profiles SET abj_tokens = 999999 WHERE id = auth.uid();
    RAISE EXCEPTION 'Expected direct balance update to be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.abj_admins (user_id) VALUES (auth.uid());
    RAISE EXCEPTION 'Expected app-role admin membership insertion to be denied';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  v_result := public.complete_abj_job('market_delivery', '30000000-0000-4000-8000-000000000001');
  IF (v_result ->> 'balance_after')::bigint <> 125
     OR (v_result ->> 'transaction_id')::uuid <> '30000000-0000-4000-8000-000000000001' THEN
    RAISE EXCEPTION 'Job RPC returned an invalid result: %', v_result;
  END IF;
  v_replay := public.complete_abj_job('market_delivery', '30000000-0000-4000-8000-000000000001');
  IF v_replay IS DISTINCT FROM v_result THEN
    RAISE EXCEPTION 'Repeated job request did not return the original result';
  END IF;
  BEGIN
    PERFORM public.complete_abj_job('city_shuttle_driver', '30000000-0000-4000-8000-000000000007');
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    IF SQLERRM <> 'Job reward cooldown active; wait 60 seconds between rewards.' THEN
      RAISE;
    END IF;
    v_cooldown_denied := true;
  END;
  IF NOT v_cooldown_denied THEN
    RAISE EXCEPTION 'Expected a fresh job request UUID to be denied by cooldown';
  END IF;

  BEGIN
    PERFORM public.complete_abj_job('arbitrary_reward', '30000000-0000-4000-8000-000000000002');
    RAISE EXCEPTION 'Expected unknown job code to be rejected';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  v_result := public.spend_abj_tokens('soft_drink', '30000000-0000-4000-8000-000000000003');
  IF (v_result ->> 'balance_after')::bigint <> 100 THEN
    RAISE EXCEPTION 'Item spend returned an invalid balance: %', v_result;
  END IF;
  BEGIN
    PERFORM public.spend_abj_tokens('unlisted_item', '30000000-0000-4000-8000-000000000004');
    RAISE EXCEPTION 'Expected unknown item code to be rejected';
  EXCEPTION WHEN SQLSTATE '22023' THEN
    NULL;
  END;

  v_result := public.transfer_abj_tokens('bRaVo', 40, '30000000-0000-4000-8000-000000000005');
  IF (v_result ->> 'balance_after')::bigint <> 60 THEN
    RAISE EXCEPTION 'Transfer returned an invalid sender balance: %', v_result;
  END IF;
  v_replay := public.transfer_abj_tokens('BRAVO', 40, '30000000-0000-4000-8000-000000000005');
  IF v_replay IS DISTINCT FROM v_result THEN
    RAISE EXCEPTION 'Repeated transfer request did not return the original result';
  END IF;
  BEGIN
    PERFORM public.transfer_abj_tokens('Bravo', 41, '30000000-0000-4000-8000-000000000005');
    RAISE EXCEPTION 'Expected idempotency-key reuse with changed amount to be rejected';
  EXCEPTION WHEN SQLSTATE 'P0001' THEN
    NULL;
  END;

  BEGIN
    PERFORM public.admin_grant_abj('Bravo', 1000, '30000000-0000-4000-8000-000000000006');
    RAISE EXCEPTION 'Expected non-admin grant to be rejected';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$test$;

-- Verify resulting balances and audit trail outside the authenticated role.
RESET ROLE;
DO $test$
BEGIN
  IF (SELECT abj_tokens FROM public.profiles WHERE id = '10000000-0000-4000-8000-000000000001') <> 60 THEN
    RAISE EXCEPTION 'Unexpected sender balance after job/spend/transfer';
  END IF;
  IF (SELECT abj_tokens FROM public.profiles WHERE id = '10000000-0000-4000-8000-000000000002') <> 40 THEN
    RAISE EXCEPTION 'Unexpected recipient balance after transfer';
  END IF;
  IF (SELECT count(*) FROM public.abj_wallet_transactions) <> 3 THEN
    RAISE EXCEPTION 'Expected exactly three ledger entries; duplicate calls must be idempotent';
  END IF;
  IF EXISTS (SELECT 1 FROM public.abj_wallet_transactions WHERE transaction_type = 'admin_grant') THEN
    RAISE EXCEPTION 'Unauthorized admin operation wrote a grant audit row';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.get_top_players() WHERE rank = 1 AND username = 'Alpha'
      AND abj_tokens = 60 AND medal = 'gold'
  ) THEN
    RAISE EXCEPTION 'Leaderboard rank/medal output is incorrect';
  END IF;
END;
$test$;

ROLLBACK;
