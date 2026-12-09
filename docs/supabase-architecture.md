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


## Email sender quota and lifestyle migration status

The project's built-in Supabase Auth email sender has a quota of 2 emails per hour. Password-based sign-in does not itself send email; account creation and verification can trigger email sends. The application now explains this distinction when Supabase returns an email-send rate-limit error. No Auth configuration change has been made. A durable fix requires the project owner to configure custom SMTP or an email hook with credentials from an email provider.

The additive migration `supabase/migrations/20261208091400_abj_lifestyle_inventory.sql` is un-applied and unverified. It adds saved home décor, clothing inventory, purchasable house colors, server-authoritative item prices, and outfit/color selection. Flight purchases remain wallet-ledger entries and are not persistent inventory.

The migration `supabase/migrations/20261209205200_abj_admin_user_controls.sql` is also un-applied and unverified. It adds admin-only user listing, timed or permanent game restrictions and lift actions, with an audit table. RLS denies direct app-role table access. Security-definer RPCs check `public.is_abj_admin()`. A database trigger rejects profile-balance changes for restricted accounts. The app checks restriction state on entry and polls every 15 seconds. Restrictions block access to ABJ gameplay and wallet operations; they do not ban the identity in Supabase Auth or revoke existing Auth tokens.

Validate the pending migrations and tests against a disposable Supabase-compatible database before any production application, then verify RLS, grants, triggers and RPC behavior with read-only queries. Run `supabase/tests/abj_lifestyle_inventory.test.sql` and `supabase/tests/abj_admin_users.test.sql` only in a disposable database. Never run those fixture-based tests against production.

## Live player chat

The un-applied migration `supabase/migrations/20261209212200_abj_live_player_chat.sql` creates `public.abj_chat_messages` for authenticated players. RLS grants signed-in users read and insert access only; update and delete are not granted, and anonymous users have no table access. A security-definer insert trigger sets `user_id`, the username from `public.profiles`, and the timestamp from `clock_timestamp()`, so client-supplied sender details are ignored. It also checks the account-restriction RPC and limits each player to five messages per ten seconds. Message bodies are plain text, capped at 300 characters, and rendered with DOM `textContent` in the client.

The migration adds the table to `supabase_realtime` when that publication exists. The client subscribes only while the chat panel is open and removes the channel on close, navigation or sign-out. Apply the account-control migration before the chat migration. Validate authenticated read/insert access, blocked anonymous access and spoofed identity rejection in a disposable database. `supabase/tests/abj_player_chat.test.sql` creates fixture Auth users and must never be run against production. This feature provides text chat, not player presence or synchronized avatars.
