-- Run only in a disposable Supabase-compatible PostgreSQL database after migrations.
-- Fixtures, purchases and balance changes roll back. Never run against production.
BEGIN;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data)
VALUES ('60000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
        'abj-style-test@example.invalid', '', '{"username":"StyleTest","origin":"Lapo"}'::jsonb);
UPDATE public.profiles SET abj_tokens = 20000 WHERE id = '60000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '60000000-0000-4000-8000-000000000001', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"60000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $test$
DECLARE
  v_inventory jsonb;
  v_result jsonb;
  v_denied boolean := false;
BEGIN
  v_inventory := public.get_abj_lifestyle_inventory();
  IF v_inventory ->> 'home_color' <> 'sand' THEN
    RAISE EXCEPTION 'New home did not start with the included sandstone finish';
  END IF;
  BEGIN
    PERFORM public.set_abj_home_color('sage');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'A player applied an unowned house color';
  END IF;

  v_result := public.spend_abj_tokens('home_color_sage', '70000000-0000-4000-8000-000000000001');
  IF (v_result ->> 'balance_after')::bigint <> 19150 THEN
    RAISE EXCEPTION 'Sage color purchase used the wrong server price';
  END IF;
  PERFORM public.set_abj_home_color('sage');
  PERFORM public.spend_abj_tokens('home_lamp', '70000000-0000-4000-8000-000000000002');
  PERFORM public.spend_abj_tokens('outfit_aso_oke', '70000000-0000-4000-8000-000000000003');
  PERFORM public.set_abj_outfit('outfit_aso_oke');
  PERFORM public.spend_abj_tokens('flight_lagos_regular', '70000000-0000-4000-8000-000000000004');

  v_inventory := public.get_abj_lifestyle_inventory();
  IF v_inventory ->> 'home_color' <> 'sage' OR v_inventory ->> 'equipped_outfit' <> 'outfit_aso_oke' THEN
    RAISE EXCEPTION 'Saved house color or equipped outfit did not persist';
  END IF;
  IF NOT (v_inventory -> 'items') @> '[{"item_code":"home_color_sage","quantity":1}]'::jsonb
     OR NOT (v_inventory -> 'items') @> '[{"item_code":"home_lamp","quantity":1}]'::jsonb
     OR (v_inventory -> 'items') @> '[{"item_code":"flight_lagos_regular"}]'::jsonb THEN
    RAISE EXCEPTION 'Saved inventory has missing household items or an unwanted flight ticket';
  END IF;
END;
$test$;

ROLLBACK;
