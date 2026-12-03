# ReefTrack V2

**Rule-Based Clay Mixture Optimization, Real ACRPF Operations Ledgers, QR-Enabled Batch Traceability & Pujada Bay GIS Monitoring for Davao Oriental State University's Artificial Clay Reefs Production Facility (ACRPF)**

[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Vitest-29%2F29_Passing-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

---

## Overview & Institutional Context

**ReefTrack V2** replaces error-prone manual production spreadsheets and disconnected field logs at **Davao Oriental State University (DOrSU) — Artificial Clay Reefs Production Facility (ACRPF)** in City of Mati / Pujada Bay with a unified, audit-safe web platform.

Manual spreadsheets previously suffered from broken `#VALUE!` summaries, date-coerced daily deficits, untracked cross-sheet clay-to-brick balances, unverified batch formulation changes, and fragmented marine deployment records. ReefTrack V2 unifies shop-floor ceramic formulation, daily inventory mass-balance ledgers, dual-kiln firing runs, waterproof QR batch passports, coastal GPS mapping, and **BFAR / LGU** regulatory compliance auditing behind strict Role-Based Access Control (RBAC).

> See [docs/MANUSCRIPT_ALIGNMENT.md](./docs/MANUSCRIPT_ALIGNMENT.md) for capstone research objectives mapping and [DEPLOYMENT.md](./DEPLOYMENT.md) for Vercel + PostgreSQL production deployment.

---

## Core Capabilities

### 1. Rule-Based Clay Mixture Optimization Engine (`src/lib/rule-engine/`)
- **Primary Formulation (`TERRACOTTA_KILN`):** Standardized around DOrSU ACRPF's production 3D-printed Ready-to-Print (RTP) ceramic mix:
  - **67.0%** Taguibo Clay (Primary Body)
  - **3.9%** Calapagan Clay (Plasticity Binder)
  - **3.9%** Fine Sand (Anti-Shrinkage Grog)
  - **25.2%** Soaking & Kneading Water (`~8.0 kg/brick`, fired at **1,040 °C** over a **13-hour** curve)
- **Live Shop-Floor Weigh-Out Scaler:** Instant target scaling (`100 kg`, `200 kg`, `250 kg`, or custom batch weights) translated directly to workshop bucket/scale weights.
- **Comparative Reference Profile (`STABILIZED_CLAY`):** Retains the archived capstone formulation (Clay Base, Portland Cement, Volcanic Ash Pozzolan, Coconut Coir Fiber, Wet Curing Duration) for multi-formulation research comparisons.
- **Licensed Engineer Calibration:** Versioned rule thresholds with PRC Engineer validation metadata (name, PRC license number, date, engineering basis notes).

### 2. Real ACRPF Shop-Floor Operations & Ledgers (`src/lib/acrpf/`, `/api/acrpf/*`)
- **Daily Brick Production Ledger (`DailyBrickLog`):** Deterministic chronological computation of Air-Dried stock, Fired Usable stock, Overall Total, daily target deficit, downtime root-cause classification (`classifyDowntimeTags()`), and physical audit baseline overrides.
- **Clay & RTP Mass-Balance (`DailyClayMixLog`):** Tracks Taguibo bags, Calapagan clay, fine sand, soaking water carryover, prepared RTP, and automatically links `8.0 kg × newlyPrinted` (or manual mini-brick overrides) with abnormal efficiency alerts (`< 7.0` or `> 9.5 kg/brick`).
- **Dual-Kiln Firing Runs (`KilnFiringRun`):** Logs **Reyes Kiln (29–30 cap)** and **China Kiln (105–164 cap)** firings with defect breakdowns (hairline, major, over-burnt, accidental), Sika infill readiness counts, yield analytics, and automatic QR-tracked `Batch` generation (`RT-REYES-YYYY-NNN` / `RT-CHINA-YYYY-NNN`).
- **Brick Dispatches & Physical Audits:** Tracks Pujada Bay reef deployments (linking optional GIS pins safely under QC-gate validation), external shipments, exhibits with return/breakage reconciliation, porosity testing samples, and physical inventory variance audits.
- **Staff Rotation Roster:** Manages Mon–Fri task assignments across *Printing*, *Wet Mixing & Kneading*, and *Dry Grinding & Mixing* with switchable templates (**5-Day · 16 bricks/day** vs **4-Day + WFH · 20 bricks/day**).
- **Excel Auto-Repair Importer & 10-Sheet Export:** Parses institutional `.xlsx` journals while automatically repairing Excel `#VALUE!`, date-coerced deficits, year typos, and duplicate/split rows; exports clean formula-safe **10-sheet `.xlsx` reports**, PDF certificates, and complete JSON archive backups.

### 3. QR-Enabled Batch Traceability (`/scan/[batchCode]`)
- **Print-Ready Waterproof Labels:** Generates high-error-correction (`H`) PNG/SVG QR labels for Master Curing Crate Cards and `6-up` / `8-up` / `12-up` (`U01..UN`) unit sticker sheets.
- **Camera & Manual Lookup:** Built-in mobile/laptop camera scanner (`html5-qrcode`) plus manual batch lookup recording scan source and device telemetry.
- **Full Lifecycle Dossier:** Inspects active mixture score, versioned revision loop (`Revision 1 → Revision N`), curing stage logs, Faculty QC sign-offs, deployment coordinates, underwater monitoring records, and BFAR compliance stamps.

### 4. Pujada Bay GIS Mapping & Ecological Monitoring
- **Interactive Leaflet GIS (`DeploymentGisMapInner.tsx`):** Esri World Imagery Satellite, OpenTopoMap Terrain, and the Pujada Bay Protected Landscape & Seascape MPA boundary polygon across City of Mati coastal sites (Manguihay, Bobon, Tamisan, Dahican).
- **Coastal Offline Drafts (`useOfflineDraft.ts`):** Auto-saves GPS deployment and dive monitoring form drafts in `localStorage` so intermittent LTE connectivity on Pujada Bay boats never drops field data.
- **Ecological Correlation Analytics:** Tracks coral recruit counts, average coral growth (cm), biocolonization percentage, structural integrity, and authenticated underwater photos/PDFs.

### 5. Multi-Role NIST RBAC Workspaces
| Role | Route | Capabilities |
| :--- | :--- | :--- |
| **Faculty / Researcher** | `/faculty` | Full oversight, collapsible `256px ↔ 72px` sidebar (`Ctrl+B`), approve Technician drafts & QC inspections, calibrate PRC rule profiles, manage users/password resets, import workbooks, export backups/XLSX/PDF |
| **Student Technician** | `/technician` | Mobile-first 5-tab shop-floor & field deck: daily brick/clay/kiln encoding, draft batch creation, curing/QC logging, QR camera scanning, GPS deployments & dive photo uploads |
| **BFAR / LGU Official** | `/bfar` | Strict read-only regulatory oversight scoped exclusively to Faculty-validated batches/monitoring logs, GIS verification, and immutable `RegulatoryAudit` compliance attestations (`COMPLIANT_VERIFIED` / `FLAGGED_FOR_REVIEW`) |

### 6. Security Hardening & Chapter IV SUS Evaluation
- **Hardened Upload Pipeline (`src/lib/storage.ts` & `/api/uploads/[filename]`):** Authoritative magic-byte verification (PNG, JPEG, WebP, PDF), UUID filenames stripping client extensions, storage outside `public/` locally (or Vercel Blob in cloud), and authenticated serving with `Content-Security-Policy: sandbox` and `X-Content-Type-Options: nosniff`.
- **Authentication & Session Revocation:** `HttpOnly`, `SameSite=Lax` HS256 JWTs (`jose`) carrying database-backed `User.tokenVersion` (immediately revoking prior sessions on password change, password reset, or account suspension), atomic single-use SHA-256 reset tokens, PostgreSQL-backed login brute-force lockout (`5 failures / 15 min`), and public rate limiting on signup & reset requests.
- **HTTP & Export Defense-in-Depth:** `Content-Security-Policy`, `Cross-Origin-Opener-Policy: same-origin`, `X-Frame-Options: DENY`, HSTS, strict Zod + ISO date/bounds validation, optimistic concurrency locking inside `prisma.$transaction`, and spreadsheet formula injection neutralization (`sanitizeSpreadsheetCell()`).
- **Brooke (1996) SUS Evaluation:** Built-in 10-item System Usability Scale survey modal computing individual and per-role mean/SD scores against a `75+` usability benchmark with CSV export.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js `15.5` (App Router, Turbopack dev) · React `19` · TypeScript `5.9` (strict mode) |
| **Styling & UI** | Tailwind CSS `v4` · Radix UI Primitives · Framer Motion · Lucide & Phosphor Icons · Sonner |
| **Data & State** | TanStack React Query `v5` · Zod `3.25` validation · Shared typed `apiFetchJson` client |
| **Database & ORM** | PostgreSQL `16` · Prisma ORM `6.19` (`20` models, `17` enums, `3` SQL migrations) |
| **GIS & Charts** | Leaflet `1.9` + React-Leaflet `v5` · Recharts |
| **Documents & QR** | ExcelJS `4.4` · jsPDF `4.2` + `jspdf-autotable` `5.0` · `qrcode` · `html5-qrcode` |
| **Auth & Storage** | `jose` (HS256 JWT) · `bcryptjs` (cost 12) · `@vercel/blob` + private local upload handler |
| **Testing & Lint** | Vitest `4.1` (`29` unit & API integration tests) · ESLint `9` (`eslint-config-next`) |

---

## Repository Structure

```text
ReefTrackV2/
├── docs/
│   └── MANUSCRIPT_ALIGNMENT.md       # Capstone objectives, scope & validation mapping
├── prisma/
│   ├── migrations/
│   │   ├── 0001_init_publish_ready/  # Initial RBAC, batches, GIS, audits & SUS schema
│   │   ├── 0002_acrpf_real_journal/  # Daily ledgers, kilns, dispatches, audits & roster
│   │   └── 0003_security_hardening/  # User.tokenVersion + ActivityLog index hardening
│   ├── schema.prisma                 # Full 20-model PostgreSQL schema
│   ├── acrpf-journal-data.ts         # Real Oct 2025 – Jun 2026 DOrSU ACRPF journal dataset
│   ├── seed.ts                       # Full capstone & ACRPF journal seed (dev/demo)
│   └── seed-prod.ts                  # Clean production bootstrap (1 admin + 2 rule profiles)
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Public landing page with live interactive mix scorer
│   │   ├── login/ & reset-password/  # Role-aware RBAC gateway & 1-hr token reset UI
│   │   ├── faculty/, technician/, bfar/ # Role-isolated workspace applications
│   │   ├── scan/[batchCode]/         # QR traceability passport dossier page
│   │   └── api/                      # 45+ authenticated API route handlers (batches, acrpf, auth, uploads, exports)
│   ├── components/
│   │   ├── features/                 # WorkspaceShell, Optimizer, GIS Map, QR Modals, ACRPF panels
│   │   ├── icons/ & illustrations/   # Maritime SVGs & animated workflow icons
│   │   └── ui/                       # Design system buttons, badges, inputs & Radix primitives
│   ├── hooks/                        # useOfflineDraft coastal persistence hook
│   ├── lib/
│   │   ├── acrpf/                    # Deterministic ledger math & Excel workbook auto-repair parser
│   │   ├── rule-engine/              # Terracotta RTP & Stabilized Clay mixture evaluator
│   │   ├── validation/               # Zod schemas with ISO date & bounds refinements
│   │   ├── auth.ts, rbac.ts, security.ts, storage.ts, batch-state.ts, pdf-export.ts
│   └── tests/api/                    # End-to-end RBAC, ACRPF flow & security hardening integration tests
├── DEPLOYMENT.md                     # Vercel + Neon/Supabase production runbook
├── docker-compose.yml                # Local PostgreSQL 16 service
└── vitest.config.ts
```

---

## Quick Start (Local Development)

### 1. Install Dependencies & Configure Environment
```bash
pnpm install
cp .env.example .env
```

Edit `.env` to match your local PostgreSQL instance and set a strong `JWT_SECRET` (at least 24 characters).

### 2. Start PostgreSQL
Choose **either** Prisma's zero-Docker local Postgres **or** Docker Compose:
```bash
# Option A: Zero-Docker local PostgreSQL
pnpm db:dev -n reeftrack_v2

# Option B: Docker Compose PostgreSQL 16
docker compose up -d
```

### 3. Run Migrations & Seed Database
```bash
# Apply SQL migrations cleanly
pnpm db:deploy

# Populate demo accounts, Oct 2025 – Jun 2026 ACRPF journal, batches & GIS deployments
pnpm db:seed
```
*(For clean institutional production without demo batches, set `ADMIN_EMAIL`, `ADMIN_FULL_NAME`, `ADMIN_INITIAL_PASSWORD` and run `pnpm db:seed:prod` instead — see [DEPLOYMENT.md](./DEPLOYMENT.md).)*

### 4. Start the Application
```bash
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) (or sign in at [http://localhost:3000/login](http://localhost:3000/login)).

---

## Demo Accounts *(Seeded by `pnpm db:seed` Only)*

Quick-fill buttons appear on `/login` **only** when `NEXT_PUBLIC_DEMO_MODE="true"` and should remain disabled in real production.

| Role | Email | Password | Status |
| :--- | :--- | :--- | :--- |
| **Faculty / Researcher** | `faculty@dorsu.edu.ph` | `ReefTrack2026!` | Active |
| **Student Technician** | `technician@dorsu.edu.ph` | `ReefTrack2026!` | Active |
| **BFAR / LGU Official** | `bfar@davaooriental.gov.ph` | `ReefTrack2026!` | Active |
| **Pending Technician** *(RBAC gate test)* | `pending.tech@dorsu.edu.ph` | `ReefTrack2026!` | Pending Approval |

---

## Verification & Quality Gates

```bash
# TypeScript strict check (0 errors)
pnpm typecheck

# ESLint 9 check (0 errors, 0 warnings)
pnpm lint

# Production Prisma generate + Next.js build
pnpm build

# Unit + API RBAC, ACRPF & Security Hardening suites (requires running app + Postgres on 127.0.0.1:3005)
pnpm test
```

Latest verified suite: **`29 / 29` tests passing across `6` test files** (`evaluateMixture.test.ts`, `ledgerMath.test.ts`, `security.test.ts`, `acrpf-operations.test.ts`, `rbac-lifecycle.test.ts`, and `security-hardening.test.ts`).

---

## Institutional Acknowledgments

Developed for the **Artificial Clay Reefs Production Facility (ACRPF)** of **Davao Oriental State University (DOrSU)** in support of artificial coral reef habitat restoration and **BFAR / LGU** marine sanctuary compliance across **Pujada Bay, City of Mati, Davao Oriental**.
