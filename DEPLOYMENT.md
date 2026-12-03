# ReefTrack V2 — Production Deployment Guide (Vercel + PostgreSQL)

This runbook walks through deploying **ReefTrack V2** cleanly to **Vercel** with a managed PostgreSQL database (**Neon**, **Supabase**, or **Prisma Postgres**) and **Vercel Blob** for monitoring photographs.

---

## 1. Prerequisites
- A GitHub/GitLab repository containing `ReefTrackV2`.
- A managed PostgreSQL database (e.g., [Neon](https://neon.tech) free tier, [Supabase](https://supabase.com), or Vercel Marketplace Postgres).
- A [Vercel](https://vercel.com) account.
- *(Optional)* A **Vercel Blob** store (recommended so uploaded underwater dive photos persist permanently across serverless invocations).
- *(Optional)* A [Resend](https://resend.com) API key if you want Faculty-issued password reset links emailed automatically (without Resend, Faculty simply copies the 1-hour single-use link directly from Research Settings).

---

## 2. Environment Variables on Vercel

Configure the following variables in **Vercel Project → Settings → Environment Variables** (Production & Preview):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | **Yes** | Pooled PostgreSQL URL. Include `&pgbouncer=true` when using PgBouncer / Neon / Supabase transaction poolers. |
| `JWT_SECRET` | **Yes** | Strong random secret (≥ 32 chars). Generate with `openssl rand -base64 32`. App **fails fast** in production if missing. |
| `NEXT_PUBLIC_APP_URL` | **Yes** | Your canonical HTTPS URL, e.g. `https://reeftrack-dorsu.vercel.app` (used in QR deep-links & password reset URLs). |
| `NEXT_PUBLIC_DEMO_MODE` | No | Keep **`false`** (or unset) in real DOrSU production to hide demo credentials on `/login`. Set `true` only on temporary defense preview links. |
| `BLOB_READ_WRITE_TOKEN` | Recommended | Auto-provisioned when you attach a **Vercel Blob** store to your Vercel project. |
| `RESEND_API_KEY` | Optional | Enables automatic email delivery for Faculty-issued password reset links. |
| `EMAIL_FROM` | Optional | Verified sender address (e.g., `ReefTrack ACRPF <noreply@dorsu.edu.ph>`). |

---

## 3. First-Time Production Database Migration & Clean Bootstrap

Run these commands once from your machine (pointing `.env` temporarily to your production `DATABASE_URL`, or via CI):

```bash
# 1. Apply versioned SQL migrations cleanly (non-destructive)
pnpm db:deploy

# 2. Bootstrap ONLY your initial Faculty Super-Admin + 2 Rule Profiles (ZERO fake batches!)
# PowerShell example:
$env:ADMIN_EMAIL="admin@dorsu.edu.ph"
$env:ADMIN_FULL_NAME="Dr. Elena M. Santillan"
$env:ADMIN_INITIAL_PASSWORD="Use-A-Strong-Unique-Password-2026!"
pnpm db:seed:prod
```

> **Defense Demo Alternative:** If deploying a sandboxed preview for capstone presentation with realistic Pujada Bay sample batches (`RT-2026-001`..`RT-2026-008`), run `pnpm db:seed` instead of `pnpm db:seed:prod` and set `NEXT_PUBLIC_DEMO_MODE="true"`.

---

## 4. Deploy on Vercel

1. Import the repository into Vercel (`vercel.json` automatically configures `pnpm install` and `prisma generate && next build`).
2. Verify `/api/health` returns `{"status":"ok","database":"connected"}`.
3. Sign in at `/login` using your `ADMIN_EMAIL` account, then:
   - Open **Research Settings** to enter your Licensed Civil Engineer's PRC validation details on both clay rule profiles.
   - Provision active accounts for ACRPF Student Technicians and BFAR/LGU Officials (or approve their self-submitted Access Requests).
   - Use **Batch Management → Import Logbook** to bulk migrate ACRPF's 2022–present physical logbooks via `.csv` or `.xlsx`.

---

## 5. Local Development Quick Start

```bash
# Install dependencies
pnpm install

# Start zero-Docker local PostgreSQL (or use `docker compose up -d`)
pnpm prisma dev -n reeftrack_v2

# Push schema & seed defense demo data
pnpm db:push
pnpm db:seed

# Start development server
pnpm dev

# Run all unit + API/RBAC integration tests
pnpm test
```
