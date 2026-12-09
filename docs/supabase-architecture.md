# ABJ Lifestyle Supabase setup

Project: `ABJ Lifestyle` (`ptkmbjbvzssxbocbbzij`), Free / nano, West Europe (London, `eu-west-2`). The database password is known only to the project owner and is not used by the browser game.

## Application connection

The browser uses `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. These are the project URL and the low-privilege publishable key. The publishable key is intentionally visible to the browser; its safety depends on Row Level Security and least-privilege SQL grants. Do not place a Supabase secret key, legacy `service_role` key, or database password in a `VITE_` variable, `.env.example`, source control, or the browser bundle. Vercel has the two `VITE_` values saved for Production, Preview and Development. The public GitHub repository contains no runtime key.

The application uses Supabase Auth email/password identities. Player display names are unique usernames stored in a separate profile table. The database, not the client, owns balances and transaction records. Reads for public ranking are deliberately narrow; balance changes are exposed only through authenticated database functions that validate the caller, target and amount. Every table in the exposed `public` schema must have RLS enabled and explicit grants/policies. Administrative role rows are database-managed only. No admin password, API secret, or owner credential is stored in this repository.

## Auth and deployment notes

The dedicated production domain is `https://abj-lifestyle.vercel.app`. Supabase Auth Site URL is set to that URL. Email confirmation remains enabled, so a new account does not receive an active session until its verification email is used. The redirect allowlist includes `http://localhost:5173`, `https://abj-lifestyle.vercel.app`, and `https://3000-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`. The current WebDev preview origin is `https://8328-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`; verify that exact origin before using Preview for Auth if it changes. Do not use an overly broad redirect wildcard.

The initial admin role has been granted to the verified owner's Supabase Auth account. Public client signup must never grant this role. Keep the admin's email and all personal credentials out of this public repository. Supabase migration status and website deployment status are separate; no Manus Publish action was issued for the player-search migration.

## Migration and verification status

The auth-and-wallet migration `supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql` was applied through the Supabase SQL Editor on 2026-12-08. A read-only catalog query confirmed `public.profiles`, `public.abj_wallet_transactions` and `public.abj_admins` exist with RLS enabled. It also confirmed the public leaderboard RPC is executable by `anon` and `authenticated`, while wallet/admin RPCs are executable only by `authenticated`; the Auth profile trigger function is not executable by either app role.

The Supabase migration ledger currently records these migrations:

- `20261209205547` — `abj_lifestyle_inventory`; local SQL file: `supabase/migrations/20261208091400_abj_lifestyle_inventory.sql`.
- `20261209205613` — `abj_admin_user_controls`; local SQL file: `supabase/migrations/20261209205200_abj_admin_user_controls.sql`.
- `20261209205626` — `abj_live_player_chat`; local SQL file: `supabase/migrations/20261209212200_abj_live_player_chat.sql`.
- `20261209205910` — `restrict_rls_auto_enable_execution`; the local filename matches the ledger version.
- `20261209233649` — `abj_player_directory_search`; local SQL file: `supabase/migrations/20261209233649_abj_player_directory_search.sql`.
- `20261209235346` — `abj_private_chat_directory`; local SQL file: `supabase/migrations/20261209224000_abj_private_chat_directory.sql`.

The inventory, admin-control and world-chat migrations were applied through Supabase migration operations, but their local filenames use earlier timestamps than the versions recorded remotely. The auth-and-wallet SQL Editor application is not listed in that migration ledger. Reconcile these differences before using Supabase CLI migrations; do not run `supabase db push` blindly.

The migration `supabase/migrations/20261209222100_abj_food_companies_taxi_vehicle_homes.sql` is a draft and has not been applied. The private-message migration adds recipient-only message visibility, validated recipients, and conversation indexes. Its fixture-based SQL test and authenticated-client smoke test have not been run.

Fixture-based SQL tests must run only in a disposable Supabase-compatible database, never against production. `supabase/tests/abj_wallet.test.sql` was not run on production because it inserts fabricated Auth fixtures. The player-search and private-chat SQL test at `supabase/tests/abj_private_chat_directory.test.sql` has not been run against a disposable database. No authenticated-client search smoke test was performed for this handoff.

## Email sender quota

The project's built-in Supabase Auth email sender has a quota of two emails per hour. Password-based sign-in does not itself send email; account creation and verification can trigger email sends. The application explains this distinction when Supabase returns an email-send rate-limit error. No Auth configuration change has been made. A durable fix requires the project owner to configure custom SMTP or an email hook with credentials from an email provider.

## Applied player features

The inventory migration adds saved home décor, clothing inventory, purchasable house colors, server-authoritative item prices, and outfit/color selection. Flight purchases remain wallet-ledger entries and are not persistent inventory.

The admin-control migration adds admin-only user listing, timed or permanent game restrictions, lift actions, and an audit table. RLS denies direct app-role table access. Security-definer RPCs check `public.is_abj_admin()`. A database trigger rejects profile-balance changes for restricted accounts. The app checks restriction state on entry and polls every 15 seconds. Restrictions block ABJ gameplay and wallet operations; they do not ban the identity in Supabase Auth or revoke existing Auth tokens.

The world-chat migration creates `public.abj_chat_messages` for authenticated players. RLS grants signed-in users read and insert access only; update and delete are not granted, and anonymous users have no table access. A security-definer insert trigger sets the sender ID, username from `public.profiles`, and timestamp from `clock_timestamp()`, so client-supplied sender details are ignored. It checks account restrictions and limits each player to five messages per ten seconds. Message bodies are plain text, capped at 300 characters, and rendered with DOM `textContent` in the client. The migration adds the table to `supabase_realtime` when that publication exists. The client subscribes while the chat panel is open and removes the channel on close, navigation or sign-out. This text-chat migration does not provide synchronized street avatars or prove live street multiplayer is complete.

## Player directory search

The migration `20261209233649_abj_player_directory_search.sql` was applied to the dedicated project as ledger version `20261209233649`. It creates `public.search_abj_players(jsonb)` with one unnamed JSONB argument, accepting client keys `b_query`, `p_query` or `p_prefix`. The RPC returns at most 20 other unrestricted profile IDs and usernames; it does not return email addresses or balances. It checks account-access status, revokes execution from `PUBLIC` and `anon`, and grants execution only to `authenticated`. The migration requests a PostgREST schema-cache reload. A read-only catalog query confirmed the JSONB identity argument, denied `anon` execution and granted `authenticated` execution. The search flow has not been tested from a signed-in game client.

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
- [PostgREST function arguments](https://docs.postgrest.org/en/stable/references/api/functions.html)
