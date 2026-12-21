import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { queryOne } from './db';

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Stores a file in Supabase Storage (when SUPABASE_SERVICE_ROLE_KEY is set)
 * and records its metadata in `storage_blobs`. Falls back to storing base64
 * in PostgreSQL `storage_blobs` if Supabase Storage keys are not configured.
 */
export async function saveStorageFile(params: {
  bucket: 'artwork-uploads' | 'proofs' | 'production-files';
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  ownerId: string;
}): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  let storageMarker: string | null = null;

  if (supabase) {
    try {
      await supabase.storage
        .createBucket(params.bucket, { public: false })
        .catch(() => {});

      const objectPath = `${params.ownerId}/${Date.now()}_${params.fileName.replace(
        /[^a-zA-Z0-9._-]/g,
        '_'
      )}`;
      const { error } = await supabase.storage
        .from(params.bucket)
        .upload(objectPath, params.buffer, {
          contentType: params.mimeType,
          upsert: true,
        });

      if (!error) {
        storageMarker = `supabase://${params.bucket}/${objectPath}`;
      }
    } catch (err) {
      console.warn('Supabase Storage upload fallback to DB:', err);
    }
  }

  const storedBase64 = storageMarker
    ? Buffer.from(storageMarker, 'utf8').toString('base64')
    : params.buffer.toString('base64');

  const row = await queryOne<{ id: string }>(
    `INSERT INTO storage_blobs (bucket, file_name, mime_type, data_base64, size_bytes, owner_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      params.bucket,
      params.fileName,
      params.mimeType,
      storedBase64,
      params.buffer.length,
      params.ownerId,
    ]
  );

  return row?.id ?? null;
}

/**
 * Reads a stored file buffer from either Supabase Storage or `storage_blobs`.
 */
export async function readStorageFile(blobId: string): Promise<{
  fileName: string;
  mimeType: string;
  buffer: Buffer;
} | null> {
  const record = await queryOne<{
    bucket: string;
    file_name: string;
    mime_type: string;
    data_base64: string;
  }>(
    'SELECT bucket, file_name, mime_type, data_base64 FROM storage_blobs WHERE id = $1',
    [blobId]
  );

  if (!record) return null;

  const decoded = Buffer.from(record.data_base64, 'base64');
  const marker = decoded.toString('utf8');

  if (marker.startsWith('supabase://')) {
    const supabase = getSupabaseAdmin();
    if (!supabase) return null;
    const withoutPrefix = marker.replace('supabase://', '');
    const slashIdx = withoutPrefix.indexOf('/');
    const bucket = withoutPrefix.slice(0, slashIdx);
    const objectPath = withoutPrefix.slice(slashIdx + 1);
    const { data, error } = await supabase.storage
      .from(bucket)
      .download(objectPath);
    if (error || !data) return null;
    const arrayBuf = await data.arrayBuffer();
    return {
      fileName: record.file_name,
      mimeType: record.mime_type,
      buffer: Buffer.from(arrayBuf),
    };
  }

  return {
    fileName: record.file_name,
    mimeType: record.mime_type,
    buffer: decoded,
  };
}

