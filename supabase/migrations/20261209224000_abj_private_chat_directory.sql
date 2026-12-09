-- Private direct messages with sender/recipient-only visibility and validation.
-- Apply only after review; this migration changes chat-table row-level security.

BEGIN;

ALTER TABLE public.abj_chat_messages
  ADD COLUMN IF NOT EXISTS recipient_id uuid REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS abj_chat_messages_sender_conversation_idx
  ON public.abj_chat_messages (user_id, recipient_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS abj_chat_messages_recipient_conversation_idx
  ON public.abj_chat_messages (recipient_id, user_id, created_at DESC, id DESC);

DROP POLICY IF EXISTS abj_chat_messages_read_authenticated ON public.abj_chat_messages;
CREATE POLICY abj_chat_messages_read_authenticated
  ON public.abj_chat_messages
  FOR SELECT TO authenticated
  USING (
    recipient_id IS NULL
    OR user_id = (SELECT auth.uid())
    OR recipient_id = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS abj_chat_messages_insert_authenticated ON public.abj_chat_messages;
CREATE POLICY abj_chat_messages_insert_authenticated
  ON public.abj_chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (recipient_id IS NULL OR recipient_id <> (SELECT auth.uid()))
  );

CREATE OR REPLACE FUNCTION public.validate_abj_chat_recipient()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.recipient_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.recipient_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Choose another player as the recipient.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles AS p WHERE p.id = NEW.recipient_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'The recipient is not an ABJ Lifestyle player.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.abj_account_restrictions AS r
    WHERE r.user_id = NEW.recipient_id
      AND (r.restricted_until IS NULL OR r.restricted_until > pg_catalog.clock_timestamp())
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This player cannot receive chat messages right now.';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.validate_abj_chat_recipient() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS abj_chat_messages_validate_recipient ON public.abj_chat_messages;
CREATE TRIGGER abj_chat_messages_validate_recipient
  BEFORE INSERT ON public.abj_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.validate_abj_chat_recipient();

COMMENT ON COLUMN public.abj_chat_messages.recipient_id IS
  'NULL denotes public community chat; otherwise only sender and recipient may read the message.';

COMMIT;
