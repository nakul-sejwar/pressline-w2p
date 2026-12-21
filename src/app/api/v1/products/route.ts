import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const divisions = await query(
      'SELECT * FROM divisions WHERE is_active = TRUE ORDER BY sort_order ASC'
    );
    const products = await query(
      `SELECT p.*, d.slug AS division_slug, d.name AS division_name
       FROM products p
       JOIN divisions d ON p.division_id = d.id
       WHERE p.is_active = TRUE
       ORDER BY d.sort_order ASC, p.name ASC`
    );
    const gallery = await query(
      `SELECT g.*, d.slug AS division_slug, d.name AS division_name
       FROM gallery_items g
       JOIN divisions d ON g.division_id = d.id
       ORDER BY d.sort_order ASC`
    );
    return NextResponse.json({ divisions, products, gallery });
  } catch (err) {
    console.error('Catalog fetch error:', err);
    return NextResponse.json({ error: 'Failed to load catalog.' }, { status: 500 });
  }
}

