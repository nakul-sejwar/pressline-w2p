# Pressline — Custom Web-to-Print Platform (Level 2)

A subscription-free, transactional multi-division web-to-print platform built with **Next.js (App Router, TypeScript)**, **Tailwind CSS**, **PostgreSQL (Supabase)**, **Stripe**, **Resend**, and a **server-side 300-DPI Print-File & CSV Variable-Data Engine**.

---

## Test Credentials

| Role | Email | Password | Portal |
| :--- | :--- | :--- | :--- |
| **Registered Customer** | `customer@digitalheroes.co.in` | `Customer@2026!` | `/dashboard` |
| **Administrator** | `admin@digitalheroes.co.in` | `Admin@2026!` | `/admin` |

---

## Key Architecture & PRD Mapping

- **6 Print Divisions (§04):** Labels & Stickers, Race & Event Numbers, MTB Boards, Stamps, Trophies, Laser-Cut Work.
- **Parameter-Driven Pricing Engine (`src/lib/pricing.ts`):** Dynamic width/height (`mm`), material multipliers, setup fee amortization, automatic volume discount tiers, and 20% VAT-inclusive totals. Zero SKU bloat.
- **Constrained Web-to-Print Designer (`src/components/designer/DesignerClient.tsx`):** Hard-clamped printable zones, toggleable bleed/trim/safe guides, per-placeholder shrink-to-fit (`src/lib/fitting.ts`), finished artwork upload (`.pdf`, `.svg`, `.ai`, `.png`), and live CSV variable-data preview.
- **Server-Side Print-File & CSV Merge (`src/lib/print-engine.ts`):** Generates physical-dimension PDF (`pdf-lib`), 300-DPI PNG (`@resvg/resvg-js` + `sharp`), and per-row CSV batch ZIPs (`jszip`) following `OrderID_ProductType_Date_Output`.
- **Proof Version Control & Approval Gate (§08):** Versioned proofs (`v1`, `v2`...) with customer change requests. Print-ready files remain **locked** until `proof_approved_at` is set.
- **Customer Dashboard (`/dashboard`):** Profile status, 6-stage order tracker, saved designs, proof approval/revision, **one-click reorder**, and printable VAT invoices.
- **Admin Production Console (`/admin`):** Searchable job database, ready-for-production lock indicators, pipeline advancement (`QUOTE` → `COMPLETED`), production file downloads, division analytics, **Xero-ready JSON export**, and email notification logs.

---

## Setup & Deployment (Fresh Supabase + Fresh Vercel)

1. **Database Connection (Important — IPv4 Pooler):**
   Supabase's direct `db.<ref>.supabase.co:5432` host is IPv6-only on many networks and Vercel serverless. In your Supabase Dashboard, click **Connect → Session Pooler** (IPv4) and copy the connection string into `.env.local` as `DATABASE_URL`.
2. **Apply Schema & Seed Data:**
   ```bash
   npm install
   node scripts/migrate.mjs
   ```
3. **Run Locally:**
   ```bash
   npm run dev
   ```
4. **Deploy to New Vercel Account:**
   - Push this repository to GitHub (ensure `.env.local` is **never** committed).
   - Import into your **new Vercel account**.
   - Add `DATABASE_URL` (IPv4 Session Pooler URI) and `AUTH_SECRET` in Vercel Environment Variables (optionally add `STRIPE_SECRET_KEY` and `RESEND_API_KEY`).
   - Deploy!
