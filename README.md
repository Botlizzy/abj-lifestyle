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

1. Use the dedicated ABJ Lifestyle Supabase project (`ptkmbjbvzssxbocbbzij`).
2. The reviewed migration [`supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql`](supabase/migrations/20261208065000_abj_supabase_auth_wallet.sql) was applied in the Supabase SQL Editor on 2026-12-08; Supabase returned “Success. No rows returned.” A catalog check confirmed the three tables have RLS enabled, the leaderboard is callable by `anon` and `authenticated`, and wallet/admin RPCs are callable by `authenticated` only. The fixture-based integration test was not run against production.
3. Email confirmation remains enabled. The Supabase Auth Site URL is `https://abj-lifestyle.vercel.app`. The exact redirect URLs saved during setup are `http://localhost:5173`, `https://abj-lifestyle.vercel.app`, and `https://3000-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`. The active WebDev configuration now reports preview origin `https://8328-iao7z4pcckxdbm62cc38e-a7e1c141.us5.manus.computer`; add that exact origin in Supabase Auth URL Configuration before signing in from that preview if it is not already listed. Do not use a broad redirect wildcard.
4. `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are saved in the Vercel project's Production, Preview and Development environments. These values are browser-facing. No service-role/secret key was configured. Vercel confirms a new deployment is required for the saved settings to reach the live site; no deployment has been triggered.
5. The initial admin role has been granted to the verified owner's Supabase Auth account. For future admins, create and verify the account, then have the project owner grant the role in the SQL Editor using the matching `auth.users.id` in `public.abj_admins`. Example (replace the placeholder locally; do not commit a real email into a public repo):

```sql
insert into public.abj_admins (user_id)
select id
from auth.users
where lower(email) = lower('admin@example.com')
on conflict (user_id) do nothing;
```

The hidden `/elite` page uses Supabase email/password sign-in and checks the database admin role; public sign-up cannot grant admin access. It has no visible link in the game page. Admin grants mint in-game tokens; admin sends are authenticated transfers. Admin access is managed in the database, not with hardcoded client credentials.

See [`docs/supabase-architecture.md`](docs/supabase-architecture.md) for the security model and official Supabase references, and [`supabase/tests/abj_wallet.test.sql`](supabase/tests/abj_wallet.test.sql) for database policy and wallet integration tests.

## Deploy to Vercel

The public GitHub repository is linked to the Vercel project `abj-lifestyle`, with production URL `https://abj-lifestyle.vercel.app`. `vercel.json` builds the self-contained static Vite app with `pnpm manus:build-source` and serves `dist`, including the `/elite` single-page route. Supabase environment values are saved for Production, Preview and Development; optionally configure `VITE_GOOGLE_MAPS_EMBED_KEY`. A new deployment is still required for the saved Supabase values and route change to take effect. Deployment is not performed automatically; deploy from Vercel only when you choose. Keep Supabase Auth's Site URL and exact redirect allowlist aligned with the domain you use, without a broad wildcard.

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
