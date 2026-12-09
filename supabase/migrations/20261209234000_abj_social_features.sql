-- Authenticated ABJ social features: username search, private messages, and house invitations.
-- Apply after the ABJ wallet and live chat migrations. This migration is not applied automatically.

BEGIN;

ALTER TABLE public.abj_chat_messages
  ADD COLUMN IF NOT EXISTS recipient_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS abj_chat_messages_read_authenticated ON public.abj_chat_messages;
CREATE POLICY abj_chat_messages_read_authenticated
  ON public.abj_chat_messages
  FOR SELECT TO authenticated
  USING (recipient_id IS NULL OR user_id = (SELECT auth.uid()) OR recipient_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS abj_chat_messages_insert_authenticated ON public.abj_chat_messages;
CREATE POLICY abj_chat_messages_insert_authenticated
  ON public.abj_chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.enforce_abj_chat_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_username text;
  v_recent_count bigint;
  v_access jsonb;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to send a chat message.';
  END IF;

  SELECT p.username INTO v_username FROM public.profiles AS p WHERE p.id = v_actor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'An active ABJ Lifestyle profile is required to chat.';
  END IF;
  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account is suspended or banned from ABJ Lifestyle chat.';
  END IF;
  IF NEW.recipient_id IS NOT NULL AND (NEW.recipient_id = v_actor_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles AS p WHERE p.id = NEW.recipient_id
  )) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Choose a valid, different player for a private message.';
  END IF;

  NEW.user_id := v_actor_id;
  NEW.username := v_username;
  NEW.created_at := pg_catalog.clock_timestamp();
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_actor_id::text, 82415));
  SELECT pg_catalog.count(*) INTO v_recent_count
  FROM public.abj_chat_messages AS m
  WHERE m.user_id = v_actor_id
    AND m.created_at >= pg_catalog.clock_timestamp() - INTERVAL '10 seconds';
  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Chat rate limit reached. Wait a few seconds before sending again.';
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_abj_chat_message() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.search_abj_players(p_query text)
RETURNS TABLE(user_id uuid, username text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_query text := pg_catalog.btrim(COALESCE(p_query, ''));
  v_access jsonb;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to search for players.';
  END IF;
  IF pg_catalog.char_length(v_query) < 2 OR pg_catalog.char_length(v_query) > 16 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Search with 2–16 username characters.';
  END IF;
  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account cannot use player search.';
  END IF;
  RETURN QUERY
    SELECT p.id, p.username
    FROM public.profiles AS p
    WHERE p.id <> v_actor_id
      AND pg_catalog.strpos(pg_catalog.lower(p.username), pg_catalog.lower(v_query)) > 0
    ORDER BY p.username
    LIMIT 20;
END;
$function$;
REVOKE ALL ON FUNCTION public.search_abj_players(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_abj_players(text) TO authenticated;

CREATE TABLE IF NOT EXISTS public.abj_house_invites (
  id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_username text NOT NULL CHECK (sender_username ~ '^[A-Za-z0-9_]{3,16}$'),
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_username text NOT NULL CHECK (recipient_username ~ '^[A-Za-z0-9_]{3,16}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp(),
  responded_at timestamptz,
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS abj_house_invites_recipient_pending_idx
  ON public.abj_house_invites (recipient_id, created_at DESC) WHERE status = 'pending';
ALTER TABLE public.abj_house_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.abj_house_invites FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.abj_house_invites TO authenticated;
DROP POLICY IF EXISTS abj_house_invites_participant_select ON public.abj_house_invites;
CREATE POLICY abj_house_invites_participant_select
  ON public.abj_house_invites
  FOR SELECT TO authenticated
  USING (sender_id = (SELECT auth.uid()) OR recipient_id = (SELECT auth.uid()));
ALTER TABLE public.abj_house_invites REPLICA IDENTITY FULL;

CREATE OR REPLACE FUNCTION public.create_abj_house_invite(p_recipient_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_sender_username text;
  v_recipient_id uuid;
  v_recipient_username text;
  v_access jsonb;
  v_invite_id uuid;
BEGIN
  IF v_actor_id IS NULL THEN RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to invite a player.'; END IF;
  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account cannot send house invitations.'; END IF;
  SELECT p.username INTO v_sender_username FROM public.profiles AS p WHERE p.id = v_actor_id;
  SELECT p.id, p.username INTO v_recipient_id, v_recipient_username
  FROM public.profiles AS p
  WHERE pg_catalog.lower(p.username) = pg_catalog.lower(pg_catalog.btrim(p_recipient_username));
  IF v_recipient_id IS NULL THEN RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Player not found.'; END IF;
  IF v_recipient_id = v_actor_id THEN RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'You cannot invite yourself.'; END IF;
  INSERT INTO public.abj_house_invites (sender_id, sender_username, recipient_id, recipient_username)
  VALUES (v_actor_id, v_sender_username, v_recipient_id, v_recipient_username)
  RETURNING id INTO v_invite_id;
  RETURN pg_catalog.jsonb_build_object('id', v_invite_id, 'username', v_recipient_username, 'status', 'pending');
END;
$function$;
REVOKE ALL ON FUNCTION public.create_abj_house_invite(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_abj_house_invite(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.respond_abj_house_invite(p_invite_id uuid, p_accept boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor_id uuid := (SELECT auth.uid());
  v_invite public.abj_house_invites%ROWTYPE;
  v_access jsonb;
BEGIN
  IF v_actor_id IS NULL THEN RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to respond to an invitation.'; END IF;
  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account cannot respond to house invitations.'; END IF;
  SELECT * INTO v_invite FROM public.abj_house_invites WHERE id = p_invite_id FOR UPDATE;
  IF NOT FOUND OR v_invite.recipient_id <> v_actor_id THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Invitation not found for this player.';
  END IF;
  IF v_invite.status <> 'pending' THEN RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'This invitation is no longer pending.'; END IF;
  UPDATE public.abj_house_invites
    SET status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END,
        responded_at = pg_catalog.clock_timestamp()
    WHERE id = p_invite_id;
  RETURN pg_catalog.jsonb_build_object(
    'accepted', p_accept,
    'host_id', v_invite.sender_id,
    'host_username', v_invite.sender_username
  );
END;
$function$;
REVOKE ALL ON FUNCTION public.respond_abj_house_invite(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.respond_abj_house_invite(uuid, boolean) TO authenticated;

DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'abj_house_invites'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.abj_house_invites;
  END IF;
END;
$publication$;

COMMIT;
