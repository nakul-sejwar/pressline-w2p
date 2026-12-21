import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';

const createProductSchema = z.object({
  divisionId: z.string().uuid(),
  name: z.string().min(2).max(120),
  description: z.string().min(5).max(500),
  baseSetupFee: z.number().min(0),
  ratePerSqCm: z.number().positive(),
  minWidthMm: z.number().int().min(10),
  maxWidthMm: z.number().int().max(3000),
  minHeightMm: z.number().int().min(10),
  maxHeightMm: z.number().int().max(3000),
  bleedMm: z.number().min(0).max(20),
  dpi: z.number().int().min(150).max(1200),
  supportsCsvMerge: z.boolean(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid product parameters.' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const slug = `${d.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    const defaultW = Math.round((d.minWidthMm + d.maxWidthMm) / 2);
    const defaultH = Math.round((d.minHeightMm + d.maxHeightMm) / 2);

    const created = await queryOne(
      `INSERT INTO products (
        division_id, slug, name, description, base_setup_fee, rate_per_sq_cm,
        min_width_mm, max_width_mm, min_height_mm, max_height_mm,
        default_width_mm, default_height_mm, bleed_mm, dpi, supports_csv_merge,
        materials
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        '[{"id":"standard","name":"Standard Production Stock","multiplier":1.0},{"id":"heavy-duty","name":"Heavy-Duty Overlaminated","multiplier":1.25}]'::jsonb
      )
      RETURNING *`,
      [
        d.divisionId,
        slug,
        d.name.trim(),
        d.description.trim(),
        d.baseSetupFee,
        d.ratePerSqCm,
        d.minWidthMm,
        d.maxWidthMm,
        d.minHeightMm,
        d.maxHeightMm,
        defaultW,
        defaultH,
        d.bleedMm,
        d.dpi,
        d.supportsCsvMerge,
      ]
    );

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (err) {
    console.error('Create product error:', err);
    return NextResponse.json({ error: 'Failed to create product.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const { id, isActive, baseSetupFee, ratePerSqCm } = body;
    if (!id) {
      return NextResponse.json({ error: 'Product ID required.' }, { status: 400 });
    }

    const updated = await queryOne(
      `UPDATE products
       SET is_active = COALESCE($1, is_active),
           base_setup_fee = COALESCE($2, base_setup_fee),
           rate_per_sq_cm = COALESCE($3, rate_per_sq_cm)
       WHERE id = $4
       RETURNING *`,
      [
        typeof isActive === 'boolean' ? isActive : null,
        baseSetupFee !== undefined ? Number(baseSetupFee) : null,
        ratePerSqCm !== undefined ? Number(ratePerSqCm) : null,
        id,
      ]
    );

    if (!updated) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error('Update product error:', err);
    return NextResponse.json({ error: 'Failed to update product.' }, { status: 500 });
  }
}

