import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { sendAdminAlert, sendOrderNotification } from '@/lib/email';

export async function POST(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { orderId } = await context.params;
  const order = await queryOne<{
    id: string;
    order_number: string;
    user_id: string;
  }>('SELECT id, order_number, user_id FROM orders WHERE id = $1', [orderId]);

  if (!order || (order.user_id !== user.id && user.role !== 'admin')) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const latestProof = await queryOne<{ id: string; version_number: number }>(
    'SELECT id, version_number FROM proofs WHERE order_id = $1 ORDER BY version_number DESC LIMIT 1',
    [orderId]
  );

  if (!latestProof) {
    return NextResponse.json({ error: 'No proof found for order.' }, { status: 404 });
  }

  const now = new Date().toISOString();

  await query(
    `UPDATE proofs SET status = 'APPROVED', approved_by = $1, approved_at = $2 WHERE id = $3`,
    [user.id, now, latestProof.id]
  );

  await query(
    `UPDATE orders SET proof_approved_at = $1, pipeline_status = 'PRODUCTION', updated_at = $1 WHERE id = $2`,
    [now, orderId]
  );

  await sendOrderNotification({
    orderId: order.id,
    recipientEmail: user.email,
    recipientName: user.full_name,
    eventType: 'PROOF_APPROVED',
    badge: 'PROOF APPROVED',
    title: `Proof v${latestProof.version_number} Approved`,
    subject: `Proof v${latestProof.version_number} Approved — ${order.order_number}`,
    htmlBody: `<p>Proof <strong>v${latestProof.version_number}</strong> for order <strong>${order.order_number}</strong> has been approved. Your order is now in <strong>PRODUCTION</strong>.</p>`,
  });

  await sendAdminAlert({
    orderId: order.id,
    eventType: 'ADMIN_PROOF_APPROVED',
    subject: `[Admin Alert] Proof Approved — ${order.order_number} Unlocked`,
    title: `Production Unlocked: ${order.order_number}`,
    htmlBody: `<p><strong>${user.full_name}</strong> approved <strong>Proof v${latestProof.version_number}</strong> for order <strong>${order.order_number}</strong>. Print-ready files are now unlocked in the Production Console.</p>`,
  });

  return NextResponse.json({
    ok: true,
    approvedVersion: latestProof.version_number,
    pipelineStatus: 'PRODUCTION',
  });
}

