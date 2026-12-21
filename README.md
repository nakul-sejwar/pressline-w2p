# Pressline — Custom Web-to-Print Platform (Level 2)

A subscription-free, transactional multi-division web-to-print platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL & Storage (Supabase)**, **Stripe Checkout**, **Google OAuth 2.0**, **Resend**, and a **server-side 300-DPI Print-File & CSV Variable-Data Engine**.

---

## Test Credentials

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Registered Customer** | `customer@digitalheroes.co.in` | `Customer@2026!` | `/dashboard` |
| **Administrator** | `admin@digitalheroes.co.in` | `Admin@2026!` | `/admin` |

> Customers can also sign up or sign in using **Continue with Google** (`/api/v1/auth/google`). Admin access is strictly role-gated in PostgreSQL.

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
  - Versioned proofs (`v1`, `v2`...) with customer change requests and inline **Edit Design / Submit Proof Revision** (`/api/v1/orders/[id]/revise`) unlocked for both customer and admin until `proof_approved_at` is set.
- **Customer Dashboard (`/dashboard`):**
  - Editable **Profile & Shipping Details** (`PATCH /api/v1/profile`), 6-stage order tracker, click-anywhere saved designs (with in-place update & delete), proof approval/revision, **one-click reorder** (via Stripe Checkout), printable VAT invoices, and global toast notifications (`ToastProvider`).
- **Admin Production Console (`/admin`):**
  - Searchable job database, customer revision note banners with direct **Edit Artwork & Send New Proof** action, ready-for-production lock indicators, pipeline advancement (`QUOTE` → `COMPLETED`), production file downloads, **Users & Catalog** management tab (`/api/v1/admin/users/[id]`, `/api/v1/admin/products`), division analytics, **Xero-ready JSON export**, and email notification logs.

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
   - `NEXT_PUBLIC_APP_URL` — `http://localhost:3000` locally, or your `https://<app>.vercel.app` URL on Vercel
   - `RESEND_API_KEY` *(optional — emails always log to `notification_logs`)*
5. **Run Locally:**
   ```bash
   npm run dev
   ```
6. **Deploy to New Vercel Account:**
   - Push to GitHub (`.env.local` is gitignored — never commit secrets).
   - Import the repo into your **new Vercel account**, add all Environment Variables above, and deploy.
