import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryOne } from '@/lib/db';
import { calculatePrice } from '@/lib/pricing';
import { Product } from '@/types';

const calcSchema = z.object({
  productId: z.string().uuid(),
  widthMm: z.number().positive(),
  heightMm: z.number().positive(),
  materialId: z.string().min(1),
  quantity: z.number().int().min(1).max(100000),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = calcSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid pricing parameters.' }, { status: 400 });
    }

    const product = await queryOne<Product>(
      'SELECT * FROM products WHERE id = $1 AND is_active = TRUE',
      [parsed.data.productId]
    );
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    const breakdown = calculatePrice(product, parsed.data);
    return NextResponse.json({ breakdown });
  } catch (err) {
    console.error('Pricing API error:', err);
    return NextResponse.json({ error: 'Pricing calculation failed.' }, { status: 500 });
  }
}

