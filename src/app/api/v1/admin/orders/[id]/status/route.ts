import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { sendOrderNotification } from '@/lib/email';
import { PipelineStatus } from '@/types';

const VALID_STAGES: PipelineStatus[] = [
  'QUOTE',
  'ORDER',
  'ARTWORK',
  'PROOF',
  'PRODUCTION',
  'COMPLETED',
];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const nextStatus = body.pipelineStatus as PipelineStatus;

  if (!VALID_STAGES.includes(nextStatus)) {
    return NextResponse.json({ error: 'Invalid pipeline stage.' }, { status: 400 });
  }

  const order = await queryOne<{
    id: string;
    order_number: string;
    customer_email: string;
    proof_approved_at: string | null;
  }>(
    `SELECT o.id, o.order_number, o.proof_approved_at, u.email AS customer_email
     FROM orders o
     JOIN users u ON o.user_id = u.id
     WHERE o.id = $1`,
    [id]
  );

  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  if (
    (nextStatus === 'PRODUCTION' || nextStatus === 'COMPLETED') &&
    !order.proof_approved_at
  ) {
    return NextResponse.json(
      {
        error:
          'Approval Gate: Cannot move to PRODUCTION or COMPLETED until a proof is approved.',
      },
      { status: 409 }
    );
  }

  await query(
    'UPDATE orders SET pipeline_status = $1, updated_at = NOW() WHERE id = $2',
    [nextStatus, id]
  );

  await sendOrderNotification({
    orderId: order.id,
    recipientEmail: order.customer_email,
    eventType: nextStatus === 'COMPLETED' ? 'ORDER_COMPLETED' : 'STATUS_UPDATED',
    badge: nextStatus,
    title: `Order ${order.order_number} is now ${nextStatus}`,
    subject: `Order ${order.order_number} Status: ${nextStatus} — Pressline`,
    htmlBody: `<p>Your order <strong>${order.order_number}</strong> has moved to stage: <strong>${nextStatus}</strong>.</p>${nextStatus === 'COMPLETED' ? '<p>Your print job is complete and ready for dispatch!</p>' : ''}`,
  });

  return NextResponse.json({ ok: true, pipelineStatus: nextStatus });
}

