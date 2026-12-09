-- Authenticated, text-only player chat delivered through Supabase Realtime.
-- Apply only after review; this migration is intentionally not run against production here.

CREATE TABLE IF NOT EXISTS public.abj_chat_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,16}$'),
  body text NOT NULL CHECK (
    pg_catalog.char_length(body) BETWEEN 1 AND 300
    AND body = pg_catalog.btrim(body)
    AND body !~ '[[:cntrl:]]'
  ),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);

CREATE INDEX IF NOT EXISTS abj_chat_messages_created_at_idx
  ON public.abj_chat_messages (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS abj_chat_messages_user_created_at_idx
  ON public.abj_chat_messages (user_id, created_at DESC);

ALTER TABLE public.abj_chat_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.abj_chat_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.abj_chat_messages TO authenticated;

CREATE POLICY abj_chat_messages_read_authenticated
  ON public.abj_chat_messages
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY abj_chat_messages_insert_authenticated
  ON public.abj_chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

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

  SELECT p.username INTO v_username
  FROM public.profiles AS p
  WHERE p.id = v_actor_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'An active ABJ Lifestyle profile is required to chat.';
  END IF;

  v_access := public.get_abj_account_access_status();
  IF v_access ->> 'allowed' IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This account is suspended or banned from ABJ Lifestyle chat.';
  END IF;

  -- Do not trust client-supplied sender details or timestamps.
  NEW.user_id := v_actor_id;
  NEW.username := v_username;
  NEW.created_at := pg_catalog.clock_timestamp();

  -- Serialize per-player sends so concurrent requests cannot trivially bypass the limit.
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_actor_id::text, 82415)
  );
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
CREATE TRIGGER abj_chat_messages_enforce_sender
  BEFORE INSERT ON public.abj_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_abj_chat_message();

ALTER TABLE public.abj_chat_messages REPLICA IDENTITY FULL;
DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'abj_chat_messages'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.abj_chat_messages;
  END IF;
END;
$publication$;
