-- Run only in a disposable Supabase-compatible database after the chat migration.
-- Fixtures and chat messages roll back. Never run against production.
BEGIN;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data)
VALUES
  ('61000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'chat-one@example.invalid', '', '{"username":"ChatOne","origin":"Lapo"}'::jsonb),
  ('61000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'chat-two@example.invalid', '', '{"username":"ChatTwo","origin":"Nepo"}'::jsonb);
INSERT INTO public.abj_account_restrictions (user_id, restricted_until, reason, set_by)
VALUES ('61000000-0000-4000-8000-000000000002', NULL, 'chat test restriction', '61000000-0000-4000-8000-000000000001');

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"61000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $test$
DECLARE
  v_row public.abj_chat_messages%ROWTYPE;
  v_i integer;
  v_denied boolean := false;
BEGIN
  IF NOT pg_catalog.has_table_privilege('authenticated', 'public.abj_chat_messages', 'SELECT')
     OR NOT pg_catalog.has_table_privilege('authenticated', 'public.abj_chat_messages', 'INSERT')
     OR pg_catalog.has_table_privilege('authenticated', 'public.abj_chat_messages', 'UPDATE')
     OR pg_catalog.has_table_privilege('authenticated', 'public.abj_chat_messages', 'DELETE')
     OR pg_catalog.has_table_privilege('anon', 'public.abj_chat_messages', 'SELECT') THEN
    RAISE EXCEPTION 'Chat table grants are broader or narrower than intended';
  END IF;

  INSERT INTO public.abj_chat_messages (user_id, username, body)
  VALUES ('61000000-0000-4000-8000-000000000002', 'SpoofedName', 'Hello, Abuja!')
  RETURNING * INTO v_row;
  IF v_row.user_id <> '61000000-0000-4000-8000-000000000001'
     OR v_row.username <> 'ChatOne' THEN
    RAISE EXCEPTION 'Database did not replace spoofed chat identity with the authenticated profile';
  END IF;
  IF pg_catalog.clock_timestamp() - v_row.created_at > INTERVAL '2 seconds' THEN
    RAISE EXCEPTION 'Chat timestamp was not assigned by the database';
  END IF;

  v_denied := false;
  BEGIN
    INSERT INTO public.abj_chat_messages (user_id, username, body)
    VALUES ('61000000-0000-4000-8000-000000000001', 'ChatOne', pg_catalog.repeat('x', 301));
  EXCEPTION WHEN check_violation THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'Database accepted a message longer than 300 characters';
  END IF;

  FOR v_i IN 1..4 LOOP
    INSERT INTO public.abj_chat_messages (user_id, username, body)
    VALUES ('61000000-0000-4000-8000-000000000001', 'WrongAgain', 'Message ' || v_i);
  END LOOP;
  v_denied := false;
  BEGIN
    INSERT INTO public.abj_chat_messages (user_id, username, body)
    VALUES ('61000000-0000-4000-8000-000000000001', 'WrongAgain', 'Rate limit check');
  EXCEPTION WHEN raise_exception THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'Per-player chat rate limit did not reject the sixth message';
  END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', true);
  PERFORM pg_catalog.set_config('request.jwt.claims', '{"sub":"61000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  v_denied := false;
  BEGIN
    INSERT INTO public.abj_chat_messages (user_id, username, body)
    VALUES ('61000000-0000-4000-8000-000000000002', 'SpoofedAgain', 'Welcome to the chat.');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'A restricted account sent a chat message';
  END IF;
  IF (SELECT pg_catalog.count(*) FROM public.abj_chat_messages) <> 5 THEN
    RAISE EXCEPTION 'Signed-in players cannot read the shared chat history';
  END IF;
END;
$test$;

ROLLBACK;
