# ABJ Lifestyle — Abuja Life Sim

A browser-based Three.js city-life game set in an original, stylized Abuja. Explore Wuse, Maitama, the CBD and Airport Road, visit service markers, and drive around the city. The app uses Supabase Auth and PostgreSQL for online player profiles, in-game ABJ tokens, transfers, jobs, purchases, admin actions and the top-50 leaderboard. It does not handle real money or cash-out.

## Run locally

```bash
pnpm install
cp .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` to the values from your dedicated Supabase project. The publishable key is intended for browser use; never put a Supabase secret/service-role key or database password in a `VITE_` variable. An optional `VITE_GOOGLE_MAPS_EMBED_KEY` enables in-game map search. Then run:

```bash
pnpm dev
```

Use **WASD** to walk, **E** to interact or enter/exit a car, and **Shift + WASD** to drive. Touch users can use the on-screen controls. The in-game phone opens profile, wallet/transfers, jobs, map, settings and leaderboard apps.

## Supabase setup

1. Create or use the dedicated ABJ Lifestyle Supabase project.
2. Apply [`supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql`](supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql) in the Supabase SQL Editor before enabling player sign-up. The migration creates the Auth profile trigger, unique usernames, RLS policies, a private wallet ledger, admin membership and narrowly granted RPCs. New player accounts start with zero tokens.
3. Leave email confirmation enabled. The local Vite origin `http://localhost:5173` is allowlisted. Add your actual Vercel domain to Supabase Auth URL Configuration after deployment; do not use a broad redirect wildcard.
4. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the Vercel Preview and Production environments. These values are browser-facing. Never configure a service-role/secret key as a `VITE_` variable or commit it to Git.
5. Create the first admin account through the game sign-up form and verify its email. As the project owner, grant the role in the SQL Editor by inserting the matching `auth.users.id` into `public.abj_admins`. Example (replace the placeholder locally; do not commit a real email into a public repo):

```sql
insert into public.abj_admins (user_id)
select id
from auth.users
where lower(email) = lower('admin@example.com')
on conflict (user_id) do nothing;
```

The `/admin` page uses Supabase email/password sign-in and checks the database admin role; public sign-up cannot grant admin access. Admin grants mint in-game tokens; admin sends are authenticated transfers. Admin access is managed in the database, not with hardcoded client credentials.

See [`docs/supabase-architecture.md`](docs/supabase-architecture.md) for the security model and official Supabase references, and [`supabase/tests/abj_wallet.test.sql`](supabase/tests/abj_wallet.test.sql) for database policy and wallet integration tests.

## Deploy to Vercel

Import the public repository into Vercel. `vercel.json` builds the self-contained static Vite app with `pnpm manus:build-source` and serves `dist`, including the `/admin` single-page route. Set the Supabase environment variables above and optionally `VITE_GOOGLE_MAPS_EMBED_KEY`; then deploy from Vercel when you choose. No deployment is performed by this repository setup. After you know the deployed hostname, add it to Supabase Auth URL Configuration as both the Site URL (if appropriate) and an exact allowed redirect URL.

Google Maps Embed API search is centered on Abuja. Restrict any Google Maps browser key in Google Cloud Console to the required Maps Embed API and your own HTTP referrers. Without a key, the game can open the search in Google Maps. See [Google Maps Embed API](https://developers.google.com/maps/documentation/embed/embedding-map) and [API key restrictions](https://developers.google.com/maps/documentation/embed/get-api-key).

## Wallet and access model

Balances can only be changed by authenticated PostgreSQL RPCs. Username transfers are atomic and idempotent; job and item codes/prices are whitelisted in SQL; job rewards have a 60-second per-player cooldown; and admin grants are role-checked and audited. Players can read only their own profile row. The public leaderboard RPC returns at most the top 50 usernames and balances, with distinct gold, silver and bronze top-three medals. It does not expose the full profile table. This is in-game currency only, with no real-money purchases or cash-out.

## Checks

```bash
pnpm typecheck
pnpm build
pnpm test
pnpm smoke
```

The SQL integration suite requires a Supabase-compatible PostgreSQL test database. Browser smoke tests require the Playwright browser binary.

The game uses procedural prototype geometry, not final generated production assets. Project-owned files and starter fonts retain their original licenses; see `public/fonts/ManusCC0-LICENSE.txt`.
