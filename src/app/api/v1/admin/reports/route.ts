import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query, queryOne } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const summary = await queryOne<{
    total_orders: string;
    total_revenue_gross: string;
    total_revenue_net: string;
    approved_jobs: string;
  }>(
    `SELECT
      COUNT(*)::text AS total_orders,
      COALESCE(SUM(total_gross), 0)::text AS total_revenue_gross,
      COALESCE(SUM(subtotal_net), 0)::text AS total_revenue_net,
      COUNT(*) FILTER (WHERE proof_approved_at IS NOT NULL)::text AS approved_jobs
     FROM orders`
  );

  const byDivision = await query(
    `SELECT
      d.name AS division_name,
      d.slug AS division_slug,
      COUNT(DISTINCT oi.order_id)::int AS order_count,
      COALESCE(SUM(oi.quantity), 0)::int AS total_units,
      COALESCE(SUM(oi.line_total_net), 0)::numeric(10,2) AS net_revenue
     FROM divisions d
     LEFT JOIN products p ON p.division_id = d.id
     LEFT JOIN order_items oi ON oi.product_id = p.id
     GROUP BY d.id, d.name, d.slug, d.sort_order
     ORDER BY d.sort_order ASC`
  );

  const notifications = await query(
    `SELECT nl.*, o.order_number
     FROM notification_logs nl
     LEFT JOIN orders o ON nl.order_id = o.id
     ORDER BY nl.created_at DESC
     LIMIT 25`
  );

  const users = await query(
    `SELECT id, email, full_name, role, is_active, created_at FROM users ORDER BY created_at DESC`
  );

  const divisions = await query(
    `SELECT id, slug, name FROM divisions ORDER BY sort_order ASC`
  );

  const products = await query(
    `SELECT p.id, p.slug, p.name, p.base_setup_fee, p.rate_per_sq_cm, p.min_width_mm, p.max_width_mm,
            p.min_height_mm, p.max_height_mm, p.bleed_mm, p.dpi, p.supports_csv_merge, p.is_active,
            d.name AS division_name
     FROM products p
     JOIN divisions d ON p.division_id = d.id
     ORDER BY d.sort_order ASC, p.name ASC`
  );

  const xeroInvoices = await query(
    `SELECT order_number, xero_payload, total_gross, created_at
     FROM orders
     ORDER BY created_at DESC`
  );

  return NextResponse.json({
    summary,
    byDivision,
    notifications,
    users,
    divisions,
    products,
    xeroInvoices,
  });
}

