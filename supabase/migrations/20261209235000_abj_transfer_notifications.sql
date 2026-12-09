-- Realtime, recipient-only notifications for completed in-game ABJ transfers.
-- Apply after the ABJ wallet migration. This migration is not applied automatically.

BEGIN;

CREATE TABLE IF NOT EXISTS public.abj_transfer_notifications (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id uuid NOT NULL UNIQUE REFERENCES public.abj_wallet_transactions(request_id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  sender_username text NOT NULL CHECK (sender_username ~ '^[A-Za-z0-9_]{3,16}$'),
  amount bigint NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.clock_timestamp()
);
CREATE INDEX IF NOT EXISTS abj_transfer_notifications_recipient_created_idx
  ON public.abj_transfer_notifications (recipient_id, created_at DESC, id DESC);

ALTER TABLE public.abj_transfer_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.abj_transfer_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.abj_transfer_notifications TO authenticated;
DROP POLICY IF EXISTS abj_transfer_notifications_recipient_read ON public.abj_transfer_notifications;
CREATE POLICY abj_transfer_notifications_recipient_read
  ON public.abj_transfer_notifications
  FOR SELECT TO authenticated
  USING (recipient_id = (SELECT auth.uid()));
ALTER TABLE public.abj_transfer_notifications REPLICA IDENTITY FULL;

CREATE OR REPLACE FUNCTION public.create_abj_transfer_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_sender_username text;
BEGIN
  IF NEW.transaction_type <> 'transfer' OR NEW.recipient_id IS NULL THEN RETURN NEW; END IF;
  SELECT p.username INTO v_sender_username
  FROM public.profiles AS p
  WHERE p.id = NEW.actor_id;
  INSERT INTO public.abj_transfer_notifications (
    request_id, recipient_id, sender_id, sender_username, amount
  ) VALUES (
    NEW.request_id, NEW.recipient_id, NEW.actor_id, COALESCE(v_sender_username, 'FormerPlayer'), NEW.amount
  ) ON CONFLICT (request_id) DO NOTHING;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_abj_transfer_notification() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS abj_wallet_transfer_notification ON public.abj_wallet_transactions;
CREATE TRIGGER abj_wallet_transfer_notification
  AFTER INSERT ON public.abj_wallet_transactions
  FOR EACH ROW EXECUTE FUNCTION public.create_abj_transfer_notification();

DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'abj_transfer_notifications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.abj_transfer_notifications;
  END IF;
END;
$publication$;

COMMIT;
