# Handular V1: What to Fix & Build Next

This is the focused V1 engineering and product plan for **Handular**.

**How Handular V1 works:**
- Handular **only connects students with verified campus vendors**.
- Handular **does not hold payments or offer escrow**. Students inspect the device and pay the vendor directly; Handular collects its fee from vendors separately.
- Telegram (`@handular_campus_bot`) is the primary vendor channel for V1.

*(No payment holding, escrow, IMEI registries, analytics dashboards, or nice-to-have V2 features are included in this V1 plan.)*

---

## 1. Core Bugs & Data Integrity (Fix First)

| # | Problem (Verified in Code) | What to Fix for V1 |
|---|-----------------------------|--------------------|
| 1 | **Vendor offers attach to a demo request instead of the real one** (`debouncer.service.ts:232-234` falls back to `sharedStore.requests[0]`, the seeded demo request). Real DB offers fail foreign-key insert and errors are swallowed by `catch {}`. | Look up the active `RequestBroadcast` / `BuyerRequest` directly from PostgreSQL. Return an error and notify the vendor if no active request matches. |
| 2 | **Two sources of truth (`sharedStore` / `fallback*`)** across `admin.routes.ts` (44 references) show fake demo vendors, requests, and revenue whenever Postgres fails. | Remove the in-memory `sharedStore` fallbacks from production paths. Return HTTP `503` if the database is down instead of showing made-up records. |
| 3 | **Approve and reject fabricate success for unknown offer IDs** (`admin.routes.ts` approve/reject `else` branch). | Return `404 Offer not found` when an offer does not exist in Postgres. |
| 4 | **`unpackSeller` invents fake vendor KYC data** (`NIN-29401849102`, `Kuda Microfinance Bank`, `2019481920`, stock photo) when fields are empty (`admin.routes.ts:54-79`). | Return empty strings / `null` when fields are missing and display `Not provided` in the Admin UI. |
| 5 | **Multi-message batching is broken** (`debouncer.service.ts:193` fires `processBatch` 4 seconds after the first message, before follow-up photos or prices arrive). | Remove the 4-second per-message `setTimeout` and rely on the DB `silenceExpires` sweep so photos + specs + price combine into one offer. |
| 6 | **Requests never expire** (`expiresAt` is set on creation in `requests.routes.ts:92`, but no job closes stale requests). | Add a periodic sweep (alongside the debouncer interval) to mark expired requests as `EXPIRED`. |

---

## 2. Security & Access Control (Fix Before Real Users)

| # | Loophole (Verified in Code) | What to Fix for V1 |
|---|-----------------------------|--------------------|
| 1 | **Unauthenticated webhooks** (`webhooks.routes.ts` never checks `TELEGRAM_WEBHOOK_SECRET` or an Evolution secret). Anyone can inject fake vendor offers. | Verify `X-Telegram-Bot-Api-Secret-Token` on `/webhooks/telegram` and require a shared API key header on `/webhooks/whatsapp`. |
| 2 | **Student data & deal locking exposed publicly** (`GET /api/v1/requests/:token`, `GET /api/v1/offers/:token`, `POST /api/v1/offers/:token/select`, and `POST /api/v1/requests` have no student auth/ownership checks and expose `buyerPhone`, `buyerEmail`, and `trackingCode` on short 4-char tokens). | Require the student's JWT on all four endpoints, verify `request.studentId === user.id`, lengthen public tokens (e.g. 10+ chars), and add rate limiting on `POST /api/v1/requests`. |
| 3 | **Pickup PIN (`trackingCode`) is never verified** (generated and emailed, but never checked at handover). | Require staff to enter the student's pickup PIN before marking a deal as completed. |
| 4 | **Legacy unverified signup route still open** (`POST /api/v1/auth/register` in `auth.routes.ts:135` bypasses the 6-digit email OTP check). | Delete `POST /api/v1/auth/register` so all student signups go through `/api/v1/auth/otp/send-signup` and `/verify-signup`. |
| 5 | **JWT secret falls back to a public literal** (`server.ts:154` falls back to `'handular-dev-jwt-secret'`). | Crash on startup when `NODE_ENV=production` if the JWT secret env var is missing or shorter than 32 characters. |
| 6 | **Removed staff retain access until JWT expires** (`authenticateStaff` in `plugins/auth.ts` only checks JWT signature, not `StaffProfile` in Postgres). | Check `StaffProfile` existence & role in DB (with a short 60s cache) or use short 1-hour access tokens. |
| 7 | **Telegram `/start` auto-verifies unknown users** (`telegram.service.ts` sets `verificationStatus: 'VERIFIED'` immediately). | Set auto-registered Telegram senders to `PENDING` and only send student broadcasts to `VERIFIED` vendors. |

---

## 3. V1 Onboarding & UI Cleanup

1. **Self-Serve Vendor Onboarding (`/vendor/apply`)**:
   - Add a public vendor application page (`POST /api/v1/sellers/apply`) where vendors submit Business Name, Contact Name, WhatsApp, Telegram Handle, Physical Stall Location, Direct Cloudinary Stall Photo, ID number, and optional Bank Details.
   - Save applications as `PENDING` so admins review and approve them in 1 click instead of typing every vendor manually.
2. **Smooth Student Entry (See Value Before Signup)**:
   - Let students open the Request Wizard right away (`client/src/App.tsx:294-301` currently blocks the whole screen behind `<AuthScreen />`), and prompt Sign In / 6-digit Email OTP only when they submit a request or open their orders.
3. **Clean Up Scattered Frontend Files**:
   - Split `admin/src/App.tsx` (~131 KB, 7 tabs + 6 inline modals) into `admin/src/pages/` and `admin/src/components/modals/`.
   - Add `react-router-dom` URL routing in both `client/` and `admin/` so page refresh and browser Back/Forward work cleanly.
   - Delete unused [client/src/components/AccountModal.tsx](file:///d:/dev/Handular/client/src/components/AccountModal.tsx).
4. **Student Offer Notification**:
   - Email the student via Resend (`email.service.ts`) whenever admin approves a matching offer for their request.
5. **Removed Escrow Claims**:
   - All "escrow hold", "release escrow payout", and "funds held by Handular" text has been removed so V1 accurately reflects direct student-to-vendor inspection and payment.

---

## 4. Intentionally Excluded from V1 (Revisit After Launch)

- **Payment holding / Escrow / Paystack checkout**: Handular connects students and vendors only; vendor fee collection happens directly with vendors.
- **Automated IMEI / stolen-device registry checks**.
- **Evolution API on free sleep tiers**: Unofficial WhatsApp Web risks number bans and drops sessions on sleep. Stick with **Telegram** for V1, and add official WhatsApp Business Cloud API later.
- **Nice-to-haves deferred past V1**: Market price comparison charts, analytics dashboard, SSE live streaming, PWA offline mode, Redis rate limiting, and shared monorepo UI package.

---

## 5. Minimum 5 Automated Tests Before Public Launch

1. **Real Offer Linking**: Create a real request → broadcast → simulate vendor reply → assert offer links to that exact DB request and appears in admin review.
2. **Auth & Ownership**: Student A cannot view/lock Student B's request; removed `StaffProfile` token is rejected with `401`/`403`.
3. **OTP Guardrails**: Wrong 6-digit code increments `attempts`, blocks after 5 tries, rejects expired codes, enforces 60s resend cooldown.
4. **Webhook Auth**: Missing/wrong webhook secret is rejected with `401`.
5. **Handover PIN**: Completing a deal fails without the matching student pickup PIN.
