import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';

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
  const record = await queryOne<{
    file_name: string;
    mime_type: string;
    data_base64: string;
  }>(
    `SELECT pf.file_name, sb.mime_type, sb.data_base64
     FROM production_files pf
     JOIN storage_blobs sb ON pf.blob_id = sb.id
     WHERE pf.id = $1`,
    [fileId]
  );

  if (!record) {
    return NextResponse.json({ error: 'Production file not found.' }, { status: 404 });
  }

  const buffer = Buffer.from(record.data_base64, 'base64');
  const shortName = record.file_name.split('/').pop() || 'production-file';

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': record.mime_type,
      'Content-Disposition': `attachment; filename="${shortName}"`,
      'Content-Length': String(buffer.length),
    },
  });
}

