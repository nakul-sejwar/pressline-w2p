import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { getSessionUser } from '@/lib/auth';
import { query } from '@/lib/db';

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return NextResponse.json({ ok: false });
  }

  try {
    const { sessionId } = await req.json();
    if (!sessionId) {
      return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 });
    }

    const stripe = new Stripe(secretKey);
    const session = await stripe.checkout.sessions.retrieve(String(sessionId));

    if (session.payment_status === 'paid' && session.metadata?.orderId) {
      await query(
        `UPDATE orders SET payment_status = 'PAID', updated_at = NOW() WHERE id = $1 AND user_id = $2`,
        [session.metadata.orderId, user.id]
      );
      return NextResponse.json({ paid: true, orderId: session.metadata.orderId });
    }

    return NextResponse.json({ paid: false });
  } catch (err) {
    console.error('Stripe session verify error:', err);
    return NextResponse.json({ error: 'Failed to verify Stripe session' }, { status: 500 });
  }
}

