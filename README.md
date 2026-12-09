# ABJ Lifestyle — Abuja Life Sim

A browser-based Three.js city-life game set in an original, stylized Abuja. Players start inside an open-roof home, then explore Wuse, Maitama, the CBD and Airport Road on foot, by car or by fictional flights. The phone includes a player-needs panel, home shop with choose-a-place furniture placement, a PS3/GTA V entertainment setup, a grocery market and kitchen cooking loop, bathroom needs interactions, two editable local character profiles, map pins, wallet, jobs, travel, events, live player chat and leaderboard. Furniture, house paint, outfits and flight fares use ABJ Tokens only; there are no real-money purchases or cash-out.

## Run locally

```bash
pnpm install
cp .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` to the values from the dedicated Supabase project. The publishable key is intended for browser use; never put a Supabase secret/service-role key or database password in a `VITE_` variable. An optional `VITE_GOOGLE_MAPS_EMBED_KEY` enables in-game map search. Then run:

```bash
pnpm dev
```

Use **WASD** to walk, **E** to interact or enter/exit a car, and **Shift + WASD** to drive. Touch users can drag the circular analog joystick. The player starts in their open-roof home. The home app includes furniture and purchasable wall colors. Phone apps show simulated session needs, profile, wallet/transfers, jobs, travel, events, map pins, live chat, settings and leaderboard. Selecting a map pin draws an in-game waypoint; optional Google Maps search requires an Embed API key. Game movement is stylized and never reads device GPS.

## Supabase setup

1. Use the dedicated ABJ Lifestyle Supabase project (`ptkmbjbvzssxbocbbzij`).
2. The reviewed migration [`supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql`](supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql) was applied in the Supabase SQL Editor on 2026-12-08. Read-only catalog checks confirmed RLS and intended function grants. The fixture-based integration test was not run against production.
3. The lifestyle inventory migration [`supabase/migrations/20261208091400_abj_lifestyle_inventory.sql`](supabase/migrations/20261208091400_abj_lifestyle_inventory.sql) was applied to the dedicated project on 2026-12-09. It adds saved décor, outfits, house colors and server-side prices. Catalog checks confirmed its inventory table and row-level security; fixture tests were not run on production.
4. The account-controls migration [`supabase/migrations/20261209205200_abj_admin_user_controls.sql`](supabase/migrations/20261209205200_abj_admin_user_controls.sql) was applied on 2026-12-09. It adds admin-only user listing, timed or permanent ABJ restrictions, lift actions and audit records. `get_abj_account_access_status()` is available to authenticated users only, and the migration requests a PostgREST schema-cache reload. Restrictions affect ABJ Lifestyle access, not the Supabase Auth identity.
5. The live-chat migration [`supabase/migrations/20261209212200_abj_live_player_chat.sql`](supabase/migrations/20261209212200_abj_live_player_chat.sql) was applied on 2026-12-09. Signed-in players can read chat; the database assigns sender identity and timestamps, blocks restricted accounts and limits each player to five messages per ten seconds. Chat does not include presence or shared-avatar simulation.
6. The privilege-hardening migration [`supabase/migrations/20261209205910_restrict_rls_auto_enable_execution.sql`](supabase/migrations/20261209205910_restrict_rls_auto_enable_execution.sql) was applied on 2026-12-09. It removes direct API execution of the `SECURITY DEFINER` event-trigger helper from public roles while leaving the `ensure_rls` event trigger enabled.
7. Fixture-based SQL tests in `supabase/tests/` were not run against production because they insert fabricated Auth users. Run them only in a disposable Supabase-compatible database.
8. Email confirmation remains enabled. The Supabase Auth Site URL is `https://abj-lifestyle.vercel.app`. Exact redirect URLs previously saved are `http://localhost:5173`, `https://abj-lifestyle.vercel.app`, and `https://3000-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`. The current WebDev preview origin differs; add its exact origin in Supabase Auth URL Configuration before using that preview for Auth. Do not use a broad redirect wildcard.
9. `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are saved in Vercel Production, Preview and Development environments. Vercel said a new deployment is needed for them to take effect. No deployment has been triggered.
10. The initial admin role is database-managed. The hidden `/elite` page uses Supabase email/password sign-in and checks the database admin role. Its Users tab shows usernames, ABJ balances and account restrictions. Admin RPCs enforce role checks, restrict other player accounts with an audit reason and protect admin accounts. There is no visible admin link or hardcoded credential in the public code.

Supabase's built-in email sender is limited to 2 messages per hour on every plan; upgrading does not raise it. For public sign-ups, configure a custom SMTP provider in the Supabase Dashboard under **Authentication → SMTP Settings**, then adjust **Authentication → Rate Limits** to a level your provider permits. SMTP2GO is one alternative to Brevo and Resend: verify the sending domain and its DNS records, then use `mail.smtp2go.com` on port `587` with the SMTP username/password and a verified From address. Supabase's Dashboard starts custom SMTP at 30 messages per hour; SMTP2GO's published free plan allows 1,000 messages per month, so higher use may need a paid provider plan. See the [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp), [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) and [SMTP2GO quick start](https://support.smtp2go.com/hc/en-gb/articles/12747932085145-Quick-Start-Guide). Do not disable email confirmation to work around the cap.

## Deploy to Vercel

The public GitHub repository is linked to the Vercel project `abj-lifestyle`, production URL `https://abj-lifestyle.vercel.app`. `vercel.json` builds the static Vite app with `pnpm manus:build-source` and serves `dist`, including the `/elite` route. Optional Google Maps Embed API keys must be restricted to the required API and the owner's HTTP referrers. Do not deploy unless explicitly requested.

11. The new home/grocery feature migration [`supabase/migrations/20261209230000_abj_home_groceries.sql`](supabase/migrations/20261209230000_abj_home_groceries.sql) adds secure grocery/PS3 purchases and ingredient consumption. It is included in the repository but has **not** been applied to the live database; apply it before using those new purchase/cooking actions in the deployed game.

## Wallet and access model

Balances can only be changed by authenticated PostgreSQL RPCs. Active timed and permanent ABJ restrictions block game entry, guarded RPC actions and database balance updates; expiry restores access automatically. Username transfers are atomic and idempotent; job and item prices are whitelisted in SQL; job rewards have a per-player cooldown; admin grants are role-checked and audited. Players can read only their own profile row. The public leaderboard RPC returns at most the top 50 usernames and balances, with gold, silver and bronze top-three medals. No real-money purchase or cash-out path exists.

## Checks

```bash
pnpm typecheck
pnpm build
pnpm test
pnpm exec vitest run tests/lifestyleCatalog.test.ts
```

All fixture-based SQL tests require a disposable Supabase-compatible PostgreSQL database and must never be run against production. `scripts/smoke.mjs` targets a different starter-game UI and is not a valid smoke test for this ABJ Lifestyle scene.
