import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await queryOne<{ id: string }>(
    'DELETE FROM saved_designs WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, user.id]
  );

  if (!deleted) {
    return NextResponse.json({ error: 'Saved design not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: deleted.id });
}

