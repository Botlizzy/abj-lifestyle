# ABJ Lifestyle — Abuja Life Sim

A browser-based Three.js city-life prototype set in an original, stylized Abuja. Choose a Lapo or Nepo origin, explore Wuse, Maitama, the CBD and Airport Road, visit service markers, and drive around the city. The browser client is a static Vite build; secure admin actions are implemented as Vercel serverless functions backed by Firestore.

## Play locally

```bash
pnpm install
pnpm dev
```

Use **WASD** to move, **E** to interact or enter/exit a car, and **Shift** with WASD to drive. Touch users can tap the on-screen interaction controls. `/admin` opens the owner console. Until the backend is configured, balances are shown as unavailable and the client does not issue or transfer currency.

## Deploy to Vercel

Import this repository into Vercel; `vercel.json` runs the static source build (`pnpm manus:build-source`) and uses output directory `dist`. That build avoids Manus-only asset restoration, so the source build remains self-contained on GitHub/Vercel. Vercel also deploys the TypeScript API handlers in `api/admin/` as Node functions; the project is not a fully static-only deployment when admin actions are used. The Manus project build (`pnpm build`) also restores registered files and prepares its immutable sharing metadata.

Set these Vercel **server-side** environment variables for Preview and Production:

- `FIREBASE_SERVICE_ACCOUNT_JSON`: Firebase service-account JSON for a dedicated least-privilege service account. Never use a client key or commit this value.
- `ADMIN_USERNAME`: owner login username.
- `ADMIN_PASSWORD_SCRYPT`: `salt:hex-hash` output from `pnpm admin:hash-password`; the password itself is never stored in the project.
- `ADMIN_SESSION_SECRET`: random secret, at least 32 characters, used to sign short-lived admin sessions.

Generate the password hash locally with `pnpm admin:hash-password`; the script prompts without echoing the input. Add only the generated hash and other environment values to Vercel's secret/environment-variable settings. Use a strong, unique admin password. The supplied initial password is not included in source or public docs and should be rotated before production. After adding secrets, redeploy.

### Firestore collections expected by the admin API

The game backend must provision `players/{uid}` with numeric `abjTokens`, and a username index `usernames/{lowercaseUsername}` with `uid`. The admin transaction handler resolves the index, updates the player balance atomically, and creates immutable `ledger/{requestId}`, `adminTransactions/{requestId}` and `adminAudit/{requestId}` records. `send` debits `system/adminReserve`; `grant` issues new tokens and is intended only for the owner.

The admin handlers use the Firebase Admin SDK with server credentials and never trust client-supplied balances or player IDs. Firestore client rules should deny all client writes to balances, ledger, admin audit, admin transactions and reserve documents. Apply least privilege to the service account, enforce Firebase App Check for player-facing endpoints, and monitor Cloud/Vercel logs. Public username search, player login, origin creation, ordinary player transfers, jobs/purchases and realtime shared-world features are not yet wired to a Firebase player-auth backend; the current safe behavior is to disable those economic mutations rather than simulate a secure economy in local storage.

No real-money purchases or cash-out are implemented. The saved project blueprint included Stripe as an online selection, but its gameplay/system scope explicitly excludes real-money purchases and cash-out; this release therefore does not create checkout, prices or Stripe fulfillment. There is no shared persistent world or live multiplayer chat.

## Checks

```bash
pnpm typecheck
pnpm typecheck:api
pnpm build
pnpm test
pnpm smoke
```

## Architecture notes

The existing Three.js/Vite game starter and its development Tweak integration remain in place. The city and test-world buildings are procedural prototype geometry, not final generated production assets. Project-owned files and starter fonts retain their original licenses; see `public/fonts/ManusCC0-LICENSE.txt`.
