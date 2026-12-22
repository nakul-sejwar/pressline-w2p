import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';
import { UserRole } from '@/types';

const schema = z.object({
  token: z.string().min(10),
  password: z.string().min(6).max(100),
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
        { error: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const { payload } = await jwtVerify(parsed.data.token, getSecret());
    if (payload.purpose !== 'magic_reset' || !payload.sub) {
      return NextResponse.json({ error: 'Invalid reset token.' }, { status: 400 });
    }

    const newHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      organization_id: string | null;
      is_active: boolean;
    }>(
      `UPDATE users SET password_hash = $1 WHERE id = $2
       RETURNING id, email, full_name, role, organization_id, is_active`,
      [newHash, String(payload.sub)]
    );

    if (!user || !user.is_active) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    await setSessionCookie({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      organization_id: user.organization_id,
    });

    return NextResponse.json({ ok: true, role: user.role });
  } catch {
    return NextResponse.json(
      { error: 'Reset link expired or invalid. Please request a new one.' },
      { status: 400 }
    );
  }
}

