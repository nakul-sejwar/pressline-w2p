-- Pressline Web-to-Print Platform (Level 2)
-- PostgreSQL Schema (Supabase-compatible)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Organizations (Scalability §14: Corporate / Multi-account ordering)
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tax_number TEXT,
  billing_email TEXT,
  xero_contact_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Users (Role-based access: customer | admin)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  phone TEXT,
  shipping_address JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Print Divisions (The 6 core divisions §04)
CREATE TABLE IF NOT EXISTS divisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  icon_name TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Parameter-Driven Products (§04: Dynamic sizing, zero SKU bloat)
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  base_setup_fee NUMERIC(10, 2) NOT NULL DEFAULT 5.00,
  rate_per_sq_cm NUMERIC(10, 4) NOT NULL DEFAULT 0.0400,
  min_width_mm INT NOT NULL DEFAULT 20,
  max_width_mm INT NOT NULL DEFAULT 1000,
  min_height_mm INT NOT NULL DEFAULT 20,
  max_height_mm INT NOT NULL DEFAULT 1000,
  default_width_mm INT NOT NULL DEFAULT 100,
  default_height_mm INT NOT NULL DEFAULT 100,
  bleed_mm NUMERIC(4, 1) NOT NULL DEFAULT 3.0,
  dpi INT NOT NULL DEFAULT 300,
  supports_csv_merge BOOLEAN NOT NULL DEFAULT FALSE,
  volume_tiers JSONB NOT NULL DEFAULT '[{"min_qty":1,"discount_pct":0},{"min_qty":50,"discount_pct":10},{"min_qty":100,"discount_pct":20},{"min_qty":500,"discount_pct":32}]'::jsonb,
  materials JSONB NOT NULL DEFAULT '[]'::jsonb,
  orientations JSONB NOT NULL DEFAULT '["landscape","portrait","square"]'::jsonb,
  print_zones JSONB NOT NULL DEFAULT '{"safeMarginMm":5,"bleedMm":3}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Designer Templates & Placeholder Fitting Rules (§04, §06)
CREATE TABLE IF NOT EXISTS templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  canvas_schema JSONB NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Persistent File Storage Blobs (Works on Vercel Serverless + Postgres)
CREATE TABLE IF NOT EXISTS storage_blobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket TEXT NOT NULL CHECK (bucket IN ('artwork-uploads', 'proofs', 'production-files')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  size_bytes INT NOT NULL,
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Saved Designs (§09: Reusable artwork & one-click reorder)
CREATE TABLE IF NOT EXISTS saved_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  template_id UUID REFERENCES templates(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  configuration JSONB NOT NULL,
  canvas_data JSONB NOT NULL,
  uploaded_blob_id UUID REFERENCES storage_blobs(id) ON DELETE SET NULL,
  preview_svg TEXT,
  last_ordered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Orders (§05, §11: Xero-ready, pipeline status, approval gate)
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  pipeline_status TEXT NOT NULL DEFAULT 'ORDER' CHECK (pipeline_status IN ('QUOTE', 'ORDER', 'ARTWORK', 'PROOF', 'PRODUCTION', 'COMPLETED')),
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'REFUNDED')),
  payment_method TEXT DEFAULT 'STRIPE_SANDBOX',
  stripe_session_id TEXT,
  subtotal_net NUMERIC(10, 2) NOT NULL,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  vat_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.2000,
  vat_amount NUMERIC(10, 2) NOT NULL,
  total_gross NUMERIC(10, 2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'GBP',
  shipping_address JSONB DEFAULT '{}'::jsonb,
  xero_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  proof_approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Order Items
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  saved_design_id UUID REFERENCES saved_designs(id) ON DELETE SET NULL,
  configuration JSONB NOT NULL,
  canvas_data JSONB NOT NULL,
  uploaded_blob_id UUID REFERENCES storage_blobs(id) ON DELETE SET NULL,
  csv_blob_id UUID REFERENCES storage_blobs(id) ON DELETE SET NULL,
  csv_row_count INT NOT NULL DEFAULT 0,
  quantity INT NOT NULL CHECK (quantity > 0),
  unit_price_net NUMERIC(10, 4) NOT NULL,
  line_total_net NUMERIC(10, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Versioned Proofs & Approval Logs (§08)
CREATE TABLE IF NOT EXISTS proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  version_number INT NOT NULL DEFAULT 1,
  proof_svg TEXT,
  proof_blob_id UUID REFERENCES storage_blobs(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_REVIEW' CHECK (status IN ('PENDING_REVIEW', 'CHANGES_REQUESTED', 'APPROVED')),
  customer_note TEXT,
  admin_note TEXT,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(order_id, version_number)
);

-- 11. Production Print Files (§07: Locked until Approval Gate)
CREATE TABLE IF NOT EXISTS production_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES order_items(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'PNG', 'ZIP_CSV_BATCH')),
  blob_id UUID NOT NULL REFERENCES storage_blobs(id) ON DELETE CASCADE,
  dpi INT NOT NULL DEFAULT 300,
  bleed_mm NUMERIC(4, 1) NOT NULL DEFAULT 3.0,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Email Notification Logs (§13)
CREATE TABLE IF NOT EXISTS notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  event_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SENT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Live Work Gallery (§01, §12)
CREATE TABLE IF NOT EXISTS gallery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  division_id UUID NOT NULL REFERENCES divisions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  specs_summary TEXT NOT NULL,
  client_label TEXT NOT NULL,
  accent_hex TEXT NOT NULL DEFAULT '#D95D39',
  preview_svg TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_products_division ON products(division_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(pipeline_status);
CREATE INDEX IF NOT EXISTS idx_proofs_order ON proofs(order_id);
CREATE INDEX IF NOT EXISTS idx_prod_files_order ON production_files(order_id);

