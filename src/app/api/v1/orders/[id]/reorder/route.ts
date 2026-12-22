import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { calculatePrice } from '@/lib/pricing';
import { buildXeroInvoicePayload } from '@/lib/xero';
import { sendAdminAlert, sendOrderNotification } from '@/lib/email';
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

  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json(
      { error: 'Stripe is not configured on the server.' },
      { status: 500 }
    );
  }

  const newOrder = await queryOne<{ id: string; order_number: string }>(
    `INSERT INTO orders (
      order_number, user_id, organization_id, pipeline_status, payment_status,
      payment_method, subtotal_net, discount_amount, vat_rate, vat_amount,
      total_gross, currency, shipping_address, xero_payload
    ) VALUES ($1, $2, $3, 'PROOF', 'PENDING', 'STRIPE_CHECKOUT', $4, $5, $6, $7, $8, 'GBP', $9::jsonb, $10::jsonb)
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
    recipientName: user.full_name,
    eventType: 'ORDER_CONFIRMED',
    badge: 'ONE-CLICK REORDER',
    title: `Reorder ${newOrder.order_number} Created`,
    subject: `Reorder Confirmed: ${newOrder.order_number} — Pressline`,
    htmlBody: `<p>Hi ${user.full_name},</p><p>Your one-click reorder <strong>${newOrder.order_number}</strong> (${product.name} &times; ${item.quantity}) has been created and is ready for proof sign-off.</p>`,
  });

  await sendAdminAlert({
    orderId: newOrder.id,
    eventType: 'ADMIN_NEW_ORDER',
    subject: `[Admin Alert] Reorder ${newOrder.order_number} (£${pricing.totalGross.toFixed(2)})`,
    title: `New Reorder: ${newOrder.order_number}`,
    htmlBody: `<p><strong>Customer:</strong> ${user.full_name} (${user.email})<br/><strong>Product:</strong> ${product.name} &times; ${item.quantity}<br/><strong>Total:</strong> &pound;${pricing.totalGross.toFixed(2)}</p>`,
  });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: user.email,
    line_items: [
      {
        price_data: {
          currency: 'gbp',
          product_data: {
            name: `Reorder: ${product.name} (${cfg.widthMm}x${cfg.heightMm}mm)`,
          },
          unit_amount: Math.round(pricing.totalGross * 100),
        },
        quantity: 1,
      },
    ],
    success_url: `${appUrl}/dashboard?order=${newOrder.order_number}&paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/dashboard?order=${newOrder.order_number}`,
    metadata: { orderId: newOrder.id },
  });

  await query('UPDATE orders SET stripe_session_id = $1 WHERE id = $2', [
    session.id,
    newOrder.id,
  ]);

  return NextResponse.json(
    { order: newOrder, checkoutUrl: session.url },
    { status: 201 }
  );
}

