# ABJ Lifestyle Supabase setup

Project: `ABJ Lifestyle` (`ptkmbjbvzssxbocbbzij`), Free / nano, West Europe (London, `eu-west-2`). The database password is known only to the project owner and is not used by the browser game.

## Application connection

The browser uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. These are the project URL and the low-privilege publishable key. The publishable key is intentionally visible to the browser; its safety depends on Row Level Security and least-privilege SQL grants. Do not place a Supabase secret key, legacy `service_role` key, or database password in a `VITE_` variable, `.env.example`, source control, or the browser bundle. Configure the two `VITE_` values in the Vercel project for the desired deployment environments.

The application uses Supabase Auth email/password identities. Player display names are unique usernames stored in a separate profile table. The database, not the client, owns balances and transaction records. Reads for public ranking are deliberately narrow; balance changes are exposed only through authenticated database functions that validate the caller, target and amount. Every table in the exposed `public` schema must have RLS enabled and explicit grants/policies. Administrative role rows are server/database-managed only. No admin password, API secret, or owner credential is stored in this repository.

## Auth and deployment notes

Supabase email sign-up normally requires email verification. With confirmation enabled, sign-up returns a user but no session until the email link is used. The project's Auth redirect allowlist now includes the exact local Vite origin `http://localhost:5173`. The production Vercel callback still needs the final deployment hostname added after the site is deployed. Do not use an overly broad redirect wildcard for unrelated hosting domains. The first administrator must create/verify an account and be explicitly granted the `admin` role in the database; public client signup must never grant this role.

Vercel environment setup is separate from the source push. Set `VITE_SUPABASE_URL` to `https://ptkmbjbvzssxbocbbzij.supabase.co` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the project's `sb_publishable_…` key in the Vercel project's Preview and Production environment settings, then rebuild. The public GitHub repository contains no runtime key.

## Verified design constraints

- Supabase documents that a publishable key can be shipped to browser/mobile clients, while secret keys have elevated access and bypass RLS; secret keys must stay in controlled server-side environments.
- RLS policies and SQL grants are separate checks. Enable RLS on exposed tables, revoke default broad client grants where present, then grant only the operations needed.
- Supabase recommends pinning `search_path` on `SECURITY DEFINER` functions, schema-qualifying objects, and restricting function execution explicitly. These functions must independently enforce the authenticated player's ownership or admin role.
- Supabase `supabase-js` provides email/password `signUp` and `signInWithPassword`. Email confirmation may leave a just-created account without an active session until the user verifies their address.
- Database RPC functions are suitable for atomic balance operations because they execute inside Postgres and can be called through `supabase.rpc()`.

## References

- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase Database functions](https://supabase.com/docs/guides/database/functions)
- [Supabase JavaScript `signUp`](https://supabase.com/docs/reference/javascript/auth-signup)
- [Supabase JavaScript `signInWithPassword`](https://supabase.com/docs/reference/javascript/auth-signinwithpassword)
- [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
