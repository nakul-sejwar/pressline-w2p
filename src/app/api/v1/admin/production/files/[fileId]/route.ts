import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';
import { readStorageFile } from '@/lib/storage';

export async function GET(
  _req: Request,
  context: { params: Promise<{ fileId: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json(
      { error: 'Forbidden: Only administrators may download production files.' },
      { status: 403 }
    );
  }

  const { fileId } = await context.params;
  const pf = await queryOne<{ blob_id: string }>(
    'SELECT blob_id FROM production_files WHERE id = $1',
    [fileId]
  );

  if (!pf) {
    return NextResponse.json({ error: 'Production file not found.' }, { status: 404 });
  }

  const stored = await readStorageFile(pf.blob_id);
  if (!stored) {
    return NextResponse.json({ error: 'Stored file not found.' }, { status: 404 });
  }

  const shortName = stored.fileName.split('/').pop() || 'production-file';

  return new NextResponse(new Uint8Array(stored.buffer), {
    status: 200,
    headers: {
      'Content-Type': stored.mimeType,
      'Content-Disposition': `attachment; filename="${shortName}"`,
      'Content-Length': String(stored.buffer.length),
    },
  });
}
