-- Persistent, game-currency-only wardrobe and home inventory.
-- All balances and prices remain authoritative in PostgreSQL; clients never write item counts.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS equipped_outfit text NOT NULL DEFAULT 'starter',
  ADD COLUMN IF NOT EXISTS home_color text NOT NULL DEFAULT 'sand'
    CHECK (home_color IN ('sand', 'sage', 'terracotta', 'ocean'));

CREATE TABLE IF NOT EXISTS public.abj_player_items (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_code text NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  purchased_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT abj_player_items_pk PRIMARY KEY (user_id, item_code),
  CONSTRAINT abj_player_items_code_format CHECK (item_code ~ '^[a-z0-9_]{1,40}$'),
  CONSTRAINT abj_player_items_quantity_positive CHECK (quantity > 0)
);

ALTER TABLE public.abj_player_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.abj_player_items FROM PUBLIC, anon, authenticated;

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
    WHEN 'home_lamp' THEN 350
    WHEN 'home_plant' THEN 500
    WHEN 'home_art' THEN 1200
    WHEN 'home_sofa' THEN 1800
    WHEN 'home_tv' THEN 3600
    WHEN 'home_color_sage' THEN 850
    WHEN 'home_color_terracotta' THEN 1100
    WHEN 'home_color_ocean' THEN 1400
    WHEN 'outfit_casual' THEN 700
    WHEN 'outfit_aso_oke' THEN 1800
    WHEN 'outfit_smart' THEN 2500
    WHEN 'outfit_evening' THEN 3500
    WHEN 'outfit_executive' THEN 6000
    WHEN 'flight_lagos_regular' THEN 1500
    WHEN 'flight_lagos_vip' THEN 6500
    WHEN 'flight_lagos_vvip' THEN 15000
    WHEN 'flight_kano_regular' THEN 1200
    WHEN 'flight_kano_vip' THEN 5600
    WHEN 'flight_kano_vvip' THEN 13000
    WHEN 'flight_port_harcourt_regular' THEN 1800
    WHEN 'flight_port_harcourt_vip' THEN 7200
    WHEN 'flight_port_harcourt_vvip' THEN 16500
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

  IF p_item_code LIKE 'home\_%' ESCAPE '\'
     OR p_item_code LIKE 'outfit\_%' ESCAPE '\' THEN
    INSERT INTO public.abj_player_items (user_id, item_code, quantity, purchased_at)
    VALUES (v_actor_id, p_item_code, 1, pg_catalog.clock_timestamp())
    ON CONFLICT (user_id, item_code) DO UPDATE
    SET quantity = public.abj_player_items.quantity + 1,
        purchased_at = EXCLUDED.purchased_at;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'balance_after', v_balance - v_cost,
    'transaction_id', p_request_id,
    'item_code', p_item_code,
    'price', v_cost
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_abj_lifestyle_inventory()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_items jsonb;
  v_outfit text;
  v_home_color text;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object('item_code', i.item_code, 'quantity', i.quantity)
      ORDER BY i.item_code
    ),
    '[]'::jsonb
  ) INTO v_items
  FROM public.abj_player_items AS i
  WHERE i.user_id = v_actor_id;

  SELECT p.equipped_outfit, p.home_color INTO v_outfit, v_home_color
  FROM public.profiles AS p
  WHERE p.id = v_actor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authenticated profile required.';
  END IF;

  RETURN pg_catalog.jsonb_build_object('items', v_items, 'equipped_outfit', v_outfit, 'home_color', v_home_color);
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_abj_home_color(p_color text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;
  IF p_color IS NULL OR p_color NOT IN ('sand', 'sage', 'terracotta', 'ocean') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unknown home color.';
  END IF;
  IF p_color <> 'sand' AND NOT EXISTS (
    SELECT 1 FROM public.abj_player_items AS i
    WHERE i.user_id = v_actor_id AND i.item_code = 'home_color_' || p_color AND i.quantity > 0
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Purchase this home color before applying it.';
  END IF;
  UPDATE public.profiles AS p SET home_color = p_color WHERE p.id = v_actor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authenticated profile required.';
  END IF;
  RETURN pg_catalog.jsonb_build_object('home_color', p_color);
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_abj_outfit(p_item_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authentication required.';
  END IF;
  IF p_item_code IS NULL OR p_item_code NOT IN (
    'starter', 'outfit_casual', 'outfit_aso_oke', 'outfit_smart', 'outfit_evening', 'outfit_executive'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Unknown outfit.';
  END IF;
  IF p_item_code <> 'starter' AND NOT EXISTS (
    SELECT 1 FROM public.abj_player_items AS i
    WHERE i.user_id = v_actor_id AND i.item_code = p_item_code AND i.quantity > 0
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Purchase this outfit before wearing it.';
  END IF;
  UPDATE public.profiles AS p SET equipped_outfit = p_item_code WHERE p.id = v_actor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Authenticated profile required.';
  END IF;
  RETURN pg_catalog.jsonb_build_object('equipped_outfit', p_item_code);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_abj_lifestyle_inventory() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_abj_outfit(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_abj_home_color(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_abj_lifestyle_inventory() TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_abj_outfit(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_abj_home_color(text) TO authenticated;
REVOKE ALL ON FUNCTION public.spend_abj_tokens(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spend_abj_tokens(text, uuid) TO authenticated;
