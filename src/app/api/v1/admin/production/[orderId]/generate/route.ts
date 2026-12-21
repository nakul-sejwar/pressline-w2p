import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { queryOne, query } from '@/lib/db';
import { generatePrintOutputs } from '@/lib/print-engine';
import { CanvasData } from '@/types';

export async function POST(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  const { orderId } = await context.params;

  const order = await queryOne<{
    id: string;
    order_number: string;
    proof_approved_at: string | null;
  }>('SELECT id, order_number, proof_approved_at FROM orders WHERE id = $1', [
    orderId,
  ]);

  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  // Approval Gate (§08): Print-ready files unlock ONLY once a proof is approved
  if (!order.proof_approved_at) {
    return NextResponse.json(
      {
        error:
          'Approval Gate Locked: Print-ready files cannot be generated until the customer approves a proof.',
      },
      { status: 403 }
    );
  }

  const item = await queryOne<{
    id: string;
    configuration: { widthMm: number; heightMm: number };
    canvas_data: CanvasData;
    uploaded_blob_id: string | null;
    csv_blob_id: string | null;
    product_slug: string;
    bleed_mm: number;
    dpi: number;
  }>(
    `SELECT oi.id, oi.configuration, oi.canvas_data, oi.uploaded_blob_id, oi.csv_blob_id, p.slug AS product_slug, p.bleed_mm, p.dpi
     FROM order_items oi
     JOIN products p ON oi.product_id = p.id
     WHERE oi.order_id = $1
     LIMIT 1`,
    [orderId]
  );

  if (!item) {
    return NextResponse.json({ error: 'Order item not found.' }, { status: 404 });
  }

  let csvText: string | null = null;
  if (item.csv_blob_id) {
    const csvBlob = await queryOne<{ data_base64: string }>(
      'SELECT data_base64 FROM storage_blobs WHERE id = $1',
      [item.csv_blob_id]
    );
    if (csvBlob) {
      csvText = Buffer.from(csvBlob.data_base64, 'base64').toString('utf8');
    }
  }

  try {
    const outputs = await generatePrintOutputs({
      orderNumber: order.order_number,
      productSlug: item.product_slug,
      widthMm: Number(item.configuration.widthMm),
      heightMm: Number(item.configuration.heightMm),
      bleedMm: Number(item.bleed_mm),
      dpi: Number(item.dpi),
      canvasData: item.canvas_data,
      csvText,
    });

    // Clear previous generated files for this order before inserting fresh batch
    await query('DELETE FROM production_files WHERE order_id = $1', [orderId]);

    const savedFiles = [];

    // If customer uploaded a finished artwork file (.pdf/.ai/.svg/.png), expose it directly for Admin download
    if (item.uploaded_blob_id) {
      const uploadedMeta = await queryOne<{ file_name: string; mime_type: string }>(
        'SELECT file_name, mime_type FROM storage_blobs WHERE id = $1',
        [item.uploaded_blob_id]
      );
      if (uploadedMeta) {
        const isPng = uploadedMeta.mime_type.includes('png');
        const pfUploaded = await queryOne(
          `INSERT INTO production_files (order_id, order_item_id, file_name, file_type, blob_id, dpi, bleed_mm)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, file_name, file_type, dpi, bleed_mm, generated_at`,
          [
            orderId,
            item.id,
            `${order.order_number}_Uploaded_${uploadedMeta.file_name}`,
            isPng ? 'PNG' : 'PDF',
            item.uploaded_blob_id,
            Number(item.dpi),
            Number(item.bleed_mm),
          ]
        );
        if (pfUploaded) savedFiles.push(pfUploaded);
      }
    }

    for (const out of outputs) {
      const blob = await queryOne<{ id: string }>(
        `INSERT INTO storage_blobs (bucket, file_name, mime_type, data_base64, size_bytes, owner_id)
         VALUES ('production-files', $1, $2, $3, $4, $5)
         RETURNING id`,
        [
          out.fileName,
          out.mimeType,
          out.buffer.toString('base64'),
          out.buffer.length,
          user.id,
        ]
      );

      if (blob) {
        const pf = await queryOne(
          `INSERT INTO production_files (order_id, order_item_id, file_name, file_type, blob_id, dpi, bleed_mm)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, file_name, file_type, dpi, bleed_mm, generated_at`,
          [
            orderId,
            item.id,
            out.fileName,
            out.fileType,
            blob.id,
            Number(item.dpi),
            Number(item.bleed_mm),
          ]
        );
        savedFiles.push(pf);
      }
    }

    return NextResponse.json({ files: savedFiles }, { status: 201 });
  } catch (err) {
    console.error('Print generation failed:', err);
    return NextResponse.json(
      { error: 'Failed to generate print-ready files.' },
      { status: 500 }
    );
  }
}

