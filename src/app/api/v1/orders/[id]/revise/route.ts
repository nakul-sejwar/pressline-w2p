import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query, queryOne } from '@/lib/db';
import { externalizeCanvasImages, saveStorageFile } from '@/lib/storage';
import { renderCanvasToSvg } from '@/lib/svg-renderer';
import { sendAdminAlert, sendOrderNotification } from '@/lib/email';

/**
 * Updates an order's artwork and creates a new versioned proof (v2, v3...)
 * Allowed only while the order's proof is NOT yet approved (`proof_approved_at IS NULL`).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const order = await queryOne<{
    id: string;
    order_number: string;
    user_id: string;
    proof_approved_at: string | null;
    customer_email: string;
  }>(
    `SELECT o.id, o.order_number, o.user_id, o.proof_approved_at, u.email AS customer_email
     FROM orders o
     JOIN users u ON o.user_id = u.id
     WHERE o.id = $1`,
    [id]
  );

  if (!order || (order.user_id !== user.id && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  if (order.proof_approved_at) {
    return NextResponse.json(
      { error: 'Proof is already approved and locked for production.' },
      { status: 409 }
    );
  }

  try {
    const existingItem = await queryOne<{
      configuration: { widthMm?: number; heightMm?: number };
    }>('SELECT configuration FROM order_items WHERE order_id = $1 LIMIT 1', [
      order.id,
    ]);

    const body = await req.json();
    const { canvasData, uploadedFile } = body;

    let uploadedBlobId: string | null = uploadedFile?.blobId || null;
    if (!uploadedBlobId && uploadedFile?.base64 && uploadedFile?.fileName) {
      uploadedBlobId = await saveStorageFile({
        bucket: 'artwork-uploads',
        fileName: uploadedFile.fileName,
        mimeType: uploadedFile.mimeType || 'application/octet-stream',
        buffer: Buffer.from(uploadedFile.base64, 'base64'),
        ownerId: order.user_id,
      });
    }

    const cleanCanvas = await externalizeCanvasImages(canvasData, order.user_id);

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
      uploadedBlobId &&
      uploadedFile?.fileName &&
      !String(uploadedFile.mimeType || '').startsWith('image/')
        ? `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="200" fill="#F7F6F2" stroke="#141619" stroke-width="2"/><text x="150" y="90" fill="#141619" font-family="sans-serif" font-weight="700" font-size="14" text-anchor="middle">UPLOADED PRINT FILE</text><text x="150" y="116" fill="#D95D39" font-family="monospace" font-size="11" text-anchor="middle">${String(uploadedFile.fileName).replace(/[<>&"']/g, '')}</text></svg>`
        : renderCanvasToSvg(effectiveCanvasData, {
            widthMm: Number(existingItem?.configuration?.widthMm) || 100,
            heightMm: Number(existingItem?.configuration?.heightMm) || 100,
            bleedMm: 0,
          });

    await query(
      `UPDATE order_items
       SET canvas_data = $1::jsonb,
           uploaded_blob_id = COALESCE($2, uploaded_blob_id)
       WHERE order_id = $3`,
      [JSON.stringify(effectiveCanvasData), uploadedBlobId, order.id]
    );

    const latest = await queryOne<{ version_number: number }>(
      'SELECT COALESCE(MAX(version_number), 0)::int AS version_number FROM proofs WHERE order_id = $1',
      [order.id]
    );
    const nextVer = (latest?.version_number || 0) + 1;

    await query(
      `INSERT INTO proofs (order_id, version_number, proof_svg, status, admin_note)
       VALUES ($1, $2, $3, 'PENDING_REVIEW', $4)`,
      [
        order.id,
        nextVer,
        previewSvg,
        `Updated artwork submitted by ${user.role === 'admin' ? 'studio team' : 'customer'} (Proof v${nextVer}). Ready for sign-off.`,
      ]
    );

    await query(
      `UPDATE orders SET pipeline_status = 'PROOF', updated_at = NOW() WHERE id = $1`,
      [order.id]
    );

    await sendOrderNotification({
      orderId: order.id,
      recipientEmail: order.customer_email,
      eventType: 'PROOF_READY',
      badge: `PROOF v${nextVer}`,
      title: `Proof v${nextVer} Ready for Review`,
      subject: `Proof v${nextVer} Ready for Review — ${order.order_number}`,
      htmlBody: `<p>Updated artwork for order <strong>${order.order_number}</strong> has been uploaded as <strong>Proof v${nextVer}</strong>. Please review and approve it to unlock production.</p>`,
    });

    await sendAdminAlert({
      orderId: order.id,
      eventType: 'ADMIN_NEW_ORDER',
      subject: `[Admin Alert] Proof v${nextVer} Updated — ${order.order_number}`,
      title: `Proof v${nextVer} Submitted on ${order.order_number}`,
      htmlBody: `<p>Updated artwork (Proof v${nextVer}) has been submitted for order <strong>${order.order_number}</strong> (${order.customer_email}).</p>`,
    });

    return NextResponse.json({
      ok: true,
      versionNumber: nextVer,
      redirectUrl: user.role === 'admin' ? '/admin' : '/dashboard',
    });
  } catch (err) {
    console.error('Revise order artwork error:', err);
    return NextResponse.json(
      { error: 'Failed to submit revised artwork.' },
      { status: 500 }
    );
  }
}

