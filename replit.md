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
- **CORS**: Strict allowlist (`ALLOWED_ORIGINS`, `APP_URL`, `REPLIT_DEV_DOMAIN`, plus localhost in dev).
- **Session cookie**: `httpOnly`, `Secure` in prod, `SameSite=lax` by default. For cross-site SPA deployments set `SESSION_COOKIE_SAMESITE=none` (forces `Secure`).
- **`SESSION_SECRET` is required in production** (must be ≥32 chars; server fails fast on boot otherwise).
- **Optional secrets**: `ADMIN_EMAILS`, `TRONGRID_API_KEY`, `ETHERSCAN_API_KEY`, `BSCSCAN_API_KEY`, `POLYGONSCAN_API_KEY`, `ALLOWED_ORIGINS`, `APP_URL`, `SESSION_COOKIE_SAMESITE`.

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
