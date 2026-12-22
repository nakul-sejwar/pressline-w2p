import { NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { getAppBaseUrl, sendOrderNotification } from '@/lib/email';

const schema = z.object({
  email: z.string().email(),
});

function getSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || 'dh_w2p_fallback_dev_secret_change_me_2026';
  return new TextEncoder().encode(secret);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      is_active: boolean;
    }>(
      'SELECT id, email, full_name, is_active FROM users WHERE LOWER(email) = LOWER($1)',
      [parsed.data.email]
    );

    // Always return 200 to prevent email enumeration
    if (!user || !user.is_active) {
      return NextResponse.json({
        ok: true,
        message: 'If an account exists for this email, a magic link has been sent.',
      });
    }

    const token = await new SignJWT({
      sub: user.id,
      email: user.email,
      purpose: 'magic_reset',
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(getSecret());

    const baseUrl = getAppBaseUrl();
    const magicUrl = `${baseUrl}/api/v1/auth/magic?token=${encodeURIComponent(token)}`;
    const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;

    await sendOrderNotification({
      orderId: null,
      recipientEmail: user.email,
      recipientName: user.full_name,
      eventType: 'AUTH_MAGIC_LINK',
      badge: 'MAGIC SIGN-IN',
      title: 'Sign in or Reset Your Password',
      subject: 'Your Pressline Magic Sign-In & Password Reset Link',
      htmlBody: `<p>Hi ${user.full_name},</p><p>Use the button below to sign in instantly with a one-time magic link, or create a new password for your Pressline account. This link expires in <strong>15 minutes</strong>.</p>`,
      ctaLabel: 'Magic Sign-In Now',
      ctaUrl: magicUrl,
      secondaryLabel: 'Create New Password',
      secondaryUrl: resetUrl,
    });

    return NextResponse.json({
      ok: true,
      message: 'Magic sign-in & password reset link sent to your email!',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return NextResponse.json(
      { error: 'Unable to send magic link right now.' },
      { status: 500 }
    );
  }
}

