import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { sendAdminAlert, sendOrderNotification } from '@/lib/email';

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { orderId } = await context.params;
  const body = await req.json();
  const note = String(body.note || '').trim();

  if (!note) {
    return NextResponse.json(
      { error: 'Please describe the requested changes.' },
      { status: 400 }
    );
  }

  const order = await queryOne<{
    id: string;
    order_number: string;
    user_id: string;
  }>('SELECT id, order_number, user_id FROM orders WHERE id = $1', [orderId]);

  if (!order || (order.user_id !== user.id && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const latestProof = await queryOne<{
    id: string;
    version_number: number;
    proof_svg: string | null;
  }>(
    'SELECT id, version_number, proof_svg FROM proofs WHERE order_id = $1 ORDER BY version_number DESC LIMIT 1',
    [orderId]
  );

  if (!latestProof) {
    return NextResponse.json({ error: 'No proof found.' }, { status: 404 });
  }

  await query(
    `UPDATE proofs SET status = 'CHANGES_REQUESTED', customer_note = $1 WHERE id = $2`,
    [note, latestProof.id]
  );

  // Create next versioned proof (v2, v3...) ready for review
  const nextVer = latestProof.version_number + 1;
  await query(
    `INSERT INTO proofs (order_id, version_number, proof_svg, status, admin_note)
     VALUES ($1, $2, $3, 'PENDING_REVIEW', $4)`,
    [
      orderId,
      nextVer,
      latestProof.proof_svg,
      `Revision v${nextVer} queued after customer note: "${note}"`,
    ]
  );

  await query(
    `UPDATE orders SET pipeline_status = 'ARTWORK', proof_approved_at = NULL, updated_at = NOW() WHERE id = $1`,
    [orderId]
  );

  await sendOrderNotification({
    orderId: order.id,
    recipientEmail: user.email,
    recipientName: user.full_name,
    eventType: 'CHANGES_REQUESTED',
    badge: 'REVISION LOGGED',
    title: `Change Request Logged (${order.order_number})`,
    subject: `Revision Requested on ${order.order_number} (v${nextVer} Queued)`,
    htmlBody: `<p>Your revision request on order <strong>${order.order_number}</strong> has been logged:</p><blockquote style="margin:12px 0;padding:10px 14px;background:#F7F6F2;border-left:3px solid #D95D39;">${note}</blockquote><p>You can also edit the artwork directly from your Customer Portal while Proof v${nextVer} is pending.</p>`,
  });

  await sendAdminAlert({
    orderId: order.id,
    eventType: 'ADMIN_CHANGES_REQUESTED',
    subject: `[Admin Alert] Revision Requested on ${order.order_number}`,
    title: `Customer Requested Changes: ${order.order_number}`,
    htmlBody: `<p><strong>Customer:</strong> ${user.full_name} (${user.email})<br/><strong>Requested Change:</strong></p><blockquote style="margin:12px 0;padding:10px 14px;background:#FFFBEB;border-left:3px solid #D95D39;">${note}</blockquote>`,
  });

  return NextResponse.json({ ok: true, newVersion: nextVer });
}

