# Handular Production Deployment & Agile CI/CD Plan

This document is the complete blueprint for taking **Handular** live on **`handular.com`** using **Render Blueprint (`render.yaml`)** for the backend, **Vercel** for both React frontends, **Supabase** for PostgreSQL, **GitHub Actions** for safe & fast CI/CD, and **Cron-job.org** for keep-alive—tailored for a **single developer**.

---

## 1. Domain & URL Mapping

| App | Live URL | Host | Notes |
| :--- | :--- | :--- | :--- |
| **Student Client (`client/`)** | `https://app.handular.com` | **Vercel** (Project 1) | Fast global CDN, zero sleep. |
| **Admin Dashboard (`admin/`)** | `https://platform.handular.com` | **Vercel** (Project 2) | Fast global CDN, zero sleep. |
| **Backend API (`api/`)** | `https://<service-name>.onrender.com` *(or `https://api.handular.com`)* | **Render** (1 Free Web Service via `render.yaml`) | **Yes, Render Free Tier supports custom domains with free SSL.** However, since users never see the API URL, using the default `*.onrender.com` URL works immediately with zero extra DNS setup (and you can add `api.handular.com` anytime later). |

### DNS Records for `handular.com` (At Your Domain Registrar)
- `app` → `CNAME` to `cname.vercel-dns.com` (Vercel Project 1: `client`)
- `platform` → `CNAME` to `cname.vercel-dns.com` (Vercel Project 2: `admin`)
- *(Optional)* `api` → `CNAME` to `<your-service>.onrender.com` (Render: `api`)

---

## 2. Accounts & Email Setup

| Service | Account / Email | Why |
| :--- | :--- | :--- |
| **Render** | `handular.team@gmail.com` | Hosts the 1 free Web Service (`handular-api`) via `render.yaml` Blueprint. If you ever need to move to a fresh Render account for more capacity, `render.yaml` lets you re-deploy the exact backend setup in one click. |
| **GitHub** | `ZeroMerge` (`ZeroMerge/handular`) | Holds `dev` and `main` branches, `render.yaml`, and GitHub Actions CI/CD. |
| **Vercel** | Linked to GitHub (`ZeroMerge`) | Hosts `app.handular.com` (`client`) and `platform.handular.com` (`admin`) + automatic preview links for `dev`. |
| **Supabase** | Active account | Hosts permanent free PostgreSQL (`DATABASE_URL`), avoiding Render's 30-day free DB expiry. |
| **Cron-job.org** | `handular.team@gmail.com` | Pings `https://<your-render-url>/health` every **10 minutes** so the free Render API stays awake 24/7 (for both web traffic and Telegram bot polling). |

---

## 3. Telegram & WhatsApp (Evolution API) Plan

### A. Telegram Bot (`@handular_campus_bot`) — Ready Out of the Box
- **How it works**: `api/src/modules/telegram/telegram.service.ts` uses **outbound long-polling** (`getUpdates`). It does not need a public webhook URL or extra server.
- **What you need**: Just set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_USERNAME` in Render's Environment Variables.
- **Why Cron-job.org helps**: Because Cron-job.org keeps Render awake, the Telegram bot stays online continuously to receive vendor offers and send approve/decline alerts.

### B. WhatsApp via Evolution API — Separate Container + Any Phone Number
- **Why it can't run inside the same Render Web Service**: Evolution API (`evoapicloud/evolution-api:latest` in `docker-compose.yml`) is a separate Docker service that needs its own container and database. Render's free tier gives **1 Web Service per account** and does not run `docker-compose` stacks on one service.
- **How to get the WhatsApp number**: You do **not** need Meta Business API approval. Any dedicated SIM / WhatsApp number on a phone works—you simply scan the QR code from your already-built page at `https://<your-render-url>/whatsapp/qr`!
- **Recommended Rollout**:
  1. **Phase 1 (Launch Today)**: Deploy `handular-api` on Render (`handular.team@gmail.com`) with **Telegram live immediately**. Leave `EVOLUTION_API_URL` unset/blank for now—`broadcast.service.ts` gracefully skips WhatsApp when Evolution isn't configured, so nothing crashes.
  2. **Phase 2 (Add WhatsApp)**: Spin up Evolution API (`evoapicloud/evolution-api:latest`) on a **second free Render account** (Docker Web Service) or a cheap/free VPS/Railway instance, connected to a separate schema/DB on Supabase, then set `EVOLUTION_API_URL` and `EVOLUTION_API_KEY` on `handular-api` and scan the QR at `/whatsapp/qr`.

---

## 4. Single-Developer Agile Branching & CI/CD (`dev` → `main`)

Since you are the **only developer**, we skip heavy PR-approval gates and keep the workflow fast while still preventing broken builds from hitting live users:

1. **Work & Test on `dev`**:
   - Push commits directly to `dev`: `git push origin dev`.
   - GitHub Actions runs **CI checks** (TypeScript + build for `api`, `client`, `admin`).
   - Vercel automatically builds a **Preview URL** for `dev` so you can test `client` and `admin` live before updating `app.handular.com` / `platform.handular.com`.
2. **Fast Merge to `main` (Go Live)**:
   - When `dev` looks good, merge directly into `main`:
     ```bash
     git checkout main
     git merge dev
     git push origin main
     ```
   - GitHub Actions runs the build gate on `main` → if all 3 apps build cleanly, it triggers your **Render Deploy Hook** (with Render's native Auto-Deploy turned **OFF**) and checks `/health` for `200 OK`.
   - Vercel deploys `app.handular.com` and `platform.handular.com` from `main`.

> **Why turn off Render Auto-Deploy and trigger via GitHub Actions?**
> It takes zero extra effort once set up, and guarantees Render will never crash or go down from an accidental typo or TypeScript error.

---

## 5. `render.yaml` Blueprint Strategy (Portability & Scaling)

Using an `api/render.yaml` file gives you **Infrastructure-as-Code** (when creating the Blueprint in Render, set **Blueprint Path** to `api/render.yaml` or **Root Directory** to `api`):
- **1-Click Account Migration**: If you ever open a new Render account to scale or split services (e.g., a second Render account for Evolution API or more free hours), you just connect the GitHub repo as a **Blueprint** and Render sets up the service identically.
- **Defined in `render.yaml`**:
  - Service type: `web` (`plan: free`)
  - `rootDir: api`
  - `buildCommand: npm install && npx prisma generate && npm run build`
  - `startCommand: npm start`
  - `healthCheckPath: /health`
  - `autoDeploy: false` (controlled safely by GitHub Actions)
  - All required env var keys declared (`sync: false` for secrets so you fill them in Render UI).

---

## 6. Environment Variables Checklist

### A. Render (`handular-api`)
| Variable | Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Supabase PostgreSQL connection URI |
| `CLIENT_URL` | `https://app.handular.com` |
| `ADMIN_URL` | `https://platform.handular.com` |
| `TELEGRAM_BOT_TOKEN` | Your `@handular_campus_bot` token |
| `TELEGRAM_BOT_USERNAME` | `handular_campus_bot` |
| `GROQ_API_KEY` | Your Groq API key |
| `GEMINI_API_KEY` | Your Gemini API key |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_ANON_KEY` | Your Supabase Anon Key |
| `SUPABASE_JWT_SECRET` | Strong production JWT secret (from Supabase or random 32+ chars) |
| `EVOLUTION_API_URL` | *(Optional, Phase 2)* URL of hosted Evolution API |
| `EVOLUTION_API_KEY` | *(Optional, Phase 2)* Matching Evolution API key |

### B. Vercel — `client` (`app.handular.com`) & `admin` (`platform.handular.com`)
| Project | Root Directory | Build Command | Output Dir | Env Var |
| :--- | :--- | :--- | :--- | :--- |
| `handular-client` | `client` | `npm run build` | `dist` | `VITE_API_URL` = `https://<your-render-url>` |
| `handular-admin` | `admin` | `npm run build` | `dist` | `VITE_API_URL` = `https://<your-render-url>` |

### C. GitHub Repository Secrets (for CI/CD)
- `RENDER_DEPLOY_HOOK_URL` — From Render → Service → Settings → Deploy Hook.
- `LIVE_API_HEALTH_URL` — `https://<your-render-url>/health`

---

## 7. Next Implementation Steps (When You Say "Go")

1. Create `api/render.yaml` (Blueprint for `handular-api`).
2. Create `client/vercel.json` and `admin/vercel.json` (SPA routing rewrites).
3. Create `.github/workflows/ci-cd.yml` (fast build/typecheck gate on `dev` & `main` + Render Deploy Hook + `/health` verification).
4. Check `api/src/server.ts` CORS config to ensure `https://app.handular.com` and `https://platform.handular.com` work cleanly.
5. Create and push the `dev` branch.
