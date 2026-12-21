import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { id } = await context.params;
  if (id === user.id) {
    return NextResponse.json(
      { error: 'You cannot deactivate your own admin account.' },
      { status: 400 }
    );
  }

  const body = await req.json();
  const isActive = Boolean(body.isActive);

  const updated = await queryOne<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    is_active: boolean;
  }>(
    `UPDATE users SET is_active = $1 WHERE id = $2
     RETURNING id, email, full_name, role, is_active`,
    [isActive, id]
  );

  if (!updated) {
    return NextResponse.json({ error: 'User not found.' }, { status: 404 });
  }

  return NextResponse.json({ user: updated });
}

