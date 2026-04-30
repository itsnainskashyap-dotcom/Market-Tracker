# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## USDTMarket Backend (`artifacts/api-server`)

Mobile-first USDT-to-INR selling platform API.

- **Auth**: Email + password (bcryptjs, 12 rounds). Session-based via `express-session` + `connect-pg-simple`. No third-party OAuth.
  - Endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
  - Admin promotion via `ADMIN_EMAILS` env (comma-separated allowlist; promotion happens on login).
- **Order lifecycle**: `PENDING_PAYMENT → BLOCKCHAIN_CHECKING → BLOCKCHAIN_CONFIRMED → PAYMENT_APPROVED` (or `REJECTED` / `EXPIRED` / `CANCELLED`).
- **Money math**: bigint-scaled decimals (SCALE=8) in `lib/number.ts` — never raw floats.
- **Blockchain checks**: Real on-chain validation via TronGrid / Etherscan / BscScan / PolygonScan. **Never** fakes data when API keys are missing — order stays in `BLOCKCHAIN_CHECKING` until admin manually confirms.
- **Referral commissions**: 3-level (5% / 2% / 1% by default), unique per `(sourceOrderId, level)`, credited atomically after order approval.
- **CORS**: Strict allowlist (`ALLOWED_ORIGINS`, `APP_URL`, `REPLIT_DOMAINS` (production deployments), `REPLIT_DEV_DOMAIN`, plus localhost in dev). Same-origin POST is enforced by `buildOriginGuard()` middleware on all `/api/*` mutations — failure to allow-list the prod domain returns `403 FORBIDDEN ("Cross-site request blocked")` on every register/login/order request.
- **Canonical funds bootstrap**: `bootstrapDb()` runs on every server start and idempotently INSERTs the 5 canonical funds (`rat-fund` 125, `mix-fund` 115, `stock-fund` 108, `game-fund` 105, `cash-deposit` 97) if missing. Existing rows are never UPDATEd so admin rate edits via the dashboard are preserved.
- **APK download endpoint**: `GET /api/app/apk` streams the signed APK from `artifacts/usdtmarket/dist/public/usdtmarket.apk` (or `public/usdtmarket.apk` in dev) with the correct `application/vnd.android.package-archive` MIME and `Content-Disposition: attachment; filename="USDTMarket.apk"`. The platform's static handler serves `.apk` as `application/zip` (Android packages ARE ZIP archives), causing browsers to save the file as `.zip` — always link to `/api/app/apk` (NOT `/usdtmarket.apk`) on the frontend.
- **Session cookie**: `httpOnly`, `Secure` in prod, `SameSite=lax` by default. For cross-site SPA deployments set `SESSION_COOKIE_SAMESITE=none` (forces `Secure`).
- **`SESSION_SECRET` is required in production** (must be ≥32 chars; server fails fast on boot otherwise).
- **Optional secrets**: `ADMIN_EMAILS`, `TRONGRID_API_KEY`, `ETHERSCAN_API_KEY`, `BSCSCAN_API_KEY`, `POLYGONSCAN_API_KEY`, `ALLOWED_ORIGINS`, `APP_URL`, `SESSION_COOKIE_SAMESITE`.

## USDTMarket Frontend (`artifacts/usdtmarket`)

- **PWA**: `public/manifest.webmanifest` + `public/sw.js` + `public/icons/*`. Service worker uses network-first HTML, cache-first static. `useInstallPrompt()` in `src/lib/pwa.ts` powers the in-app install banner. `isStandalone()` is used at app boot to redirect installed/launched users to `/login`.
- **Install funnel**: `/download` page (`src/pages/download.tsx`) handles three install paths:
  1. **PWA** ("Install on this device") — Chrome's `beforeinstallprompt` flow.
  2. **iOS Add-to-Home-Screen** — bottom-sheet instructions.
  3. **Direct .APK download** — `/usdtmarket.apk` (real signed Trusted Web Activity APK).
- **Install analytics**: `app_installs` DB table; events posted to `POST /api/app/install-event`, aggregates served by `GET /api/app/install-stats` (rate-limited, length-capped, no IP/PII stored).

## APK build pipeline (`.tools/apk-build/`)

Scripted, non-interactive build of the USDTMarket Android APK using Bubblewrap (Trusted Web Activity wrapper).

- **Run**: `cd .tools/apk-build && JAVA_HOME=<graalvm-path> node build-apk.mjs all`
  Stages: `sdk → lic → manifest → scaffold → keystore → tools → gradle → sign` (each stage individually idempotent — re-runs are cheap once cached).
- **JDK**: Uses Nix-installed GraalVM JDK 19 (`$JAVA_HOME`). Bubblewrap's strict JDK-17 check is bypassed by going through `@bubblewrap/core` directly.
- **Android SDK**: Auto-downloads command-line-tools + build-tools 34.0.0 to `~/.bubblewrap/android_sdk` (~536 MB on first run).
- **Output**: `artifacts/usdtmarket/public/usdtmarket.apk` (~2.4 MB, signed).
  - Package ID: `app.usdtmarket.twa`, version 1.0.0.
  - Target host (TWA URL): `https://market-tracker-alexrai3221.replit.app/` — APK opens this URL in a Chrome-backed in-app webview.
  - Keystore: `.tools/apk-build/android.keystore` (PKCS12, password `usdtmarket-2026`, alias `usdtmarket`). **Keep this file** — re-creating it changes the cert fingerprint and breaks updates for already-installed users.
- **TWA verification**: `public/.well-known/assetlinks.json` published with the SHA-256 cert fingerprint `A3:DB:2D:84:13:C6:EE:58:C7:9D:92:02:FF:2E:2B:0A:01:51:BE:D6:5F:B6:6F:8B:81:3B:A3:63:A8:C3:77:D2`. Once the production deployment serves this file at `/.well-known/assetlinks.json`, Chrome will hide the URL bar inside the APK (full-screen native-app feel).

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
