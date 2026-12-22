# Pressline — Custom Web-to-Print Platform (Level 2)

A subscription-free, transactional multi-division web-to-print platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL & Storage (Supabase)**, **Stripe Checkout**, **Google OAuth 2.0**, **Brevo Transactional HTML Emails**, and a **server-side 300-DPI Print-File & CSV Variable-Data Engine**.

- **Live Deployment:** https://pressline-w2p.vercel.app
- **GitHub Repository:** https://github.com/nakul-sejwar/pressline-w2p

---

## Test Credentials (§15 Mandatory Deliverables)

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Registered Customer** | `customer@digitalheroes.co.in` | `Customer@2026!` | `/dashboard` |
| **Administrator** | `admin@digitalheroes.co.in` | `Admin@2026!` | `/admin` |

> Customers can also sign up or sign in using **Continue with Google** (`/api/v1/auth/google`), or use **Forgot password / Magic link** (`/forgot-password` → `/api/v1/auth/magic` & `/reset-password`). Admin access is strictly role-gated in PostgreSQL.

---

## Key Architecture & PRD Mapping

- **6 Print Divisions (§04):** Labels & Stickers, Race & Event Numbers, MTB Boards, Stamps, Trophies, Laser-Cut Work — showcased with studio product photography (`public/images/*`).
- **Parameter-Driven Pricing Engine (`src/lib/pricing.ts`):** Dynamic width/height (`mm`), material multipliers, setup fee amortization, automatic volume discount tiers, and 20% VAT-inclusive totals. Zero SKU bloat.
- **Constrained Web-to-Print Designer (`src/components/designer/DesignerClient.tsx`):**
  - Authenticated studio (`/designer/[productSlug]`) with sticky canvas preview, mouse/pointer drag-and-drop, Layers panel (select & reorder), Width/Height/Rotation controls, and hard-clamped printable zones with bleed & safe-zone guides.
  - Per-placeholder shrink-to-fit & tracking rules (`src/lib/fitting.ts`) + live CSV variable-data merge preview.
  - **Finished Artwork Upload Path:** Supports `.pdf`, `.svg`, `.ai`, `.png` with proportional live preview, **Fit Inside / Fill Bleed** toggle, scale slider, and direct canvas import.
- **Supabase Storage Buckets (`src/lib/storage.ts`, `/api/v1/storage/[blobId]`):**
  - All uploaded artwork, logos, CSVs, and generated print files are stored strictly in private **Supabase Storage** buckets (`artwork-uploads` and `production-files`). PostgreSQL stores only metadata and `supabase://` pointers (zero raw image bytes in DB).
- **Stripe Test Checkout & Webhooks (`/api/v1/orders/checkout`, `/api/v1/orders/[id]/reorder`, `/api/v1/orders/verify-stripe`, `/api/v1/webhooks/stripe`):**
  - Authoritative server-side price recalculation, Stripe Checkout session creation (for both new orders and one-click reorders), redirect verification, and webhook fulfillment.
- **Server-Side Print-File & CSV Merge (`src/lib/print-engine.ts`):**
  - Generates physical-dimension PDF (`pdf-lib`), 300-DPI PNG (`@resvg/resvg-js` + `sharp`), and per-row CSV batch ZIPs (`jszip`) following `OrderID_ProductType_Date_Output`.
- **Proof Version Control, Revisions & Approval Gate (§08):**
  - Versioned proofs (`v1`, `v2`...) with customer change requests and inline **Edit Design / Submit Proof Revision** (`/api/v1/orders/[id]/revise`, with paid specs locked) unlocked for both customer and admin until `proof_approved_at` is set.
- **Brevo HTML Email Engine & Alerts (`src/lib/email.ts`):**
  - Branded Pressline HTML email templates (`public/pressline-logo.png`) sent via Brevo API v3 for every customer & admin event (Order Confirmed, Reorder, Proof Ready, Proof Approved, Change Requests, Status Updates, Magic Link & Password Reset), logged in `notification_logs`.
- **Customer Dashboard (`/dashboard`):**
  - Editable **Profile & Shipping Details** (`PATCH /api/v1/profile`), 6-stage order tracker, click-anywhere saved designs (with in-place update & delete), proof approval/revision, **one-click reorder** (via Stripe Checkout), printable VAT invoices, and global toast notifications (`ToastProvider`).
- **Admin Production Console (`/admin`):**
  - Searchable job database, customer revision note banners with direct **Edit Artwork & Send New Proof** action, ready-for-production lock indicators, pipeline advancement (`QUOTE` → `COMPLETED`), production file downloads, **Users & Catalog** management tab (`/api/v1/admin/users/[id]`, `/api/v1/admin/products`), division analytics, **Xero-ready JSON export**, and email notification logs.

---

## PRD §15 & §16 Evaluation Checklist

- [x] **Live Website:** Deployed to a dedicated fresh Vercel account (`https://pressline-w2p.vercel.app`)
- [x] **Dedicated Fresh Supabase Project:** Connected via IPv4 Session Pooler + documented schema (`supabase/migrations/001_schema.sql`, `supabase/seed.sql`)
- [x] **Signup & Login:** Email/Password, Google OAuth 2.0, Magic Link & Create/Reset Password
- [x] **Product Configuration & Live Pricing:** Parameter-driven across all 6 divisions with automatic volume discounts & 20% VAT
- [x] **Designer — Print-Area Constraints:** Hard-clamped coordinates, bleed/safe guides, shrink-to-fit rules, upload path
- [x] **Proof Versioning & Approval Gate:** `v1`/`v2` proofs, change requests, pre-approval revision editing, locked production files
- [x] **Print-File & CSV Merge Output:** Server-side 300-DPI PNG, physical-dimension PDF, and per-row CSV ZIP in private Supabase Storage
- [x] **Reorder Flow:** One-click reorder wired to Stripe Checkout
- [x] **Admin Pipeline & File Download:** 6-stage pipeline, user & catalog management, reports, Xero export
- [x] **Responsive & Error Handling:** Mobile & desktop responsive, Zod validation, strict RBAC, zero committed secrets

---

## Setup & Deployment (Fresh Supabase + Fresh Vercel)

1. **Database Connection (Important — IPv4 Pooler):**
   Supabase's direct `db.<ref>.supabase.co:5432` host is IPv6-only on many networks and Vercel serverless. In your Supabase Dashboard, click **Connect → Session Pooler** (IPv4) and copy the connection string into `.env.local` as `DATABASE_URL`.
2. **Apply Schema & Seed Data:**
   ```bash
   npm install
   node scripts/migrate.mjs
   ```
3. **Supabase Storage Buckets:**
   Create two **private** buckets (`Public bucket` OFF) in Supabase Storage:
   - `artwork-uploads`
   - `production-files`
   *(The app also auto-creates them if `SUPABASE_SERVICE_ROLE_KEY` is configured.)*
4. **Environment Variables (`.env.local` / Vercel):**
   - `DATABASE_URL` — Supabase Session Pooler URI
   - `AUTH_SECRET` — 32+ character JWT signing secret
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon/public key
   - `SUPABASE_SERVICE_ROLE_KEY` — Supabase `service_role` secret key (required for Storage buckets)
   - `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe Test Mode keys
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth 2.0 credentials
   - `BREVO_API_KEY`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL` — Brevo transactional HTML email & admin alerts
   - `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` locally, or `https://pressline-w2p.vercel.app` on Vercel
5. **Run Locally:**
   ```bash
   npm run dev
   ```
6. **Deploy to New Vercel Account:**
   - Push to GitHub (`.env.local` is gitignored — never commit secrets).
   - Import the repo into your **new Vercel account**, add all Environment Variables above, and deploy.
