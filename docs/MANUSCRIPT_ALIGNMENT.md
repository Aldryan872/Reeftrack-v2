# ReefTrack V2 — Capstone Manuscript Alignment & Defense Guide

**Project Title:** *ReefTrack: A Rule-Based Clay Mixture Optimization System with QR-Enabled Batch Tracking for the Artificial Reef Production Facility of Davao Oriental State University*  
**Proponents:** Aldryan Venth T. Caballero, John Mark R. Paja, Sophie A. Bohol (BSIT, DOrSU FCET)

This document maps the implemented **ReefTrack V2** architecture directly to Chapters I–IV of the capstone manuscript and highlights exact wording updates recommended before final hardbound submission.

---

## 1. Chapter III — Technical Stack Synchronization (Update pp. 26–27)

The proposal initially drafted *"React.js frontend, Node.js/Express backend, PostgreSQL database"*. ReefTrack V2 fulfills the exact same JavaScript/TypeScript + React + Node.js + PostgreSQL architecture using **Next.js 15 (App Router)** deployed on **Vercel** for superior security, single-origin session cookies, zero-CORS latency, and production scalability:

> **Recommended Replacement Paragraph for Chapter III (Technical Feasibility, pp. 26–27):**
> *"The system was developed as a full-stack TypeScript web application using **Next.js 15 (App Router)** with **React 19**, **Tailwind CSS v4**, **shadcn/ui**, and **Framer Motion** for responsive desktop and mobile interfaces. Server-side business logic, NIST RBAC authorization middleware, and RESTful API Route Handlers run on **Node.js**, persisting structured relational records in **PostgreSQL** via **Prisma ORM** with versioned SQL migrations. Geographic deployment mapping uses open-source **Leaflet GIS** with Esri World Imagery, OpenTopoMap terrain, and Pujada Bay MPA GeoJSON overlays (zero paid map API fees, preserving the Economic Feasibility budget). Monitoring photographs and field documents are stored via a Vercel Blob storage adapter with local filesystem support during development."*

---

## 2. Domain Alignment: Real DOrSU ACRPF Operations Pivot (Phase 3)

Following a direct audit of DOrSU ACRPF's live multi-sheet operational workbook (`ACR_Production_Facility_Schedule_and_Journal.xlsx`, Oct 2025 – Jun 2026), ReefTrack V2 was elevated to support full day-to-day facility operations as its **default primary workflow**, while preserving the original capstone composite profile as an archived comparative reference:

- **Primary Operational Profile (`TERRACOTTA_KILN`, `isDefault = true`):** Evaluates DOrSU ACRPF's exact 100 kg Ready-to-Print (RTP) formulation — **67.0% Taguibo Clay / 3.9% Calapagan Clay / 3.9% Fine Sand / 25.2% Water (~8.0 kg/brick)** — alongside **1,040 °C peak kiln firing** and **13-hour firing cycle** thresholds, complete with an interactive 100 / 200 / 250 kg shop-floor weigh-out scaler.
- **Secondary Reference Profile (`STABILIZED_CLAY`, `isDefault = false`):** Preserves all 5 original capstone parameters (clay base, Portland cement, volcanic ash pozzolan, coconut fiber, wet curing duration) for manuscript benchmarking and comparative research.
- **Direct Replacement of Error-Prone Facility Spreadsheets:** Auditing the real Oct 2025 – Jun 2026 ACRPF Excel journal surfaced **52 spreadsheet integrity anomalies** — including 5 mistyped `2025-02` year dates, 4 Excel date-coerced negative deficits (`2026-02-03`/`2026-02-04`) crashing weekly sums into `#VALUE!`, 35 overlapping Jan–Feb rows across dual tabs, and untracked dual-kiln yields. ReefTrack V2 eliminates these failure modes via server-computed running ledgers (`DailyBrickLog`, `DailyClayMixLog`), **Unified Kiln-to-QR Lot Traceability** (`Reyes Kiln` 29–30 cap & `China Kiln` 105–164 cap auto-creating `RT-REYES` / `RT-CHINA` QR batches), **Brick Dispatch & Return Reconciliation** (Pujada Bay deployments, Cebu shipment, Davao exhibit returns), **Physical Inventory Audits** (`Good w/o Sika`, `Sika-Ready`, `Cracked`, `Porosity Testing`, `Display`), structured **Downtime Root-Cause Pareto Analytics**, and the **Mon–Fri Staff Task Rotation Scheduler** (`Niño, Ross, Edward, Carlo, Aljon`).
- **Civil Engineer PRC Certification:** Both profiles store the validating Licensed Civil Engineer's name, PRC License No., validation date, and engineering basis inside PostgreSQL (`MixtureRuleProfile`), visible on batch dossiers and logged in the immutable `ActivityLog` whenever rules are recalibrated.

---

## 3. Resolutions to Proposal Text vs. Mockup Contradictions

| Manuscript Discrepancy | ReefTrack V2 Resolution |
| :--- | :--- |
| Public **Sign Up** (Fig. 11–12) vs. Faculty-assigned accounts (pp. 33–34) | Public **Request Access** creates a `PENDING_APPROVAL` account blocked from login (`HTTP 403`) until explicitly activated by a Faculty/Researcher in Research Settings; Faculty can also directly provision active accounts. |
| BFAR/LGU strict **read-only** (p. 35) vs. `Verify` buttons (Fig. 23) | Backend RBAC strictly blocks `BFAR_LGU_OFFICIAL` (`HTTP 403`) from mutating batches, mixtures, curing, QC, deployments, or monitoring records. Clicking **Verify / Flag** appends an immutable record to a separate `RegulatoryAudit` compliance table. |
| Fig. 10 caption *"BPMN of Current System"* showing proposed ReefTrack flow | Update caption in Chapter III to *"Figure 10. BPMN of the Proposed ReefTrack System Workflow"* (or insert a brief manual-logbook "As-Is" BPMN preceding it). |
| Fig. 16 heading typo (*"BFAR / LGU Official Workspace"* on Faculty Research Database) | Fixed in implementation as **Faculty / Researcher Research Database**; replace screenshot in Chapter III with updated V2 capture. |
| Fig. 27 Bisaya dev placeholder note | Replaced with clean English subtitle (*"Responsive batch cards optimized for workshop & boat field logging."*). |

---

## 4. Objectives Traceability Matrix (Ready for Chapter IV)

1. **Objective 1 (Rule-Based Clay Mixture Evaluation):** `evaluateMixture.ts` + Faculty-editable `MixtureRuleProfile` + Civil Engineer PRC validation certificate + live interactive sandbox.
2. **Objective 2 (QR Batch Identification & Traceability):** Auto-generated `RT-YYYY-NNN` high-EC QR codes, Master Crate & Multi-Label Sticker Sheet (`U01..UN`) printing, `html5-qrcode` camera scanner + manual lookup, `/scan/[batchCode]` dossier, and live `QrScanEvent` telemetry (`QR Scans` KPI).
3. **Objective 3 (Production Management):** Full 9-state batch lifecycle, Faculty draft approval gate, Batch Edit/Archive (`PATCH`), day-by-day curing/kiln logs, QC inspection with 1-click Faculty validation, versioned Mixture Revision loop on QC fail, and 2022–present CSV/Excel historical logbook bulk importer.
4. **Objective 4 (GPS Deployment & Mapping):** Leaflet GIS with Satellite/Terrain/Boundary layers centered on Mati City / Pujada Bay, browser Geolocation fetch + map pin-drop, multi-site partial-batch unit allocation with overflow guard, Reef Health/Profile filters, and coastal offline draft auto-save.
5. **Objective 5 (Analytics & Reporting):** 5 interactive Recharts visualizations (*Mix Score vs. Units*, *Coral Recruitment & Biocolonization*, *Ingredient Performance Comparison*, *Coral Growth cm Curve*, *Monthly Production Timeline*), filtered branded PDF reports, formula-sanitized 4-sheet Excel `.xlsx` workbooks, JSON archive backups, Activity Logs, and Login History.

---

## 5. Chapter IV Evaluation Guide (ISO/IEC 25010 & SUS ≥ 75)

ReefTrack V2 includes a built-in **10-Item System Usability Scale (SUS)** survey collector accessible from every role's header (**SUS Survey**):
- Computes exact **Brooke (1996)** scores automatically: `SUS = (Σ(odd − 1) + Σ(5 − even)) × 2.5`.
- Faculty/Researchers can inspect live **Mean SUS Score**, **Standard Deviation**, **Role Breakdown**, and export a sanitized **Chapter IV SUS CSV** from **Research Settings → Chapter IV Usability Evaluation**.
- Automated security & functional verification covers ISO/IEC 25010 **Functional Suitability, Security, Reliability, Usability, and Compatibility** (`pnpm test`, `pnpm typecheck`, `pnpm build`).
