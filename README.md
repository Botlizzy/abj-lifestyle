# ABJ Lifestyle — Abuja Life Sim

A browser-based Three.js city-life prototype set in an original, stylized Abuja. Choose a Lapo or Nepo origin, explore Wuse, Maitama, the CBD and Airport Road, visit service markers, and drive around the city. The browser client is a static Vite build; secure admin actions are implemented as Vercel serverless functions backed by Firestore.

## Play locally

```bash
pnpm install
pnpm dev
```

Use **WASD** to move, **E** to interact or enter/exit a car, and **Shift** with WASD to drive. Touch users can use the on-screen D-pad and interaction button. Choose a player username to load/create a Firestore profile when configured; otherwise a browser-local demo wallet is used. Demo tokens can be earned at jobs, spent at services, and transferred locally between profiles on that same browser. With the player API configured, username transfers are processed atomically in Firestore and work across devices. `/admin` opens the owner console.

## Deploy to Vercel

Import this repository into Vercel; `vercel.json` runs the static source build (`pnpm manus:build-source`) and uses output directory `dist`. That build avoids Manus-only asset restoration, so the source build remains self-contained on GitHub/Vercel. Vercel also deploys the TypeScript API handlers in `api/admin/` as Node functions; the project is not a fully static-only deployment when admin actions are used. The Manus project build (`pnpm build`) also restores registered files and prepares its immutable sharing metadata.

Set the following Vercel **server-side** environment variables for Preview and Production:

- `FIREBASE_SERVICE_ACCOUNT_JSON`: Firebase service-account JSON for a dedicated least-privilege service account. Never use a client key or commit this value.
- `ADMIN_USERNAME`: owner login username.
- `ADMIN_PASSWORD_SCRYPT`: `salt:hex-hash` output from `pnpm admin:hash-password`; the password itself is never stored in the project.
- `ADMIN_SESSION_SECRET`: random secret, at least 32 characters, used to sign short-lived admin sessions.

Generate the password hash locally with `pnpm admin:hash-password`; the script prompts without echoing the input. Add only the generated hash and other environment values to Vercel's secret/environment-variable settings. Use a strong, unique admin password. The supplied initial password is not included in source or public docs and should be rotated before production. After adding secrets, redeploy.

### Google Maps

The map search uses Google Maps Embed API search mode centered on Abuja. Manus Preview uses the platform Maps proxy and browser-safe project key. For external Vercel builds, set the build-time browser key `VITE_GOOGLE_MAPS_EMBED_KEY`, then rebuild. This key is visible in the browser by design; restrict it in Google Cloud Console to the Maps Embed API and HTTP referrers for your deployed Vercel domains. If it is missing, the game offers a link to open the search directly in Google Maps. See [Google Maps Embed API](https://developers.google.com/maps/documentation/embed/embedding-map) and [API key restrictions](https://developers.google.com/maps/documentation/embed/get-api-key).

### Firestore collections expected by the player/admin APIs

The player profile handler creates `players/{uid}` with numeric `abjTokens` (500 starter demo tokens) and a username index `usernames/{lowercaseUsername}` with `uid`. Player transfers resolve both indexes, update both balances atomically, and create `playerTransfers/{requestId}` plus `ledger/{requestId}`. The admin transaction handler resolves the index, updates the player balance atomically, and creates immutable `ledger/{requestId}`, `adminTransactions/{requestId}` and `adminAudit/{requestId}` records. Admin `send` debits `system/adminReserve`; `grant` issues new tokens and is intended only for the owner.

Admin handlers use Firebase Admin SDK credentials and enforce admin sessions. Player profile and transfer endpoints write through server-side Firestore transactions; they do not accept client-supplied balances. However, this prototype deliberately has no player authentication: the submitted username is not proof of identity, so another user can impersonate a username or claim an unused one. Treat the player economy as an open, no-real-value game demo only. Add Firebase Auth/player sessions, ownership checks and App Check before using balances for competitive progression. Deny direct client writes to balances, ledger, admin audit, admin transactions and reserve documents, apply least privilege to the service account, and monitor server logs. Local offline wallets in browser storage are separate from Firestore and do not sync.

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
