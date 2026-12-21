import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';
import { UserRole } from '@/types';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please provide a valid email and password.' },
        { status: 400 }
      );
    }

    const user = await queryOne<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: UserRole;
      organization_id: string | null;
      is_active: boolean;
    }>(
      'SELECT id, email, password_hash, full_name, role, organization_id, is_active FROM users WHERE LOWER(email) = LOWER($1)',
      [parsed.data.email]
    );

    if (!user || !user.is_active) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(parsed.data.password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    await setSessionCookie({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      organization_id: user.organization_id,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: 'Authentication service unavailable. Check DB connection.' },
      { status: 500 }
    );
  }
}

