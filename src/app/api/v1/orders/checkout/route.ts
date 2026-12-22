import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import Papa from 'papaparse';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { calculatePrice } from '@/lib/pricing';
import { renderCanvasToSvg } from '@/lib/svg-renderer';
import { buildXeroInvoicePayload } from '@/lib/xero';
import { sendAdminAlert, sendOrderNotification } from '@/lib/email';
import { externalizeCanvasImages, saveStorageFile } from '@/lib/storage';
import { Product } from '@/types';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in or create an account to complete checkout.' },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const {
      productId,
      configuration,
      canvasData,
      uploadedFile,
      csvText,
      shippingAddress,
      saveDesignTitle,
      preApprovedAtCheckout,
    } = body;

    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json(
        { error: 'Stripe is not configured on the server.' },
        { status: 500 }
      );
    }

    if (!productId || !configuration || !canvasData) {
      return NextResponse.json({ error: 'Incomplete order payload.' }, { status: 400 });
    }

    const product = await queryOne<Product>(
      'SELECT * FROM products WHERE id = $1 AND is_active = TRUE',
      [productId]
    );
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    // Authoritative server-side pricing validation (§05, §16)
    const pricing = calculatePrice(product, {
      widthMm: Number(configuration.widthMm),
      heightMm: Number(configuration.heightMm),
      materialId: String(configuration.materialId),
      quantity: Number(configuration.quantity),
    });

    const materialObj =
      product.materials.find((m) => m.id === configuration.materialId) ??
      product.materials[0];

    let uploadedBlobId: string | null = uploadedFile?.blobId || null;
    if (!uploadedBlobId && uploadedFile?.base64 && uploadedFile?.fileName) {
      uploadedBlobId = await saveStorageFile({
        bucket: 'artwork-uploads',
        fileName: uploadedFile.fileName,
        mimeType: uploadedFile.mimeType || 'application/octet-stream',
        buffer: Buffer.from(uploadedFile.base64, 'base64'),
        ownerId: user.id,
      });
    }

    // Store CSV variable data in Supabase Storage (or DB fallback)
    let csvBlobId: string | null = null;
    let csvRowCount = 0;
    if (csvText && typeof csvText === 'string' && csvText.trim().length > 0) {
      const parsedCsv = Papa.parse(csvText.trim(), {
        header: true,
        skipEmptyLines: true,
      });
      csvRowCount = parsedCsv.data.length;
      csvBlobId = await saveStorageFile({
        bucket: 'artwork-uploads',
        fileName: 'variable-data.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(csvText, 'utf8'),
        ownerId: user.id,
      });
    }

    const cleanCanvas = await externalizeCanvasImages(canvasData, user.id);

    const effectiveCanvasData =
      uploadedBlobId &&
      String(uploadedFile?.mimeType || '').startsWith('image/')
        ? {
            backgroundColor: '#FFFFFF',
            elements: [
              {
                id: 'uploaded-artwork',
                type: 'image' as const,
                x: 0,
                y: 0,
                width: 100,
                height: 100,
                imageDataUrl: `/api/v1/storage/${uploadedBlobId}`,
              },
            ],
          }
        : cleanCanvas;

    const previewSvg =
      uploadedFile?.fileName &&
      !String(uploadedFile.mimeType || '').startsWith('image/')
        ? `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="200" fill="#F7F6F2" stroke="#141619" stroke-width="2"/><text x="150" y="90" fill="#141619" font-family="sans-serif" font-weight="700" font-size="14" text-anchor="middle">UPLOADED PRINT FILE</text><text x="150" y="116" fill="#D95D39" font-family="monospace" font-size="11" text-anchor="middle">${String(uploadedFile.fileName).replace(/[<>&"']/g, '')}</text></svg>`
        : renderCanvasToSvg(effectiveCanvasData, {
            widthMm: Number(configuration.widthMm),
            heightMm: Number(configuration.heightMm),
            bleedMm: 0,
          });

    // Save reusable design if requested
    let savedDesignId: string | null = null;
    if (saveDesignTitle) {
      const sd = await queryOne<{ id: string }>(
        `INSERT INTO saved_designs (user_id, product_id, title, configuration, canvas_data, uploaded_blob_id, preview_svg, last_ordered_at)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, NOW())
         RETURNING id`,
        [
          user.id,
          product.id,
          String(saveDesignTitle),
          JSON.stringify(configuration),
          JSON.stringify(canvasData),
          uploadedBlobId,
          previewSvg,
        ]
      );
      savedDesignId = sd?.id ?? null;
    }

    const orderNumber = `DH-2026-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const xeroPayload = buildXeroInvoicePayload({
      orderNumber,
      customerName: user.full_name,
      customerEmail: user.email,
      currency: 'GBP',
      items: [
        {
          productName: product.name,
          widthMm: Number(configuration.widthMm),
          heightMm: Number(configuration.heightMm),
          materialName: materialObj?.name || 'Standard',
          quantity: Number(configuration.quantity),
          unitPriceNet: pricing.discountedUnitNet,
        },
      ],
    });

    const initialPipeline = preApprovedAtCheckout ? 'PRODUCTION' : 'PROOF';
    const proofApprovedAt = preApprovedAtCheckout ? new Date().toISOString() : null;

    const order = await queryOne<{ id: string; order_number: string }>(
      `INSERT INTO orders (
        order_number, user_id, organization_id, pipeline_status, payment_status,
        payment_method, subtotal_net, discount_amount, vat_rate, vat_amount,
        total_gross, currency, shipping_address, xero_payload, proof_approved_at
      ) VALUES ($1, $2, $3, $4, 'PENDING', 'STRIPE_CHECKOUT', $5, $6, $7, $8, $9, 'GBP', $10::jsonb, $11::jsonb, $12)
      RETURNING id, order_number`,
      [
        orderNumber,
        user.id,
        user.organization_id,
        initialPipeline,
        pricing.subtotalNet,
        pricing.discountSavingsNet,
        pricing.vatRate,
        pricing.vatAmount,
        pricing.totalGross,
        JSON.stringify(shippingAddress || {}),
        JSON.stringify(xeroPayload),
        proofApprovedAt,
      ]
    );

    if (!order) {
      return NextResponse.json({ error: 'Order creation failed.' }, { status: 500 });
    }

    await query(
      `INSERT INTO order_items (
        order_id, product_id, saved_design_id, configuration, canvas_data,
        uploaded_blob_id, csv_blob_id, csv_row_count, quantity, unit_price_net, line_total_net
      ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, $11)`,
      [
        order.id,
        product.id,
        savedDesignId,
        JSON.stringify(configuration),
        JSON.stringify(effectiveCanvasData),
        uploadedBlobId,
        csvBlobId,
        csvRowCount,
        Number(configuration.quantity),
        pricing.discountedUnitNet,
        pricing.subtotalNet,
      ]
    );

    // Create Proof v1 (§08)
    await query(
      `INSERT INTO proofs (order_id, version_number, proof_svg, status, admin_note, approved_by, approved_at)
       VALUES ($1, 1, $2, $3, $4, $5, $6)`,
      [
        order.id,
        previewSvg,
        preApprovedAtCheckout ? 'APPROVED' : 'PENDING_REVIEW',
        preApprovedAtCheckout
          ? 'Auto-logged from customer pre-checkout proof approval.'
          : 'Proof v1 generated from designer canvas. Awaiting customer sign-off.',
        preApprovedAtCheckout ? user.id : null,
        proofApprovedAt,
      ]
    );

    await sendOrderNotification({
      orderId: order.id,
      recipientEmail: user.email,
      recipientName: user.full_name,
      eventType: 'ORDER_CONFIRMED',
      badge: 'ORDER RECEIVED',
      title: `Order ${order.order_number} Confirmed`,
      subject: `Order Confirmed: ${order.order_number} — Pressline`,
      htmlBody: `<p>Hi ${user.full_name},</p><p>Thank you for your order <strong>${order.order_number}</strong> (${product.name} &times; ${configuration.quantity}, ${configuration.widthMm}&times;${configuration.heightMm}mm).</p><p><strong>Total (incl. VAT):</strong> &pound;${pricing.totalGross.toFixed(2)}<br/><strong>Proof Status:</strong> ${preApprovedAtCheckout ? 'Proof v1 Approved (In Production)' : 'Proof v1 Ready for Review'}</p>`,
    });

    await sendAdminAlert({
      orderId: order.id,
      eventType: 'ADMIN_NEW_ORDER',
      subject: `[Admin Alert] New Order ${order.order_number} (£${pricing.totalGross.toFixed(2)})`,
      title: `New Order: ${order.order_number}`,
      htmlBody: `<p><strong>Customer:</strong> ${user.full_name} (${user.email})<br/><strong>Product:</strong> ${product.name} (${configuration.widthMm}&times;${configuration.heightMm}mm &times; ${configuration.quantity})<br/><strong>Total:</strong> &pound;${pricing.totalGross.toFixed(2)}<br/><strong>Proof State:</strong> ${preApprovedAtCheckout ? 'Approved at Checkout (Unlocked)' : 'Awaiting Customer Proof Sign-off'}</p>`,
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
              name: `${product.name} (${configuration.widthMm}x${configuration.heightMm}mm)`,
            },
            unit_amount: Math.round(pricing.totalGross * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${appUrl}/dashboard?order=${order.order_number}&paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/dashboard?order=${order.order_number}`,
      metadata: { orderId: order.id },
    });

    await query('UPDATE orders SET stripe_session_id = $1 WHERE id = $2', [
      session.id,
      order.id,
    ]);

    return NextResponse.json({
      order,
      checkoutUrl: session.url,
    });
  } catch (err) {
    console.error('Checkout error:', err);
    return NextResponse.json(
      { error: 'Checkout failed. Please try again.' },
      { status: 500 }
    );
  }
}

