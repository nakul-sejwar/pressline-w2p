import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser, setSessionCookie } from '@/lib/auth';
import { queryOne } from '@/lib/db';

const profileSchema = z.object({
  fullName: z.string().min(2).max(100),
  phone: z.string().max(40).optional().nullable(),
  shippingAddress: z
    .object({
      line1: z.string().max(150).optional(),
      city: z.string().max(80).optional(),
      postcode: z.string().max(30).optional(),
      country: z.string().max(80).optional(),
    })
    .optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const profile = await queryOne<{
    id: string;
    email: string;
    full_name: string;
    role: 'customer' | 'admin';
    phone: string | null;
    shipping_address: Record<string, string>;
  }>(
    'SELECT id, email, full_name, role, phone, shipping_address FROM users WHERE id = $1',
    [user.id]
  );

  return NextResponse.json({ profile });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please enter a valid name and shipping details.' },
        { status: 400 }
      );
    }

    const updated = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: 'customer' | 'admin';
      organization_id: string | null;
      phone: string | null;
      shipping_address: Record<string, string>;
    }>(
      `UPDATE users
       SET full_name = $1, phone = $2, shipping_address = $3::jsonb
       WHERE id = $4
       RETURNING id, email, full_name, role, organization_id, phone, shipping_address`,
      [
        parsed.data.fullName.trim(),
        parsed.data.phone?.trim() || null,
        JSON.stringify(parsed.data.shippingAddress || {}),
        user.id,
      ]
    );

    if (!updated) {
      return NextResponse.json({ error: 'Profile not found.' }, { status: 404 });
    }

    await setSessionCookie({
      id: updated.id,
      email: updated.email,
      full_name: updated.full_name,
      role: updated.role,
      organization_id: updated.organization_id,
    });

    return NextResponse.json({ profile: updated });
  } catch (err) {
    console.error('Profile update error:', err);
    return NextResponse.json({ error: 'Failed to update profile.' }, { status: 500 });
  }
}

