-- Keep the RLS auto-enable helper callable only by its owning database event trigger.
-- Public API roles must not execute this SECURITY DEFINER DDL helper directly.
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
