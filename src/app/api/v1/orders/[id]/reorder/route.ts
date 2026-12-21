import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { calculatePrice } from '@/lib/pricing';
import { buildXeroInvoicePayload } from '@/lib/xero';
import { sendOrderNotification } from '@/lib/email';
import { Product } from '@/types';

/**
 * One-Click Reorder (§09, §10): Clones a past order's configuration and
 * approved artwork into a new order without redesigning.
 */
export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const sourceOrder = await queryOne<{
    id: string;
    user_id: string;
    shipping_address: Record<string, unknown>;
  }>('SELECT id, user_id, shipping_address FROM orders WHERE id = $1', [id]);

  if (!sourceOrder || (sourceOrder.user_id !== user.id && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const item = await queryOne<{
    product_id: string;
    saved_design_id: string | null;
    configuration: Record<string, unknown>;
    canvas_data: Record<string, unknown>;
    uploaded_blob_id: string | null;
    csv_blob_id: string | null;
    csv_row_count: number;
    quantity: number;
  }>('SELECT * FROM order_items WHERE order_id = $1 LIMIT 1', [id]);

  if (!item) {
    return NextResponse.json({ error: 'No items found on source order.' }, { status: 400 });
  }

  const product = await queryOne<Product>('SELECT * FROM products WHERE id = $1', [
    item.product_id,
  ]);
  if (!product) {
    return NextResponse.json({ error: 'Product no longer active.' }, { status: 404 });
  }

  const cfg = item.configuration;
  const pricing = calculatePrice(product, {
    widthMm: Number(cfg.widthMm),
    heightMm: Number(cfg.heightMm),
    materialId: String(cfg.materialId),
    quantity: Number(item.quantity),
  });

  const newOrderNumber = `DH-2026-${String(Math.floor(1000 + Math.random() * 9000))}`;
  const xeroPayload = buildXeroInvoicePayload({
    orderNumber: newOrderNumber,
    customerName: user.full_name,
    customerEmail: user.email,
    currency: 'GBP',
    items: [
      {
        productName: product.name,
        widthMm: Number(cfg.widthMm),
        heightMm: Number(cfg.heightMm),
        materialName: String(cfg.materialName || 'Standard'),
        quantity: Number(item.quantity),
        unitPriceNet: pricing.discountedUnitNet,
      },
    ],
  });

  const newOrder = await queryOne<{ id: string; order_number: string }>(
    `INSERT INTO orders (
      order_number, user_id, organization_id, pipeline_status, payment_status,
      payment_method, subtotal_net, discount_amount, vat_rate, vat_amount,
      total_gross, currency, shipping_address, xero_payload
    ) VALUES ($1, $2, $3, 'PROOF', 'PAID', 'ONE_CLICK_REORDER', $4, $5, $6, $7, $8, 'GBP', $9::jsonb, $10::jsonb)
    RETURNING id, order_number`,
    [
      newOrderNumber,
      user.id,
      user.organization_id,
      pricing.subtotalNet,
      pricing.discountSavingsNet,
      pricing.vatRate,
      pricing.vatAmount,
      pricing.totalGross,
      JSON.stringify(sourceOrder.shipping_address || {}),
      JSON.stringify(xeroPayload),
    ]
  );

  if (!newOrder) {
    return NextResponse.json({ error: 'Reorder failed.' }, { status: 500 });
  }

  await query(
    `INSERT INTO order_items (
      order_id, product_id, saved_design_id, configuration, canvas_data,
      uploaded_blob_id, csv_blob_id, csv_row_count, quantity, unit_price_net, line_total_net
    ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, $11)`,
    [
      newOrder.id,
      item.product_id,
      item.saved_design_id,
      JSON.stringify(item.configuration),
      JSON.stringify(item.canvas_data),
      item.uploaded_blob_id,
      item.csv_blob_id,
      item.csv_row_count,
      item.quantity,
      pricing.discountedUnitNet,
      pricing.subtotalNet,
    ]
  );

  const prevProof = await queryOne<{ proof_svg: string }>(
    'SELECT proof_svg FROM proofs WHERE order_id = $1 ORDER BY version_number DESC LIMIT 1',
    [id]
  );

  await query(
    `INSERT INTO proofs (order_id, version_number, proof_svg, status, admin_note)
     VALUES ($1, 1, $2, 'PENDING_REVIEW', 'Reordered from previous job. Ready for one-click sign-off.')`,
    [newOrder.id, prevProof?.proof_svg ?? null]
  );

  await sendOrderNotification({
    orderId: newOrder.id,
    recipientEmail: user.email,
    eventType: 'ORDER_CONFIRMED',
    subject: `Reorder Confirmed: ${newOrder.order_number}`,
    htmlBody: `<p>Your one-click reorder <strong>${newOrder.order_number}</strong> is ready for proof sign-off.</p>`,
  });

  return NextResponse.json({ order: newOrder }, { status: 201 });
}

