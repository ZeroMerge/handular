# Handular: Product, Engineering & Architecture Audit

This is the working plan for what we fix and build next. `DEPLOYMENT_PLAN.md` stays as the deployment doc and is not touched here.

**How to read the evidence column**
- **Read** = confirmed by reading the exact code (file and line given).
- **Reasoned** = follows from the code, but I have not run it against a real database. A local Postgres was not available, so these need an end-to-end test to confirm.
- **External** = a claim about a third-party service. Check it against their current docs before relying on it.

Severity: **P0** fix before any real user touches this. **P1** fix in the first month. **P2** growth and polish.

---

## 0. The headline

The core loop is **student request → broadcast → vendor replies → AI structures offer → admin reviews → student sees offer → deal**.

I do not believe this loop works against a real database today. Finding E1 below shows that real vendor replies get attached to a demo request instead of the student's actual request. Until E1 and E2 are fixed and covered by one end-to-end test, **the product should not be launched publicly**, however good the UI is.

Polish comes after correctness. The order in section 6 follows that.

---

## 1. Engineering and data-integrity problems

| # | Sev | Problem | Evidence | Fix |
|---|-----|---------|----------|-----|
| E1 | P0 | **Vendor offers are attached to a demo request, not the real one.** `processBatch` looks the request up in the in-memory `sharedStore.requests`, which only holds seeded demo data (`req-demo-1`, `req-demo-2`). Real requests are created through Prisma and never enter that store. When no match is found it falls back to `sharedStore.requests[0]`, the demo request for "Blessing Okafor". The follow-on `prisma.offer.create` then references a request that does not exist, fails the foreign key, and the error is swallowed by an empty `catch {}`. | Read: `debouncer.service.ts:232-234`. DB behavior: Reasoned | Resolve the target request from the database (latest `RequestBroadcast` for that seller, which already exists in the schema). Fail loudly and notify the vendor if no active request matches. |
| E2 | P0 | **Two sources of truth.** There are 44 references to `sharedStore`/`fallback*` in `admin.routes.ts`. When the DB is reachable the admin sees DB rows. When it is not, the admin silently sees fake demo people, fake sellers and hard-coded revenue (`totalVolume: 1250000`). An admin could approve a fake offer and the system would message a hard-coded Telegram handle. | Read: `admin.routes.ts` fallback blocks, `store.ts` | Delete the in-memory store from production code. Keep demo data behind `DEMO_MODE=true`, off by default. If the DB is down, return `503`, not made-up data. |
| E3 | P0 | **Approve and reject accept any offer ID.** If the ID is not found, the route fabricates a "Device Offer" and messages a hard-coded vendor, then returns success. I added this fallback earlier to keep the demo working. It is a real loophole and should go. | Read: `admin.routes.ts` approve/reject `else` branch | Return `404` for unknown offers. Remove the fabricated offer. |
| E4 | P0 | **Webhooks are unauthenticated.** `TELEGRAM_WEBHOOK_SECRET` is in the env file but never checked anywhere. Anyone who finds `/webhooks/telegram` or `/webhooks/whatsapp` can inject fake vendor offers. | Read: recursive search, no use of the secret | Verify Telegram's `X-Telegram-Bot-Api-Secret-Token`. For WhatsApp, require Evolution's API key or a shared secret header. |
| E5 | P0 | **Pickup PIN is never verified.** A PIN is generated, emailed, and returned by the API, but no route checks it at handover. It protects nothing. | Read: all `trackingCode` uses are generate/return/email only | Add an admin "verify handover" action that requires the PIN and moves the deal to completed. |
| E6 | P0 | **The PIN leaks publicly.** `GET /api/v1/offers/:token` and `GET /api/v1/requests/:token` need no login and return `trackingCode`, `buyerPhone` and `buyerEmail`. Tokens are `REQ-` plus 4 characters from a 32-letter set, about 1 million combinations, with no rate limit. Someone can enumerate tokens and harvest student phone numbers and PINs. | Read: `requests.routes.ts:126-190`, `generateToken` | Require the student's JWT and check ownership. Return only fields the student needs. Make tokens longer (10+ chars). Rate limit. |
| E7 | P0 | **Anyone can lock a deal.** `POST /offers/:token/select` has no auth or ownership check. Knowing a token and an offer ID is enough. | Read: `requests.routes.ts:194-` | Require a student JWT and confirm `request.studentId === user.id`. |
| E8 | P0 | **Unauthenticated request creation triggers real broadcasts.** `POST /api/v1/requests` is open and messages every matching vendor. It is a spam and cost vector, and an easy way to annoy vendors into leaving. | Read: `requests.routes.ts:33-123` | Require login, add per-user and per-IP limits, cap open requests per student. |
| E9 | P0 | **The legacy `/auth/register` route still exists.** It creates accounts with no email verification and bypasses the OTP flow I added. I kept it "for compatibility" and that was a mistake. | Read: `auth.routes.ts:135` | Delete it. |
| E10 | P0 | **JWT secret falls back to a known string.** If `SUPABASE_JWT_SECRET` is missing in production, tokens are signed with `'handular-dev-jwt-secret'` and anyone can forge an admin token. The variable name is also misleading now that Supabase Auth is not used. | Read: `server.ts:154` | Crash on boot in production if the secret is missing or under 32 chars. Rename to `JWT_SECRET`. |
| E11 | P0 | **Removed staff keep access for up to 7 days.** `authenticateStaff` only verifies the JWT signature and never checks the DB. Deleting a team member does not log them out, and demoting an admin has no effect until the token expires. | Read: `plugins/auth.ts` | Look up the `StaffProfile` on each request (60s cache is fine), or shorten tokens to 1h plus refresh. |
| E12 | P1 | **Batching is defeated.** `handleInboundMessage` schedules `processBatch` 4 seconds after every message. The first message processes and closes the batch, so a vendor's follow-up photo or price starts a second batch and produces a second, partial offer. The 15s sweeper and "45s debounce" no longer do anything useful. | Read: `debouncer.service.ts:193`, `:7` | Remove the per-message timer. Process only when the silence window expires (DB-backed `silenceExpires`), and merge by seller and request. |
| E13 | P1 | **Fake vendor data is shown as real.** `unpackSeller` fills any missing field with a made-up NIN, bank name and account number (`NIN-29401849102`, `Kuda`, `2019481920`) and a stock stall photo. Admin would see a vendor as "verified with a bank account" when nothing was ever provided. | Read: `admin.routes.ts:54-79` | Return empty values. Show "Not provided" in the UI and block payout until real details exist. |
| E14 | P1 | **Sensitive KYC is stored as a JSON string in the `notes` column.** NIN, bank account and stall photo URL are in plaintext, unindexed, unvalidated, and cannot be queried. | Read: `packSellerExtra` | Promote to real columns or a `SellerKyc` table. Encrypt NIN and account number at rest (AES-GCM, same helper as OTP). |
| E15 | P1 | **Telegram `/start` auto-verifies any stranger** as a `VERIFIED` vendor for all categories, with no stall, ID or bank details. They immediately receive student broadcasts. | Read: `telegram.service.ts` `/start` handler, `store.ts getOrCreateSeller` | New vendors start as `PENDING`. Admin approves. Only `VERIFIED` vendors get broadcasts. |
| E16 | P1 | **Requests never expire.** `expiresAt` is stored on creation and displayed, but no job ever closes a request. Stale requests keep accepting offers forever. | Read: recursive search, `expiresAt` set once at `requests.routes.ts:92` | A sweep (same pattern as the debouncer) that moves expired requests to `EXPIRED` and tells the student. |
| E17 | P1 | **Schema changes via `prisma db push` on every deploy.** No migration history, no rollback, and a bad change goes straight to production data. | Read: `render.yaml` buildCommand | Before real users: switch to `prisma migrate deploy` with committed migrations. Keep `db push` for `dev` only. |
| E18 | P1 | **No tests at all, and CI only checks that it compiles.** | Read: no `*.test.*` files exist; `ci-cd.yml` runs build only | Add Vitest. Start with the five flows in section 5. Make CI run them and block deploy on failure. |
| E19 | P1 | **No backups.** | External: Supabase free plan does not include downloadable daily backups | A nightly `pg_dump` GitHub Action uploaded to Cloudflare R2 or an artifact, with a tested restore. |
| E20 | P1 | **No error monitoring or request IDs in user-facing errors.** You would only learn of a failure from a user complaint. | Read: only `console.warn` and Fastify logs | Sentry free tier on API, client and admin. |
| E21 | P2 | **Admin token lives in `localStorage`** (XSS-readable) with a 7-day life. | Read: `AdminLogin`/`App.tsx` | httpOnly cookie, or at minimum 1h access plus refresh. |
| E22 | P2 | **In-memory rate limiter resets on every restart and is per-instance.** Fine for one instance, weak on Render free where restarts are frequent. | Read: `plugins/rate-limit.ts` | Store counters in Postgres or Upstash Redis free tier. |
| E23 | P2 | **Overlapping Telegram pollers during deploys** can cause `409 Conflict` errors for a short window. | Reasoned | Switch to a webhook (now that E4 secures it), which also removes the long-poll loop. |

---

## 2. Product problems

| # | Sev | Problem | Why it matters | Recommendation |
|---|-----|---------|----------------|----------------|
| P1 | P0 | **No payments exist, but the UI promises escrow.** The code says "Escrow hold initiated" and the admin has "Release Escrow Payout". There is no payment provider anywhere in the codebase. | You are advertising protection you do not provide. That is a trust and legal exposure with students' money, and the commission (5%) has no collection mechanism. | Decide now: (a) Paystack with split settlement so Handular's cut is automatic, or (b) cash/transfer at the campus desk with Handular collecting before release. Until one exists, remove the word "escrow" from the UI and emails. |
| P2 | P0 | **Nothing stops students and vendors going around you.** Once an offer is accepted, both sides know each other's contact. | This is the classic marketplace leak. Revenue goes to zero as soon as the first deal works. | Keep vendor identity and phone hidden until payment is made through Handular. Release contact only at the desk handover. |
| P3 | P0 | **No stolen-device or authenticity checks on second-hand electronics.** | In Nigeria this is the single biggest trust issue in used phones and laptops, and the single biggest legal risk for a platform that vouches for them. | Require IMEI/serial on every offer, log it on the deal, and add a desk checklist (IMEI vs. device, receipt or proof of ownership). Show "Desk-verified" only after it passes. |
| P4 | P1 | **Vendors can only apply through an admin typing them in, or via an unverified Telegram `/start`.** | Admin time becomes the growth ceiling. | Public `/vendor/apply` form (stall photo, ID, bank, location) that creates a `PENDING` vendor, plus an admin approve queue. |
| P5 | P1 | **Students are walled behind a full signup before seeing value.** Name, phone, campus, email, password and an email code before the first screen. | Heavy drop-off before they've seen a single offer. | Let them describe the device first. Ask for sign-in only when they submit the request. |
| P6 | P1 | **Students are not told when offers arrive.** Only the OTP and deal emails exist. | The product depends on students coming back at the right moment. | Email (already built) and, if they gave WhatsApp, a message when the first offer is approved and when a request is about to expire. |
| P7 | P1 | **No vendor accountability loop.** Ratings exist in the schema but nothing collects them or acts on them. | Quality of offers cannot improve without consequences. | Rate the vendor after handover. Track response rate, approval rate and dispute rate. Surface and auto-pause poor vendors. |
| P8 | P1 | **No cancel, no dispute path for the student.** Disputes can be set by admin, but a student cannot cancel a request or raise an issue. | Support will arrive by WhatsApp and you will have no record of it. | Student "cancel request" and "report a problem" on the tracker, writing to the audit log. |
| P9 | P2 | **Offers are not compared against the market.** | Students cannot tell a good price from a bad one, and admin has no objective check. | Keep a price history by model and condition (you will accumulate it for free) and flag outliers in review. |
| P10 | P2 | **Privacy compliance.** You collect NIN, bank details and phone numbers. | Nigeria's data-protection law applies. | Privacy policy and consent at signup, retention rules, a delete-account path (the student side now exists), and encrypt the vendor KYC (E14). |
| P11 | P2 | **No analytics.** | You cannot see where students drop off or which vendors convert. | One event table (`request_created`, `offer_approved`, `deal_locked`, `deal_completed`) and a weekly dashboard. |

---

## 3. Architecture and UX problems

| # | Sev | Problem | Recommendation |
|---|-----|---------|----------------|
| A1 | P1 | **`admin/src/App.tsx` is ~131 KB** with seven pages, six modals and dozens of `useState` hooks in one file. Every change risks something unrelated. | Split into `pages/` and `components/modals/`, leaving `App.tsx` as a thin layout shell. |
| A2 | P1 | **No URL routing in either app.** Refresh always returns to the first view. You cannot link to `/vendors` or `/offers/REQ-XXXX`. | `react-router-dom` in both. Add the `/vendor/apply` route at the same time. |
| A3 | P1 | **Dead and duplicated UI code.** `AccountModal.tsx` (249 lines) is imported nowhere. `icons.tsx`, `CustomDropdown.tsx`, `button.tsx` are copied identically into `client/` and `admin/`. | Delete the dead file. Move shared UI and shared TypeScript types into a `packages/shared` workspace. |
| A4 | P1 | **Backend modules mix concerns.** `admin.routes.ts` is ~1,340 lines containing routes, business logic, formatting and fallbacks. | Move logic into services (`vendor.service`, `review.service`, `deal.service`). Routes stay thin. |
| A5 | P1 | **Prisma Client version drift.** `npx` fetched Prisma 8 on Render until I pinned the local binary. | Pin exact versions of `prisma` and `@prisma/client`, commit the lockfile, and have Render install with it. |
| A6 | P2 | **Polling instead of push.** Students must refresh to see new offers. | Short-term: poll every 15s while the offers tab is open. Later: SSE. |
| A7 | P2 | **Not a PWA.** Students are on phones. | Add a manifest and service worker so it installs to the home screen. |

---

## 4. WhatsApp / Evolution API: an honest correction

Earlier I suggested running Evolution API on a second free Render account. I would now **not recommend that**:

- **External:** Evolution API is an unofficial WhatsApp Web client. WhatsApp can and does ban numbers that automate messages this way. The ban would hit your business number, and the vendors on it.
- **Reasoned:** a free instance that spins down drops the WhatsApp session. It also keeps live session state and likely needs more than 512 MB of RAM. I have not measured this.
- **External:** Render's terms may restrict opening multiple free accounts to get around the per-account limit. Check before relying on it.

**Recommendation:** make **Telegram the primary vendor channel** (official bot API, free, no ban risk, already working). For WhatsApp, use the **official WhatsApp Business Cloud API**, which needs Meta business verification but is the only durable option. If you want to experiment with Evolution first, use a throwaway SIM you can afford to lose, on a small always-on VPS, never your main number.

---

## 5. Tests we need before launch

One end-to-end test per row, run in CI against a throwaway Postgres:

1. **Offer attaches to the right request.** Create a real request, broadcast, simulate a vendor reply, and assert the review appears in admin under that request (guards E1).
2. **Auth boundaries.** A student cannot read another student's request or lock their deal. A removed staff member's token is rejected (E6, E7, E11).
3. **OTP.** Wrong code increments attempts, the 6th attempt is blocked, an expired code fails, resend cooldown holds.
4. **Webhook authenticity.** A request without the secret is rejected (E4).
5. **Handover.** A deal cannot reach `COMPLETED` without a correct PIN (E5).

---

## 6. Recommended order of work

**Phase 1: Make it correct and safe (before any launch).** Nothing here is visible to users, and all of it blocks launch.
- E1, E2, E3 (one real data path, no fabricated data)
- E4, E5, E6, E7, E8, E9, E10, E11 (security)
- The five tests in section 5, plus CI running them

**Phase 2: Make onboarding work.**
- P4 vendor self-apply plus admin approve queue, with E13, E14, E15
- P5 student sees value before signup
- A1, A2, A3 (split admin, routing, delete dead code)
- E12 batching fix, E16 expiry sweep, E17 real migrations

**Phase 3: Make it trustworthy and earn money.**
- P1 payments, P2 contact hiding, P3 IMEI and desk checklist (decide the money model first, it shapes the rest)
- P6 notifications, P7 ratings, P8 cancel/dispute
- E19 backups, E20 Sentry

**Phase 4: Grow.**
- P9, P10, P11, A6, A7, E21, E22, E23

### The single best recommendation

**Do Phase 1 first, and do not skip it for UI work.** The UI feels scattered, but the bigger risk is that a student's request and a vendor's reply may never meet, and that a stranger can read student phone numbers and pickup PINs from a public URL. Both are fixable in a few days and neither shows up in a screenshot.

The decision that most shapes the business is **how money moves (P1/P2)**. Make it before Phase 3, because it changes the data model, the vendor experience and what you can honestly say to students.

### Open questions for you
1. Cash at the desk, or card/transfer through Paystack?
2. Is Telegram acceptable as the primary vendor channel while WhatsApp waits for the official API?
3. Do you want me to start Phase 1 on `dev` now?
</parameter>
<parameter name="Overwrite">true