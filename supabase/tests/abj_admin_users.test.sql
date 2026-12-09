-- Run only in a disposable Supabase-compatible PostgreSQL database after all migrations.
-- Fixtures and balances roll back. Never run this test against production.
BEGIN;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data)
VALUES
  ('40000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'abj-user-test@example.invalid', '', '{"username":"UserTest","origin":"Lapo"}'::jsonb),
  ('40000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'abj-admin-test@example.invalid', '', '{"username":"AdminTest","origin":"Nepo"}'::jsonb);
INSERT INTO public.abj_admins(user_id) VALUES ('40000000-0000-4000-8000-000000000002');
UPDATE public.profiles SET abj_tokens = 250 WHERE id = '40000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000002', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated"}', true);

DO $test$
DECLARE
  v_users record;
BEGIN
  IF public.is_abj_admin() IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Fixture admin role was not recognized';
  END IF;
  SELECT * INTO v_users FROM public.get_abj_admin_users('UserTest', 50, 0);
  IF v_users.username <> 'UserTest' OR v_users.abj_tokens <> 250 OR v_users.account_status <> 'active' THEN
    RAISE EXCEPTION 'Admin user listing did not return the expected username, balance and status';
  END IF;
  PERFORM public.admin_set_abj_user_restriction('UserTest', 1, 'disposable test restriction');
END;
$test$;

SELECT pg_catalog.set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
DO $test$
DECLARE
  v_access jsonb;
  v_blocked boolean := false;
BEGIN
  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' <> 'false' THEN
    RAISE EXCEPTION 'Restricted player was allowed into the game';
  END IF;
  BEGIN
    PERFORM public.complete_abj_job('market_delivery', '50000000-0000-4000-8000-000000000001');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'Restricted player could still receive a wallet balance change';
  END IF;
END;
$test$;

RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000002', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
DO $test$
BEGIN
  PERFORM public.admin_set_abj_user_restriction('UserTest', NULL, 'permanent test restriction');
  IF (SELECT account_status FROM public.get_abj_admin_users('UserTest', 1, 0)) <> 'restricted' THEN
    RAISE EXCEPTION 'Permanent restriction was not shown in the admin list';
  END IF;
  PERFORM public.admin_lift_abj_user_restriction('UserTest', 'disposable test reversal');
END;
$test$;

SELECT pg_catalog.set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
DO $test$
BEGIN
  IF (public.get_abj_account_access_status() ->> 'allowed') <> 'true' THEN
    RAISE EXCEPTION 'Lifted restriction did not restore game access';
  END IF;
END;
$test$;

RESET ROLE;
DO $test$
BEGIN
  IF (SELECT abj_tokens FROM public.profiles WHERE id = '40000000-0000-4000-8000-000000000001') <> 250 THEN
    RAISE EXCEPTION 'Blocked wallet mutation changed the balance';
  END IF;
  IF (SELECT count(*) FROM public.abj_account_restriction_audit WHERE target_id = '40000000-0000-4000-8000-000000000001') <> 3 THEN
    RAISE EXCEPTION 'Restriction audit trail is incomplete';
  END IF;
  IF has_function_privilege('anon', 'public.get_abj_admin_users(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous callers can execute the admin user-list function';
  END IF;
END;
$test$;

ROLLBACK;
