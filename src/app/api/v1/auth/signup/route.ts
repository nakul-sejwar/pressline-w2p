import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';

const signupSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  phone: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid signup details. Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const existing = await queryOne<{ id: string }>(
      'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
      [parsed.data.email]
    );
    if (existing) {
      return NextResponse.json(
        { error: 'An account with this email already exists.' },
        { status: 409 }
      );
    }

    const hash = await bcrypt.hash(parsed.data.password, 10);
    const created = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: 'customer';
      organization_id: string | null;
    }>(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES (LOWER($1), $2, $3, 'customer', $4)
       RETURNING id, email, full_name, role, organization_id`,
      [parsed.data.email, hash, parsed.data.fullName.trim(), parsed.data.phone ?? null]
    );

    if (!created) {
      return NextResponse.json({ error: 'Failed to create user.' }, { status: 500 });
    }

    await setSessionCookie(created);

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error('Signup error:', err);
    return NextResponse.json({ error: 'Signup failed.' }, { status: 500 });
  }
}

