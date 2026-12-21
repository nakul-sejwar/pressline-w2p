import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get('scope');
  const isAdminView = scope === 'admin' && user.role === 'admin';

  const orders = await query(
    `SELECT
      o.*,
      u.full_name AS customer_name,
      u.email AS customer_email,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'id', oi.id,
          'product_id', oi.product_id,
          'product_name', p.name,
          'product_slug', p.slug,
          'division_name', d.name,
          'configuration', oi.configuration,
          'quantity', oi.quantity,
          'unit_price_net', oi.unit_price_net,
          'line_total_net', oi.line_total_net,
          'csv_row_count', oi.csv_row_count
        ))
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        JOIN divisions d ON p.division_id = d.id
        WHERE oi.order_id = o.id), '[]'::json
      ) AS items,
      COALESCE(
        (SELECT json_agg(json_build_object(
          'id', pr.id,
          'version_number', pr.version_number,
          'proof_svg', pr.proof_svg,
          'status', pr.status,
          'customer_note', pr.customer_note,
          'admin_note', pr.admin_note,
          'approved_at', pr.approved_at,
          'created_at', pr.created_at
        ) ORDER BY pr.version_number DESC)
        FROM proofs pr
        WHERE pr.order_id = o.id), '[]'::json
      ) AS proofs,
      ${
        isAdminView
          ? `COALESCE(
              (SELECT json_agg(json_build_object(
                'id', pf.id,
                'file_name', pf.file_name,
                'file_type', pf.file_type,
                'dpi', pf.dpi,
                'bleed_mm', pf.bleed_mm,
                'generated_at', pf.generated_at
              ))
              FROM production_files pf
              WHERE pf.order_id = o.id), '[]'::json
            ) AS production_files`
          : `'[]'::json AS production_files`
      }
     FROM orders o
     JOIN users u ON o.user_id = u.id
     ${isAdminView ? '' : 'WHERE o.user_id = $1'}
     ORDER BY o.created_at DESC`,
    isAdminView ? [] : [user.id]
  );

  return NextResponse.json({ orders });
}

