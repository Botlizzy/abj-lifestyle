# ABJ Lifestyle Supabase setup

Project: `ABJ Lifestyle` (`ptkmbjbvzssxbocbbzij`), Free / nano, West Europe (London, `eu-west-2`). The database password is known only to the project owner and is not used by the browser game.

## Application connection

The browser uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. These are the project URL and the low-privilege publishable key. The publishable key is intentionally visible to the browser; its safety depends on Row Level Security and least-privilege SQL grants. Do not place a Supabase secret key, legacy `service_role` key, or database password in a `VITE_` variable, `.env.example`, source control, or the browser bundle. Vercel has the two `VITE_` values saved for Production, Preview and Development. The public GitHub repository contains no runtime key.

The application uses Supabase Auth email/password identities. Player display names are unique usernames stored in a separate profile table. The database, not the client, owns balances and transaction records. Reads for public ranking are deliberately narrow; balance changes are exposed only through authenticated database functions that validate the caller, target and amount. Every table in the exposed `public` schema must have RLS enabled and explicit grants/policies. Administrative role rows are database-managed only. No admin password, API secret, or owner credential is stored in this repository.

## Auth and deployment notes

The dedicated production domain is `https://abj-lifestyle.vercel.app`. Supabase Auth Site URL is set to that URL. Email confirmation remains enabled, so a new account does not receive an active session until its verification email is used. The exact redirect URLs recorded in the Supabase Auth allowlist are `http://localhost:5173`, `https://abj-lifestyle.vercel.app`, and `https://3000-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`. The active WebDev configuration currently reports preview origin `https://8328-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`; verify/add that exact current origin before using the preview for Auth if the preview URL has changed. Do not use an overly broad redirect wildcard.

The Vercel environment settings are saved, but Vercel states a new deployment is required for them to take effect. No deployment was triggered. The initial admin role has been granted to the verified owner's Supabase Auth account. Public client signup must never grant this role. Keep the admin's email and all personal credentials out of this public repository.

## Migration and verification status

`supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql` was applied to the dedicated project through the Supabase SQL Editor on 2026-12-08. Supabase returned “Success. No rows returned.” A read-only catalog query confirmed `public.profiles`, `public.abj_wallet_transactions` and `public.abj_admins` exist with RLS enabled. It also confirmed the public leaderboard RPC is executable by `anon` and `authenticated`, while wallet/admin RPCs are executable only by `authenticated`; the Auth profile trigger function is not executable by either app role.

`supabase/tests/abj_wallet.test.sql` was not run on production because it inserts fabricated Auth fixtures. Run it only in a disposable Supabase-compatible PostgreSQL test database. End-to-end player/admin sign-in and wallet-flow testing remains pending.

The intended owner's verified Auth account now has a row in `public.abj_admins`. A separate read-only query confirmed one verified matching account and one admin membership. No email or password is recorded in this repository.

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
