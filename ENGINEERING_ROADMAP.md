# Handular — Engineering Release Roadmap

**Date:** December 14, 2026  
**Target Milestones:**  
- **December 25, 2026** — First Push (v1.0 Production Launch)  
- **January 5, 2027** — UI Redesign (v2.0)

---

## 1. Current System Status

Most core screens, APIs, and ingestion pipelines are built and operational in the codebase.

### Backend (`api` — Fastify, TypeScript, Prisma, PostgreSQL)
- **Auth & Sessions:** Staff and student authentication (`auth.routes.ts`, `auth.ts` plugin).
- **Chat & Intake:** Persistent chat sessions (`chat.routes.ts`, `ChatSession` model) and buyer request creation (`requests.routes.ts`, `BuyerRequest` model).
- **Sourcing & Broadcast:** Vendor broadcast orchestration (`broadcast.service.ts`, `RequestBroadcast` model).
- **Inbound Ingestion:** Webhook handlers for Telegram and WhatsApp (`webhooks.routes.ts`, `telegram.service.ts`), message batching (`debouncer.service.ts`, `InboundBatch`), media upload (`media.service.ts`), and AI extraction (`ai.service.ts` — Whisper, Gemini Flash, Groq Llama 3.3 70B).
- **Admin Operations:** Review queue, request management, vendor verification, deal lifecycle, and audit endpoints (`admin.routes.ts`).

### Client Web App (`client` — React, TypeScript, Vite)
- **Screens Implemented:** `AuthScreen`, `RequestWizard` + `ChatSidebar`, `LiveTracker`, `OfferShowcase`, `DealConfirmed`, `OrdersView`, `ProfileView`, `AccountModal`.

### Admin Dashboard (`admin` — React, TypeScript, Vite)
- **Screens Implemented:** `AdminLogin`, `Dashboard`, `Reviews` (side-by-side offer review & seller notification), `Requests` (viewer & rebroadcast), `Sellers` (verification & editing), `Deals` (outcome lifecycle & desk inspection), `Audit` (immutable audit logs).

---

## 2. Milestone 1: First Push — December 25, 2026

**Goal:** Ship a stable, end-to-end working v1.0 to production.

| Dates | Workstream | Scope |
| :--- | :--- | :--- |
| **Dec 14 – Dec 17** | **End-to-End Flow Verification** | Verify full buyer-to-seller-to-admin loop: request intake, vendor broadcast, webhook ingestion, AI parsing, admin review approval/rejection, and live client updates. |
| **Dec 18 – Dec 20** | **Production Infrastructure Setup** | Provision and configure Supabase (PostgreSQL + Auth), Render (`api`), Vercel (`client` & `admin`), Cloudinary, and production Telegram/WhatsApp webhooks. Run Prisma migrations. |
| **Dec 21 – Dec 23** | **Hardening & Smoke Testing** | Verify CORS, JWT/auth guards, error handling, webhook fallbacks, and responsive behavior on mobile and desktop. Fix any blocking bugs. |
| **Dec 24** | **Release Freeze** | Final production build (`api`, `client`, `admin`), environment variable audit, and staging sign-off. |
| **Dec 25** | **v1.0 First Push** | Production deployment and live monitoring. |

---

## 3. Milestone 2: UI Redesign v2 — January 5, 2027

**Goal:** Deliver a cleaner, refined v2 UI across `client` and `admin` without disrupting backend contracts.

| Dates | Workstream | Scope |
| :--- | :--- | :--- |
| **Dec 26 – Dec 28** | **v1 Feedback & UI Audit** | Collect post-launch usability issues from real sessions. Lock v2 layout, navigation, and component adjustments for `client` and `admin`. |
| **Dec 29 – Jan 2** | **v2 UI Implementation** | Redesign `client` screens (`RequestWizard`, `OfferShowcase`, `LiveTracker`, `OrdersView`) and `admin` workflows (`Reviews`, `Requests`, `Deals`). |
| **Jan 3 – Jan 4** | **QA & Regression Testing** | Cross-browser and mobile viewport testing; confirm zero regressions against live `api` endpoints. |
| **Jan 5** | **v2.0 Release** | Deploy redesigned `client` and `admin` frontends to production. |
