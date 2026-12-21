import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query, queryOne } from '@/lib/db';
import { renderCanvasToSvg } from '@/lib/svg-renderer';
import { externalizeCanvasImages, saveStorageFile } from '@/lib/storage';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const designs = await query(
    `SELECT sd.*, p.name AS product_name, p.slug AS product_slug, d.name AS division_name
     FROM saved_designs sd
     JOIN products p ON sd.product_id = p.id
     JOIN divisions d ON p.division_id = d.id
     WHERE sd.user_id = $1
     ORDER BY sd.created_at DESC`,
    [user.id]
  );

  return NextResponse.json({ designs });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Please sign in to save designs.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const {
      designId,
      productId,
      templateId,
      title,
      configuration,
      canvasData,
      uploadedFile,
    } = body;

    if (!productId || !configuration || !canvasData) {
      return NextResponse.json({ error: 'Missing required design fields.' }, { status: 400 });
    }

    let uploadedBlobId: string | null = uploadedFile?.blobId || null;
    if (!uploadedBlobId && uploadedFile?.base64 && uploadedFile?.fileName) {
      uploadedBlobId = await saveStorageFile({
        bucket: 'artwork-uploads',
        fileName: uploadedFile.fileName,
        mimeType: uploadedFile.mimeType || 'application/octet-stream',
        buffer: Buffer.from(uploadedFile.base64, 'base64'),
        ownerId: user.id,
      });
    }

    const cleanCanvas = await externalizeCanvasImages(canvasData, user.id);

    const previewSvg =
      uploadedBlobId &&
      uploadedFile?.fileName &&
      !String(uploadedFile.mimeType || '').startsWith('image/')
        ? `<svg viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="200" fill="#F7F6F2" stroke="#141619" stroke-width="2"/><text x="150" y="90" fill="#141619" font-family="sans-serif" font-weight="700" font-size="14" text-anchor="middle">UPLOADED PRINT FILE</text><text x="150" y="116" fill="#D95D39" font-family="monospace" font-size="11" text-anchor="middle">${String(uploadedFile.fileName).replace(/[<>&"']/g, '')}</text></svg>`
        : renderCanvasToSvg(cleanCanvas, {
            widthMm: Number(configuration.widthMm) || 100,
            heightMm: Number(configuration.heightMm) || 100,
            bleedMm: 0,
          });

    // Update existing saved design instead of creating a duplicate
    if (designId) {
      const updated = await queryOne(
        `UPDATE saved_designs
         SET title = $1, configuration = $2::jsonb, canvas_data = $3::jsonb,
             uploaded_blob_id = COALESCE($4, uploaded_blob_id), preview_svg = $5
         WHERE id = $6 AND user_id = $7
         RETURNING *`,
        [
          title || 'Custom Print Design',
          JSON.stringify(configuration),
          JSON.stringify(cleanCanvas),
          uploadedBlobId,
          previewSvg,
          designId,
          user.id,
        ]
      );
      if (updated) {
        return NextResponse.json({ design: updated, updated: true }, { status: 200 });
      }
    }

    const created = await queryOne(
      `INSERT INTO saved_designs (user_id, product_id, template_id, title, configuration, canvas_data, uploaded_blob_id, preview_svg)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8)
       RETURNING *`,
      [
        user.id,
        productId,
        templateId || null,
        title || 'Custom Print Design',
        JSON.stringify(configuration),
        JSON.stringify(cleanCanvas),
        uploadedBlobId,
        previewSvg,
      ]
    );

    return NextResponse.json({ design: created, updated: false }, { status: 201 });
  } catch (err) {
    console.error('Save design error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save design.' },
      { status: 500 }
    );
  }
}
