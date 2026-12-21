import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { sendOrderNotification } from '@/lib/email';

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
    eventType: 'CHANGES_REQUESTED',
    subject: `Revision Requested on ${order.order_number} (v${nextVer} Created)`,
    htmlBody: `<p>Your change request on ${order.order_number} was logged. Proof v${nextVer} has been created.</p>`,
  });

  return NextResponse.json({ ok: true, newVersion: nextVer });
}

