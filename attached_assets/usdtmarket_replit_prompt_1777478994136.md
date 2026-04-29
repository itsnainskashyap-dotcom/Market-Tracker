# USDTMarket — Replit Full-Stack Web App Master Prompt

Build a production-ready full-stack web app named **USDTMarket**.

The app is a mobile-first, native-app-like USDT selling platform where users sign in with Google, sell USDT through admin-configured funds/rates/networks, deposit USDT into an internal wallet, track orders, earn 3-level referral commissions, and admins manage orders, rates, payout approvals, blockchain confirmation, users, wallets, and referrals.

## Important Instructions

- Do NOT make the UI look AI-generated.
- Keep the UI simple, premium, human-designed, and native-app-like.
- Use real SVG-style icons throughout the website: USDT token icon, blockchain network icons, wallet icons, order icons, history icons, referral tree icons, profile/settings icons, status icons, QR icons, payout icons.
- Use clean vector SVG assets inside the project, not random emoji-heavy UI.
- If official brand assets cannot be used because of licensing, create clean original SVG icons inspired by crypto/token UI, but keep them professional.
- Use Replit built-in database/PostgreSQL. Do NOT use Supabase.
- App must be fully functional, not just static UI.
- Use TypeScript everywhere.
- Create secure backend APIs, database schema, admin dashboard, user dashboard, and responsive UI.
- Add comments in important backend logic.

## Tech Stack

Use:

- Next.js App Router or Vite React + Express, whichever is easier for a complete Replit deployment.
- TypeScript
- Tailwind CSS
- PostgreSQL using Replit database
- Prisma or Drizzle ORM
- Google OAuth login using Auth.js / NextAuth or a reliable Google OAuth implementation
- Zod validation
- Server-side role-based access control
- Secure session handling
- Environment variables through Replit Secrets

## Environment Variables

Create support for these env variables:

```env
DATABASE_URL=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
NEXTAUTH_SECRET=
SESSION_SECRET=
APP_URL=
TRONGRID_API_KEY=
ETHERSCAN_API_KEY=
BSCSCAN_API_KEY=
POLYGONSCAN_API_KEY=
ADMIN_EMAILS=
PLATFORM_NAME=USDTMarket
```

## User Auth Flow

1. Landing page opens with premium USDTMarket branding.
2. User clicks **Continue with Google**.
3. After Google sign-in, create user profile automatically.
4. If user came from referral link, save referrer relationship permanently.
5. Redirect user to dashboard.

## User Dashboard

Dashboard must feel like a mobile finance app:

- Top greeting with user name.
- USDT balance card with real USDT SVG icon.
- INR estimated value card.
- Pending order card.
- Referral earning card.
- Quick action buttons:
  - Sell USDT
  - Deposit Wallet
  - My Orders
  - Referrals
  - Profile
- Recent transactions list.
- Beautiful status chips:
  - Pending
  - Awaiting blockchain confirmation
  - Confirmed
  - Payment processing
  - Payment approved
  - Rejected

## Funds System

Admin can create and manage funds. A fund is the payout/rate category selected by the user before selling USDT.

### Fund Fields

- id
- fundName
- displayName
- description
- fundSvgIcon
- exchangeRateInrPerUsdt
- minSellUsdt
- maxSellUsdt
- feePercentage
- isActive
- priority
- createdAt
- updatedAt

### User Fund Flow

1. User opens **Sell USDT**.
2. User sees list of active funds added by admin.
3. Each fund card shows:
   - fund icon SVG
   - fund name
   - live rate
   - min/max sell amount
   - availability status
4. User selects a fund.
5. User enters how much USDT they want to sell.
6. App calculates:
   - USDT amount
   - exchange rate
   - gross INR amount
   - fee if any
   - final payout amount
7. Calculation must update instantly.
8. User clicks **Place Order**.

## Network Selection

After user clicks Place Order:

1. Show network selection page/modal.
2. Only show blockchain networks enabled by admin.
3. Each network must have SVG icon and details.

### Network Fields

- id
- chainName
- chainKey: TRC20 / ERC20 / BEP20 / POLYGON / ARBITRUM / OPTIMISM
- tokenSymbol=USDT
- tokenContractAddress
- depositAddress
- requiredConfirmations
- minDeposit
- networkFeeNote
- isActive
- explorerUrlPattern
- createdAt
- updatedAt

### Supported Default Networks

- TRC20
- ERC20
- BEP20
- Polygon

Admin can enable/disable any chain.

## Payment / Blockchain Confirmation Flow

After network selection:

1. Show admin-configured USDT deposit address for selected network.
2. Show QR code for the address.
3. Show exact USDT amount to send.
4. Show warning:
   - Send only USDT on selected network.
   - Wrong network may cause loss.
   - Amount must match order amount.
5. User enters transaction hash after payment.
6. Save hash with order.
7. Backend verifies transaction using blockchain explorer APIs:
   - TRON/TRC20: TronGrid or compatible API
   - ERC20: Etherscan token transfer API
   - BEP20: BscScan token transfer API
   - Polygon: PolygonScan API
8. Verification rules:
   - Transaction hash must exist.
   - Token contract must match admin network token contract.
   - Receiver address must match platform deposit address.
   - Amount must match order amount, allow tiny tolerance only if configured.
   - Confirmation count must be >= required confirmations.
   - Transaction hash must not be used before.
9. If valid:
   - order status becomes BLOCKCHAIN_CONFIRMED
   - user sees **USDT received. Admin payout processing.**
   - admin receives order in payout queue.
10. If invalid:
   - order status remains PENDING_PAYMENT or FAILED_VERIFICATION
   - show reason to user.
11. Add a manual **Re-check Transaction** button for user and admin.
12. Add background polling endpoint or admin-triggered verification.

## Order System

### Order Fields

- id
- orderNumber: readable format like USDTM-2026-000001
- userId
- fundId
- networkId
- sellAmountUsdt
- exchangeRate
- grossInr
- feeAmountInr
- finalPayoutInr
- paymentMode
- payoutDetailsSnapshot
- depositAddress
- transactionHash
- confirmations
- status
- adminNote
- userNote
- payoutReference
- payoutProofUrl optional
- createdAt
- updatedAt
- blockchainConfirmedAt
- adminApprovedAt

### Order Statuses

- DRAFT
- PENDING_PAYMENT
- TX_SUBMITTED
- BLOCKCHAIN_CHECKING
- BLOCKCHAIN_CONFIRMED
- PAYMENT_PROCESSING
- PAYMENT_APPROVED
- REJECTED
- CANCELLED
- EXPIRED

## Admin Order Panel

Admin sees:

- user name
- user email
- order id
- order number
- selected fund
- selected network
- USDT amount
- rate
- payout amount
- transaction hash
- blockchain confirmation status
- order status
- created time
- user payout details
- referral commission impact
- admin notes

### Admin Actions

- Re-check blockchain transaction
- Mark payment processing
- Approve payment
- Reject order with reason
- Add payout reference/UTR
- Upload payout proof optional
- Add internal note
- View user profile
- View user order history

When admin clicks Approve Payment:

1. Order status becomes PAYMENT_APPROVED.
2. User receives notification.
3. Referral commission gets calculated and credited.
4. Ledger entries are locked.
5. Audit log is created.

## User Wallet System

Create internal USDT wallet system.

### Wallet Dashboard

- Available USDT
- Locked USDT
- Pending deposit USDT
- Referral earning USDT
- Wallet transaction history

### Wallet Deposit Flow

1. User opens **Deposit USDT**.
2. User selects network.
3. App shows platform deposit address and QR code.
4. User submits transaction hash.
5. Backend verifies blockchain transaction.
6. If confirmed, credit user wallet balance.
7. Create wallet ledger entry.

### Wallet Sell Flow

1. User can sell from internal wallet balance.
2. User selects fund.
3. User enters amount.
4. App checks available balance.
5. When order is placed:
   - lock USDT amount
   - create order with source=INTERNAL_WALLET
6. Since USDT is already in wallet, order directly goes to PAYMENT_PROCESSING.
7. Admin pays user and approves.
8. On approval:
   - locked USDT is deducted permanently
   - referral commission calculated
   - final order completed
9. If rejected:
   - locked USDT is released back to available balance.

### Wallet Transaction Types

- DEPOSIT_PENDING
- DEPOSIT_CONFIRMED
- SELL_LOCK
- SELL_DEBIT
- SELL_RELEASE
- REFERRAL_COMMISSION
- ADMIN_ADJUSTMENT

Use double-entry ledger style as much as possible. Do not allow silent balance editing without admin audit log.

## Referral Program

Add 3-level referral system.

### Referral Rules

- Every user gets unique referral code and referral link.
- If a new user signs up through a referral link, connect them to referrer.
- Referral relationship is permanent.
- Commission is calculated only after sell order is PAYMENT_APPROVED.
- Level 1 commission: 5%
- Level 2 commission: 2%
- Level 3 commission: 1%
- Commission basis should be the approved sold USDT amount by default.

### Referral Example

- User A refers User B.
- User B sells 100 USDT.
- User A earns 5 USDT.
- If User B refers User C and C sells 100 USDT, B earns 5 USDT and A earns 2 USDT.
- If C refers D and D sells 100 USDT, C earns 5 USDT, B earns 2 USDT, A earns 1 USDT.

### Admin Referral Controls

- Admin should be able to change percentages from settings.
- Prevent self-referral.
- Prevent duplicate referral abuse.
- Show fraud warning internally to admin for suspicious same-device or same-IP referrals.

### User Referral Dashboard

- My referral code
- Copy referral link button
- Total referred users
- Level 1 users
- Level 2 users
- Level 3 users
- Total referred sell volume
- Total commission earned
- Pending commission
- Paid/credited commission
- Table showing:
  - referred user id
  - masked user email
  - level
  - joined date
  - total USDT sold
  - commission generated
  - status

### Commission Ledger Fields

- id
- beneficiaryUserId
- sourceUserId
- sourceOrderId
- level
- commissionPercent
- sourceSoldUsdt
- commissionUsdt
- status: PENDING / CREDITED / CANCELLED
- createdAt
- creditedAt

### Admin Referral Panel

- View referral tree
- View commission by user
- Disable referral abuse accounts
- Export commission report
- Change referral percentages
- Manual commission adjustment with audit log

## User Profile and Settings

User should have:

- Profile page
- Google account info
- User ID
- Referral code
- Payout details management
- Security settings
- Notification preferences
- Order history
- Wallet history
- Referral history

### Payout Details

Allow user to add payout method for INR payment:

- Bank account
- UPI ID
- Payment name
- Account holder name
- IFSC optional
- Phone optional
- Notes

Encrypt or securely store sensitive payout details where possible. Mask account details in UI.

## History

User history page includes tabs:

- Sell Orders
- Wallet Deposits
- Referral Earnings
- Payouts
- Failed/Rejected

Each item must have:

- clean card layout
- icon SVG
- amount
- status
- date
- expandable details
- order number
- transaction hash with explorer link

## Admin Dashboard

Admin login through Google email allowlist using ADMIN_EMAILS.

### Admin Sidebar

- Overview
- Orders
- Users
- Funds
- Networks
- Wallets
- Referral Program
- Rates
- Payouts
- Blockchain Checks
- Settings
- Audit Logs

### Admin Overview

- total users
- total USDT sold
- total INR paid
- pending payout amount
- pending blockchain confirmations
- today’s orders
- referral commissions credited
- most used fund
- most used network

### Admin Users

- search users
- view user profile
- view wallet balance
- view orders
- view referrals
- suspend user
- add admin note
- KYC status optional

### Admin Funds

- create/edit/delete fund
- set rate
- set min/max
- active/inactive
- upload/select SVG icon
- sort priority

### Admin Networks

- add/edit chain
- set deposit address
- set token contract
- set required confirmations
- active/inactive
- set explorer link format
- set SVG icon

### Admin Settings

- platform name
- maintenance mode
- default currency INR
- referral percentages
- order expiry time
- blockchain confirmation tolerance
- min/max wallet deposit
- support contact
- legal disclaimer text

## UI Requirements

Design a premium fintech/crypto dashboard.

### Style

- Mobile-first responsive layout.
- Looks like a polished native app.
- Bottom navigation on mobile.
- Sidebar on desktop.
- Smooth cards.
- No loud AI gradients.
- Use a restrained color system:
  - dark navy / black background option
  - white/light mode option
  - emerald/teal accent inspired by USDT
- Use real SVG icons consistently.
- Micro animations only where useful.
- Skeleton loading states.
- Empty states.
- Error states.
- Success states.
- Toast notifications.
- Confirmation modals.

## Required Pages

### Public

- /
- /login
- /terms
- /privacy
- /contact

### User

- /dashboard
- /sell
- /sell/[orderId]
- /wallet
- /wallet/deposit
- /orders
- /orders/[id]
- /referrals
- /profile
- /settings
- /support

### Admin

- /admin
- /admin/orders
- /admin/orders/[id]
- /admin/users
- /admin/users/[id]
- /admin/funds
- /admin/networks
- /admin/wallets
- /admin/referrals
- /admin/settings
- /admin/audit-logs

## Database Models

Create models for:

- User
- UserProfile
- PayoutMethod
- Fund
- BlockchainNetwork
- SellOrder
- Wallet
- WalletTransaction
- ReferralRelation
- ReferralCommission
- Notification
- AdminActionLog
- PlatformSetting
- BlockchainCheckLog
- SupportTicket

## Security

- Never expose API keys to frontend.
- Never expose admin routes to normal users.
- Validate all request bodies with Zod.
- Prevent duplicate transaction hash use.
- Prevent user from editing confirmed orders.
- Prevent negative wallet balance.
- Use transaction-safe database updates for order approval and wallet balance changes.
- Add audit log for every admin action.
- Add rate limits for transaction verification, order creation, and login-sensitive APIs.
- Mask sensitive payout information.
- Use server-side authorization checks.
- Do not store private wallet keys.
- Platform deposit addresses are configured by admin only.
- Add clear warnings about wrong network transfers.

## Compliance and Legal

Add built-in disclaimer components:

- This platform handles digital assets and may require legal registration depending on jurisdiction.
- Add optional KYC status field.
- Admin can mark KYC as NOT_REQUIRED, PENDING, VERIFIED, REJECTED.
- Add suspicious activity flag for large orders or repeated referral abuse.
- Add exportable audit/order history for compliance.

## Blockchain Verification Implementation

Create a modular blockchain service:

```ts
verifyUsdtTransaction(
  chainKey,
  txHash,
  expectedReceiver,
  expectedAmount,
  tokenContract
)
```

Returns:

- found
- valid
- amount
- receiver
- sender
- confirmations
- blockNumber
- tokenContract
- explorerUrl
- reason

### Implement Adapters

- TronGrid adapter for TRC20
- Etherscan-compatible adapter for ERC20
- BscScan-compatible adapter for BEP20
- PolygonScan-compatible adapter for Polygon

If API keys are missing:

- Show admin warning **Blockchain API key missing**.
- Do not fake successful confirmations.
- In development mode only, allow a clearly labeled mock verification toggle from admin settings.

## Order Number

Generate clean order numbers:

```text
USDTM-YYYY-000001
```

## Notifications

Create notification system:

- Order placed
- Transaction submitted
- Blockchain confirmed
- Payment approved
- Order rejected
- Wallet deposit confirmed
- Referral commission credited

User should see notification bell in dashboard.

## Search and Filter

### Admin Orders Page

- search by order number, email, transaction hash
- filter by status
- filter by network
- filter by fund
- date range
- export CSV

### User Orders Page

- search by order number
- filter status
- filter date

## Final Deliverable

Build the complete app with:

- Working frontend
- Working backend APIs
- Database schema and migrations
- Seed script with sample admin, funds, networks, rates
- Beautiful SVG icon system
- Google OAuth
- Role-based admin panel
- Blockchain verification service
- Wallet ledger logic
- Referral commission logic
- Responsive mobile-first UI
- Clean README with setup steps for Replit Secrets
- No placeholder pages
- No fake buttons
- No broken routes
- No lorem ipsum
- No Supabase

## Seed Default Data

Create sample funds:

### 1. Premium Fund

- rate: 88 INR/USDT
- min: 10 USDT
- max: 5000 USDT

### 2. Fast Payout Fund

- rate: 87 INR/USDT
- min: 20 USDT
- max: 3000 USDT

### 3. Bulk Fund

- rate: 89 INR/USDT
- min: 500 USDT
- max: 50000 USDT

Create sample networks:

1. TRC20
2. ERC20
3. BEP20
4. Polygon

## Important UX Copy

Use simple user-friendly Hinglish/English mixed labels where useful:

- Sell USDT
- Select Fund
- Enter USDT Amount
- You will receive
- Select Network
- Send USDT
- Submit Transaction Hash
- Waiting for Blockchain Confirmation
- Payment Processing
- Payment Approved
- Referral Earnings
- Wallet Balance

Make the app feel trustworthy, fast, and easy for non-technical users.
