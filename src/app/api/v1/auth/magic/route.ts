import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { queryOne } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';
import { UserRole } from '@/types';

function getSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || 'dh_w2p_fallback_dev_secret_change_me_2026';
  return new TextEncoder().encode(secret);
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const token = url.searchParams.get('token');

  if (!token) {
    return NextResponse.redirect(`${appUrl}/login?error=Missing+magic+link+token.`);
  }

  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.purpose !== 'magic_reset' || !payload.sub) {
      return NextResponse.redirect(`${appUrl}/login?error=Invalid+magic+link.`);
    }

    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      organization_id: string | null;
      is_active: boolean;
    }>(
      'SELECT id, email, full_name, role, organization_id, is_active FROM users WHERE id = $1',
      [String(payload.sub)]
    );

    if (!user || !user.is_active) {
      return NextResponse.redirect(`${appUrl}/login?error=Account+unavailable.`);
    }

    await setSessionCookie({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      organization_id: user.organization_id,
    });

    return NextResponse.redirect(
      user.role === 'admin' ? `${appUrl}/admin` : `${appUrl}/dashboard`
    );
  } catch {
    return NextResponse.redirect(
      `${appUrl}/login?error=Magic+link+expired.+Please+request+a+new+one.`
    );
  }
}

