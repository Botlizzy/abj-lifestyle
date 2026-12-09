-- Secure ABJ-token grocery purchases and cooking ingredient consumption.
-- Apply this migration to the dedicated ABJ Lifestyle Supabase project before enabling the shop.
CREATE OR REPLACE FUNCTION public.purchase_abj_grocery(p_item_code text, p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_cost bigint;
  v_balance bigint;
  v_prior public.abj_wallet_transactions%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Authentication required.'; END IF;
  v_cost := CASE p_item_code WHEN 'grocery_rice' THEN 180 WHEN 'grocery_tomato' THEN 120 WHEN 'grocery_pepper' THEN 150 WHEN 'grocery_chicken' THEN 450 ELSE NULL END;
  IF v_cost IS NULL OR p_request_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Unknown grocery or invalid request.'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text,0));
  SELECT * INTO v_prior FROM public.abj_wallet_transactions t WHERE t.request_id=p_request_id;
  IF FOUND THEN
    IF v_prior.actor_id IS DISTINCT FROM v_actor_id OR v_prior.transaction_type <> 'item_spend' OR v_prior.reference_code <> p_item_code OR v_prior.amount <> v_cost THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='Request ID already used for a different operation.';
    END IF;
    RETURN pg_catalog.jsonb_build_object('balance_after',v_prior.balance_after,'transaction_id',v_prior.request_id);
  END IF;
  SELECT p.abj_tokens INTO v_balance FROM public.profiles p WHERE p.id=v_actor_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Authenticated profile required.'; END IF;
  IF v_balance < v_cost THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='Insufficient ABJ tokens.'; END IF;
  UPDATE public.profiles SET abj_tokens=abj_tokens-v_cost WHERE id=v_actor_id;
  INSERT INTO public.abj_wallet_transactions(request_id,actor_id,transaction_type,reference_code,amount,balance_after)
  VALUES(p_request_id,v_actor_id,'item_spend',p_item_code,v_cost,v_balance-v_cost);
  INSERT INTO public.abj_player_items(user_id,item_code,quantity,purchased_at) VALUES(v_actor_id,p_item_code,1,pg_catalog.clock_timestamp())
  ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=public.abj_player_items.quantity+1,purchased_at=EXCLUDED.purchased_at;
  RETURN pg_catalog.jsonb_build_object('balance_after',v_balance-v_cost,'transaction_id',p_request_id,'item_code',p_item_code,'price',v_cost);
END $function$;

CREATE OR REPLACE FUNCTION public.cook_abj_meal(p_recipe text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_actor_id uuid := (SELECT auth.uid()); v_code text; v_needed text[];
BEGIN
  IF v_actor_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Authentication required.'; END IF;
  IF EXISTS (SELECT 1 FROM public.abj_account_restrictions r WHERE r.user_id=v_actor_id AND (r.restricted_until IS NULL OR r.restricted_until>pg_catalog.clock_timestamp())) THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='This account is suspended or banned from ABJ Lifestyle.'; END IF;
  IF p_recipe <> 'jollof' THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Unknown recipe.'; END IF;
  v_needed := ARRAY['grocery_rice','grocery_tomato','grocery_pepper'];
  PERFORM 1 FROM public.abj_player_items WHERE user_id=v_actor_id AND item_code=ANY(v_needed) FOR UPDATE;
  IF EXISTS(SELECT 1 FROM unnest(v_needed) n(code) WHERE NOT EXISTS(SELECT 1 FROM public.abj_player_items i WHERE i.user_id=v_actor_id AND i.item_code=n.code AND i.quantity>0)) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='You need rice, tomatoes, and peppers & onions.';
  END IF;
  FOREACH v_code IN ARRAY v_needed LOOP
    UPDATE public.abj_player_items SET quantity=quantity-1 WHERE user_id=v_actor_id AND item_code=v_code AND quantity>1;
    IF NOT FOUND THEN DELETE FROM public.abj_player_items WHERE user_id=v_actor_id AND item_code=v_code; END IF;
  END LOOP;
  RETURN pg_catalog.jsonb_build_object('recipe',p_recipe,'cooked',true);
END $function$;
REVOKE ALL ON FUNCTION public.purchase_abj_grocery(text,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.cook_abj_meal(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_abj_grocery(text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cook_abj_meal(text) TO authenticated;


CREATE OR REPLACE FUNCTION public.purchase_abj_ps3(p_item_code text, p_request_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE v_actor_id uuid := (SELECT auth.uid()); v_balance bigint; v_cost bigint := 8500; v_prior public.abj_wallet_transactions%ROWTYPE;
BEGIN
  IF v_actor_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Authentication required.'; END IF;
  IF p_item_code <> 'home_ps3_gta_v' OR p_request_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='Invalid home purchase.'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_id::text,0));
  SELECT * INTO v_prior FROM public.abj_wallet_transactions t WHERE t.request_id=p_request_id;
  IF FOUND THEN
    IF v_prior.actor_id IS DISTINCT FROM v_actor_id OR v_prior.transaction_type <> 'item_spend' OR v_prior.reference_code <> p_item_code OR v_prior.amount <> v_cost THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='Request ID already used for a different operation.'; END IF;
    RETURN pg_catalog.jsonb_build_object('balance_after',v_prior.balance_after,'transaction_id',v_prior.request_id);
  END IF;
  SELECT p.abj_tokens INTO v_balance FROM public.profiles p WHERE p.id=v_actor_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='Authenticated profile required.'; END IF;
  IF v_balance < v_cost THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='Insufficient ABJ tokens.'; END IF;
  UPDATE public.profiles SET abj_tokens=abj_tokens-v_cost WHERE id=v_actor_id;
  INSERT INTO public.abj_wallet_transactions(request_id,actor_id,transaction_type,reference_code,amount,balance_after) VALUES(p_request_id,v_actor_id,'item_spend',p_item_code,v_cost,v_balance-v_cost);
  INSERT INTO public.abj_player_items(user_id,item_code,quantity,purchased_at) VALUES(v_actor_id,p_item_code,1,pg_catalog.clock_timestamp()) ON CONFLICT(user_id,item_code) DO UPDATE SET quantity=public.abj_player_items.quantity+1,purchased_at=EXCLUDED.purchased_at;
  RETURN pg_catalog.jsonb_build_object('balance_after',v_balance-v_cost,'transaction_id',p_request_id,'item_code',p_item_code,'price',v_cost);
END $function$;
REVOKE ALL ON FUNCTION public.purchase_abj_ps3(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.purchase_abj_ps3(text,uuid) TO authenticated;
