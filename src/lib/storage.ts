import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { queryOne } from './db';
import { CanvasData } from '@/types';

function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      'Supabase Storage is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Stores a file strictly in Supabase Storage (never in PostgreSQL).
 * `storage_blobs` stores only the metadata and `supabase://bucket/path` pointer.
 */
export async function saveStorageFile(params: {
  bucket: 'artwork-uploads' | 'proofs' | 'production-files';
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  ownerId: string;
}): Promise<string> {
  const supabase = getSupabaseAdmin();

  await supabase.storage
    .createBucket(params.bucket, { public: false })
    .catch(() => {});

  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${params.ownerId}/${Date.now()}_${safeName}`;

  const { error } = await supabase.storage
    .from(params.bucket)
    .upload(objectPath, params.buffer, {
      contentType: params.mimeType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  const pointer = `supabase://${params.bucket}/${objectPath}`;
  const pointerBase64 = Buffer.from(pointer, 'utf8').toString('base64');

  const row = await queryOne<{ id: string }>(
    `INSERT INTO storage_blobs (bucket, file_name, mime_type, data_base64, size_bytes, owner_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      params.bucket,
      params.fileName,
      params.mimeType,
      pointerBase64,
      params.buffer.length,
      params.ownerId,
    ]
  );

  if (!row) {
    throw new Error('Failed to record storage pointer metadata.');
  }

  return row.id;
}

/**
 * Reads a stored file buffer strictly from Supabase Storage.
 */
export async function readStorageFile(blobId: string): Promise<{
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  ownerId: string | null;
  bucket: string;
} | null> {
  const record = await queryOne<{
    bucket: string;
    file_name: string;
    mime_type: string;
    data_base64: string;
    owner_id: string | null;
  }>(
    'SELECT bucket, file_name, mime_type, data_base64, owner_id FROM storage_blobs WHERE id = $1',
    [blobId]
  );

  if (!record) return null;

  const pointer = Buffer.from(record.data_base64, 'base64').toString('utf8');
  if (!pointer.startsWith('supabase://')) {
    return null;
  }

  const supabase = getSupabaseAdmin();
  const withoutPrefix = pointer.replace('supabase://', '');
  const slashIdx = withoutPrefix.indexOf('/');
  const bucket = withoutPrefix.slice(0, slashIdx);
  const objectPath = withoutPrefix.slice(slashIdx + 1);

  const { data, error } = await supabase.storage
    .from(bucket)
    .download(objectPath);

  if (error || !data) {
    throw new Error(`Failed to download from Supabase Storage: ${error?.message || 'Not found'}`);
  }

  const arrayBuf = await data.arrayBuffer();
  return {
    fileName: record.file_name,
    mimeType: record.mime_type,
    buffer: Buffer.from(arrayBuf),
    ownerId: record.owner_id,
    bucket: record.bucket,
  };
}

/**
 * Uploads any inline `data:...;base64,...` images in canvasData to Supabase Storage
 * and replaces them with `/api/v1/storage/<blobId>` so zero image bytes sit in Postgres.
 */
export async function externalizeCanvasImages(
  canvasData: CanvasData,
  ownerId: string
): Promise<CanvasData> {
  const elements = await Promise.all(
    (canvasData.elements || []).map(async (el) => {
      if (
        el.type === 'image' &&
        el.imageDataUrl &&
        el.imageDataUrl.startsWith('data:')
      ) {
        const match = el.imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (!match) return el;
        const mimeType = match[1];
        const base64Data = match[2];
        const ext = mimeType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'png';
        const blobId = await saveStorageFile({
          bucket: 'artwork-uploads',
          fileName: `canvas-asset.${ext}`,
          mimeType,
          buffer: Buffer.from(base64Data, 'base64'),
          ownerId,
        });
        return {
          ...el,
          imageDataUrl: `/api/v1/storage/${blobId}`,
        };
      }
      return el;
    })
  );

  return {
    ...canvasData,
    elements,
  };
}

/**
 * Resolves `/api/v1/storage/<blobId>` URLs back to in-memory data URIs
 * solely for server-side SVG -> PNG/PDF rendering via Resvg.
 */
export async function inlineCanvasImagesForRender(
  canvasData: CanvasData
): Promise<CanvasData> {
  const elements = await Promise.all(
    (canvasData.elements || []).map(async (el) => {
      if (
        el.type === 'image' &&
        el.imageDataUrl &&
        el.imageDataUrl.startsWith('/api/v1/storage/')
      ) {
        const blobId = el.imageDataUrl.replace('/api/v1/storage/', '').trim();
        const file = await readStorageFile(blobId);
        if (!file) return el;
        return {
          ...el,
          imageDataUrl: `data:${file.mimeType};base64,${file.buffer.toString('base64')}`,
        };
      }
      return el;
    })
  );

  return {
    ...canvasData,
    elements,
  };
}
