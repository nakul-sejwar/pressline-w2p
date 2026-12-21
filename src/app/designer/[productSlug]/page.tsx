import { notFound, redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getProductWithTemplate } from '@/lib/catalog';
import { queryOne } from '@/lib/db';
import { CanvasData } from '@/types';
import DesignerClient from '@/components/designer/DesignerClient';

export const dynamic = 'force-dynamic';

export default async function DesignerPage({
  params,
  searchParams,
}: {
  params: Promise<{ productSlug: string }>;
  searchParams: Promise<{
    w?: string;
    h?: string;
    m?: string;
    q?: string;
    designId?: string;
  }>;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }

  const { productSlug } = await params;
  const sp = await searchParams;
  const { product, template } = await getProductWithTemplate(productSlug);

  if (!product) {
    notFound();
  }

  let initialCanvas: CanvasData | null = null;
  let savedDesignId: string | null = null;
  let savedDesignTitle: string | null = null;
  let savedUploadedFile: {
    blobId: string;
    fileName: string;
    mimeType: string;
    previewUrl?: string;
  } | null = null;

  if (sp.designId) {
    const saved = await queryOne<{
      id: string;
      title: string;
      canvas_data: CanvasData;
      uploaded_blob_id: string | null;
      uploaded_file_name: string | null;
      uploaded_mime_type: string | null;
    }>(
      `SELECT sd.id, sd.title, sd.canvas_data, sd.uploaded_blob_id,
              sb.file_name AS uploaded_file_name, sb.mime_type AS uploaded_mime_type
       FROM saved_designs sd
       LEFT JOIN storage_blobs sb ON sd.uploaded_blob_id = sb.id
       WHERE sd.id = $1 AND sd.user_id = $2`,
      [sp.designId, user.id]
    );
    if (saved) {
      savedDesignId = saved.id;
      savedDesignTitle = saved.title;
      initialCanvas = saved.canvas_data;
      if (saved.uploaded_blob_id && saved.uploaded_file_name) {
        const mime = saved.uploaded_mime_type || 'application/octet-stream';
        savedUploadedFile = {
          blobId: saved.uploaded_blob_id,
          fileName: saved.uploaded_file_name,
          mimeType: mime,
          previewUrl: mime.startsWith('image/')
            ? `/api/v1/storage/${saved.uploaded_blob_id}`
            : undefined,
        };
      }
    }
  }

  return (
    <DesignerClient
      product={product}
      initialTemplate={template}
      initialSavedDesign={
        savedDesignId && initialCanvas
          ? {
              id: savedDesignId,
              title: savedDesignTitle || '',
              canvasData: initialCanvas,
              uploadedFile: savedUploadedFile,
            }
          : null
      }
      initialParams={{
        w: sp.w ? Number(sp.w) : undefined,
        h: sp.h ? Number(sp.h) : undefined,
        m: sp.m,
        q: sp.q ? Number(sp.q) : undefined,
      }}
    />
  );
}

