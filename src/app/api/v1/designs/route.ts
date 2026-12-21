import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query, queryOne } from '@/lib/db';
import { renderCanvasToSvg } from '@/lib/svg-renderer';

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
    const { designId, productId, templateId, title, configuration, canvasData } = body;
    if (!productId || !configuration || !canvasData) {
      return NextResponse.json({ error: 'Missing required design fields.' }, { status: 400 });
    }

    const previewSvg = renderCanvasToSvg(canvasData, {
      widthMm: Number(configuration.widthMm) || 100,
      heightMm: Number(configuration.heightMm) || 100,
      bleedMm: 0,
    });

    // Update existing saved design instead of creating a duplicate
    if (designId) {
      const updated = await queryOne(
        `UPDATE saved_designs
         SET title = $1, configuration = $2::jsonb, canvas_data = $3::jsonb, preview_svg = $4
         WHERE id = $5 AND user_id = $6
         RETURNING *`,
        [
          title || 'Custom Print Design',
          JSON.stringify(configuration),
          JSON.stringify(canvasData),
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
      `INSERT INTO saved_designs (user_id, product_id, template_id, title, configuration, canvas_data, preview_svg)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
       RETURNING *`,
      [
        user.id,
        productId,
        templateId || null,
        title || 'Custom Print Design',
        JSON.stringify(configuration),
        JSON.stringify(canvasData),
        previewSvg,
      ]
    );

    return NextResponse.json({ design: created, updated: false }, { status: 201 });
  } catch (err) {
    console.error('Save design error:', err);
    return NextResponse.json({ error: 'Failed to save design.' }, { status: 500 });
  }
}
