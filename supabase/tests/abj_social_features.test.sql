-- Run only in a disposable Supabase-compatible database after all ABJ migrations.
-- Fixtures, messages, and invitations roll back. Never run against production.
BEGIN;

INSERT INTO auth.users (id, aud, role, email, encrypted_password, raw_user_meta_data)
VALUES
  ('62000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'social-one@example.invalid', '', '{"username":"SocialOne","origin":"Lapo"}'::jsonb),
  ('62000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'social-two@example.invalid', '', '{"username":"SocialTwo","origin":"Nepo"}'::jsonb),
  ('62000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'social-three@example.invalid', '', '{"username":"SocialThree","origin":"Lapo"}'::jsonb);
UPDATE public.profiles SET abj_tokens = 500 WHERE id = '62000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT pg_catalog.set_config('request.jwt.claim.sub', '62000000-0000-4000-8000-000000000001', true);
SELECT pg_catalog.set_config('request.jwt.claims', '{"sub":"62000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

DO $test$
DECLARE
  v_invite jsonb;
  v_count bigint;
BEGIN
  SELECT pg_catalog.count(*) INTO v_count
  FROM public.search_abj_players('SocialTwo') AS p
  WHERE p.user_id = '62000000-0000-4000-8000-000000000002';
  IF v_count <> 1 THEN RAISE EXCEPTION 'Authenticated username search did not find the matching player'; END IF;

  INSERT INTO public.abj_chat_messages (user_id, username, recipient_id, body)
  VALUES ('62000000-0000-4000-8000-000000000001', 'SpoofedName', '62000000-0000-4000-8000-000000000002', 'Private hello');
  IF (SELECT pg_catalog.count(*) FROM public.abj_chat_messages WHERE body = 'Private hello') <> 1 THEN
    RAISE EXCEPTION 'Sender could not read their private message';
  END IF;

  v_invite := public.create_abj_house_invite('SocialTwo');
  IF v_invite ->> 'status' <> 'pending' THEN RAISE EXCEPTION 'House invite was not created as pending'; END IF;
  PERFORM public.transfer_abj_tokens('SocialTwo', 250, '62000000-0000-4000-8000-000000000099');

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', '62000000-0000-4000-8000-000000000002', true);
  PERFORM pg_catalog.set_config('request.jwt.claims', '{"sub":"62000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
  IF (SELECT pg_catalog.count(*) FROM public.abj_chat_messages WHERE body = 'Private hello') <> 1 THEN
    RAISE EXCEPTION 'Intended recipient could not read their private message';
  END IF;
  IF (SELECT pg_catalog.count(*) FROM public.abj_house_invites WHERE id = (v_invite ->> 'id')::uuid AND status = 'pending') <> 1 THEN
    RAISE EXCEPTION 'Intended invite recipient could not read the pending invitation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.abj_transfer_notifications
    WHERE recipient_id = '62000000-0000-4000-8000-000000000002'
      AND sender_username = 'SocialOne' AND amount = 250
  ) THEN RAISE EXCEPTION 'Recipient notification did not include the correct sender and amount'; END IF;
  IF (public.respond_abj_house_invite((v_invite ->> 'id')::uuid, true) ->> 'accepted') <> 'true' THEN
    RAISE EXCEPTION 'Invite recipient could not accept their house invitation';
  END IF;

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', '62000000-0000-4000-8000-000000000003', true);
  PERFORM pg_catalog.set_config('request.jwt.claims', '{"sub":"62000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
  IF (SELECT pg_catalog.count(*) FROM public.abj_chat_messages WHERE body = 'Private hello') <> 0 THEN
    RAISE EXCEPTION 'An unrelated player could read a private message';
  END IF;
  IF (SELECT pg_catalog.count(*) FROM public.abj_house_invites WHERE id = (v_invite ->> 'id')::uuid) <> 0 THEN
    RAISE EXCEPTION 'An unrelated player could read a house invitation';
  END IF;
  IF (SELECT pg_catalog.count(*) FROM public.abj_transfer_notifications) <> 0 THEN
    RAISE EXCEPTION 'An unrelated player could read a transfer notification';
  END IF;
END;
$test$;

ROLLBACK;
