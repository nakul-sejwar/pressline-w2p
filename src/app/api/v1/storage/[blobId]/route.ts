import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { readStorageFile } from '@/lib/storage';

export async function GET(
  _req: Request,
  context: { params: Promise<{ blobId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { blobId } = await context.params;
  const stored = await readStorageFile(blobId);

  if (!stored) {
    return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  }

  if (stored.bucket === 'production-files' && user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (
    stored.ownerId &&
    stored.ownerId !== user.id &&
    user.role !== 'admin'
  ) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return new NextResponse(new Uint8Array(stored.buffer), {
    status: 200,
    headers: {
      'Content-Type': stored.mimeType,
      'Cache-Control': 'private, max-age=3600',
    },
  });
}

